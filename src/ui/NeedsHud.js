import Phaser from 'phaser';
import { NineSlice } from './NineSlice.js';
import { COLORS } from '../config/constants.js';

const ITEM_W = 34;
const SMALL = { bar: 19, tick: 5, high: 4, w: ITEM_W, h: 14 };

/** One need meter: icon + segmented bar. */
class NeedMeter {
  constructor(scene, parent, x, y, key, def, size = SMALL) {
    const { bar: BAR_W, tick, high } = size;
    this.size = size;
    this.key = key;
    this.def = def;
    this.color = Phaser.Display.Color.HexStringToColor(def.color).color;
    this.icon = scene.add.image(x, y, 'icons', def.icon).setOrigin(0, 0);
    const bx = x + 12, by = y + (high > 4 ? 0 : 2);
    this.frame = scene.add.rectangle(bx, by, BAR_W + 2, high + 2, COLORS.ink).setOrigin(0, 0);
    this.trough = scene.add.rectangle(bx + 1, by + 1, BAR_W, high, 0x3a2a40).setOrigin(0, 0);
    this.fill = scene.add.rectangle(bx + 1, by + 1, BAR_W, high, this.color).setOrigin(0, 0);
    this.shine = scene.add.rectangle(bx + 1, by + 1, BAR_W, 1, 0xffffff, 0.35).setOrigin(0, 0);
    this.ticks = scene.add.graphics();
    this.ticks.fillStyle(COLORS.ink, 0.35);
    for (let tx = tick; tx < BAR_W; tx += tick) this.ticks.fillRect(bx + 1 + tx, by + 1, 1, high);
    this.zone = scene.add.zone(x - 1, y - 2, size.w, size.h).setOrigin(0, 0).setInteractive();
    parent.add([this.icon, this.frame, this.trough, this.fill, this.shine, this.ticks, this.zone]);
    this.scene = scene;
    this.warning = null;
    this.value = -1;
  }

  setValue(v, lowWarning) {
    const w = Math.round((Phaser.Math.Clamp(v, 0, 100) / 100) * this.size.bar);
    this.fill.setSize(Math.max(1, w), this.size.high).setVisible(w > 0);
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

/**
 * Panel with all needs, driven by needs.json (order, icons, colours): one small row in the top right
 * corner, or two rows of three under the room when the phone is upright (wide = { x, y, w, h }).
 */
export class NeedsHud extends Phaser.GameObjects.Container {
  constructor(scene, rightX, y, needsConfig, onHover, wide = null) {
    const width = wide?.w ?? needsConfig.order.length * ITEM_W + 6;
    super(scene, wide ? wide.x : Math.round(rightX - width), wide ? wide.y : y);
    const cell = wide && Math.floor((width - 12) / 3), line = wide && Math.floor((wide.h - 8) / 2);
    const size = wide ? { bar: cell - 20, tick: 8, high: 8, w: cell, h: line } : SMALL;
    this.config = needsConfig;
    this.panel = new NineSlice(scene, 0, 0, width, wide?.h ?? 20, 'panels', 1);
    this.add(this.panel);
    this.meters = needsConfig.order.map((key, i) => {
      const at = wide ? [8 + (i % 3) * cell, 7 + Math.floor(i / 3) * line] : [5 + i * ITEM_W, 5];
      const m = new NeedMeter(scene, this, ...at, key, needsConfig.needs[key], size);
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
    return { x: this.x + meter.icon.x + meter.size.w / 2 - 2, y: this.y + this.panel.panelHeight + 4 };
  }
}
