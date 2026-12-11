import Phaser from 'phaser';
import { frameIndex } from '../data/index.js';

const MAX_STARS = 4;

/** Row of star icons showing a rarity (filled stars + faded empty ones) and its label. */
export class RarityStars extends Phaser.GameObjects.Container {
  constructor(scene, x, y, rarityDef) {
    super(scene, Math.round(x), Math.round(y));
    this.stars = [];
    for (let i = 0; i < MAX_STARS; i++) {
      const s = scene.make.image({ x: i * 11, y: 0, key: 'icons', frame: frameIndex('icons', 'star') }, false).setOrigin(0, 0);
      this.stars.push(s);
      this.add(s);
    }
    this.setRarity(rarityDef);
    scene.add.existing(this);
  }

  get width() { return MAX_STARS * 11 - 1; }

  setRarity(def) {
    this.stars.forEach((s, i) => s.setAlpha(i < def.stars ? 1 : 0.25));
    return this;
  }
}
