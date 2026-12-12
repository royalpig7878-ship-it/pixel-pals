import { EVENTS } from '../config/constants.js';

const FADE_PER_SECOND = 0.8; // music volume units per second when cross-fading

/**
 * Plays sound effects and music (Phase 6, early Phase 8 work). One instance per game, created
 * after preloading. Everything else only emits events (see systems/sfx.js and the game events
 * mapped below), so nothing in the simulation depends on audio.
 * Volumes come from GameState settings (sfxVolume, musicVolume, 0..1) times each sound's own
 * volume in sounds.json. Browsers keep audio locked until the first tap/click; music requested
 * before that starts as soon as it unlocks, sound effects before that are skipped.
 */
export class AudioSystem {
  constructor(game, state, data) {
    this.sound = game.sound;
    this.state = state;
    this.data = data;
    this.lastPlayed = new Map();
    this.current = null; // { key, sound }
    this.wanted = null;
    this.fading = [];

    const ev = state.events;
    ev.on(EVENTS.SFX, (key, opts) => this.play(key, opts));
    ev.on(EVENTS.MUSIC, (key) => this.music(key));
    ev.on(EVENTS.SETTINGS_CHANGED, () => this.applyVolume());
    // game events that always sound the same
    ev.on(EVENTS.COINS_CHANGED, (_, delta) => delta && this.play(delta > 0 ? 'coin' : 'buy'));
    ev.on(EVENTS.ACHIEVEMENT_UNLOCKED, () => this.play('achievement'));
    ev.on(EVENTS.DAILY_TASK_DONE, () => this.play('task'));
    ev.on(EVENTS.NEW_DAY, () => this.play('newday'));
    ev.on(EVENTS.PET_STAGE_CHANGED, () => this.play('fanfare'));
    ev.on(EVENTS.PERSONALITY_DISCOVERED, () => this.play('sparkle'));
    ev.on(EVENTS.PET_CONDITION_CHANGED, (_, change) => {
      if (change?.event === 'sick') this.play('sneeze');
      else if (change?.event === 'recovered') this.play('happy');
    });
    ev.on(EVENTS.PET_SLEEP_CHANGED, (sleeping) => sleeping && this.play('yawn'));
    ev.on(EVENTS.UI_MODAL, (open) => this.play(open ? 'open' : 'close'));

    if (this.sound.locked) this.sound.once('unlocked', () => this.music(this.wanted));
    game.events.on('step', (_, delta) => this.fade(delta));
  }

  get sfxVolume() { return this.state.settings.sfxVolume ?? 0.8; }
  get musicVolume() { return this.state.settings.musicVolume ?? 0.6; }

  play(key, { volume = 1, rate = 1 } = {}) {
    const def = this.data.sfx[key];
    if (!def) {
      console.warn(`[Audio] unknown sound '${key}'`);
      return;
    }
    if (this.sound.locked || this.sfxVolume <= 0) return;
    const now = performance.now();
    if (now - (this.lastPlayed.get(key) ?? -1e9) < (def.minGap ?? 0.03) * 1000) return;
    this.lastPlayed.set(key, now);
    const vary = def.vary ? 1 + (Math.random() * 2 - 1) * def.vary : 1;
    this.sound.play(`sfx_${key}`, { volume: def.volume * this.sfxVolume * volume, rate: rate * vary });
  }

  musicTarget(key) {
    return (this.data.music[key]?.volume ?? 0.5) * this.musicVolume;
  }

  /** Cross-fade to a music loop (null = silence). */
  music(key) {
    this.wanted = key;
    if (this.sound.locked) return;
    if (this.current?.key === key && this.current.sound.isPlaying) return;
    if (this.current) this.fadeOut(this.current.sound);
    this.current = null;
    if (!key || this.musicVolume <= 0 || !this.data.music[key]) return;
    const sound = this.sound.add(`music_${key}`, { loop: true, volume: 0 });
    sound.level = 0; // our own copy: the audio engine's value lags behind setVolume
    sound.play();
    this.current = { key, sound };
    this.fading.push({ sound, target: this.musicTarget(key), stop: false });
  }

  fadeOut(sound) {
    this.fading = this.fading.filter((f) => f.sound !== sound);
    this.fading.push({ sound, target: 0, stop: true });
  }

  /** Settings changed: follow the music volume (starting or stopping the loop if needed). */
  applyVolume() {
    if (this.musicVolume <= 0) {
      if (this.current) this.fadeOut(this.current.sound);
      this.current = null;
      return;
    }
    if (!this.current) return this.music(this.wanted);
    this.fading = this.fading.filter((f) => f.sound !== this.current.sound);
    this.current.sound.level = this.musicTarget(this.current.key);
    this.current.sound.setVolume(this.current.sound.level);
  }

  fade(delta) {
    if (!this.fading.length) return;
    const step = FADE_PER_SECOND * (Math.min(delta, 100) / 1000);
    for (const f of [...this.fading]) {
      const v = f.sound.level;
      const next = v < f.target ? Math.min(f.target, v + step) : Math.max(f.target, v - step);
      f.sound.level = next;
      f.sound.setVolume(next);
      if (next === f.target) {
        this.fading.splice(this.fading.indexOf(f), 1);
        if (f.stop) f.sound.destroy();
      }
    }
  }
}
