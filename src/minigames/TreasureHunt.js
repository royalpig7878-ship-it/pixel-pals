import Phaser from 'phaser';
import { COLORS } from '../config/constants.js';
import { view } from '../config/view.js';
import { treasureIsland, stepsToChest } from '../systems/MiniGameSystem.js';
import { PixelText } from '../ui/PixelText.js';

const TW = 44, TH = 36;
const CHEST = 10, LEFTOVER = 2;
const HEAT = [0xef4f64, 0xef4f64, 0xff9a4a, 0xffd23f, 0x7cc48b]; // by distance, then blue

/**
 * Treasure Hunt: chests are buried under a grid of sand. Every hole tells how many steps (up,
 * down, left, right) it is to the nearest chest. Digs are limited; spare ones are worth points.
 */
export class TreasureHunt {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    // upright the same island lies on its side
    const { tall } = view;
    const { cols, rows } = tall ? { cols: ctx.def.rows, rows: ctx.def.cols } : ctx.def;
    const X0 = tall ? (view.w - cols * TW) / 2 : 16;
    const Y0 = tall ? Math.round(48 + (view.h - 48 - 74 - rows * TH) * 0.4) : 52;
    const [px, py] = (this.petAt = tall ? [view.w / 2, Math.round((Y0 + rows * TH + view.h) / 2 + 30)] : [424, 208]);
    this.cols = cols;
    this.rows = rows;
    this.left = ctx.def.seconds * 1000;
    scene.add.image(0, 0, tall ? 'minigame_beach_tall' : 'minigame_beach').setOrigin(0).setDepth(0);
    this.tiles = Array.from({ length: cols * rows }, (_, i) => {
      const t = scene.add.image(X0 + (i % cols) * TW, Y0 + Math.floor(i / cols) * TH, 'treasure_tiles', 0).setOrigin(0).setDepth(5);
      t.setInteractive({ useHandCursor: true });
      t.on('pointerover', () => this.moveCursor(i));
      t.on('pointerdown', () => { this.moveCursor(i); this.dig(i); });
      t.label = new PixelText(scene, t.x + TW / 2, t.y + TH / 2, '', { origin: [0.5, 0.5] }).setScale(2).setDepth(6);
      return t;
    });
    scene.add.ellipse(px, py - 2, 60, 12, 0xd8b878).setDepth(1);
    this.pet = ctx.makePet(px, py);
    this.pet.setScale(2);
    this.pet.face(-1);
    this.cursor = scene.add.rectangle(0, 0, TW - 2, TH - 2).setOrigin(0).setStrokeStyle(2, COLORS.gold).setDepth(15).setVisible(false);
    this.index = Math.floor(rows / 2) * cols + Math.floor(cols / 2);
    this.onKey = (e) => {
      const x = this.index % cols, y = Math.floor(this.index / cols);
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] }[e.key];
      if (step) this.moveCursor(Phaser.Math.Clamp(y + step[1], 0, rows - 1) * cols + Phaser.Math.Clamp(x + step[0], 0, cols - 1));
      else if (e.key === 'Enter' || e.key === ' ') this.dig(this.index);
    };
    scene.input.keyboard.on('keydown', this.onKey);
    this.newIsland();
  }

  /** A fresh beach with new chests and a full set of digs. */
  newIsland() {
    this.chests = treasureIsland(this.cols, this.rows, this.ctx.def.chests);
    this.found = [];
    this.digs = this.ctx.def.digs;
    for (const t of this.tiles) {
      t.setFrame(0).setAlpha(1);
      t.dug = false;
      t.label.setText('');
    }
    this.busy = false;
    this.status();
  }

  start() { this.running = true; }

  stop() { this.running = false; }

  status() {
    this.ctx.setStatus(`Digs ${this.digs}   Chests ${this.found.length}/${this.chests.length}   ${Math.ceil(Math.max(0, this.left) / 1000)}s`);
  }

  moveCursor(i) {
    this.index = i;
    this.cursor.setPosition(this.tiles[i].x + 1, this.tiles[i].y + 1).setVisible(true);
  }

  dig(i) {
    const t = this.tiles[i];
    if (!this.running || this.busy || t.dug) return;
    t.dug = true;
    this.digs -= 1;
    this.ctx.sfx('dig');
    if (this.chests.includes(i)) {
      this.found.push(i);
      t.setFrame(2);
      this.ctx.sfx('find');
      this.ctx.addPoints(CHEST, t.x + TW / 2, t.y + 4);
      this.cheer('happy');
      this.refreshHints();
    } else {
      t.setFrame(1);
      this.hint(i);
      this.pet.anim('look', false);
      this.scene.time.delayedCall(450, () => this.running && this.pet.anim('idle'));
    }
    this.status();
    if (this.found.length === this.chests.length) this.next(true);
    else if (this.digs <= 0) this.next(false);
  }

  /** The number in a hole: steps to the nearest chest that is still buried. */
  hint(i) {
    const n = stepsToChest(this.cols, i, this.chests.filter((c) => !this.found.includes(c)));
    const t = this.tiles[i];
    t.label.setText(Number.isFinite(n) ? String(n) : '').setColor(HEAT[n] ?? 0x9cd7ff);
  }

  refreshHints() {
    this.tiles.forEach((t, i) => t.dug && !this.chests.includes(i) && this.hint(i));
  }

  cheer(anim) {
    this.pet.anim(anim, false);
    this.scene.time.delayedCall(600, () => this.running && this.pet.anim('idle'));
  }

  /** The island is done: spare digs count, missed chests are shown, then on to the next one. */
  next(won) {
    this.busy = true;
    if (won && this.digs > 0) this.scene.time.delayedCall(350, () => this.running && this.ctx.addPoints(this.digs * LEFTOVER, this.petAt[0], this.petAt[1] - 78));
    if (!won) {
      this.ctx.sfx('aww', { volume: 0.5 });
      this.cheer('sad');
      for (const c of this.chests) if (!this.found.includes(c)) this.tiles[c].setFrame(2).setAlpha(0.55);
    }
    this.scene.time.delayedCall(won ? 900 : 1400, () => this.running && this.newIsland());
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
