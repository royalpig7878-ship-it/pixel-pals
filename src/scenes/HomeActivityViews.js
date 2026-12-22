import Phaser from 'phaser';
import { gameState } from '../core/GameState.js';
import { EVENTS, DEPTH, COLORS } from '../config/constants.js';
import { PixelText } from '../ui/PixelText.js';

/**
 * The home screen's part in the room activities (ADR-50): a song on the record player, the fire,
 * the screen "closing its eyes" for hide and seek, bath toys, the water line while swimming, and
 * keeping furniture pictures up to date. Mixed into HomeScene; `wireActivities()` runs in create().
 */
export const HomeActivityViews = {
  wireActivities() {
    const ev = gameState.events;
    const extras = () => this.rooms.extras?.refresh();
    ev.on(EVENTS.NIGHTLIGHT_CHANGED, () => { extras(); this.applyTimeOfDay(); }, this);
    ev.on(EVENTS.FEEDER_CHANGED, extras, this);
    ev.on(EVENTS.GARDEN_THEME, () => this.applyTimeOfDay(), this);
    ev.on(EVENTS.INVENTORY_CHANGED, (id) => gameState.itemDef(id)?.category === 'plush' && extras(), this);
    ev.on(EVENTS.MEMORY_ADDED, (m) => m?.painting && extras(), this);
    ev.on(EVENTS.ROOM_CHANGED, () => { if (this.song) this.playSong(null); }, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.song?.timer?.remove(false));
  },

  /** Hooks the BehaviorSystem gets for the activities. */
  activityHooks() {
    return {
      playSong: (key, opts) => this.playSong(key, opts),
      currentSong: () => (this.song ? gameState.acts.music?.songs.find((s) => s.music === this.song.key)?.id ?? null : null),
      lightFire: (f, minutes) => this.lightFire(f, minutes),
      cover: (on) => this.coverEyes(on),
      floatBathToys: (tub, toys) => this.floatBathToys(tub, toys),
      waterline: (on, y) => {
        this.pet.setWaterline(on ? y : null);
        return () => this.pet?.setWaterline(null);
      },
    };
  },

  /** Play a song instead of the room's music for a while (null: back to the usual). */
  playSong(key, { minutes = null, onEnd = null } = {}) {
    this.song?.timer?.remove(false);
    const end = this.song?.onEnd;
    this.song = key ? { key, onEnd } : null;
    if (key && minutes) this.song.timer = this.time.delayedCall(minutes * 60_000, () => this.playSong(null));
    if (!key) end?.();
    this.applySoundscape();
  },

  /** The music to play now: a song from the record player, or the room's own. */
  songOr(roomMusic) {
    return this.song?.key ?? roomMusic;
  },

  /** Light the fireplace: it burns for a while, also when the pet goes elsewhere and comes back. */
  lightFire(f, minutes) {
    const state = gameState.roomState(this.rooms.current.id);
    state.fireUntil = Date.now() + minutes * 60_000;
    this.rooms.setActive(f, true, 'burning');
    this.time.delayedCall(minutes * 60_000, () => {
      if (this.rooms.byUid(f.uid) === f) this.rooms.setActive(f, false, 'cold');
    });
  },

  /** Hide and seek: the screen closes its eyes and counts while the pet hides. */
  coverEyes(on) {
    if (!on) {
      const c = this.eyes;
      this.eyes = null;
      if (c) this.tweens.add({ targets: c, alpha: 0, duration: 260, onComplete: () => c.destroy() });
      return;
    }
    const cam = this.cameras.main;
    const bg = this.add.rectangle(0, 0, cam.width, cam.height, COLORS.night, 1).setOrigin(0);
    const text = new PixelText(this, cam.width / 2, cam.height / 2 - 4, 'Counting... 1, 2, 3!', { color: COLORS.cream, origin: [0.5, 0.5] });
    this.eyes = this.add.container(0, 0, [bg, text]).setScrollFactor(0).setDepth(DEPTH.FX + 50).setAlpha(0);
    this.tweens.add({ targets: this.eyes, alpha: 1, duration: 200 });
  },

  /** Bath toys bobbing on the water while the bath runs. Returns a function that takes them away. */
  floatBathToys(tub, toys) {
    const imgs = toys.map((toy, i) => {
      const x = tub.x + (i % 2 ? 16 : -14), y = tub.y - 27;
      const img = this.add.image(x, y, 'bath_toys', toy.frame).setOrigin(0.5, 1).setDepth(tub.sprite.depth + 0.5).setFlipX(i % 2 === 1);
      this.tweens.add({ targets: img, y: y - 2, duration: 700 + i * 130, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      if (toy.squirts) {
        img.timer = this.time.addEvent({ delay: 1500, loop: true, callback: () => this.pet?.burst('drop', 1, { spread: 4, rise: 10 }) });
      }
      return img;
    });
    return () => imgs.forEach((img) => { img.timer?.remove(false); this.tweens.killTweensOf(img); img.destroy(); });
  },
};
