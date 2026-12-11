import Phaser from 'phaser';
import { FONT, FONT_INK, COLORS } from '../config/constants.js';

/**
 * Crisp bitmap text with an optional 1px drop shadow. Always lands on whole pixels,
 * even when centred, so glyphs never blur.
 */
export class PixelText extends Phaser.GameObjects.Container {
  constructor(scene, x, y, text, opts = {}) {
    super(scene, Math.round(x), Math.round(y));
    const { color = COLORS.white, shadow = true, origin = [0, 0], ink = false, maxWidth = 0, align = 'left' } = opts;
    this.originXY = origin;
    this.shadowText = shadow && !ink ? scene.make.bitmapText({ x: 1, y: 1, font: FONT_INK, text, size: 8 }, false) : null;
    this.mainText = scene.make.bitmapText({ x: 0, y: 0, font: ink ? FONT_INK : FONT, text, size: 8 }, false);
    if (!ink) this.mainText.setTint(color);
    for (const t of [this.shadowText, this.mainText]) {
      if (!t) continue;
      if (maxWidth) t.setMaxWidth(maxWidth);
      if (align === 'center') t.setCenterAlign();
      if (align === 'right') t.setRightAlign();
      this.add(t);
    }
    this.realign();
    scene.add.existing(this);
  }

  get textWidth() { return Math.round(this.mainText.width); }
  get textHeight() { return Math.round(this.mainText.height); }

  setText(text) {
    if (this.mainText.text === text) return this;
    this.mainText.setText(text);
    this.shadowText?.setText(text);
    return this.realign();
  }

  setColor(color) {
    this.mainText.setTint(color);
    return this;
  }

  setOriginXY(ox, oy) {
    this.originXY = [ox, oy];
    return this.realign();
  }

  realign() {
    const [ox, oy] = this.originXY;
    const dx = -Math.floor(this.mainText.width * ox);
    const dy = -Math.floor((this.mainText.height - 1) * oy);
    this.mainText.setPosition(dx, dy);
    this.shadowText?.setPosition(dx + 1, dy + 1);
    return this;
  }
}
