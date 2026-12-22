import Phaser from 'phaser';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { COLORS } from '../config/constants.js';
import { PixelText } from '../ui/PixelText.js';
import { boardWinner, petMove } from '../systems/RoomActivities.js';

/**
 * Three in a Row (ADR-50), played at the board game table: paws (you) against bones (your pet) on a
 * 3x3 board, best of `rounds` games. The pet plays better as it grows up (minigames.json `smarts`).
 * Tap a square, or move with the arrows and place with Enter or Space.
 */
export class ThreeInARow {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.def = ctx.def;
    this.left = ctx.def.seconds * 1000;
    this.smarts = ctx.def.smarts[gameState.pet.stage] ?? 0.6;
    scene.add.tileSprite(0, 0, view.w, view.h, 'minigame_cloth').setOrigin(0).setDepth(0);
    const { w, h, tall } = view;
    const cell = (this.cell = tall ? 62 : 46);
    this.x0 = Math.round(tall ? (w - cell * 3) / 2 : 120 - (cell * 3) / 2 + 40);
    this.y0 = Math.round(tall ? 70 : 48);
    const g = scene.add.graphics().setDepth(1);
    g.fillStyle(0xfff1dc).fillRect(this.x0 - 4, this.y0 - 4, cell * 3 + 8, cell * 3 + 8);
    g.lineStyle(2, COLORS.ink);
    for (let i = 1; i < 3; i++) {
      g.lineBetween(this.x0 + i * cell, this.y0 + 2, this.x0 + i * cell, this.y0 + cell * 3 - 2);
      g.lineBetween(this.x0 + 2, this.y0 + i * cell, this.x0 + cell * 3 - 2, this.y0 + i * cell);
    }
    this.marks = [];
    this.zones = Array.from({ length: 9 }, (_, i) => {
      const z = scene.add.zone(this.x0 + (i % 3) * cell, this.y0 + Math.floor(i / 3) * cell, cell, cell).setOrigin(0).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => this.play(i));
      return z;
    });
    this.cursor = scene.add.rectangle(0, 0, cell - 6, cell - 6).setStrokeStyle(2, 0xffd23f).setOrigin(0).setDepth(5).setVisible(false);
    this.at = 4;
    const [px, py] = tall ? [w / 2, this.y0 + cell * 3 + 92] : [380, 200];
    scene.add.ellipse(px, py - 2, 60, 12, 0xe8b9c2).setDepth(1);
    this.pet = ctx.makePet(px, py);
    this.pet.face(-1);
    this.say = new PixelText(scene, px, py + 8, '', { ink: true, origin: [0.5, 0] }).setDepth(5);
    this.keys = scene.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,ENTER,SPACE');
    const step = (dx, dy) => {
      this.cursor.setVisible(true);
      this.at = Phaser.Math.Clamp((this.at % 3) + dx, 0, 2) + Phaser.Math.Clamp(Math.floor(this.at / 3) + dy, 0, 2) * 3;
      this.placeCursor();
    };
    this.keys.LEFT.on('down', () => step(-1, 0));
    this.keys.RIGHT.on('down', () => step(1, 0));
    this.keys.UP.on('down', () => step(0, -1));
    this.keys.DOWN.on('down', () => step(0, 1));
    for (const k of ['ENTER', 'SPACE']) this.keys[k].on('down', () => (this.cursor.visible ? this.play(this.at) : step(0, 0)));
    this.placeCursor();
    this.game = 0;
    this.tally = { win: 0, draw: 0, loss: 0 };
  }

  placeCursor() {
    this.cursor.setPosition(this.x0 + (this.at % 3) * this.cell + 3, this.y0 + Math.floor(this.at / 3) * this.cell + 3);
  }

  start() {
    this.running = true;
    this.newGame();
  }

  stop() {
    this.running = false;
  }

  newGame() {
    for (const m of this.marks) m.destroy();
    this.marks = [];
    this.board = Array(9).fill(null);
    this.game += 1;
    this.yourTurn = this.game % 2 === 1; // (you start the first and third game)
    this.ctx.setStatus(`Game ${this.game}/${this.def.rounds}`);
    this.say.setText(this.yourTurn ? 'You start!' : `${this.ctx.petName} starts.`);
    if (!this.yourTurn) this.scene.time.delayedCall(700, () => this.petTurn());
  }

  mark(i, who) {
    this.board[i] = who;
    const x = this.x0 + (i % 3) * this.cell + this.cell / 2, y = this.y0 + Math.floor(i / 3) * this.cell + this.cell / 2;
    const img = this.scene.add.image(x, y, 'activity_props', frameIndex('activity_props', who === 'X' ? 'paw' : 'bone')).setDepth(4).setScale(0.2);
    this.scene.tweens.add({ targets: img, scale: view.tall ? 2.4 : 1.8, duration: 160, ease: 'Back.Out' });
    this.marks.push(img);
    this.ctx.sfx('click');
  }

  play(i) {
    if (!this.running || !this.yourTurn || this.board[i] || this.over) return;
    this.at = i;
    this.placeCursor();
    this.mark(i, 'X');
    this.yourTurn = false;
    if (this.check()) return;
    this.say.setText('Hmm...');
    this.scene.time.delayedCall(Phaser.Math.Between(500, 900), () => this.petTurn());
  }

  petTurn() {
    if (!this.running || this.over) return;
    const i = petMove(this.board, this.smarts);
    if (i < 0) return;
    this.pet.anim('happy', false);
    this.mark(i, 'O');
    if (this.check()) return;
    this.yourTurn = true;
    this.say.setText('Your turn');
  }

  /** Is this game over? Scores it and starts the next one (or ends the match). */
  check() {
    const w = boardWinner(this.board);
    if (!w) return false;
    this.over = true;
    const result = w === 'draw' ? 'draw' : w === 'X' ? 'win' : 'loss';
    this.tally[result] += 1;
    const pts = this.def.scores[result];
    this.ctx.addPoints(pts, this.x0 + this.cell * 1.5, this.y0 - 4);
    const name = this.ctx.petName;
    this.say.setText(result === 'win' ? 'You win!' : result === 'draw' ? 'A draw!' : `${name} wins!`);
    this.ctx.sfx(result === 'win' ? 'golden' : result === 'draw' ? 'pop' : 'happy');
    this.pet.anim(result === 'loss' ? 'happy' : result === 'win' ? 'sad' : 'idle', false);
    this.scene.time.delayedCall(1300, () => {
      this.over = false;
      if (!this.running) return;
      if (this.game >= this.def.rounds) {
        const { win, draw, loss } = this.tally;
        this.endText = `${win} won, ${draw} drawn, ${loss} lost`;
        this.ctx.finish();
      } else {
        this.newGame();
      }
    });
    return true;
  }

  update(dt) {
    if (!this.running) return;
    this.left -= dt;
    if (this.left <= 0) this.ctx.finish();
  }

  destroy() {
    for (const k of ['LEFT', 'RIGHT', 'UP', 'DOWN', 'ENTER', 'SPACE']) this.keys[k].removeAllListeners();
  }
}
