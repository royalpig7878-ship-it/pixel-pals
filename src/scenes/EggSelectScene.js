import Phaser from 'phaser';
import { SCENES, GAME_WIDTH, GAME_HEIGHT, COLORS } from '../config/constants.js';
import { Data } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { rollEggOffer, creatureOdds } from '../systems/EggSystem.js';
import { animKey } from '../systems/AnimationSystem.js';
import { formatDuration } from '../systems/TimeSystem.js';
import { PixelText } from '../ui/PixelText.js';
import { PixelButton } from '../ui/PixelButton.js';
import { NineSlice } from '../ui/NineSlice.js';
import { RarityStars } from '../ui/RarityStars.js';

const EGG_Y = 124;
const SLOT_GAP = 120;

/**
 * Pick one of a few offered eggs. Which eggs are offered, their rarity and their hatch
 * pools all come from eggs.json; this scene only presents them.
 */
export class EggSelectScene extends Phaser.Scene {
  constructor() {
    super(SCENES.EGG_SELECT);
  }

  create() {
    this.leaving = false;
    this.cameras.main.fadeIn(350, 26, 20, 35);
    this.add.image(0, 0, 'menu_dusk').setOrigin(0, 0);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.night, 0.35).setOrigin(0, 0);

    new PixelText(this, GAME_WIDTH / 2, 14, 'Choose your egg', { origin: [0.5, 0], color: COLORS.cream });
    new PixelText(this, GAME_WIDTH / 2, 26, 'Something is waiting to meet you.', { origin: [0.5, 0], color: COLORS.muted });

    this.offer = rollEggOffer(Data.eggs);
    const x0 = GAME_WIDTH / 2 - ((this.offer.length - 1) * SLOT_GAP) / 2;
    this.slots = this.offer.map((id, i) => this.createSlot(id, x0 + i * SLOT_GAP));

    this.pointer = this.add.image(0, 0, 'pointer').setDepth(5);
    this.createInfoPanel();

    this.chooseBtn = new PixelButton(this, GAME_WIDTH / 2 + 46, GAME_HEIGHT - 16, 84, 20, 'Choose', () => this.choose());
    this.backBtn = new PixelButton(this, GAME_WIDTH / 2 - 46, GAME_HEIGHT - 16, 84, 20, 'Back', () => this.back());
    this.chooseBtn.setFocused(true);

    const k = this.input.keyboard.addKeys('LEFT,RIGHT,A,D,ENTER,SPACE,ESC');
    k.LEFT.on('down', () => this.select(this.index - 1));
    k.A.on('down', () => this.select(this.index - 1));
    k.RIGHT.on('down', () => this.select(this.index + 1));
    k.D.on('down', () => this.select(this.index + 1));
    k.ENTER.on('down', () => this.choose());
    k.SPACE.on('down', () => this.choose());
    k.ESC.on('down', () => this.back());

    this.index = -1;
    this.select(0);
  }

  createSlot(eggId, x) {
    const def = Data.eggs.eggs[eggId];
    const cushion = this.add.image(x, EGG_Y + 6, 'cushion').setScale(2);
    const egg = this.add.sprite(x, EGG_Y, def.sprite.key, 0).setOrigin(0.5, 1).setScale(2);
    egg.setInteractive({ useHandCursor: true, pixelPerfect: false });
    const slot = { id: eggId, def, x, egg, cushion };
    egg.on('pointerdown', () => {
      const i = this.slots.indexOf(slot);
      if (i === this.index) this.choose();
      else this.select(i);
    });
    // idle wobble at random intervals so the eggs feel alive
    const wobble = () => {
      if (!egg.active) return;
      egg.play(animKey(def.sprite.key, 'wobble'));
      this.time.delayedCall(Phaser.Math.Between(2500, 6000), wobble);
    };
    this.time.delayedCall(Phaser.Math.Between(600, 3000), wobble);
    return slot;
  }

  createInfoPanel() {
    const w = 300, h = 62, x = GAME_WIDTH / 2 - w / 2, y = 156;
    new NineSlice(this, x, y, w, h, 'panels', 0);
    this.infoName = new PixelText(this, x + 10, y + 8, '', { ink: true });
    this.infoStars = new RarityStars(this, x + w - 10 - 43, y + 7, Data.eggs.rarities.common);
    this.infoRarity = new PixelText(this, x + w - 58, y + 8, '', { ink: true, origin: [1, 0] });
    this.infoDesc = new PixelText(this, x + 10, y + 22, '', { ink: true, maxWidth: w - 20 });
    this.infoMeta = new PixelText(this, x + 10, y + h - 16, '', { ink: true });
  }

  select(i) {
    const n = this.slots.length;
    const next = ((i % n) + n) % n;
    if (next === this.index) return;
    const prev = this.slots[this.index];
    if (prev) {
      this.tweens.killTweensOf(prev.egg);
      this.tweens.add({ targets: prev.egg, y: EGG_Y, duration: 150 });
      prev.cushion.setAlpha(0.8);
    }
    this.index = next;
    const slot = this.slots[next];
    slot.cushion.setAlpha(1);
    this.tweens.killTweensOf(slot.egg);
    this.tweens.add({ targets: slot.egg, y: EGG_Y - 6, duration: 180, ease: 'Back.Out',
      onComplete: () => this.tweens.add({ targets: slot.egg, y: EGG_Y - 8, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' }) });

    this.tweens.killTweensOf(this.pointer);
    this.pointer.setPosition(slot.x, EGG_Y - 80);
    this.tweens.add({ targets: this.pointer, y: EGG_Y - 77, duration: 350, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    const def = slot.def;
    const rarity = Data.eggs.rarities[def.rarity];
    const possible = creatureOdds(def, Data.creatures, Data.eggs.rarities).length;
    this.infoName.setText(def.name);
    this.infoRarity.setText(rarity.label);
    this.infoStars.setRarity(rarity);
    this.infoDesc.setText(def.description);
    this.infoMeta.setText(`Hatches in ~${formatDuration(def.hatchMinutes * 60_000)}   ${'•'}   ${possible} possible creatures`);
  }

  choose() {
    if (this.leaving) return;
    this.leaving = true;
    const slot = this.slots[this.index];
    gameState.newEgg({ eggType: slot.id, roomId: 'bedroom' });
    gameState.data.flags.justGotEgg = true;
    gameState.save();
    slot.egg.play(animKey(slot.def.sprite.key, 'wobble'));
    this.tweens.add({ targets: slot.egg, y: EGG_Y - 20, duration: 220, yoyo: true, ease: 'Quad.Out' });
    this.time.delayedCall(450, () => {
      this.cameras.main.fadeOut(350, 26, 20, 35);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.HOME));
    });
  }

  back() {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(250, 26, 20, 35);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.MENU));
  }
}
