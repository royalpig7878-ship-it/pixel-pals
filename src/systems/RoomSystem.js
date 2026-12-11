import Phaser from 'phaser';
import { DEPTH, GAME_WIDTH, GAME_HEIGHT } from '../config/constants.js';
import { Furniture } from '../entities/Furniture.js';
import { registerStripAnimation, registerFrameAnimation } from './AnimationSystem.js';
import { frameIndex } from '../data/index.js';

/**
 * Builds a room from src/data/rooms.json: tiled surfaces (so wallpaper and flooring can be
 * swapped later), furniture, lighting and ambience. Rooms are built inside the single
 * HomeScene and torn down on transition; the pet is NOT part of a room and survives
 * every rebuild.
 */
export class RoomSystem {
  constructor(scene, content) {
    this.scene = scene;
    this.rooms = content.rooms;
    this.furnitureDefs = content.furniture;
    this.objects = [];
    this.furniture = [];
    this.current = null;
  }

  build(roomId, roomState) {
    this.destroy();
    const def = this.rooms[roomId];
    if (!def) throw new Error(`Unknown room '${roomId}'`);
    this.current = { id: roomId, def, state: roomState };
    const s = def.surfaces;
    const add = (o) => (this.objects.push(o), o);
    const strip = (tex, top, height, depth) =>
      add(this.scene.add.tileSprite(0, top, GAME_WIDTH, height, tex).setOrigin(0, 0).setDepth(depth));

    strip(s.wallpaper.texture, s.wallpaper.top, s.wallpaper.bottom - s.wallpaper.top, DEPTH.WALL);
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

    this.buildLighting(def);
    this.buildAmbience(def);
    return this.current;
  }

  /** Room-specific atmosphere: steam over the stove, steam from a running bath... */
  buildAmbience(def) {
    const steam = def.ambient?.steam;
    this.steam = null;
    if (!steam) return;
    const anchor = steam.furniture ? this.byUid(steam.furniture) : null;
    const x = anchor ? anchor.x : steam.x;
    const y = anchor ? anchor.y - anchor.sprite.height + 10 : steam.y;
    const spread = anchor ? anchor.sprite.width / 2 - 8 : 6;
    this.steam = this.scene.add.particles(0, 0, 'fx', {
      frame: frameIndex('fx', 'steam'),
      x: { min: x - spread, max: x + spread },
      y,
      lifespan: { min: 1600, max: 2400 },
      speedX: { min: -4, max: 4 },
      speedY: { min: -14, max: -8 },
      scale: { start: 0.8, end: 1.6 },
      alpha: { start: anchor ? 0.8 : 0.6, end: 0 },
      frequency: anchor ? 160 : 520,
      emitting: !steam.whileActive,
    }).setDepth(DEPTH.LIGHT_BEAM + 2);
    this.steamAnchor = steam.whileActive ? anchor : null;
    this.objects.push(this.steam);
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
    if (this.steamAnchor === f) this.steam.emitting = active;
  }

  buildLighting(def) {
    const L = def.lighting ?? {};
    this.overlay = this.scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0).setOrigin(0, 0).setDepth(DEPTH.LIGHTING);
    this.objects.push(this.overlay);
    if (L.lightBeam) {
      this.beam = this.scene.add.image(L.lightBeam.x, L.lightBeam.y, 'light_beam').setOrigin(0, 0).setDepth(DEPTH.LIGHT_BEAM);
      this.objects.push(this.beam);
      if (def.ambient?.dustMotes) {
        const b = L.lightBeam;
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

  /** Apply the time-of-day look. phase: morning | day | evening | night */
  applyLighting(phase, { lampOn = true } = {}) {
    const L = this.current.def.lighting ?? {};
    const o = L.overlay?.[phase] ?? { color: '#000000', alpha: 0 };
    this.overlay.setFillStyle(Phaser.Display.Color.HexStringToColor(o.color).color, o.alpha);
    const beamOn = !!L.lightBeam?.phases?.includes(phase);
    this.beam?.setVisible(beamOn);
    this.motes?.setVisible(beamOn);
    if (this.motes) this.motes.emitting = beamOn;

    const windowFrame = phase === 'night' ? 'night' : phase === 'evening' ? 'sunset' : 'day';
    const dark = phase === 'night' || phase === 'evening';
    for (const f of this.furniture) {
      if (f.def.category === 'window') f.setState(windowFrame);
      if (f.def.category === 'light') f.setState(lampOn ? 'on' : 'off');
    }
    for (const { glow, whenActive, furniture } of this.glows) {
      if (whenActive) {
        glow.setVisible(furniture.active);
        glow.setAlpha(dark ? 1 : 0.5);
      } else {
        glow.setVisible(lampOn);
        glow.setAlpha(dark ? 1 : 0.25);
      }
    }
  }

  // ------------------------------------------------------------------ navigation helpers
  get walkable() {
    return this.current.def.walkable;
  }

  get footprints() {
    return this.furniture.map((f) => f.footprint).filter(Boolean);
  }

  isBlocked(x, y) {
    return this.footprints.some((r) => r.contains(x, y));
  }

  clampToWalkable(x, y) {
    const w = this.walkable;
    let cx = Phaser.Math.Clamp(x, w.x1, w.x2);
    let cy = Phaser.Math.Clamp(y, w.y1, w.y2);
    // push points out of furniture footprints toward the front of the room
    for (const r of this.footprints) if (r.contains(cx, cy)) cy = Math.min(w.y2, r.bottom + 3);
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

  /**
   * Straight line if clear; otherwise detour in front of the blocking furniture.
   * (Good enough for single-row furniture against the back wall; a grid/A* planner
   * is planned for Phase 7 when players can place furniture freely.)
   */
  findPath(from, to) {
    const dest = this.clampToWalkable(to.x, to.y);
    const line = new Phaser.Geom.Line(from.x, from.y, dest.x, dest.y);
    const blockers = this.footprints.filter((r) => Phaser.Geom.Intersects.LineToRectangle(line, r));
    if (!blockers.length) return [dest];
    const frontY = Math.min(this.walkable.y2, Math.max(...blockers.map((r) => r.bottom)) + 4);
    const path = [];
    if (from.y < frontY) path.push({ x: from.x, y: frontY });
    path.push({ x: dest.x, y: Math.max(dest.y, frontY) });
    if (dest.y < frontY) path.push(dest);
    return path;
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
    this.furniture = [];
    this.objects = [];
    this.glows = [];
    this.beam = this.motes = this.overlay = this.steam = this.steamAnchor = null;
    this.current = null;
  }
}
