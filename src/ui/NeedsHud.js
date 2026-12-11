import Phaser from 'phaser';
import { NineSlice } from './NineSlice.js';
import { COLORS } from '../config/constants.js';

const ITEM_W = 34;
const BAR_W = 19;

/** One need meter: icon + segmented bar. */
class NeedMeter {
  constructor(scene, parent, x, y, key, def) {
    this.key = key;
    this.def = def;
    this.color = Phaser.Display.Color.HexStringToColor(def.color).color;
    this.icon = scene.add.image(x, y, 'icons', def.icon).setOrigin(0, 0);
    const bx = x + 12, by = y + 2;
    this.frame = scene.add.rectangle(bx, by, BAR_W + 2, 6, COLORS.ink).setOrigin(0, 0);
    this.trough = scene.add.rectangle(bx + 1, by + 1, BAR_W, 4, 0x3a2a40).setOrigin(0, 0);
    this.fill = scene.add.rectangle(bx + 1, by + 1, BAR_W, 4, this.color).setOrigin(0, 0);
    this.shine = scene.add.rectangle(bx + 1, by + 1, BAR_W, 1, 0xffffff, 0.35).setOrigin(0, 0);
    this.ticks = scene.add.graphics();
    this.ticks.fillStyle(COLORS.ink, 0.35);
    for (let tx = 5; tx < BAR_W; tx += 5) this.ticks.fillRect(bx + 1 + tx, by + 1, 1, 4);
    this.zone = scene.add.zone(x - 1, y - 2, ITEM_W, 14).setOrigin(0, 0).setInteractive();
    parent.add([this.icon, this.frame, this.trough, this.fill, this.shine, this.ticks, this.zone]);
    this.scene = scene;
    this.warning = null;
    this.value = -1;
  }

  setValue(v, lowWarning) {
    const w = Math.round((Phaser.Math.Clamp(v, 0, 100) / 100) * BAR_W);
    this.fill.setSize(Math.max(1, w), 4).setVisible(w > 0);
    this.shine.setSize(Math.max(1, w), 1).setVisible(w > 0);
    this.value = v;
    const low = v < lowWarning;
    if (low && !this.warning) {
      this.fill.setFillStyle(COLORS.danger);
      this.warning = this.scene.tweens.add({ targets: [this.fill, this.icon], alpha: 0.35, duration: 450, yoyo: true, repeat: -1 });
    } else if (!low && this.warning) {
      this.warning.stop();
      this.warning = null;
      this.fill.setFillStyle(this.color).setAlpha(1);
      this.icon.setAlpha(1);
    }
  }
}

/** Top-right panel with all needs, driven by needs.json (order, icons, colours). */
export class NeedsHud extends Phaser.GameObjects.Container {
  constructor(scene, rightX, y, needsConfig, onHover) {
    const width = needsConfig.order.length * ITEM_W + 6;
    super(scene, Math.round(rightX - width), y);
    this.config = needsConfig;
    this.panel = new NineSlice(scene, 0, 0, width, 20, 'panels', 1);
    this.add(this.panel);
    this.meters = needsConfig.order.map((key, i) => {
      const m = new NeedMeter(scene, this, 5 + i * ITEM_W, 5, key, needsConfig.needs[key]);
      m.zone.on('pointerover', () => onHover?.(m, this));
      m.zone.on('pointerdown', () => onHover?.(m, this, true));
      m.zone.on('pointerout', () => onHover?.(null, this));
      return m;
    });
    scene.add.existing(this);
  }

  update(needs) {
    for (const m of this.meters) m.setValue(needs[m.key] ?? 0, this.config.lowWarning);
  }

  /** Screen position under a meter, for tooltips. */
  anchorFor(meter) {
    return { x: this.x + meter.icon.x + 15, y: this.y + 24 };
  }
}
