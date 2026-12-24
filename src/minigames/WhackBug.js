import Phaser from 'phaser';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';

const COLS = 3, ROWS = 3;
// points, how often, and how long it looks out (times the usual)
const KINDS = {
  bug_green: { points: 1, weight: 6, stay: 1 },
  bug_red: { points: 2, weight: 2.5, stay: 0.75 },
  bug_gold: { points: 4, weight: 0.8, stay: 0.6 },
  bee_friend: { points: -3, weight: 2.4, stay: 1.1 },
};
const KEYS = { 1: 6, 2: 7, 3: 8, 4: 3, 5: 4, 6: 5, 7: 0, 8: 1, 9: 2 }; // like the number pad

/**
 * Whack-a-Bug (ADR-52): bugs look out of nine holes in the vegetable garden. Bop them before they
 * duck; the bees are friends. Tap or click, the number keys (as on a number pad), or arrows + Space.
 */
export class WhackBug {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.seconds = ctx.def.seconds;
    this.left = this.seconds * 1000;
    this.streak = 0;
    const { w, h, tall } = view;
    this.k = tall ? 2.6 : 2; // how big everything is
    if (tall) scene.add.image(0, h, 'minigame_meadow_tall').setOrigin(0, 1).setDepth(0);
    else scene.add.image(0, 0, 'minigame_meadow').setOrigin(0).setDepth(0);
    const [gx, gy, x0, y0] = tall ? [82, 96, w / 2 - 82, h * 0.34] : [104, 58, 122, 112];
    const g = scene.add.graphics().setDepth(1);
    const bed = { x: x0 - gx / 2 - 6, y: y0 - gy * 0.62, w: gx * COLS + 12, h: gy * ROWS + 14 };
    g.fillStyle(0x6b4636).fillRoundedRect(bed.x - 3, bed.y - 3, bed.w + 6, bed.h + 6, 8);
    g.fillStyle(0xa87350).fillRoundedRect(bed.x, bed.y, bed.w, bed.h, 6);
    g.fillStyle(0x98654a);
    for (let y = bed.y + 10; y < bed.y + bed.h - 4; y += 12) g.fillRect(bed.x + 6, y, bed.w - 12, 2);
    this.holes = Array.from({ length: COLS * ROWS }, (_, i) => {
      const x = Math.round(x0 + (i % COLS) * gx), y = Math.round(y0 + Math.floor(i / COLS) * gy);
      const d = 5 + Math.floor(i / COLS) * 5;
      scene.add.image(x, y, 'bug_hole', 0).setScale(this.k).setDepth(d);
      scene.add.image(x, y, 'bug_hole', 1).setScale(this.k).setDepth(d + 2);
      const bug = scene.add.image(x, y, 'event_props', 0).setOrigin(0.5, 0).setScale(this.k).setDepth(d + 1).setVisible(false);
      const hole = { i, x, y, bug, up: 0, state: 'empty' };
      const zone = scene.add.zone(x, y - 12, gx - 4, gy - 2).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => { this.moveCursor(i); this.whack(hole); });
      return hole;
    });
    this.pet = ctx.makePet(tall ? w / 2 : 440, tall ? h - 34 : 236);
    this.pet.face(-1);
    this.cursor = scene.add.ellipse(0, 0, 40 * this.k * 0.5 + 24, 18 * this.k * 0.6 + 10).setStrokeStyle(2, 0xffd23f).setDepth(30).setVisible(false);
    this.index = 4;
    this.nextIn = 400;
    this.onKey = (e) => {
      if (KEYS[e.key] !== undefined) {
        this.moveCursor(KEYS[e.key]);
        return this.whack(this.holes[this.index]);
      }
      const x = this.index % COLS, y = Math.floor(this.index / COLS);
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] }[e.key];
      if (step) this.moveCursor(Phaser.Math.Clamp(y + step[1], 0, ROWS - 1) * COLS + Phaser.Math.Clamp(x + step[0], 0, COLS - 1));
      else if (e.key === ' ' || e.key === 'Enter') { this.moveCursor(this.index); this.whack(this.holes[this.index]); }
    };
    scene.input.keyboard.on('keydown', this.onKey);
    this.status();
  }

  start() { this.running = true; }

  stop() {
    this.running = false;
    this.pet.anim('idle');
  }

  status() {
    this.ctx.setStatus(`${this.streak > 2 ? `Streak ${this.streak}   ` : ''}${Math.ceil(Math.max(0, this.left) / 1000)}s`);
  }

  moveCursor(i) {
    this.index = i;
    this.cursor.setPosition(this.holes[i].x, this.holes[i].y).setVisible(true);
  }

  popUp() {
    const free = this.holes.filter((h) => h.state === 'empty');
    if (!free.length) return;
    const hole = Phaser.Utils.Array.GetRandom(free);
    const t = 1 - this.left / (this.seconds * 1000);
    let r = Math.random() * Object.values(KINDS).reduce((n, k) => n + k.weight, 0);
    const kind = Object.keys(KINDS).find((k) => (r -= KINDS[k].weight) < 0) ?? 'bug_green';
    hole.kind = kind;
    hole.state = 'rise';
    hole.stay = ((1250 - t * 450) * KINDS[kind].stay) / this.ctx.def.pace;
    hole.bug.setFrame(frameIndex('event_props', kind)).setVisible(true).clearTint().setAngle(0);
    this.ctx.sfx('pop', { volume: 0.25, rate: 1.2 });
  }

  update(dt) {
    if (!this.running) return;
    this.left -= dt;
    this.status();
    if (this.left <= 0) return this.ctx.finish();
    const t = 1 - this.left / (this.seconds * 1000);
    this.nextIn -= dt;
    if (this.nextIn <= 0) {
      this.popUp();
      this.nextIn = (Phaser.Math.Between(560, 860) - t * 250) / this.ctx.def.pace;
    }
    for (const h of this.holes) {
      if (h.state === 'empty') continue;
      if (h.state === 'rise') {
        h.up = Math.min(1, h.up + dt / 130);
        if (h.up >= 1) h.state = 'out';
      } else if (h.state === 'out') {
        h.stay -= dt;
        if (h.stay <= 0) {
          h.state = 'duck';
          if (KINDS[h.kind].points > 0) this.streak = 0;
        }
      } else {
        h.up = Math.max(0, h.up - dt / (h.state === 'hit' ? 260 : 150));
        if (h.up <= 0) { h.state = 'empty'; h.bug.setVisible(false); }
      }
      this.place(h);
    }
  }

  /** Only what is above the hole shows. */
  place(h) {
    const rows = Math.round(16 * h.up);
    h.bug.setCrop(0, 0, 16, rows);
    h.bug.y = h.y + 2 - rows * this.k;
  }

  whack(h) {
    if (!this.running) return;
    const swing = this.scene.add.image(h.x + 14 * this.k * 0.6, h.y - 18 * this.k * 0.6, 'event_props', frameIndex('event_props', 'mallet')).setScale(this.k).setDepth(32).setAngle(30);
    this.scene.tweens.add({ targets: swing, angle: -50, x: h.x + 4, y: h.y - 10 * this.k * 0.6, duration: 90, yoyo: true, onComplete: () => swing.destroy() });
    if ((h.state !== 'rise' && h.state !== 'out') || h.up < 0.3) return void this.ctx.sfx('miss', { volume: 0.3 });
    const def = KINDS[h.kind];
    h.state = 'hit';
    if (def.points < 0) {
      this.streak = 0;
      this.ctx.sfx('hurt');
      this.ctx.addPoints(def.points, h.x, h.y - 20 * this.k * 0.6);
      this.pet.anim('sad', false);
      this.scene.cameras.main.shake(120, 0.004);
    } else {
      this.streak += 1;
      const bonus = this.streak % 6 === 0 ? 2 : 0;
      this.ctx.sfx(h.kind === 'bug_gold' ? 'golden' : bonus ? 'sparkle' : 'bonk');
      this.ctx.addPoints(def.points + bonus, h.x, h.y - 20 * this.k * 0.6);
      const stars = this.scene.add.image(h.x, h.y - 16 * this.k * 0.9, 'event_props', frameIndex('event_props', 'dizzy')).setScale(this.k * 0.8).setDepth(31);
      this.scene.tweens.add({ targets: stars, alpha: 0, y: stars.y - 10, duration: 500, onComplete: () => stars.destroy() });
      this.pet.anim('happy', false);
    }
    this.scene.time.delayedCall(350, () => this.running && this.pet.anim('idle'));
  }

  destroy() {
    this.scene.input.keyboard.off('keydown', this.onKey);
  }
}
