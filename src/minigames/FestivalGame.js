import Phaser from 'phaser';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { weightedChoice } from '../systems/MiniGameSystem.js';
import { PixelText } from '../ui/PixelText.js';
import { NineSlice } from '../ui/NineSlice.js';
import { festivalField } from './backdrops.js';
import { AimRing } from './AimRing.js';

const NAMES = { flower_rose: 'Rose', flower_gold: 'Sunflower', flower_sky: 'Bluebell', flower_white: 'Daisy' };
const FLIGHT = 190; // ms a snowball or water balloon is in the air

/**
 * The game at a festival stall (ADR-52). One class for all five: minigames.json `field` says how the
 * targets move (grow, arc, peek, cross, rise), what they are worth, and whether the player throws
 * something or touches them. Taps and clicks, or a ring moved with the arrows and Space.
 */
export class FestivalGame {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.cfg = ctx.def.field;
    this.seconds = ctx.def.seconds;
    this.left = this.seconds * 1000;
    const { w, h, tall } = view;
    this.tall = tall;
    this.k = tall ? 1.8 : 1.5; // how big the targets are
    this.top = tall ? 48 : 34;
    this.ground = festivalField(scene, this.cfg.backdrop);
    this.weights = Object.fromEntries(Object.entries(this.cfg.targets).map(([id, t]) => [id, t.weight]));
    this.items = [];
    this.nextIn = 300;
    this.spots = this.makeSpots(w, h);
    this.pet = ctx.makePet(w / 2, this.ground).setDepth(40);
    if (this.cfg.wanted) this.makeSign(w);
    this.aim = new AimRing(scene, { top: this.top, bottom: this.ground - 10, speed: tall ? 170 : 210, onFire: (x, y) => this.act(x, y) });
    scene.input.on('pointerdown', this.onPointer, this);
    this.status();
  }

  status() { this.ctx.setStatus(`${Math.ceil(Math.max(0, this.left) / 1000)}s`); }

  /** Fixed places: flowers in the bed, pumpkins to hide behind. */
  makeSpots(w, h) {
    const { motion, cover } = this.cfg;
    if (motion === 'grow') {
      const cols = this.tall ? 4 : 8, rows = this.tall ? 5 : 3;
      const y0 = this.tall ? h * 0.3 + 42 : 122, y1 = this.ground - (this.tall ? 84 : 40);
      return Array.from({ length: cols * rows }, (_, i) => ({
        x: 34 + (i % cols) * ((w - 68) / (cols - 1)) + (Math.floor(i / cols) % 2 ? 6 : -6), y: y0 + Math.floor(i / cols) * ((y1 - y0) / (rows - 1)), free: true,
      }));
    }
    if (motion === 'peek') {
      const cols = this.tall ? 3 : 5, rows = this.tall ? 4 : 3;
      const y0 = h * 0.42 + (this.tall ? 54 : 44), y1 = this.ground - (this.tall ? 88 : 40);
      return Array.from({ length: cols * rows }, (_, i) => {
        const row = Math.floor(i / cols);
        const x = (w / cols) * ((i % cols) + 0.5) + (row % 2 ? 10 : -10), y = y0 + row * ((y1 - y0) / (rows - 1));
        this.scene.add.image(x, y, 'festival_targets', frameIndex('festival_targets', cover)).setScale(this.k * 1.1).setOrigin(0.5, 1).setDepth(6 + row * 3);
        return { x, y, depth: 5 + row * 3, free: true };
      });
    }
    return [];
  }

  makeSign(w) {
    this.sign = this.scene.add.container(0, 0).setDepth(50);
    const W = 116, x = Math.round((w - W) / 2), y = this.tall ? 44 : 30;
    this.sign.add(new NineSlice(this.scene, x, y, W, 34, 'panels', 0));
    this.signPic = this.scene.add.image(x + 20, y + 16, 'festival_targets', 0);
    this.signText = new PixelText(this.scene, x + 36, y + 12, '', { ink: true });
    this.sign.add([this.signPic, this.signText]);
    this.changeSign();
  }

  changeSign() {
    const other = Object.keys(this.cfg.targets).filter((id) => id !== this.wanted);
    this.wanted = Phaser.Utils.Array.GetRandom(other);
    this.signPic.setFrame(frameIndex('festival_targets', this.wanted));
    this.signText.setText(`Pick: ${NAMES[this.wanted]}`);
    this.wantedFor = this.cfg.wanted;
    this.scene.tweens.add({ targets: this.signPic, scale: { from: 1.6, to: 1 }, duration: 260 });
  }

  start() { this.running = true; }

  stop() {
    this.running = false;
    this.pet.anim('idle');
  }

  // ------------------------------------------------------------------ targets
  spawn() {
    const { cfg, scene, k } = this;
    const t = 1 - this.left / (this.seconds * 1000);
    let id = weightedChoice(this.weights);
    if (this.wanted && Math.random() < 0.3) id = this.wanted; // (there is always something to pick)
    const def = cfg.targets[id];
    const img = scene.add.image(0, 0, 'festival_targets', frameIndex('festival_targets', id)).setScale(k);
    const o = { id, def, img, hits: def.hits ?? 1, t: 0 };
    const quick = (def.quick ?? 1) * (1 + t * 0.35);
    const { w } = view;
    if (cfg.motion === 'grow' || cfg.motion === 'peek') {
      const free = this.spots.filter((s) => s.free);
      if (!free.length) return void img.destroy();
      o.spot = Phaser.Utils.Array.GetRandom(free);
      o.spot.free = false;
      o.stay = Phaser.Math.Between(...cfg.stay) * (def.quick ?? 1) * (1 - t * 0.25);
      img.setOrigin(0.5, 1).setPosition(o.spot.x, o.spot.y).setDepth(o.spot.depth ?? 10 + Math.round(o.spot.y / 20));
      if (cfg.motion === 'grow') img.setScale(0.1);
      else img.y = o.spot.y - 4;
    } else if (cfg.motion === 'arc') {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const high = (this.ground - this.top) * Phaser.Math.FloatBetween(0.6, 0.85);
      const g = this.tall ? 210 : 190; // slow, like a floating toy
      const vy = -Math.sqrt(2 * g * high);
      const x = dir > 0 ? Phaser.Math.Between(10, w * 0.4) : Phaser.Math.Between(w * 0.6, w - 10);
      Object.assign(o, { g, vy, vx: dir * Phaser.Math.Between(20, this.tall ? 60 : 120) * quick });
      img.setPosition(x, this.ground + 10).setDepth(12);
    } else if (cfg.motion === 'cross') {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const lane = Phaser.Math.Between(0, 2);
      const y0 = view.h * 0.3 + 34, y1 = this.ground - (this.tall ? 100 : 56);
      o.vx = dir * Phaser.Math.Between(70, 105) * quick * (this.tall ? 0.8 : 1);
      img.setPosition(dir > 0 ? -24 : w + 24, y0 + lane * ((y1 - y0) / 2)).setFlipX(dir < 0).setDepth(10 + lane);
    } else {
      o.vy = -Phaser.Math.Between(34, 52) * quick * (this.tall ? 1.5 : 1);
      o.x0 = Phaser.Math.Between(26, w - 26);
      o.t = Math.random() * 6;
      img.setPosition(o.x0, this.ground + 24).setDepth(12);
    }
    this.items.push(o);
  }

  move(o, dt) {
    const s = dt / 1000;
    o.t += s;
    const { motion } = this.cfg;
    if (motion === 'grow') {
      const ms = o.t * 1000;
      const up = Math.min(1, ms / 260), wilt = Phaser.Math.Clamp((ms - o.stay) / 300, 0, 1);
      o.img.setScale(this.k * Math.max(0.1, up * (1 - wilt)));
      if (wilt >= 1) this.remove(o);
    } else if (motion === 'peek') {
      const ms = o.t * 1000;
      const p = Math.min(1, ms / 180) - Phaser.Math.Clamp((ms - o.stay) / 200, 0, 1);
      o.img.y = o.spot.y - 4 - 17 * this.k * p;
      o.out = p > 0.35;
      if (ms > o.stay + 200) this.remove(o);
    } else if (motion === 'arc') {
      o.vy += o.g * s;
      o.img.x += o.vx * s;
      o.img.y += o.vy * s;
      o.img.angle += o.def.points > 0 && o.id === 'beach_ball' ? o.vx * s : 0;
      if (o.vy > 0 && o.img.y > this.ground + 24) this.remove(o);
    } else if (motion === 'cross') {
      o.img.x += o.vx * s;
      o.img.y += Math.sin(o.t * 9) * 0.25;
      if (o.img.x < -40 || o.img.x > view.w + 40) this.remove(o);
    } else {
      o.img.y += o.vy * s;
      o.img.x = o.x0 + Math.sin(o.t * 1.8) * 9;
      if (o.img.y < this.top - 6) this.remove(o);
    }
  }

  remove(o) {
    if (o.spot) o.spot.free = true;
    Phaser.Utils.Array.Remove(this.items, o);
    o.img.destroy();
  }

  update(dt) {
    if (!this.running) return;
    this.left -= dt;
    if (Math.floor(this.left / 1000) !== Math.floor((this.left + dt) / 1000)) this.status();
    if (this.left <= 0) return this.ctx.finish();
    this.nextIn -= dt;
    if (this.nextIn <= 0) {
      this.spawn();
      const t = 1 - this.left / (this.seconds * 1000);
      this.nextIn = Phaser.Math.Between(...this.cfg.every) * (1 - t * 0.3);
    }
    if (this.wanted) {
      this.wantedFor -= dt;
      if (this.wantedFor <= 0) this.changeSign();
    }
    for (const o of [...this.items]) this.move(o, dt);
    this.aim.update(dt);
  }

  // ------------------------------------------------------------------ the player
  onPointer(p) {
    if (p.worldY > (this.tall ? 40 : 28)) this.act(p.worldX, p.worldY);
  }

  act(x, y) {
    if (!this.running) return;
    if (!this.cfg.throws) return this.strike(x, y);
    // throw something there: it lands a moment later
    this.pet.face(x < this.pet.x ? -1 : 1);
    const ball = this.scene.add.image(this.pet.x, this.pet.y - this.pet.height * 0.7, 'festival_targets', frameIndex('festival_targets', this.cfg.throws)).setScale(this.k).setDepth(45);
    this.ctx.sfx('jump', { volume: 0.3, rate: 1.6 });
    this.scene.tweens.add({
      targets: ball, x, y, scale: this.k * 0.6, angle: 180, duration: FLIGHT,
      onComplete: () => { ball.destroy(); if (this.running) this.strike(x, y); },
    });
  }

  strike(x, y) {
    const reach = 14 * this.k;
    const middle = (o) => o.img.y - (o.img.originY - 0.5) * o.img.displayHeight;
    const near = this.items
      .filter((o) => (o.out ?? true) && Math.hypot(o.img.x - x, middle(o) - y) < reach)
      .sort((a, b) => Math.hypot(a.img.x - x, middle(a) - y) - Math.hypot(b.img.x - x, middle(b) - y))[0];
    if (this.cfg.hit) this.poof(x, y, near ? 1 : 0.6);
    if (!near) return void this.ctx.sfx('miss', { volume: 0.25 });
    near.hits -= 1;
    if (near.hits > 0) {
      this.ctx.sfx('pop', { volume: 0.6 });
      this.scene.tweens.add({ targets: near.img, scale: this.k * 1.2, duration: 70, yoyo: true });
      return;
    }
    const n = this.wanted && near.id !== this.wanted ? near.def.wrong : near.def.points;
    this.ctx.addPoints(n, near.img.x, middle(near) - 12);
    this.ctx.sfx(n < 0 ? 'hurt' : n >= 4 ? 'golden' : 'catch', { volume: 0.8 });
    this.pet.anim(n < 0 ? 'sad' : 'happy', false);
    this.idleSoon?.remove(false);
    this.idleSoon = this.scene.time.delayedCall(420, () => this.running && this.pet.anim('idle'));
    if (n < 0) this.scene.cameras.main.shake(100, 0.003);
    this.remove(near);
  }

  poof(x, y, size) {
    const f = this.scene.add.image(x, y, 'festival_targets', frameIndex('festival_targets', this.cfg.hit)).setScale(this.k * 0.5 * size).setDepth(46);
    this.scene.tweens.add({ targets: f, scale: this.k * size, alpha: 0, duration: 260, onComplete: () => f.destroy() });
  }

  destroy() {
    this.scene.input.off('pointerdown', this.onPointer, this);
    this.aim.destroy();
  }
}
