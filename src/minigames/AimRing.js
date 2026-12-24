import Phaser from 'phaser';
import { view } from '../config/view.js';

/** A ring that a keyboard player moves with the arrows / WASD; Space fires at it. Hidden until it is used. */
export class AimRing {
  constructor(scene, { top = 30, bottom = view.h - 10, speed = 190, onFire }) {
    this.area = { top, bottom };
    this.speed = speed;
    this.ring = scene.add.circle(view.w / 2, (top + bottom) / 2, 12).setStrokeStyle(2, 0xffd23f).setDepth(60).setVisible(false);
    this.keys = scene.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,SPACE');
    this.fire = () => {
      this.ring.setVisible(true);
      onFire(this.ring.x, this.ring.y);
    };
    this.keys.SPACE.on('down', this.fire);
  }

  update(dt) {
    const k = this.keys;
    const dx = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
    const dy = (k.DOWN.isDown || k.S.isDown ? 1 : 0) - (k.UP.isDown || k.W.isDown ? 1 : 0);
    if (!dx && !dy) return;
    const step = (this.speed * dt) / 1000;
    this.ring.setVisible(true);
    this.ring.x = Phaser.Math.Clamp(this.ring.x + dx * step, 10, view.w - 10);
    this.ring.y = Phaser.Math.Clamp(this.ring.y + dy * step, this.area.top, this.area.bottom);
  }

  destroy() {
    this.keys.SPACE.off('down', this.fire);
  }
}
