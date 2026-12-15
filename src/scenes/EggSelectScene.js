import Phaser from 'phaser';
import { SCENES, COLORS } from '../config/constants.js';
import { view, followView } from '../config/view.js';
import { Data, frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { rollEggOffer, creatureOdds } from '../systems/EggSystem.js';
import { animKey } from '../systems/AnimationSystem.js';
import { formatDuration } from '../systems/TimeSystem.js';
import { sfx } from '../systems/sfx.js';
import { PixelText } from '../ui/PixelText.js';
import { PixelButton } from '../ui/PixelButton.js';
import { NineSlice } from '../ui/NineSlice.js';
import { RarityStars } from '../ui/RarityStars.js';

/** Feet of the eggs, the distance between them, and the panel about the chosen one. */
const place = () => (view.tall
  ? { eggY: Math.round(view.h * 0.4), gap: 84, infoW: 258, infoH: 98, infoY: Math.round(view.h * 0.4) + 30, buttonY: view.h - 30, bw: 110, bh: 32 }
  : { eggY: 124, gap: 120, infoW: 300, infoH: 62, infoY: 156, buttonY: view.h - 16, bw: 84, bh: 20 });

/**
 * Pick one of a few offered eggs. Which eggs are offered, their rarity and their hatch
 * pools all come from eggs.json; this scene only presents them.
 *
 * init { family } = another egg beside the pets: today's eggs, with a price (ADR-40).
 * Otherwise it is the start of a new game. { from } is the scene to go back to.
 */
export class EggSelectScene extends Phaser.Scene {
  constructor() {
    super(SCENES.EGG_SELECT);
  }

  init(data) {
    this.family = !!data?.family;
    this.from = data?.from ?? (this.family ? SCENES.HOME : SCENES.MENU);
  }

  create() {
    this.leaving = false;
    const { keep } = this; // the phone was turned: the same eggs again
    this.keep = null;
    followView(this, () => {
      if (this.leaving) return;
      this.keep = { offer: this.offer, index: this.index };
      this.scene.restart({ family: this.family, from: this.from });
    });
    const { tall } = view;
    const at = (this.at = place());
    this.cameras.main.fadeIn(350, 26, 20, 35);
    if (tall) this.add.image(0, view.h, 'menu_dusk_tall').setOrigin(0, 1);
    else this.add.image(0, 0, 'menu_dusk').setOrigin(0, 0);
    this.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0.35).setOrigin(0, 0);

    new PixelText(this, view.w / 2, tall ? 34 : 14, 'Choose your egg', { origin: [0.5, 0], color: COLORS.cream });
    new PixelText(this, view.w / 2, tall ? 50 : 26, this.family ? (gameState.pets.length ? 'A new friend for your family. New eggs arrive every day.' : 'A new egg for your home. This one is a present.') : 'Something is waiting to meet you.', { origin: [0.5, 0], color: COLORS.muted, maxWidth: view.w - 20, align: 'center' });

    if (this.family) this.createPurse();
    this.offer = keep?.offer ?? (this.family ? gameState.eggOffer() : rollEggOffer(Data.eggs));
    const x0 = view.w / 2 - ((this.offer.length - 1) * at.gap) / 2;
    this.slots = this.offer.map((id, i) => this.createSlot(id, x0 + i * at.gap));

    this.pointer = this.add.image(0, 0, 'pointer').setDepth(5);
    this.createInfoPanel();

    this.chooseBtn = new PixelButton(this, view.w / 2 + at.bw / 2 + 4, at.buttonY, at.bw, at.bh, 'Choose', () => this.choose());
    this.backBtn = new PixelButton(this, view.w / 2 - at.bw / 2 - 4, at.buttonY, at.bw, at.bh, 'Back', () => this.back());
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
    this.select(keep?.index ?? 0);
  }

  createSlot(eggId, x) {
    const EGG_Y = this.at.eggY;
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

  /** The player's coins, top right. */
  createPurse() {
    const text = new PixelText(this, view.w - 12, 12, String(gameState.coins), { color: COLORS.gold, origin: [1, 0] });
    this.add.image(view.w - 20 - text.textWidth, 16, 'icons', frameIndex('icons', 'coin'));
  }

  createInfoPanel() {
    const { infoW: w, infoH: h, infoY: y } = this.at, x = view.w / 2 - w / 2;
    new NineSlice(this, x, y, w, h, 'panels', 0);
    this.infoName = new PixelText(this, x + 10, y + 8, '', { ink: true });
    this.infoStars = new RarityStars(this, x + w - 10 - 43, y + 7, Data.eggs.rarities.common);
    this.infoRarity = new PixelText(this, x + w - 58, y + 8, '', { ink: true, origin: [1, 0] });
    this.infoDesc = new PixelText(this, x + 10, y + 22, '', { ink: true, maxWidth: w - 20 });
    this.infoMeta = new PixelText(this, x + 10, y + h - (view.tall ? 30 : 16), '', { ink: true, maxWidth: view.tall ? w - 20 : 0 });
  }

  select(i) {
    const n = this.slots.length;
    const EGG_Y = this.at.eggY;
    const next = ((i % n) + n) % n;
    if (next === this.index) return;
    const prev = this.slots[this.index];
    if (prev) {
      this.tweens.killTweensOf(prev.egg);
      this.tweens.add({ targets: prev.egg, y: EGG_Y, duration: 150 });
      prev.cushion.setAlpha(0.8);
    }
    this.index = next;
    const { tall } = view;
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
    const meta = [`Hatches in ~${formatDuration(def.hatchMinutes * 60_000)}`, `${possible} possible creatures`];
    if (this.family) {
      const fresh = def.pool.filter((e) => !gameState.book[e.creature]).length;
      meta[1] = fresh ? `${fresh} of ${possible} new to you` : 'none new to you';
      const price = gameState.eggPrice(slot.id);
      const ok = price <= gameState.coins;
      meta.push(price ? `${price} coins` : 'A present!');
      this.chooseBtn.setEnabled(ok).setLabel(ok ? 'Choose' : 'Not enough');
    }
    if (tall && meta.length > 2) meta.push(`${meta.splice(1, 1)}`); // time and price together, the rest on the next line
    this.infoMeta.setText(tall ? [meta.slice(0, -1).join(`   ${'•'}   `), meta.at(-1)].join('\n') : meta.join(`   ${'•'}   `));
  }

  choose() {
    if (this.leaving || !this.chooseBtn.enabled) return;
    const slot = this.slots[this.index];
    if (this.family) {
      if (!gameState.addEgg({ eggType: slot.id }).ok) return;
      sfx('buy');
    } else gameState.newEgg({ eggType: slot.id, roomId: 'bedroom' });
    this.leaving = true;
    gameState.data.flags.justGotEgg = true;
    gameState.save();
    slot.egg.play(animKey(slot.def.sprite.key, 'wobble'));
    this.tweens.add({ targets: slot.egg, y: this.at.eggY - 20, duration: 220, yoyo: true, ease: 'Quad.Out' });
    this.time.delayedCall(450, () => {
      this.cameras.main.fadeOut(350, 26, 20, 35);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.HOME));
    });
  }

  back() {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(250, 26, 20, 35);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(this.from));
  }
}
