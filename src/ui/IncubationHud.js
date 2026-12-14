import Phaser from 'phaser';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { COLORS } from '../config/constants.js';
import { frameIndex } from '../data/index.js';
import { formatCountdown } from '../systems/TimeSystem.js';


/** Panel shown instead of the needs while the egg incubates (wide = { x, y, w, h }: under the room, upright). */
export class IncubationHud extends Phaser.GameObjects.Container {
  constructor(scene, rightX, y, wide = null) {
    const width = wide?.w ?? 128, height = wide?.h ?? 20, dy = (height - 20) / 2;
    const BAR_W = width - 68;
    super(scene, wide ? wide.x : Math.round(rightX - width), wide ? wide.y : y);
    this.barW = BAR_W;
    this.panel = new NineSlice(scene, 0, 0, width, height, 'panels', 1);
    this.icon = scene.make.image({ x: 5, y: 5 + dy, key: 'icons', frame: frameIndex('icons', 'star') }, false).setOrigin(0, 0);
    const bx = 18, by = 7 + dy;
    this.frameRect = new Phaser.GameObjects.Rectangle(scene, bx, by, BAR_W + 2, 6, COLORS.ink).setOrigin(0, 0);
    this.trough = new Phaser.GameObjects.Rectangle(scene, bx + 1, by + 1, BAR_W, 4, 0x3a2a40).setOrigin(0, 0);
    this.fill = new Phaser.GameObjects.Rectangle(scene, bx + 1, by + 1, 1, 4, COLORS.gold).setOrigin(0, 0);
    this.shine = new Phaser.GameObjects.Rectangle(scene, bx + 1, by + 1, 1, 1, 0xffffff).setOrigin(0, 0).setAlpha(0.35);
    this.timeText = new PixelText(scene, width - 6, 6 + dy, '', { origin: [1, 0], color: COLORS.cream });
    this.zone = scene.make.zone({ x: 0, y: 0, width, height }, false).setOrigin(0, 0).setInteractive();
    this.add([this.panel, this.icon, this.frameRect, this.trough, this.fill, this.shine, this.timeText, this.zone]);
    this.readyTween = null;
    scene.add.existing(this);
  }

  /** @param {{progress:number, remainingMs:number, ready:boolean}} status */
  update(status) {
    if (!status) return;
    const w = Math.max(1, Math.round(status.progress * this.barW));
    this.fill.setSize(w, 4);
    this.shine.setSize(w, 1);
    this.timeText.setText(status.ready ? 'Ready!' : formatCountdown(status.remainingMs));
    if (status.ready && !this.readyTween) {
      this.timeText.setColor(COLORS.gold);
      this.readyTween = this.scene.tweens.add({ targets: [this.icon, this.timeText], alpha: 0.4, duration: 450, yoyo: true, repeat: -1 });
    }
  }
}
