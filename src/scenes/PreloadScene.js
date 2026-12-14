import Phaser from 'phaser';
import { SCENES, COLORS } from '../config/constants.js';
import { view } from '../config/view.js';
import { Data } from '../data/index.js';
import { registerSheetAnimations, registerEggAnimations } from '../systems/AnimationSystem.js';
import { PixelText } from '../ui/PixelText.js';
import { gameState } from '../core/GameState.js';
import { AudioSystem } from '../systems/AudioSystem.js';
import { keepSoundAwake } from '../systems/soundWake.js';
import { TOUCH } from '../config/device.js';

/** Loads every asset listed by the data files, then registers data-driven animations. */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload() {
    const cx = view.w / 2;
    const cy = view.h / 2;
    new PixelText(this, cx, cy - 14, 'Loading...', { origin: [0.5, 0.5], color: COLORS.cream });
    const frame = this.add.rectangle(cx, cy + 4, 122, 8, COLORS.ink).setStrokeStyle(1, COLORS.muted);
    const bar = this.add.rectangle(cx - 59, cy + 4, 0, 4, COLORS.rose).setOrigin(0, 0.5);
    frame.setOrigin(0.5);
    this.load.on('progress', (p) => bar.setSize(Math.round(118 * p), 4));

    this.failed = [];
    this.load.on('loaderror', (file) => {
      // a missing sound never stops the game; missing art does
      if (file.type === 'binary') console.warn('[Preload] missing sound', file.src);
      else this.failed.push(file.src);
    });

    for (const [key, s] of Object.entries(Data.sounds.sfx)) this.load.binary(`sfx_${key}`, s.url);
    // (unpacked by AudioSystem, not by the browser: see systems/flac.js; music and room sounds are fetched by AudioSystem when a place first needs them)

    const A = Data.assets;
    for (const img of A.images) this.load.image(img.key, img.url);
    for (const s of A.spritesheets) this.load.spritesheet(s.key, s.url, { frameWidth: s.frameWidth, frameHeight: s.frameHeight });

    // (older stages are loaded when a pet needs them, see CreatureSheets.js)
    for (const { sprites: { baby } } of Object.values(Data.creatures)) {
      this.load.spritesheet(baby.key, baby.url, { frameWidth: baby.frameWidth, frameHeight: baby.frameHeight });
    }
    for (const egg of Object.values(Data.eggs.eggs)) {
      this.load.spritesheet(egg.sprite.key, egg.sprite.url, { frameWidth: 32, frameHeight: 32 });
    }
    for (const def of Object.values(Data.furniture)) {
      const t = def.texture;
      if (this.textures.exists(t.key)) continue;
      if (t.frameWidth) this.load.spritesheet(t.key, t.url, { frameWidth: t.frameWidth, frameHeight: t.frameHeight });
      else this.load.image(t.key, t.url);
    }
  }

  create() {
    if (this.failed.length) {
      new PixelText(this, 8, 8, `Missing assets:\n${this.failed.join('\n')}\n\nRun: npm run assets`, {
        color: COLORS.danger, maxWidth: view.w - 16,
      });
      console.error('[Preload] failed to load', this.failed);
      return;
    }
    for (const creature of Object.values(Data.creatures)) registerSheetAnimations(this.anims, creature.sprites.baby, creature.animations);
    for (const egg of Object.values(Data.eggs.eggs)) registerEggAnimations(this, egg.sprite.key);
    this.anims.create({ key: 'reveal_rays:spin', frames: this.anims.generateFrameNumbers('reveal_rays', { start: 0, end: 1 }), frameRate: 4, repeat: -1 });
    if (!this.game.audio) {
      this.game.audio = new AudioSystem(this.game, gameState, Data.sounds);
      keepSoundAwake(this.game.sound, { touch: TOUCH });
    }
    this.scene.start(SCENES.MENU);
  }
}
