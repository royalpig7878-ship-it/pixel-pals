import Phaser from 'phaser';
import { SCENES, COLORS } from '../config/constants.js';
import { view, keepLayout, followView } from '../config/view.js';
import { Data, frameIndex } from '../data/index.js';
import { animKey, EGG_FRAMES } from '../systems/AnimationSystem.js';
import { PixelText } from '../ui/PixelText.js';
import { sfx } from '../systems/sfx.js';
import { PixelButton } from '../ui/PixelButton.js';
import { NineSlice } from '../ui/NineSlice.js';
import { RarityStars } from '../ui/RarityStars.js';
import { LookCover } from '../entities/LookCover.js';

let CX = 240;
let CY = 128; // egg / creature feet line
const SCALE = 3; // integer scale keeps the pixels square

/**
 * Hatching cutscene + creature reveal, drawn over the paused HomeScene.
 * It changes no game state: the egg only becomes a pet when the player confirms a name
 * (NamingScene -> gameState.hatch), so closing the tab mid-way simply replays it.
 */
export class HatchScene extends Phaser.Scene {
  constructor() {
    super(SCENES.HATCH);
  }

  init(data) {
    CX = view.w / 2;
    CY = view.tall ? Math.round(view.h * 0.42) : 128;
    this.data_ = data;
    this.leaving = false;
    this.eggDef = Data.eggs.eggs[data.eggType];
    this.creature = Data.creatures[data.creatureId];
    this.from = data.from ?? { x: CX, y: CY };
    this.revealed = false;
    this.skipRequested = false;
  }

  create() {
    this.dim = this.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0).setOrigin(0, 0).setInteractive();
    this.rays = this.add.sprite(CX, CY - 48, 'reveal_rays', 0).setAlpha(0).setScale(2);
    this.glow = this.add.image(CX, CY - 48, 'glow_warm').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(1.2);
    this.egg = this.add.sprite(this.from.x, this.from.y, this.eggDef.sprite.key, EGG_FRAMES.whole).setOrigin(0.5, 1);
    this.flash = this.add.rectangle(0, 0, view.w, view.h, 0xffffff, 0).setOrigin(0, 0).setDepth(50);
    this.hint = new PixelText(this, CX, view.h - 14, 'Something is happening...', { origin: [0.5, 0], color: COLORS.muted }).setAlpha(0);
    // turned while it hatches: the show goes on as it is; afterwards it is drawn again to fit
    if (this.data_.revealed) return this.reveal();
    const layout = keepLayout(this);
    const again = () => layout.changed && this.revealed && !this.leaving && this.scene.restart({ ...this.data_, revealed: true });
    followView(this, again);
    this.run().then(again);
  }

  /** The end of the show at once. */
  reveal() {
    followView(this, () => !this.leaving && this.scene.restart(this.data_));
    this.dim.fillAlpha = 0.78;
    this.egg.setVisible(false);
    this.rays.setAlpha(1).play('reveal_rays:spin');
    this.glow.setAlpha(0.5);
    const { key } = this.creature.sprites.baby;
    this.pet = this.add.sprite(CX, CY, key, 0).setOrigin(0.5, 1).setScale(SCALE).setDepth(12);
    this.pet.play(animKey(key, 'idle'));
    this.coverPet();
    this.showInfo();
  }

  /** Promise-based tween/delay helpers make the cutscene read top-to-bottom. */
  tween(cfg) {
    return new Promise((resolve) => this.tweens.add({ ...cfg, onComplete: () => resolve() }));
  }

  delay(ms) {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }

  async shake(strength, times, gap = 45) {
    const x = CX;
    for (let i = 0; i < times; i++) {
      this.egg.x = x + (i % 2 ? -strength : strength);
      await this.delay(gap);
    }
    this.egg.x = x;
  }

  shellBits(count, spread = 60) {
    const tint = Phaser.Display.Color.HexStringToColor(this.eggDef.shellColor).color;
    for (let i = 0; i < count; i++) {
      const bit = this.add.image(CX, CY - 40, 'fx', frameIndex('fx', 'shell')).setScale(2).setTint(tint).setDepth(20);
      const dx = Phaser.Math.Between(-spread, spread);
      const up = Phaser.Math.Between(20, 50);
      this.tweens.add({ targets: bit, x: CX + dx, duration: 700, ease: 'Linear' });
      this.tweens.add({
        targets: bit, y: CY - 40 - up, duration: 260, ease: 'Quad.Out',
        onComplete: () => this.tweens.add({ targets: bit, y: CY + Phaser.Math.Between(0, 10), alpha: 0, duration: 520, ease: 'Quad.In', onComplete: () => bit.destroy() }),
      });
    }
  }

  async run() {
    // 1. darken the room and lift the egg to centre stage
    this.tweens.add({ targets: this.dim, fillAlpha: 0.78, duration: 500 });
    await this.tween({ targets: this.egg, x: CX, y: CY, scale: SCALE, duration: 700, ease: 'Sine.InOut' });
    this.tweens.add({ targets: this.hint, alpha: 1, duration: 300 });

    // 2. wobble, crack, wobble harder...
    for (let stage = 1; stage <= 3; stage++) {
      await this.shake(stage, 4 + stage * 2, 60 - stage * 10);
      this.egg.setFrame(EGG_FRAMES.crack[stage]);
      sfx('crack');
      this.cameras.main.shake(120, 0.004 * stage);
      this.shellBits(stage + 1, 30);
      if (stage === 3) this.tweens.add({ targets: this.glow, alpha: 0.9, duration: 600 });
      await this.delay(520 - stage * 80);
    }
    await this.shake(3, 12, 25);

    // 3. pop!
    sfx('crash', { volume: 0.5, rate: 1.4 });
    this.flash.setFillStyle(0xffffff, 1);
    this.tweens.add({ targets: this.flash, fillAlpha: 0, duration: 650, ease: 'Quad.Out' });
    this.egg.setVisible(false);
    this.hint.setVisible(false);
    this.shellBits(14);
    const bottom = this.add.sprite(CX, CY, this.eggDef.sprite.key, EGG_FRAMES.bottomShell).setOrigin(0.5, 1).setScale(SCALE).setDepth(10);
    const top = this.add.sprite(CX, CY, this.eggDef.sprite.key, EGG_FRAMES.topShell).setOrigin(0.5, 1).setScale(SCALE).setDepth(11);
    this.tweens.add({ targets: top, y: CY - 70, x: CX + 50, angle: 90, duration: 420, ease: 'Quad.Out',
      onComplete: () => this.tweens.add({ targets: top, y: view.h + 60, angle: 200, duration: 600, ease: 'Quad.In' }) });
    this.tweens.add({ targets: bottom, alpha: 0, y: CY + 12, delay: 500, duration: 500 });

    // 4. reveal
    this.rays.play('reveal_rays:spin');
    this.tweens.add({ targets: this.rays, alpha: 1, duration: 400 });
    this.tweens.add({ targets: this.glow, alpha: 0.5, duration: 800 });
    const key = this.creature.sprites.baby.key;
    this.pet = this.add.sprite(CX, CY, key, 0).setOrigin(0.5, 1).setScale(0).setDepth(12);
    this.pet.play(animKey(key, 'idle'));
    this.coverPet();
    await this.tween({ targets: this.pet, scale: SCALE, duration: 420, ease: 'Back.Out' });
    sfx('fanfare');
    this.celebrate();
    this.showInfo();
  }

  /** The coat and eyes this pet hatches with (ADR-51), over the pet as it grows into view. */
  coverPet() {
    if (!this.data_.look) return;
    const cover = new LookCover(this, this.pet).set(this.data_.look);
    const follow = () => cover.sync(12.5);
    this.events.on('postupdate', follow);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.events.off('postupdate', follow); cover.destroy(); });
  }

  celebrate() {
    const key = this.creature.sprites.baby.key;
    this.pet.play(animKey(key, 'happy'));
    this.pet.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => this.pet.play(animKey(key, 'idle')));
    for (let i = 0; i < 6; i++) {
      const fx = i % 2 ? 'heart' : 'sparkle';
      const px = CX + Phaser.Math.Between(-50, 50);
      const py = CY - Phaser.Math.Between(40, 90);
      const img = this.add.image(px, py, 'fx', frameIndex('fx', fx)).setScale(2).setDepth(30).setAlpha(0);
      this.tweens.add({ targets: img, alpha: { from: 1, to: 0 }, y: py - 24, delay: i * 110, duration: 1000, ease: 'Sine.Out', onComplete: () => img.destroy() });
    }
  }

  showInfo() {
    this.revealed = true;
    const c = this.creature;
    const rarity = Data.eggs.rarities[c.rarity];
    const { tall } = view;
    const w = tall ? 258 : 300, h = tall ? 92 : 74, x = CX - w / 2, y = CY + (tall ? 24 : 12);
    const layer = this.add.container(0, 12).setAlpha(0).setDepth(40);
    const panel = new NineSlice(this, x, y, w, h, 'panels', 0);
    const title = new PixelText(this, x + 10, y + 8, `It's a ${c.name}!`, { ink: true });
    const stars = new RarityStars(this, x + w - 10 - 43, y + 7, rarity);
    const label = new PixelText(this, x + w - 58, y + 8, rarity.label, { ink: true, origin: [1, 0] });
    const desc = new PixelText(this, x + 10, y + 22, c.description, { ink: true, maxWidth: w - 20 });
    const btn = new PixelButton(this, CX, y + h - (tall ? 0 : 4), tall ? 130 : 96, tall ? 30 : 20, 'Name it!', () => this.toNaming());
    btn.setFocused(true);
    layer.add([panel, title, stars, label, desc, btn]);
    this.tweens.add({ targets: layer, alpha: 1, y: 0, duration: 350, ease: 'Back.Out' });

    const k = this.input.keyboard.addKeys('ENTER,SPACE');
    k.ENTER.on('down', () => this.toNaming());
    k.SPACE.on('down', () => this.toNaming());
    this.pet.setInteractive({ useHandCursor: true });
    this.pet.on('pointerdown', () => this.celebrate());
  }

  toNaming() {
    if (!this.revealed || this.leaving) return;
    this.leaving = true;
    this.scene.start(SCENES.NAMING, { creatureId: this.creature.id });
  }
}
