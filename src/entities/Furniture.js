import Phaser from 'phaser';
import { DEPTH } from '../config/constants.js';
import { animKey } from '../systems/AnimationSystem.js';

/**
 * A placed piece of furniture. Definitions come from src/data/furniture.json; placement from
 * the room's layout (with any saved overrides, e.g. where the ball was last kicked).
 */
export class Furniture {
  constructor(scene, placement, def, savedState = {}) {
    this.scene = scene;
    this.uid = placement.uid;
    this.id = placement.id;
    this.def = def;
    this.door = placement.door ?? null; // {to, arrive} when this placement is a doorway
    this.active = false; // in use right now (TV on, bath running...)
    this.knocked = false; // a knocked-over plant (Phase 5 mischief), persisted per room
    this.x = savedState.x ?? placement.x;
    this.y = savedState.y ?? placement.y;

    this.sprite = scene.add.sprite(this.x, this.y, def.texture.key, 0).setOrigin(0.5, 1);
    this.sprite.setData('kind', 'furniture');
    this.sprite.setData('furniture', this);
    this.updateDepth();

    if (this.primaryAction) {
      if (def.movable) {
        // small toys get a padded hit box so they are easy to tap
        this.sprite.setInteractive(new Phaser.Geom.Rectangle(-6, -8, this.sprite.width + 12, this.sprite.height + 12), Phaser.Geom.Rectangle.Contains);
      } else {
        this.sprite.setInteractive({ pixelPerfect: true, alphaTolerance: 1 });
      }
      this.sprite.input.cursor = 'pointer';
    }
    if (savedState.knocked && def.knockable) this.setKnocked(true, false, this.x > 240 ? -1 : 1);
    if (def.initialState) this.setState(def.initialState); // e.g. the arcade's attract-mode screen
  }

  /** Tip the object over (or stand it back up). Falls away from `dir` (-1 left, 1 right). */
  setKnocked(on, animate = true, dir = 1) {
    this.knocked = on;
    this.scene.tweens.killTweensOf(this.sprite);
    const angle = on ? 78 * (dir >= 0 ? 1 : -1) : 0;
    if (!animate) {
      this.sprite.setAngle(angle);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: this.sprite, angle, duration: on ? 420 : 260, ease: on ? 'Bounce.Out' : 'Back.Out', onComplete: resolve,
      });
    });
  }

  get layer() { return this.def.layer; }
  get primaryAction() { return this.def.actions?.primary ?? null; }
  hasAction(name) { return !!this.def.actions?.[name] || this.primaryAction === name; }
  action(name) { return this.def.actions?.[name] ?? {}; }

  updateDepth() {
    const d = this.layer === 'wall' ? DEPTH.WALL_DECOR : this.layer === 'decal' ? DEPTH.FLOOR_DECAL : DEPTH.WORLD + Math.round(this.y);
    this.sprite.setDepth(d);
  }

  /** Floor point where the pet stands to use this object. */
  approachPoint(fromX) {
    if (this.def.approachFloorY !== undefined) return { x: this.x, y: this.def.approachFloorY };
    const [ax, ay] = this.def.approach ?? [0, 8];
    // toys can be approached from whichever side the pet is on
    const side = this.def.movable && fromX !== undefined && fromX > this.x ? -1 : 1;
    return { x: this.x + ax * side, y: this.y + ay };
  }

  /** Floor area the pet cannot walk through (x, y, w, h), or null. */
  get footprint() {
    const f = this.def.footprint;
    if (!f || this.layer !== 'floor' || this.def.movable) return null;
    return new Phaser.Geom.Rectangle(this.x - f.w / 2, this.y - f.h, f.w, f.h);
  }

  /** Put the piece somewhere else straight away (decorate mode, toys pushed out from under furniture). */
  moveTo(x, y) {
    this.x = x;
    this.y = y;
    this.sprite.setPosition(x, y);
    this.updateDepth();
  }

  /** Is this floor point on top of the piece (rugs)? */
  covers(x, y) {
    const { width: w, height: h } = this.sprite;
    return Math.abs(x - this.x) < w / 2 - 2 && y > this.y - h && y < this.y;
  }

  get topCenter() {
    return { x: this.x, y: this.y - this.sprite.height };
  }

  /**
   * Fasten a picture to this piece (a wreath on a door): it shows only while the piece is closed,
   * so it never hangs in mid-air in an open doorway. Returns the picture.
   */
  attach(img) {
    (this.ornaments ??= new Set()).add(img);
    img.once('destroy', () => this.ornaments?.delete(img));
    img.setVisible(this.state !== 'open');
    return img;
  }

  setState(name) {
    this.state = name;
    for (const img of this.ornaments ?? []) img.setVisible(name !== 'open');
    const anim = this.def.animations?.[name];
    if (anim) {
      this.sprite.play(animKey(this.def.texture.key, name), true);
      return;
    }
    const frame = this.def.frames?.[name];
    if (frame === undefined) return;
    if (this.sprite.anims?.isPlaying) this.sprite.stop();
    if (this.sprite.frame.name !== frame) this.sprite.setFrame(frame);
  }

  wobble() {
    this.scene.tweens.killTweensOf(this.sprite);
    this.sprite.setAngle(0);
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: this.sprite, angle: { from: -6, to: 6 }, duration: 90, yoyo: true, repeat: 2, ease: 'Sine.InOut',
        onComplete: () => { this.sprite.setAngle(0); resolve(); },
      });
    });
  }

  /** Roll a movable toy to (tx, ty). Resolves when it comes to rest. */
  rollTo(tx, ty) {
    this.stopRoll();
    const key = animKey(this.def.texture.key, 'roll');
    if (tx < this.x) this.sprite.playReverse(key);
    else this.sprite.play(key);
    return new Promise((resolve) => {
      this.roll = this.scene.tweens.add({
        targets: this,
        x: tx,
        y: ty,
        duration: 500 + Math.abs(tx - this.x) * 9,
        ease: 'Cubic.Out',
        onUpdate: () => {
          this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
          this.updateDepth();
        },
        onStop: () => resolve({ x: this.x, y: this.y }), // (picked up on the way: nobody waits for ever)
        onComplete: () => {
          this.roll = null;
          this.sprite.stop();
          resolve({ x: this.x, y: this.y });
        },
      });
      // a little squash on impact
      this.scene.tweens.add({ targets: this.sprite, scaleY: { from: 0.8, to: 1 }, duration: 180, ease: 'Back.Out' });
    });
  }

  /** Whoever waits for it to come to rest goes on. */
  stopRoll() {
    const roll = this.roll;
    this.roll = null;
    roll?.stop();
    this.sprite.stop();
  }

  destroy() {
    this.scene.tweens.killTweensOf(this);
    this.sprite.destroy();
  }
}
