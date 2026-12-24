import { view } from '../config/view.js';
import { stackDrop } from '../systems/RoomActivities.js';
import { cabinet } from './backdrops.js';

// snack layers: [top, middle, bottom edge]
const LAYERS = [
  [0xffd9a0, 0xe8a85c, 0xb8763a], // pancake
  [0xfff1a8, 0xffd23f, 0xd9a02b], // cheese
  [0xb8f0a0, 0x7cc48b, 0x4f8f5c], // lettuce
  [0xffc2cf, 0xff8fa3, 0xc95b70], // ham
  [0xf3e3c8, 0xdcc19a, 0xa8865a], // bread
];
const H = 8;

/**
 * Snack Stack (ADR-50), the arcade cabinet in the playroom: a snack slides back and forth over the
 * stack; drop it (Space, click or tap). Whatever hangs over the edge falls off, so the stack gets
 * narrower; a perfect drop keeps its width. One point per snack, the game ends when one misses.
 */
export class SnackStack {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.left = ctx.def.seconds * 1000;
    const { w, h, tall } = view;
    cabinet(scene, { glow: 0xffd23f });
    this.k = tall ? 1.5 : 1;
    this.baseY = tall ? h - 60 : 246;
    this.layer = scene.add.container(0, 0).setDepth(5); // scrolls down as the stack grows
    const width = (tall ? 120 : 110);
    const plate = scene.add.rectangle(w / 2, this.baseY, width + 30, 6, 0xfffaf2).setOrigin(0.5, 0);
    this.layer.add(plate);
    this.top = { x: w / 2 - width / 2, w: width, y: this.baseY };
    this.count = 0;
    this.pet = ctx.makePet(tall ? 34 : 50, tall ? h - 20 : this.baseY + 10);
    this.pet.setDepth(6);
    this.keys = scene.input.keyboard.addKeys('SPACE,DOWN');
    this.keys.SPACE.on('down', () => this.drop());
    this.keys.DOWN.on('down', () => this.drop());
    this.tap = (p) => scene.cameras.main.getWorldPoint(p.x, p.y).y > (view.tall ? 40 : 28) && this.drop(); // (not on the HUD's close button)
    scene.input.on('pointerdown', this.tap);
    ctx.setStatus('');
  }

  start() {
    this.running = true;
    this.newPiece();
  }

  stop() {
    this.running = false;
  }

  block(x, y, w, layer) {
    const [hi, mid, lo] = LAYERS[layer % LAYERS.length];
    const g = this.scene.add.graphics();
    g.fillStyle(mid).fillRect(0, 0, w, H * this.k);
    g.fillStyle(hi).fillRect(0, 0, w, 2);
    g.fillStyle(lo).fillRect(0, H * this.k - 2, w, 2);
    g.setPosition(x, y);
    return g;
  }

  newPiece() {
    const y = this.top.y - H * this.k;
    const from = Math.random() < 0.5 ? -1 : 1;
    this.piece = { x: from < 0 ? 10 : view.w - 10 - this.top.w, w: this.top.w, y, dir: -from, layer: this.count };
    this.piece.g = this.block(this.piece.x, y, this.piece.w, this.count);
    this.layer.add(this.piece.g);
    this.speed = Math.min(220, 70 + this.count * 9) * this.k * this.ctx.def.pace;
  }

  drop() {
    if (!this.running || !this.piece || this.falling) return;
    const p = this.piece;
    const hit = stackDrop(this.top, p);
    if (!hit) {
      // missed the stack: it tumbles down and the game is over
      this.falling = true;
      this.ctx.sfx('miss');
      this.scene.tweens.add({ targets: p.g, y: p.y + 120, angle: 30 * p.dir, alpha: 0, duration: 600 });
      this.pet.anim('sad', false);
      this.endText = `${this.count} snack${this.count === 1 ? '' : 's'} high!`;
      this.scene.time.delayedCall(700, () => this.ctx.finish());
      return;
    }
    const kept = hit.perfect ? { x: this.top.x, w: this.top.w } : hit;
    // the overhang falls off
    if (!hit.perfect) {
      const offL = p.x < kept.x ? { x: p.x, w: kept.x - p.x } : null;
      const offR = p.x + p.w > kept.x + kept.w ? { x: kept.x + kept.w, w: p.x + p.w - kept.x - kept.w } : null;
      for (const o of [offL, offR].filter((o) => o && o.w >= 1)) {
        const g = this.block(o.x, p.y, o.w, p.layer);
        this.layer.add(g);
        this.scene.tweens.add({ targets: g, y: p.y + 140, alpha: 0, duration: 700, ease: 'Quad.In', onComplete: () => g.destroy() });
      }
    }
    p.g.destroy();
    this.layer.add(this.block(kept.x, p.y, kept.w, p.layer));
    this.top = { x: kept.x, w: kept.w, y: p.y };
    this.count += 1;
    this.ctx.addPoints(1, kept.x + kept.w / 2, p.y - 4 + this.layer.y);
    this.ctx.sfx(hit.perfect ? 'golden' : 'pop', { volume: 0.7 });
    if (hit.perfect) this.pet.anim('happy', false);
    // keep the top of the stack in view
    const want = Math.max(0, (this.baseY - p.y) - (view.tall ? 220 : 130));
    if (want > this.layer.y) this.scene.tweens.add({ targets: this.layer, y: want, duration: 300 });
    this.piece = null;
    this.scene.time.delayedCall(180, () => this.running && this.newPiece());
  }

  update(dt) {
    if (!this.running) return;
    this.left -= dt;
    this.ctx.setStatus(`${Math.ceil(Math.max(0, this.left) / 1000)}s`);
    if (this.left <= 0) {
      this.endText = `${this.count} snacks high!`;
      return this.ctx.finish();
    }
    const p = this.piece;
    if (!p || this.falling) return;
    p.x += p.dir * this.speed * (dt / 1000);
    if (p.x < 6) { p.x = 6; p.dir = 1; }
    if (p.x + p.w > view.w - 6) { p.x = view.w - 6 - p.w; p.dir = -1; }
    p.g.x = p.x;
  }

  destroy() {
    this.scene.input.off('pointerdown', this.tap);
    this.keys.SPACE.removeAllListeners();
    this.keys.DOWN.removeAllListeners();
  }
}
