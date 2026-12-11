import Phaser from 'phaser';
import { SCENES } from '../config/constants.js';
import { Data } from '../data/index.js';

/** Loads only what the loading screen itself needs (the pixel font), then hands off. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  preload() {
    for (const f of Data.assets.fonts) this.load.bitmapFont(f.key, f.png, f.xml);
  }

  create() {
    this.scene.start(SCENES.PRELOAD);
  }
}
