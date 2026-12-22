import Phaser from 'phaser';
import { aOrAn, capitalise as cap } from '../core/words.js';
import { DEPTH, EVENTS } from '../config/constants.js';
import { ROOM_W } from '../config/view.js';
import { gameState } from '../core/GameState.js';
import { pickBird, pickBug } from '../systems/RoomActivities.js';
import { sfx } from '../systems/sfx.js';

const PERCH_Y = -42; // the feeder's tray, from its foot
const PUDDLE = { x: 262, y: 238 };
const SNOWMAN = { x: 312, y: 232 };
const GROUND_BUGS = new Set(['ladybug', 'beetle', 'snail', 'cricket']);

const between = ([a, b]) => Phaser.Math.Between(a * 1000, b * 1000);

/**
 * Who drops by the garden (ADR-50): birds at a full feeder, bugs to catch (tap one and the pet
 * pounces), a puddle when it rains and the snowman the pet built. Part of the GardenView.
 */
export class GardenVisitors {
  constructor(scene, rooms) {
    this.scene = scene;
    this.rooms = rooms;
    this.birds = [];
    this.bugs = [];
    this.cfg = gameState.acts;
    this.timers = [];
    if (this.cfg.birds) this.loop(() => between(this.cfg.birds.visitEvery), () => this.callBird());
    if (this.cfg.bugs) this.loop(() => between(this.cfg.bugs.every), () => this.spawnBug());
  }

  loop(delay, fn) {
    const t = this.scene.time.delayedCall(delay(), () => {
      Phaser.Utils.Array.Remove(this.timers, t);
      if (this.destroyed) return;
      fn();
      this.loop(delay, fn);
    });
    this.timers.push(t);
  }

  get feeder() { return this.rooms.furniture.find((f) => f.hasAction('feedbirds')) ?? null; }
  get phase() { return this.scene.phase ?? 'day'; }
  get weather() { return gameState.weather?.kind ?? 'clear'; }

  // ------------------------------------------------------------------ birds
  /** A bird flies in to the feeder if it is full (and there is room on the tray). */
  callBird() {
    const f = this.feeder;
    if (!f || !gameState.feederFull() || this.birds.length >= this.cfg.birds.max) return;
    const id = pickBird(this.cfg.birds, { season: gameState.season, phase: this.phase });
    if (!id) return;
    const row = Object.keys(this.cfg.birds.species).indexOf(id);
    const side = this.birds.some((b) => b.side < 0) ? 1 : -1;
    const perch = { x: f.x + side * 8, y: f.y + PERCH_Y };
    const from = { x: side < 0 ? -10 : ROOM_W + 10, y: Phaser.Math.Between(40, 90) };
    const img = this.scene.add.image(from.x, from.y, 'birds', row * 2).setOrigin(0.5, 1).setDepth(f.sprite.depth + 0.2).setFlipX(side > 0);
    const bird = { id, img, row, side, t: 0 };
    this.birds.push(bird);
    bird.flap = this.scene.time.addEvent({ delay: 120, loop: true, callback: () => img.setFrame(row * 2 + ((++bird.t) % 2)) });
    this.scene.tweens.add({
      targets: img, x: perch.x, y: perch.y, duration: 1600, ease: 'Sine.Out',
      onComplete: () => this.landed(bird),
    });
  }

  landed(bird) {
    if (this.destroyed) return;
    bird.flap.remove(false);
    bird.img.setFlipX(bird.side < 0);
    sfx('tweet', { volume: 0.7 });
    // pecking: the head goes down now and then
    bird.peck = this.scene.time.addEvent({ delay: 450, loop: true, callback: () => bird.img.setFrame(bird.row * 2 + (Math.random() < 0.4 ? 1 : 0)) });
    const first = gameState.seeBird(bird.id);
    const label = this.cfg.birds.species[bird.id].label;
    if (first) gameState.events.emit(EVENTS.TOAST, `${cap(aOrAn(label))} came to the feeder! New in the bird book.`, 3200);
    this.scene.behavior?.hear(bird.img.x);
    this.scene.time.delayedCall(between(this.cfg.birds.stay), () => this.flyOff(bird));
  }

  flyOff(bird) {
    if (this.destroyed || !bird.img.active) return;
    bird.peck?.remove(false);
    bird.img.setFlipX(bird.side > 0 ? false : true);
    bird.flap = this.scene.time.addEvent({ delay: 110, loop: true, callback: () => bird.img.setFrame(bird.row * 2 + ((++bird.t) % 2)) });
    this.scene.tweens.add({
      targets: bird.img, x: bird.side < 0 ? ROOM_W + 20 : -20, y: 30, duration: 1800, ease: 'Sine.In',
      onComplete: () => this.removeBird(bird),
    });
  }

  removeBird(bird) {
    bird.flap?.remove(false);
    bird.peck?.remove(false);
    bird.img.destroy();
    Phaser.Utils.Array.Remove(this.birds, bird);
  }

  // ------------------------------------------------------------------ bugs
  /** Maybe a bug turns up (`force`: one that can be about now, whatever the dice say). */
  spawnBug(force = false) {
    if (this.bugs.length >= 2 || (!force && Math.random() < 0.35)) return;
    const id = pickBug(this.cfg.bugs, { season: gameState.season, phase: this.phase, weather: this.weather });
    if (!id) return;
    const row = Object.keys(this.cfg.bugs.species).indexOf(id);
    const ground = GROUND_BUGS.has(id);
    const w = this.rooms.walkable;
    const x = Phaser.Math.Between(w.x1 + 30, w.x2 - 30);
    const y = ground ? Phaser.Math.Between(w.y1 + 20, w.y2 - 6) : Phaser.Math.Between(130, 200);
    const img = this.scene.add.image(x, y, 'bugs', row * 2).setDepth(ground ? DEPTH.WORLD + y : DEPTH.EMOTE - 2).setAlpha(0);
    img.setInteractive(new Phaser.Geom.Rectangle(-6, -6, 24, 24), Phaser.Geom.Rectangle.Contains);
    img.input.cursor = 'pointer';
    const bug = { id, img, row, ground, alive: true, t: Math.random() * 1000, home: { x, y }, goal: { x, y } };
    img.setData('kind', 'bug').setData('bug', bug);
    Object.defineProperty(bug, 'x', { get: () => img.x });
    Object.defineProperty(bug, 'y', { get: () => img.y });
    this.bugs.push(bug);
    this.scene.tweens.add({ targets: img, alpha: 1, duration: 400 });
    bug.leave = this.scene.time.delayedCall(between(this.cfg.bugs.stay), () => this.release(bug, false, true));
    return bug;
  }

  nearestBug(from) {
    const alive = this.bugs.filter((b) => b.alive);
    if (!alive.length) return null;
    return alive.reduce((a, b) => (Math.hypot(a.x - from.x, a.y - from.y) <= Math.hypot(b.x - from.x, b.y - from.y) ? a : b));
  }

  /** The bug goes: let go after being caught (up and away), or escaping. */
  release(bug, caught, quietly = false) {
    if (!bug.alive) return;
    bug.alive = false;
    bug.leave?.remove(false);
    bug.img.disableInteractive();
    const dy = caught || !bug.ground ? -70 : 0;
    const dx = quietly ? 0 : Phaser.Math.Between(-60, 60);
    this.scene.tweens.add({
      targets: bug.img, x: bug.img.x + dx, y: bug.img.y + dy, alpha: 0, duration: quietly ? 600 : 900,
      onComplete: () => { bug.img.destroy(); Phaser.Utils.Array.Remove(this.bugs, bug); },
    });
  }

  update(delta) {
    for (const bug of this.bugs) {
      if (!bug.alive) continue;
      bug.t += delta;
      const fps = bug.ground ? (bug.id === 'snail' ? 2 : 5) : 9;
      bug.img.setFrame(bug.row * 2 + (Math.floor((bug.t / 1000) * fps) % 2));
      if (bug.stalked) continue; // (it doesn't notice the pet creeping up)
      const dx = bug.goal.x - bug.img.x, dy = bug.goal.y - bug.img.y;
      const d = Math.hypot(dx, dy);
      if (d < 2) {
        const r = bug.ground ? 30 : 50;
        const w = this.rooms.walkable;
        bug.goal = { x: Phaser.Math.Clamp(bug.home.x + Phaser.Math.Between(-r, r), w.x1, w.x2), y: bug.ground ? Phaser.Math.Clamp(bug.home.y + Phaser.Math.Between(-10, 10), w.y1 + 6, w.y2) : Phaser.Math.Between(120, 205) };
        continue;
      }
      const speed = bug.ground ? (bug.id === 'snail' ? 3 : 12) : 26;
      const step = Math.min(d, (speed * delta) / 1000);
      bug.img.x += (dx / d) * step;
      bug.img.y += (dy / d) * step + (bug.ground ? 0 : Math.sin(bug.t / 200) * 0.3);
      bug.img.setFlipX(dx < 0);
      if (bug.ground) bug.img.setDepth(DEPTH.WORLD + bug.img.y);
    }
  }

  // ------------------------------------------------------------------ weather: puddle, snowman
  /** The puddle while it rains; the snowman while the snow lasts. */
  setWeather(kind) {
    if (kind === 'rain' && !this.puddle) {
      this.puddle = this.scene.add.image(PUDDLE.x, PUDDLE.y, 'puddle').setDepth(DEPTH.FLOOR_DECAL + 1).setAlpha(0);
      this.scene.tweens.add({ targets: this.puddle, alpha: 0.9, duration: 1200 });
      this.ripple = this.scene.time.addEvent({ delay: 700, loop: true, callback: () => this.drip() });
    } else if (kind !== 'rain' && this.puddle) {
      this.ripple?.remove(false);
      const p = this.puddle;
      this.puddle = null;
      this.scene.tweens.add({ targets: p, alpha: 0, duration: 2000, onComplete: () => p.destroy() });
    }
    const state = gameState.roomState(this.rooms.current.id);
    if (kind !== 'snow' && state.snowman !== undefined) delete state.snowman; // it melted
    this.showSnowman(kind === 'snow' ? state.snowman : undefined);
  }

  drip() {
    if (!this.puddle) return;
    const x = this.puddle.x + Phaser.Math.Between(-16, 16), y = this.puddle.y + Phaser.Math.Between(-2, 2);
    const ring = this.scene.add.ellipse(x, y, 4, 1.5).setStrokeStyle(1, 0xd6f1f8, 0.8).setDepth(DEPTH.FLOOR_DECAL + 2);
    this.scene.tweens.add({ targets: ring, scaleX: 3, scaleY: 3, alpha: 0, duration: 600, onComplete: () => ring.destroy() });
  }

  snowmanSpot() { return SNOWMAN; }

  /** Build the snowman up to `stage` (0 base, 1 body, 2 head and carrot). */
  setSnowman(stage) {
    gameState.roomState(this.rooms.current.id).snowman = stage;
    this.showSnowman(stage);
  }

  showSnowman(stage) {
    if (stage === undefined) {
      this.snowman?.destroy();
      this.snowman = null;
      return;
    }
    if (!this.snowman) this.snowman = this.scene.add.image(SNOWMAN.x, SNOWMAN.y, 'snowman', 0).setOrigin(0.5, 1).setDepth(DEPTH.WORLD + SNOWMAN.y);
    this.snowman.setFrame(stage);
  }

  destroy() {
    this.destroyed = true;
    for (const t of this.timers) t.remove(false);
    this.ripple?.remove(false);
    for (const b of [...this.birds]) this.removeBird(b);
    for (const b of this.bugs) { b.leave?.remove(false); b.img.destroy(); }
    this.puddle?.destroy();
    this.snowman?.destroy();
  }
}
