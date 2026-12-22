import Phaser from 'phaser';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { sfx } from '../systems/sfx.js';
import { TOUCH } from '../config/device.js';

// Small buttons react a little outside their edges on touch screens (game pixels).
const MIN_TOUCH_W = 26, MIN_TOUCH_H = 22;

const FRAME = { normal: 0, hover: 1, pressed: 2, disabled: 3 };

/**
 * Chunky pixel button. Works with mouse, touch and keyboard focus (see MenuList).
 * stack = a big button with the icon (twice its size) above the label.
 */
export class PixelButton extends Phaser.GameObjects.Container {
  constructor(scene, x, y, width, height, label, onClick, { icon = null, stack = false } = {}) {
    super(scene, Math.round(x - width / 2), Math.round(y - height / 2));
    this.onClick = onClick;
    this.stack = stack;
    this.enabled = true;
    this.focused = false;
    this.pressed = false;
    this.bg = new NineSlice(scene, 0, 0, width, height, 'buttons', FRAME.normal);
    this.add(this.bg);
    this.content = scene.add.container(0, 0);
    this.add(this.content);
    if (icon !== null) {
      this.icon = scene.make.image({ x: 0, y: 0, key: 'icons', frame: icon }, false).setOrigin(0.5);
      this.content.add(this.icon);
    }
    if (label) {
      this.label = new PixelText(scene, 0, 0, label, { ink: true, origin: [0.5, 0.5] });
      this.content.add(this.label);
    }
    this.layoutContent(width, height);

    const padX = TOUCH ? Math.max(0, Math.ceil((MIN_TOUCH_W - width) / 2)) : 0;
    const padY = TOUCH ? Math.max(0, Math.ceil((MIN_TOUCH_H - height) / 2)) : 0;
    this.hit = scene.add.zone(-padX, -padY, width + padX * 2, height + padY * 2).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    this.add(this.hit);
    this.hit.on('pointerover', () => this.refresh(true));
    this.hit.on('pointerout', () => { this.pressed = false; this.refresh(false); });
    this.hit.on('pointerdown', () => { if (this.enabled) { this.pressed = true; this.refresh(true); } });
    this.hit.on('pointerup', () => {
      if (!this.enabled || !this.pressed) return;
      this.pressed = false;
      this.refresh(true);
      this.activate();
    });
    scene.add.existing(this);
  }

  layoutContent(width, height) {
    const cy = Math.floor(height / 2) - 1;
    if (this.icon && this.label && this.stack) {
      const tight = height < 44;
      this.icon.setScale(2).setPosition(Math.floor(width / 2), cy - (tight ? 5 : 8));
      this.label.setPosition(Math.floor(width / 2), cy + (tight ? 11 : 13));
    } else if (this.icon && this.label) {
      const total = 10 + 3 + this.label.textWidth;
      const x0 = Math.round(width / 2 - total / 2);
      this.icon.setPosition(x0 + 5, cy);
      this.label.setPosition(x0 + 13, cy).setOriginXY(0, 0.5);
    } else if (this.icon) {
      this.icon.setPosition(Math.floor(width / 2), cy);
    } else if (this.label) {
      this.label.setPosition(Math.floor(width / 2), cy);
    }
  }

  activate() {
    if (!this.enabled) return;
    sfx('click');
    this.onClick?.(this);
  }

  /** Taps this far outside the button (game pixels on each side) count too; replaces the touch padding. */
  padHit(left, top = left, right = left, bottom = top) {
    this.hit.setPosition(-left, -top).setSize(this.bg.panelWidth + left + right, this.bg.panelHeight + top + bottom);
    return this;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    this.hit.input.cursor = enabled ? 'pointer' : 'default';
    return this.refresh(false);
  }

  setFocused(focused) {
    this.focused = focused;
    return this.refresh(false);
  }

  /** A small gold dot in the top right corner: something is waiting behind this button. */
  setBadge(on) {
    if (!this.badge && on) {
      const s = this.scene, x = this.bg.panelWidth - 6, y = 5;
      this.badge = s.add.container(x, y, [s.add.circle(0, 0, 4, 0x3a2433), s.add.circle(0, 0, 3, 0xf2b84b), s.add.rectangle(-1, -1, 1, 1, 0xfff3c8)]);
      this.add(this.badge);
    }
    this.badge?.setVisible(!!on);
    return this;
  }

  setLabel(text) {
    this.label?.setText(text);
    this.layoutContent(this.bg.panelWidth, this.bg.panelHeight);
    return this;
  }

  refresh(hovering) {
    let frame = FRAME.normal;
    if (!this.enabled) frame = FRAME.disabled;
    else if (this.pressed) frame = FRAME.pressed;
    else if (hovering || this.focused) frame = FRAME.hover;
    this.bg.setFrameIndex(frame);
    this.content.y = frame === FRAME.pressed ? 1 : 0;
    this.setAlpha(this.enabled ? 1 : 0.7);
    return this;
  }
}

/** Keyboard navigation (arrows/WASD + Enter/Space) over a vertical list of buttons. */
export class MenuList {
  constructor(scene, buttons, { pointer = true } = {}) {
    this.scene = scene;
    this.buttons = buttons;
    this.index = buttons.findIndex((b) => b.enabled);
    this.pointer = pointer ? scene.add.image(0, 0, 'pointer').setOrigin(0.5).setAngle(-90).setDepth(5000) : null;
    this.keys = scene.input.keyboard.addKeys('UP,DOWN,W,S,ENTER,SPACE');
    this.handlers = [
      ['UP', -1], ['W', -1], ['DOWN', 1], ['S', 1],
    ].map(([k, d]) => {
      const fn = () => this.move(d);
      this.keys[k].on('down', fn);
      return [k, fn];
    });
    this.confirm = () => this.buttons[this.index]?.activate();
    this.keys.ENTER.on('down', this.confirm);
    this.keys.SPACE.on('down', this.confirm);
    for (const [i, b] of buttons.entries()) b.hit.on('pointerover', () => this.focus(i));
    this.focus(this.index);
  }

  move(dir) {
    let i = this.index;
    for (let n = 0; n < this.buttons.length; n++) {
      i = (i + dir + this.buttons.length) % this.buttons.length;
      if (this.buttons[i].enabled && this.buttons[i].visible) break;
    }
    this.focus(i);
  }

  focus(i) {
    if (i < 0) return;
    this.buttons.forEach((b, k) => b.setFocused(k === i));
    this.index = i;
    const b = this.buttons[i];
    if (this.pointer) {
      this.tween?.stop();
      this.pointer.setPosition(b.x - 8, b.y + Math.floor(b.bg.panelHeight / 2) - 1).setVisible(b.visible);
      this.tween = this.scene.tweens.add({ targets: this.pointer, x: this.pointer.x - 2, duration: 400, yoyo: true, repeat: -1 });
    }
  }

  destroy() {
    for (const [k, fn] of this.handlers) this.keys[k].off('down', fn);
    this.keys.ENTER.off('down', this.confirm);
    this.keys.SPACE.off('down', this.confirm);
    this.tween?.stop();
    this.pointer?.destroy();
  }
}
