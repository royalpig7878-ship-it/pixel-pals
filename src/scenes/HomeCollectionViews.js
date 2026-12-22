import Phaser from 'phaser';
import { gameState } from '../core/GameState.js';
import { EVENTS } from '../config/constants.js';
import { sfx } from '../systems/sfx.js';

/**
 * The home screen's part in evolution and collectibles (ADR-51): offering a rare form when the pet
 * the player is with can take one, and the messages for finished treasure sets and the mystery egg.
 * Mixed into HomeScene; `wireCollections()` runs in create().
 */
export const HomeCollectionViews = {
  wireCollections() {
    const ev = gameState.events;
    this.rareAsked = new Set(); // asked this visit and told "later": not again until the next one
    ev.on(EVENTS.SET_DONE, (s) => this.onSetDone(s), this);
    ev.on(EVENTS.MYSTERY_EGG, () => sfx('achievement'), this);
    ev.on(EVENTS.PET_CHANGED, () => this.rareAsked.clear(), this);
    // goals can be met at any time (a new award, a trick, a crystal): look now and then
    const timer = this.time.addEvent({ delay: 12_000, loop: true, callback: () => this.offerRare() });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => timer.remove(false));
    this.time.delayedCall(2500, () => this.offerRare());
  },

  /** If the pet could take a rare form, ask the player (once a visit unless they decide). */
  offerRare() {
    if (this.offeringRare || !this.pet || !this.behavior || this.blocked || this.behavior.uninterruptible) return;
    if (gameState.pet?.sleeping || this.scene.isPaused() || this.scene.isSleeping()) return;
    const form = gameState.rareOffer();
    if (!form || this.rareAsked.has(form)) return;
    this.offeringRare = true;
    gameState.events.emit(EVENTS.RARE_MENU, {
      form,
      resolve: (choice) => {
        this.offeringRare = false;
        if (choice === 'take') {
          if (!gameState.takeRareForm(form)) this.rareAsked.add(form);
          return;
        }
        if (choice === 'keep') {
          gameState.declineRareForm(form);
          gameState.events.emit(EVENTS.TOAST, 'Changed your mind? The collection book in the journal can still do it.', 3600);
          return;
        }
        this.rareAsked.add(form);
      },
    });
  },

  /** A treasure set is complete: where its prize went. */
  onSetDone({ name, coins, item }) {
    sfx('achievement');
    // (the memory already says which prize: this says where it went)
    const text = `${name} set: ${coins ? `+${coins} coins. ` : ''}${item ? `The ${item} is waiting in Decorate.` : ''}`;
    this.time.delayedCall(1600, () => gameState.events.emit(EVENTS.TOAST, text.trim(), 4600));
    this.pet?.burst('star', 5, { spread: 14, rise: 22, delayStep: 60 });
  },
};
