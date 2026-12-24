import Phaser from 'phaser';
import { DEPTH } from '../config/constants.js';
import { ROOM_W, ROOM_H } from '../config/view.js';
import { Furniture } from '../entities/Furniture.js';
import { GardenView } from '../entities/GardenView.js';
import { RoomExtras } from './RoomExtras.js';
import { gameState } from '../core/GameState.js';
import { registerStripAnimation, registerFrameAnimation } from './AnimationSystem.js';
import { Data, frameIndex } from '../data/index.js';
import { lightState, lightSources, roomShade, paintShade } from './RoomLight.js';
import { createGrid, nearestCell, findPath } from './Pathfinder.js';

const BEAM_DX = -34; // sunbeam position relative to its window
const BEAM_Y = 116;
const SHADE = 'room_shade';

/**
 * Builds a room as the player arranged it (GameState.rooms): tiled surfaces, furniture,
 * lighting and ambience. Rooms are built inside the single
 * HomeScene and torn down on transition; the pet is NOT part of a room and survives
 * every rebuild.
 */
export class RoomSystem {
  /** getRooms returns the current house (rooms.json plus the saved layouts). */
  constructor(scene, furnitureDefs, getRooms) {
    this.scene = scene;
    this.getRooms = getRooms;
    this.furnitureDefs = furnitureDefs;
    this.objects = [];
    this.furniture = [];
    this.obstacles = []; // other things in the way (the nest): rectangles
    this.current = null;
  }

  get rooms() { return this.getRooms(); }

  /** Build the current room again after its layout changed. */
  rebuild() {
    const { id, state } = this.current;
    return this.build(id, state);
  }

  build(roomId, roomState) {
    this.destroy();
    const def = this.rooms[roomId];
    if (!def) throw new Error(`Unknown room '${roomId}'`);
    this.current = { id: roomId, def, state: roomState };
    const s = def.surfaces;
    const add = (o) => (this.objects.push(o), o);
    const strip = (tex, top, height, depth) =>
      add(this.scene.add.tileSprite(0, top, ROOM_W, height, tex).setOrigin(0, 0).setDepth(depth));

    // outdoors there is sky behind a fence instead of a papered wall
    if (s.sky) this.sky = add(this.scene.add.image(0, 0, s.sky.day).setOrigin(0, 0).setDepth(DEPTH.WALL));
    if (s.wallpaper) strip(s.wallpaper.texture, s.wallpaper.top, s.wallpaper.bottom - s.wallpaper.top, DEPTH.WALL);
    if (s.wainscot) strip(s.wainscot.texture, s.wainscot.top, s.wainscot.bottom - s.wainscot.top, DEPTH.WALL + 1);
    if (s.molding) strip(s.molding.texture, s.molding.top, this.scene.textures.get(s.molding.texture).source[0].height, DEPTH.WALL + 2);
    strip(s.floor.texture, s.floor.top, s.floor.bottom - s.floor.top, DEPTH.WALL);
    if (s.baseboard) strip(s.baseboard.texture, s.baseboard.top, this.scene.textures.get(s.baseboard.texture).source[0].height, DEPTH.WALL + 2);
    if (s.shading) add(this.scene.add.image(0, 0, s.shading).setOrigin(0, 0).setDepth(DEPTH.SHADING));

    const saved = roomState.objects ?? {};
    for (const placement of def.furniture) {
      const fdef = this.furnitureDefs[placement.id];
      if (!fdef) {
        console.warn(`[RoomSystem] unknown furniture '${placement.id}' in room '${roomId}'`);
        continue;
      }
      if (fdef.movable) registerStripAnimation(this.scene, fdef.texture.key, 'roll', 4, 14, -1);
      for (const [name, a] of Object.entries(fdef.animations ?? {})) registerFrameAnimation(this.scene, fdef.texture.key, name, a);
      this.furniture.push(new Furniture(this.scene, placement, fdef, saved[placement.uid]));
    }

    this.refreshGrid();
    for (const f of this.furniture) {
      // a toy that ended up under newly placed furniture rolls out in front of it
      if (!f.def.movable || !this.isBlocked(f.x, f.y)) continue;
      const p = this.clampToWalkable(f.x, f.y);
      f.moveTo(p.x, p.y);
    }
    this.buildLighting(def);
    this.extras = new RoomExtras(this.scene, this);
    this.buildAmbience();
    this.refreshPrints();
    if (def.outdoor) this.garden = new GardenView(this.scene, this);
    return this.current;
  }

  /**
   * Things that always move a little: steam over the stove, a dripping tap, falling leaves...
   * (furniture.json "ambientFx": fx, offset, spread, every, and how it moves: fall | drift | rise |
   * twinkle, default rising steam; fallMs = how long a drop falls (it fades out as it lands), scale;
   * behind = drawn behind the piece; whileActive = only while the piece is in use)
   */
  buildAmbience() {
    this.ambientFx = [];
    for (const f of this.furniture) {
      for (const cfg of f.def.ambientFx ?? []) {
        const x = f.x + cfg.offset[0];
        const motion = cfg.fall ? { lifespan: cfg.fallMs ?? 420, speedY: 10, gravityY: 170, alpha: cfg.fallMs ? { start: 1, end: 0.2 } : 1, scale: cfg.scale ?? 1 }
          : cfg.drift ? { lifespan: { min: 3000, max: 4200 }, speedX: { min: -9, max: 3 }, speedY: { min: 9, max: 15 }, alpha: { values: [0, 1, 1, 0], interpolation: 'linear' } }
          : cfg.rise ? { lifespan: { min: 900, max: 1500 }, speedX: { min: -5, max: 5 }, speedY: { min: -14, max: -9 }, alpha: { start: 0.9, end: 0 } }
          : cfg.twinkle ? { lifespan: 700, alpha: { values: [0, 1, 0], interpolation: 'linear' } }
          : { lifespan: { min: 1600, max: 2400 }, speedX: { min: -4, max: 4 }, speedY: { min: -14, max: -8 }, scale: { start: 0.8, end: 1.6 }, alpha: { start: cfg.whileActive ? 0.8 : 0.6, end: 0 } };
        const emitter = this.scene.add.particles(0, 0, 'fx', {
          frame: frameIndex('fx', cfg.fx ?? 'steam'),
          x: { min: x - cfg.spread, max: x + cfg.spread },
          y: f.y + cfg.offset[1],
          frequency: cfg.every ?? (cfg.whileActive ? 160 : 520),
          emitting: !cfg.whileActive,
          ...motion,
        }).setDepth(cfg.fx === 'steam' ? DEPTH.LIGHT_BEAM + 2 : f.sprite.depth + (cfg.behind ? -0.3 : 0.3));
        this.ambientFx.push({ furniture: f, emitter, whileActive: !!cfg.whileActive });
        this.objects.push(emitter);
      }
    }
  }

  /** Muddy paw prints on the floor (roomState.prints); tapping one fetches the mop (HomeHandViews). */
  refreshPrints() {
    // (one that is half wiped stays half wiped when another is gone)
    const left = new Map((this.prints ?? []).filter((p) => p.scene).map((p) => [`${p.x},${p.y}`, p.getData('left')]));
    for (const p of this.prints ?? []) p.destroy();
    this.prints = (this.current.state.prints ?? []).map((p, i) => {
      const img = this.scene.add.image(p.x, p.y, 'mud_print').setDepth(DEPTH.FLOOR_DECAL + 1).setFlipX(p.flip);
      img.setInteractive(new Phaser.Geom.Rectangle(-5, -5, img.width + 10, img.height + 10), Phaser.Geom.Rectangle.Contains);
      img.input.cursor = 'pointer';
      const rest = left.get(`${p.x},${p.y}`) ?? 1;
      return img.setData('kind', 'print').setData('index', i).setData('left', rest).setAlpha(0.25 + 0.75 * rest);
    });
  }

  byUid(uid) {
    return this.furniture.find((f) => f.uid === uid) ?? null;
  }

  get doors() {
    return this.furniture.filter((f) => f.door);
  }

  doorTo(roomId) {
    return this.doors.find((f) => f.door.to === roomId) ?? null;
  }

  /**
   * Switch a piece of furniture between in-use and idle (TV on/off, bath filled/drained).
   * state/after are frame or animation names from its furniture.json entry.
   */
  setActive(f, active, state) {
    f.active = active;
    if (state) f.setState(state);
    for (const g of this.glows) if (g.furniture === f && g.whenActive) g.glow.setVisible(active);
    if (f.def.light?.whenActive) this.paintShade();
    for (const s of this.ambientFx) if (s.furniture === f && s.whileActive) s.emitter.emitting = active;
  }

  buildLighting(def) {
    const L = def.lighting ?? {};
    // the shade of the room is painted pixel by pixel: lamps make holes in it (RoomLight.js)
    const { textures } = this.scene;
    this.shade = textures.exists(SHADE) ? textures.get(SHADE) : textures.createCanvas(SHADE, ROOM_W, ROOM_H);
    this.overlay = this.scene.add.image(0, 0, SHADE).setOrigin(0, 0).setDepth(DEPTH.LIGHTING).setVisible(false);
    this.objects.push(this.overlay);
    // the sunbeam falls from the first real window, wherever the player hung it
    const window = this.furniture.find((f) => f.def.category === 'window' && f.def.sunbeam !== false);
    if (L.lightBeam && window) {
      const b = { x: window.x + BEAM_DX, y: BEAM_Y };
      this.beam = this.scene.add.image(b.x, b.y, 'light_beam').setOrigin(0, 0).setDepth(DEPTH.LIGHT_BEAM);
      this.objects.push(this.beam);
      if (def.ambient?.dustMotes) {
        this.motes = this.scene.add.particles(0, 0, 'mote', {
          x: { min: b.x + 30, max: b.x + 110 },
          y: { min: b.y + 10, max: b.y + 100 },
          lifespan: { min: 2500, max: 4500 },
          speedX: { min: -3, max: 3 },
          speedY: { min: -4, max: 2 },
          alpha: { values: [0, 0.7, 0], interpolation: 'linear' },
          frequency: 350,
          blendMode: Phaser.BlendModes.ADD,
        }).setDepth(DEPTH.LIGHT_BEAM + 1);
        this.objects.push(this.motes);
      }
    }
    this.glows = [];
    for (const f of this.furniture) {
      if (!f.def.light) continue;
      const [ox, oy] = f.def.light.offset;
      const tex = f.def.light.texture ?? 'glow_warm';
      const glow = this.scene.add.image(f.x + ox, f.y + oy, tex).setDepth(DEPTH.GLOW).setBlendMode(Phaser.BlendModes.ADD);
      glow.setScale((f.def.light.radius * 2) / glow.width);
      const whenActive = !!f.def.light.whenActive;
      if (whenActive) glow.setVisible(false);
      this.glows.push({ furniture: f, glow, whenActive });
      this.objects.push(glow);
    }
  }

  /** Keep the light on a lamp (or window) while it is being dragged (decorate mode). */
  syncGlow(f) {
    this.extras?.follow(f);
    for (const g of this.glows) if (g.furniture === f) g.glow.setPosition(f.x + f.def.light.offset[0], f.y + f.def.light.offset[1]);
    if (f.def.light || f.def.category === 'window') this.paintShade();
  }

  /** Are the lamps in this room 'on' or 'off' (or are there none)? */
  lightState(lampOn) {
    return lightState(this.furniture, lampOn);
  }

  /** Darken the room as the time of day and its lamps ask for. */
  paintShade() {
    if (!this.light) return;
    const { phase, state } = this.light;
    const { def } = this.current;
    const shade = roomShade(def, Data.lighting, phase, state);
    this.overlay.setVisible(shade.alpha > 0);
    if (!shade.alpha) return;
    const picture = this.shade.context.createImageData(ROOM_W, ROOM_H);
    paintShade(picture.data, ROOM_W, ROOM_H, shade, lightSources(def, Data.lighting, phase, state, this.furniture), Data.lighting.steps);
    this.shade.context.putImageData(picture, 0, 0);
    this.shade.refresh();
  }

  /** Apply the look of the time of day, the weather (ADR-48) and the lamps. phase: morning | day | evening | night */
  applyLighting(phase, { lampOn = true, weather = null } = {}) {
    const L = this.current.def.lighting ?? {};
    this.light = { phase, state: this.lightState(lampOn) };
    this.paintShade();
    const beamOn = !!L.lightBeam?.phases?.includes(phase) && !weather?.overcast; // (no sunbeam on a grey day)
    this.beam?.setVisible(beamOn);
    this.motes?.setVisible(beamOn);
    if (this.motes) this.motes.emitting = beamOn;

    const skyKind = phase === 'night' ? 'night' : phase === 'evening' ? 'sunset' : 'day';
    // the view over the fence: the meadow, or a theme bought in the shop (ADR-50)
    const theme = this.current.def.outdoor && gameState.gardenTheme !== 'meadow' ? `${gameState.gardenTheme}_` : '';
    const sky = (kind) => (this.scene.textures.exists(`garden_sky_${theme}${kind}`) ? `garden_sky_${theme}${kind}` : null);
    const grey = weather?.overcast ? sky(`overcast_${skyKind}`) : null;
    this.sky?.setTexture(grey ?? (theme ? sky(skyKind) : null) ?? this.current.def.surfaces.sky[skyKind]);
    this.garden?.setPhase(phase, weather);
    const windowFrame = phase === 'night' ? 'night' : phase === 'evening' ? 'sunset' : 'day';
    const dark = phase === 'night' || phase === 'evening';
    for (const f of this.furniture) {
      if (f.def.category === 'window') f.setState(windowFrame);
      if (f.def.category === 'light') f.setState(lampOn ? 'on' : 'off');
    }
    for (const { glow, whenActive, furniture } of this.glows) {
      if (furniture.def.light.nightlight) {
        glow.setVisible(furniture.active && !lampOn);
        glow.setAlpha((dark ? 1 : 0.4) * (furniture.def.light.strength ?? 1));
      } else if (whenActive) {
        glow.setVisible(furniture.active);
        glow.setAlpha((dark ? 1 : 0.5) * (furniture.def.light.strength ?? 1));
      } else {
        const lamp = furniture.def.category === 'light'; // (an arcade or fish tank shines by itself)
        glow.setVisible(!lamp || lampOn);
        // (a bright evening sky needs less of it)
        const strength = (furniture.def.light.strength ?? 1) * (this.garden && phase !== 'night' ? 0.6 : 1);
        glow.setAlpha((dark ? 1 : lamp ? 0.5 : 0.25) * strength);
      }
    }
  }

  // ------------------------------------------------------------------ navigation helpers
  get walkable() {
    return this.current.def.walkable;
  }

  get footprints() {
    return [...this.furniture.map((f) => f.footprint).filter(Boolean), ...this.obstacles];
  }

  /** Something that is no furniture stands in the room: everybody walks around it. */
  setObstacles(rects) {
    this.obstacles = rects;
    this.refreshGrid();
  }

  isBlocked(x, y) {
    return this.footprints.some((r) => r.contains(x, y));
  }

  clampToWalkable(x, y) {
    const w = this.walkable;
    let cx = Phaser.Math.Clamp(x, w.x1, w.x2);
    let cy = Phaser.Math.Clamp(y, w.y1, w.y2);
    // push points out of furniture footprints toward the front of the room...
    for (const r of this.footprints) if (r.contains(cx, cy)) cy = Math.min(w.y2, r.bottom + 3);
    // ...or, when something else stands there, to the nearest free spot
    if (this.isBlocked(cx, cy)) {
      const cell = nearestCell(this.grid, cx, cy);
      if (cell >= 0) ({ x: cx, y: cy } = this.grid.point(cell));
    }
    return { x: Math.round(cx), y: Math.round(cy) };
  }

  randomWalkablePoint({ near, radius } = {}) {
    const w = this.walkable;
    for (let i = 0; i < 20; i++) {
      const x = near ? near.x + (Math.random() * 2 - 1) * radius : Phaser.Math.Between(w.x1, w.x2);
      const y = near ? near.y + (Math.random() * 2 - 1) * radius * 0.5 : Phaser.Math.Between(w.y1, w.y2);
      const p = this.clampToWalkable(x, y);
      if (!this.isBlocked(p.x, p.y)) return p;
    }
    return this.clampToWalkable(this.current.def.spawn[0], this.current.def.spawn[1]);
  }

  /** The path-finding grid is rebuilt whenever solid furniture appears, moves or goes away. */
  refreshGrid() {
    this.grid = createGrid(this.walkable, this.footprints.map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height })));
  }

  /** Waypoints around the furniture: a straight line if clear, else A* on the room grid (ADR-27). */
  findPath(from, to) {
    return findPath(this.grid, from, this.clampToWalkable(to.x, to.y));
  }

  furnitureWith(action) {
    return this.furniture.filter((f) => f.hasAction(action) && !f.door);
  }

  byCategory(category) {
    return this.furniture.find((f) => f.def.category === category) ?? null;
  }

  destroy() {
    for (const f of this.furniture) f.destroy();
    for (const o of this.objects) o.destroy();
    for (const p of this.prints ?? []) p.destroy();
    this.garden?.destroy();
    this.extras?.destroy();
    this.extras = null;
    this.prints = [];
    this.garden = this.sky = null;
    this.furniture = [];
    this.obstacles = [];
    this.objects = [];
    this.glows = [];
    this.ambientFx = [];
    this.beam = this.motes = this.overlay = this.light = null;
    this.current = null;
  }
}
