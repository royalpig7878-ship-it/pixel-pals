import Phaser from 'phaser';
import { COLORS } from '../config/constants.js';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { memoryBoard, memoryScore } from '../systems/MiniGameSystem.js';

const COLS = 4; // (as many rows as the pairs need)
const CW = 30, CH = 36, GAP = 8; // a card at its own size (upright: twice that)
// food icons used as card pictures
const SYMBOLS = [1, 2, 5, 8, 9, 10, 11, 13, 14, 15, 17, 19];

/**
 * Memory Match (Phase 6): turn over two cards at a time, find the pairs. Score from
 * MiniGameSystem.memoryScore (10 per pair, -2 per wasted try). The pet cheers from the side.
 */
export class MemoryMatch {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.pairs = ctx.def.pairs;
    this.left = ctx.def.seconds * 1000;
    this.matched = 0;
    this.tries = 0;
    this.open = [];
    this.busy = false;
    scene.add.tileSprite(0, 0, view.w, view.h, 'minigame_cloth').setOrigin(0).setDepth(0);
    const { tall } = view;
    const k = (this.size = tall ? 2 : 1);
    const gap = (this.gap = tall ? 5 : GAP);
    const boardW = COLS * CW * k + (COLS - 1) * gap;
    const ROWS = Math.ceil((this.pairs * 2) / COLS);
    const boardH = ROWS * CH * k + (ROWS - 1) * gap;
    this.x0 = tall ? (view.w - boardW) / 2 : 70 + (260 - boardW) / 2;
    this.y0 = tall ? 44 + (view.h - 44 - 84 - boardH) * 0.4 : 40 + (210 - boardH) / 2;
    const symbols = memoryBoard(this.pairs, SYMBOLS);
    this.cards = symbols.map((sym, i) => this.makeCard(sym, i));
    // the pet watches from the right (upright: from below)
    const [px, py] = tall ? [view.w / 2, Math.round((this.y0 + boardH + view.h) / 2 + 34)] : [386, 198];
    scene.add.ellipse(px, py - 2, 60, 12, 0xe8b9c2).setDepth(1);
    this.pet = ctx.makePet(px, py);
    this.pet.face(-1);
    this.pet.setScale(2);
    this.cursor = scene.add.rectangle(0, 0, CW * k + 4, CH * k + 4).setStrokeStyle(2, COLORS.gold).setDepth(15).setVisible(false);
    this.index = 0;
    this.onKey = (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[e.key];
      if (step !== undefined) this.moveCursor(Phaser.Math.Clamp(this.index + step, 0, this.cards.length - 1));
      else if (e.key === 'Enter' || e.key === ' ') this.flip(this.cards[this.index]);
    };
    scene.input.keyboard.on('keydown', this.onKey);
    this.status();
  }

  makeCard(sym, i) {
    const s = this.scene;
    const { size: k, gap } = this;
    const x = Math.round(this.x0 + (i % COLS) * (CW * k + gap) + (CW * k) / 2);
    const y = Math.round(this.y0 + Math.floor(i / COLS) * (CH * k + gap) + (CH * k) / 2);
    const back = s.add.image(0, 0, 'cards', frameIndex('cards', 'back'));
    const pic = s.add.image(0, 0, 'food', sym).setVisible(false);
    const c = s.add.container(x, y, [back, pic]).setDepth(10).setSize(CW, CH).setScale(k);
    Object.assign(c, { sym, back, pic, up: false, done: false, i });
    c.setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      this.moveCursor(i);
      this.flip(c);
    });
    return c;
  }

  moveCursor(i) {
    this.index = i;
    const c = this.cards[i];
    this.cursor.setPosition(c.x, c.y).setVisible(true);
  }

  start() {
    this.running = true;
  }

  stop() {
    this.running = false;
  }

  status() {
    this.ctx.setStatus(`Pairs ${this.matched}/${this.pairs}  Tries ${this.tries}  ${Math.ceil(Math.max(0, this.left) / 1000)}s`);
  }

  turn(c, up) {
    c.up = up;
    this.ctx.sfx('flip');
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: c, scaleX: 0, duration: 90, ease: 'Quad.In',
        onComplete: () => {
          c.back.setFrame(frameIndex('cards', up ? 'face' : 'back'));
          c.pic.setVisible(up);
          this.scene.tweens.add({ targets: c, scaleX: this.size, duration: 90, ease: 'Quad.Out', onComplete: resolve });
        },
      });
    });
  }

  async flip(c) {
    if (!this.running || this.busy || c.up || c.done) return;
    this.busy = this.open.length === 1;
    this.open.push(c);
    await this.turn(c, true);
    if (this.open.length < 2) return;
    const [a, b] = this.open;
    this.open = [];
    this.tries += 1;
    if (a.sym === b.sym) {
      a.done = b.done = true;
      a.back.setFrame(frameIndex('cards', 'match'));
      b.back.setFrame(frameIndex('cards', 'match'));
      this.matched += 1;
      this.ctx.sfx('match');
      this.ctx.addPoints(memoryScore(this.matched, this.tries) - this.scorePoints(), b.x, b.y - 20);
      this.pet.anim('happy', false);
      this.scene.time.delayedCall(500, () => this.pet.anim('idle'));
      this.busy = false;
      this.status();
      if (this.matched === this.pairs) {
        this.endText = 'All pairs found!';
        this.ctx.finish();
      }
      return;
    }
    this.pet.anim('look', false);
    this.ctx.sfx('miss');
    this.status();
    await new Promise((r) => this.scene.time.delayedCall(650, r));
    if (!this.running) return;
    await Promise.all([this.turn(a, false), this.turn(b, false)]);
    // wasted tries lower the score (shown live)
    const now = memoryScore(this.matched, this.tries);
    if (now !== this.scorePoints()) this.ctx.addPoints(now - this.scorePoints());
    this.pet.anim('idle');
    this.busy = false;
  }

  /** Points shown so far (kept in sync with memoryScore). */
  scorePoints() {
    return this.scene.points;
  }

  update(dt) {
    if (!this.running) return;
    this.left -= dt;
    if (Math.floor(this.left / 1000) !== Math.floor((this.left + dt) / 1000)) this.status();
    if (this.left <= 0) this.ctx.finish();
  }

  destroy() {
    this.scene.input.keyboard.off('keydown', this.onKey);
  }
}
