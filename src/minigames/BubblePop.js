import Phaser from 'phaser';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { bubblePoints } from '../systems/RoomActivities.js';
import { tiles } from './backdrops.js';

const KINDS = ['bubble', 'bubble_gold', 'bubble_soap'];

/**
 * Bubble Pop (ADR-50), played at the bath: bubbles rise out of the tub; tap them before they float
 * away. Gold +3, plain +1, the soapy-faced ones -2. A keyboard player moves a ring with the arrows and
 * pops with Space.
 */
export class BubblePop {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.seconds = ctx.def.seconds;
    this.left = this.seconds * 1000;
    const { w, h, tall } = view;
    this.floorY = tall ? h - 70 : 236;
    tiles(scene, { floorY: this.floorY });
    // the tub, with the pet in it up to its middle
    const tubW = tall ? 150 : 170, tubTop = this.floorY - 30;
    this.tub = { x: w / 2 - tubW / 2, w: tubW, top: tubTop };
    this.pet = ctx.makePet(w / 2, tubTop + 4).setDepth(5); // (in the water up to its middle)
    const g = scene.add.graphics().setDepth(6);
    g.fillStyle(0xfffaf2).fillRoundedRect(this.tub.x, tubTop, tubW, 34, 8);
    g.fillStyle(0xd9e7ee).fillRect(this.tub.x + 4, tubTop + 24, tubW - 8, 6);
    g.fillStyle(0x2b1d2e).fillRect(this.tub.x + 10, tubTop + 34, 6, 6).fillRect(this.tub.x + tubW - 16, tubTop + 34, 6, 6);
    g.fillStyle(0xbfe8f5).fillRect(this.tub.x + 6, tubTop - 2, tubW - 12, 4);
    this.bubbles = [];
    this.spawnIn = 300;
    this.ring = scene.add.circle(w / 2, h / 2, 11).setStrokeStyle(2, 0xffd23f).setDepth(30).setVisible(false);
    this.keys = scene.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,SPACE');
    this.keys.SPACE.on('down', () => this.popAtRing());
    ctx.setStatus(`${this.seconds}s`);
  }

  start() {
    this.running = true;
  }

  stop() {
    this.running = false;
    for (const b of this.bubbles) b.disableInteractive();
  }

  spawn() {
    const t = 1 - this.left / (this.seconds * 1000);
    const r = Math.random();
    const kind = r < 0.1 ? 'bubble_gold' : r < 0.1 + 0.14 + t * 0.12 ? 'bubble_soap' : 'bubble';
    const x = Phaser.Math.Between(this.tub.x + 14, this.tub.x + this.tub.w - 14);
    const b = this.scene.add.image(x, this.tub.top, 'activity_props', frameIndex('activity_props', kind)).setDepth(10);
    const size = view.tall ? 1.6 : 1.25;
    b.setScale(size * 0.4).setData('kind', kind);
    this.scene.tweens.add({ targets: b, scale: size, duration: 300, ease: 'Back.Out' });
    b.vy = -(Phaser.Math.Between(26, 38) + t * 30) * (view.tall ? 1.5 : 1);
    b.baseX = x;
    b.t = Math.random() * 6;
    b.setInteractive(new Phaser.Geom.Circle(8, 8, 10), Phaser.Geom.Circle.Contains);
    b.on('pointerdown', () => this.pop(b));
    this.bubbles.push(b);
  }

  update(dt) {
    if (!this.running) return;
    this.left -= dt;
    this.ctx.setStatus(`${Math.ceil(Math.max(0, this.left) / 1000)}s`);
    if (this.left <= 0) return this.ctx.finish();

    const t = 1 - this.left / (this.seconds * 1000);
    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      this.spawn();
      this.spawnIn = Phaser.Math.Between(420, 650) - t * 220;
    }
    for (const b of [...this.bubbles]) {
      b.t += dt / 1000;
      b.y += b.vy * (dt / 1000);
      b.x = b.baseX + Math.sin(b.t * 2.2) * 8;
      if (b.y < 28) this.remove(b);
    }
    // the keyboard ring
    const k = this.keys;
    const dx = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
    const dy = (k.DOWN.isDown || k.S.isDown ? 1 : 0) - (k.UP.isDown || k.W.isDown ? 1 : 0);
    if (dx || dy) {
      this.ring.setVisible(true);
      this.ring.x = Phaser.Math.Clamp(this.ring.x + dx * 160 * (dt / 1000), 10, view.w - 10);
      this.ring.y = Phaser.Math.Clamp(this.ring.y + dy * 160 * (dt / 1000), 30, this.floorY);
    }
  }

  popAtRing() {
    if (!this.running) return;
    this.ring.setVisible(true);
    const hit = this.bubbles.find((b) => Math.hypot(b.x - this.ring.x, b.y - this.ring.y) < 14);
    if (hit) this.pop(hit);
  }

  pop(b) {
    if (!this.running || !b.active) return;
    const kind = b.getData('kind');
    const n = bubblePoints(kind);
    this.ctx.addPoints(n, b.x, b.y - 8);
    this.ctx.sfx(kind === 'bubble_soap' ? 'bonk' : kind === 'bubble_gold' ? 'golden' : 'pop', { volume: 0.8 });
    const burst = this.scene.add.image(b.x, b.y, 'activity_props', frameIndex('activity_props', 'pop')).setScale(b.scale).setDepth(11);
    this.scene.tweens.add({ targets: burst, alpha: 0, scale: b.scale * 1.4, duration: 220, onComplete: () => burst.destroy() });
    if (kind === 'bubble_soap') {
      this.pet.anim('sad', false);
      this.scene.time.delayedCall(500, () => this.pet.anim('idle'));
    } else {
      this.pet.anim('happy', false);
    }
    this.remove(b);
  }

  remove(b) {
    Phaser.Utils.Array.Remove(this.bubbles, b);
    b.destroy();
  }

  destroy() {
    this.keys.SPACE.removeAllListeners();
  }
}

export { KINDS as BUBBLE_KINDS };
