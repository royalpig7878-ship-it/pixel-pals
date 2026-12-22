import { Data } from '../data/index.js';
import { lookSheet } from '../systems/PetLooks.js';

const LOOK_DATA = { get cfg() { return Data.looks; }, get anchors() { return Data.petAnchors; }, get colours() { return Data.petColours; } };

/**
 * A pet's own look (ADR-51: coat pattern, eye colour, trait) over any sprite that plays a creature
 * sheet, like the Outfit does with wearables: call sync() whenever the sprite moved, changed frame
 * or changed sheet. Inside a container, the cover goes right above the sprite.
 */
export class LookCover {
  constructor(scene, sprite, { container = null } = {}) {
    this.scene = scene;
    this.sprite = sprite;
    this.container = container;
    this.look = null;
    this.key = null;
    this.base = null;
    this.img = scene.make.sprite({ x: sprite.x, y: sprite.y, key: '__DEFAULT' }, false).setOrigin(sprite.originX, sprite.originY).setVisible(false);
    if (container) container.addAt(this.img, container.getIndex(sprite) + 1);
    else scene.add.existing(this.img);
  }

  set(look) {
    this.look = look ?? null;
    this.base = null; // work the texture out again
    this.sync();
    return this;
  }

  sync(depth = null) {
    const s = this.sprite, img = this.img;
    if (!img.scene) return;
    if (!s.scene) { img.setVisible(false); return; }
    if (this.base !== s.texture.key) {
      this.base = s.texture.key;
      this.key = this.look ? lookSheet(this.scene.textures, this.base, this.look, LOOK_DATA) : null;
      if (this.key) img.setTexture(this.key, s.frame.name);
    }
    img.setVisible(!!this.key && s.visible && !s.tintFill);
    if (!this.key) return;
    if (String(img.frame.name) !== String(s.frame.name)) img.setFrame(s.frame.name);
    img.setPosition(s.x, s.y).setFlipX(s.flipX).setRotation(s.rotation).setScale(s.scaleX, s.scaleY).setAlpha(s.alpha);
    if (!this.container) img.setDepth(depth ?? s.depth + 0.05);
    if (s.isTinted) img.setTint(s.tintTopLeft);
    else if (img.isTinted) img.clearTint();
  }

  setMask(mask) { if (mask) this.img.setMask(mask); else this.img.clearMask(); }

  destroy() { this.img.destroy(); }
}
