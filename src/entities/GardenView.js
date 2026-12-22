import Phaser from 'phaser';
import { DEPTH } from '../config/constants.js';
import { ROOM_W } from '../config/view.js';
import { gameState } from '../core/GameState.js';
import { sfx } from '../systems/sfx.js';
import { GardenVisitors } from './GardenVisitors.js';

/**
 * What lives in the garden besides furniture: crops and wet soil on the vegetable bed, buried
 * finds, butterflies by day, fireflies after dark, clouds and a few sounds. A view of
 * GameState.garden; RoomSystem creates one for every outdoor room.
 */
export class GardenView {
  constructor(scene, rooms) {
    this.scene = scene;
    this.rooms = rooms;
    this.crops = [];
    this.spots = new Map(); // spot id -> image
    this.butterflies = [];
    this.graves = this.buildGraves();
    const cfg = (this.cfg = rooms.current.def.ambient ?? {});

    this.clouds = Array.from({ length: cfg.clouds ?? 0 }, (_, i) =>
      scene.add.image(Phaser.Math.Between(40, 440), 20 + i * 22, 'cloud').setDepth(DEPTH.WALL + 0.5).setAlpha(0.85).setData('v', 2 + i * 1.5));
    for (let i = 0; i < (cfg.butterflies ?? 0); i++) this.addButterfly(i);
    this.fireflies = scene.add.particles(0, 0, 'mote', {
      x: { min: 20, max: 460 }, y: { min: 110, max: 250 }, lifespan: { min: 2600, max: 4600 },
      speedX: { min: -9, max: 9 }, speedY: { min: -7, max: 5 }, scale: { min: 1, max: 1.6 },
      alpha: { values: [0, 1, 0.2, 1, 0], interpolation: 'linear' }, tint: 0xd8ff8a,
      frequency: 4000 / (cfg.fireflies ?? 8), emitting: false, blendMode: Phaser.BlendModes.ADD,
    }).setDepth(DEPTH.GLOW + 1);
    this.timers = [
      scene.time.addEvent({ delay: 5000, loop: true, callback: () => this.refresh() }), // things grow
      scene.time.addEvent({ delay: 9000, loop: true, callback: () => this.call() }),
    ];
    this.visitors = new GardenVisitors(scene, rooms); // birds, bugs, puddles, the snowman (ADR-50)
    this.refresh();
  }

  // ------------------------------------------------------------------ graves (ADR-43)
  /**
   * A stone for every pet that died, in a row along the fence where nothing else stands, nearest
   * the middle of the garden first. Tap one to read whose it is.
   */
  buildGraves() {
    const graves = gameState.graves;
    if (!graves.length) return [];
    const y = 177, half = 10;
    const taken = this.rooms.furniture
      .filter((f) => f.layer === 'floor' && f.sprite.y > 150 && f.sprite.y - f.sprite.displayHeight < y)
      .map((f) => [f.sprite.x - f.sprite.displayWidth / 2 - half, f.sprite.x + f.sprite.displayWidth / 2 + half]);
    const free = [];
    for (let x = 30; x <= ROOM_W - 30; x += 22) if (!taken.some(([a, b]) => x > a && x < b)) free.push(x);
    free.sort((a, b) => Math.abs(a - 300) - Math.abs(b - 300));
    return graves.slice(-free.length).map((g, i) => this.scene.add.image(free[i], y, 'garden_grave').setOrigin(0.5, 1)
      .setDepth(DEPTH.WORLD + y).setData('kind', 'grave').setData('grave', g).setInteractive());
  }

  // ------------------------------------------------------------------ crops and finds
  get bed() { return this.rooms.furniture.find((f) => f.def.plots) ?? null; }

  /** World position of a plot's soil (where plants stand), or null without a bed. */
  plotPoint(i) {
    const [dx, dy] = this.bed?.def.plots[i] ?? [];
    return dx === undefined ? null : { x: this.bed.x + dx, y: this.bed.y + dy };
  }

  refresh() {
    if (this.destroyed || !gameState.garden) return;
    for (const c of this.crops) c.destroy();
    this.crops = [];
    const bed = this.bed;
    if (bed) {
      gameState.plots().forEach((v, i) => {
        if (!v) return;
        const p = this.plotPoint(i);
        const d = bed.sprite.depth;
        if (v.wet) this.crops.push(this.scene.add.image(p.x, p.y, 'garden_wet_soil').setDepth(d + 0.1));
        this.crops.push(this.scene.add.image(p.x, p.y + 4, 'garden_crops', v.def.row * 4 + v.stage).setOrigin(0.5, 1).setDepth(d + 0.2));
      });
    }
    this.refreshSpots();
  }

  /** Dig spots appear and disappear; they are stored as fractions of the walkable area. */
  refreshSpots() {
    const spots = gameState.pet ? gameState.garden.spots : [];
    for (const [id, img] of this.spots) {
      if (spots.some((s) => s.id === id)) continue;
      img.destroy();
      this.spots.delete(id);
    }
    for (const s of spots) {
      const p = this.spotPoint(s);
      let img = this.spots.get(s.id);
      if (!img) {
        img = this.scene.add.image(0, 0, 'garden_dig', 0).setDepth(DEPTH.FLOOR_DECAL + 2);
        img.setInteractive(new Phaser.Geom.Rectangle(-5, -5, 28, 24), Phaser.Geom.Rectangle.Contains);
        img.input.cursor = 'pointer';
        img.setData('kind', 'spot').setData('spot', s.id);
        this.spots.set(s.id, img);
      }
      img.setPosition(p.x, p.y - 4);
    }
  }

  spotPoint(s) {
    const w = this.rooms.walkable;
    return this.rooms.clampToWalkable(w.x1 + 12 + s.u * (w.x2 - w.x1 - 24), w.y1 + 8 + s.v * (w.y2 - w.y1 - 12));
  }

  /** An open hole for a moment after digging. */
  showHole(x, y) {
    const hole = this.scene.add.image(x, y - 4, 'garden_dig', 2).setDepth(DEPTH.FLOOR_DECAL + 2);
    this.scene.tweens.add({ targets: hole, alpha: 0, delay: 2500, duration: 600, onComplete: () => hole.destroy() });
  }

  // ------------------------------------------------------------------ butterflies
  addButterfly(i) {
    const img = this.scene.add.image(Phaser.Math.Between(60, 420), Phaser.Math.Between(120, 190), 'garden_butterfly', (i % 3) * 2).setDepth(DEPTH.EMOTE - 1);
    const b = { img, colour: i % 3, x: img.x, y: img.y, t: Math.random() * 1000, goal: null };
    this.butterflies.push(b);
    this.flyOn(b);
  }

  /** Pick somewhere else to flutter to, away from a point if one is given. */
  flyOn(b, from = null) {
    for (let i = 0; i < 6; i++) {
      b.goal = { x: Phaser.Math.Between(40, 440), y: Phaser.Math.Between(128, 226) };
      if (!from || Math.hypot(b.goal.x - from.x, b.goal.y - from.y) > 110) break;
    }
    b.rest = 0;
    b.fast = from ? 900 : 0;
  }

  get awake() { return this.day ? this.butterflies : []; }

  update(delta) {
    if (this.destroyed) return;
    this.visitors.update(delta);
    for (const c of this.clouds) {
      c.x += (c.getData('v') * delta) / 1000;
      if (c.x > ROOM_W + c.width) c.x = -c.width;
    }
    for (const b of this.awake) {
      b.t += delta;
      b.fast = Math.max(0, b.fast - delta);
      const dx = b.goal.x - b.x, dy = b.goal.y - b.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 3) {
        b.rest += delta;
        if (b.rest > 1800) this.flyOn(b);
      } else {
        const step = Math.min(dist, ((b.fast ? 90 : 22) * delta) / 1000);
        b.x += (dx / dist) * step;
        b.y += (dy / dist) * step;
      }
      const flap = dist < 3 ? 400 : 110;
      b.img.setPosition(Math.round(b.x), Math.round(b.y + Math.sin(b.t / 260) * 4))
        .setFrame(b.colour * 2 + (Math.floor(b.t / flap) % 2)).setFlipX(dx < 0);
    }
  }

  // ------------------------------------------------------------------ time of day
  setPhase(phase, weather = null) {
    const wet = !!weather?.fall; // butterflies and fireflies stay in when it rains or snows (ADR-48)
    this.day = (phase === 'day' || phase === 'morning') && !wet;
    this.dark = phase === 'night' || phase === 'evening';
    for (const b of this.butterflies) b.img.setVisible(this.day);
    for (const c of this.clouds) {
      c.setAlpha((phase === 'day' || phase === 'morning') ? 0.85 : phase === 'evening' ? 0.5 : 0.15);
      if (weather?.overcast) c.setTint(0xaab3c2); else c.clearTint();
    }
    this.fireflies.emitting = this.dark && !wet;
    this.visitors.setWeather(weather?.kind ?? 'clear');
  }

  /** A bird by day, a cricket by night. */
  call() {
    if (Math.random() < 0.55) return;
    const sound = this.cfg.sounds?.[this.dark ? 'night' : 'day'];
    if (!sound) return;
    sfx(sound);
    this.scene.behavior?.hear(Math.random() < 0.5 ? 40 : 440);
  }

  destroy() {
    this.destroyed = true;
    this.visitors.destroy();
    for (const t of this.timers) t.remove(false);
    for (const o of [...this.crops, ...this.graves, ...this.clouds, ...this.spots.values(), ...this.butterflies.map((b) => b.img), this.fireflies]) o.destroy();
    this.spots.clear();
  }
}
