import { EVENTS } from '../config/constants.js';

const FADE_PER_SECOND = 0.8; // loop volume units per second when cross-fading
const KEEP_LOOPS = 3; // decoded loops are big in memory: only the last few stay

/**
 * Plays sound effects and two looping channels: music and room ambience (ADR-34). One instance
 * per game, created after preloading. Everything else only emits events (see systems/sfx.js and
 * the game events mapped below), so nothing in the simulation depends on audio.
 * Volumes come from GameState settings (sfxVolume, musicVolume, ambienceVolume, 0..1) times each
 * sound's own volume in sounds.json. Loops are fetched when a place first needs them. Browsers
 * keep audio locked until the first tap/click; loops requested before that start as soon as it
 * unlocks, sound effects before that are skipped.
 */
export class AudioSystem {
  constructor(game, state, data) {
    this.game = game;
    this.sound = game.sound;
    this.state = state;
    this.data = data;
    this.lastPlayed = new Map();
    this.channels = {
      music: { setting: 'musicVolume', wanted: null, current: null },
      ambience: { setting: 'ambienceVolume', wanted: null, current: null },
    };
    this.fading = [];
    this.loading = new Map(); // cache key -> promise
    this.recent = []; // loop cache keys, most recent last

    const ev = state.events;
    ev.on(EVENTS.SFX, (key, opts) => this.play(key, opts));
    ev.on(EVENTS.MUSIC, (key) => this.loop('music', key));
    ev.on(EVENTS.AMBIENCE, (key) => this.loop('ambience', key));
    ev.on(EVENTS.SETTINGS_CHANGED, () => this.applyVolume());
    // game events that always sound the same
    ev.on(EVENTS.COINS_CHANGED, (_, delta) => delta && this.play(delta > 0 ? 'coin' : 'buy'));
    ev.on(EVENTS.ACHIEVEMENT_UNLOCKED, () => this.play('achievement'));
    ev.on(EVENTS.DAILY_TASK_DONE, () => this.play('task'));
    ev.on(EVENTS.NEW_DAY, () => this.play('newday'));
    ev.on(EVENTS.PET_STAGE_CHANGED, () => this.play('fanfare'));
    ev.on(EVENTS.PERSONALITY_DISCOVERED, () => this.play('sparkle'));
    ev.on(EVENTS.MEMORY_ADDED, (mem) => mem.type === 'birthday' && this.play('birthday'));
    ev.on(EVENTS.PET_CONDITION_CHANGED, (_, change) => {
      if (change?.event === 'sick') this.play('sneeze');
      else if (change?.event === 'recovered') this.play('happy');
    });
    ev.on(EVENTS.PET_SLEEP_CHANGED, (sleeping) => sleeping && this.play('yawn'));
    ev.on(EVENTS.UI_MODAL, (open) => this.play(open ? 'open' : 'close'));

    if (this.sound.locked) this.sound.once('unlocked', () => this.applyVolume());
    game.events.on('step', (_, delta) => this.fade(delta));
  }

  volumeOf(setting) { return this.state.settings[setting] ?? 0.7; }

  play(key, { volume = 1, rate = 1 } = {}) {
    const def = this.data.sfx[key];
    if (!def) {
      console.warn(`[Audio] unknown sound '${key}'`);
      return;
    }
    const level = this.volumeOf('sfxVolume');
    if (this.sound.locked || level <= 0 || !this.game.cache.audio.exists(`sfx_${key}`)) return;
    const now = performance.now();
    if (now - (this.lastPlayed.get(key) ?? -1e9) < (def.minGap ?? 0.03) * 1000) return;
    this.lastPlayed.set(key, now);
    const vary = def.vary ? 1 + (Math.random() * 2 - 1) * def.vary : 1;
    this.sound.play(`sfx_${key}`, { volume: def.volume * level * volume, rate: rate * vary });
  }

  // ------------------------------------------------------------------ loops
  target(channel, key) {
    return (this.data[channel][key]?.volume ?? 0.5) * this.volumeOf(this.channels[channel].setting);
  }

  /** Cross-fade a channel to another loop (null = silence). */
  async loop(channel, key) {
    const c = this.channels[channel];
    key ??= null;
    c.wanted = key;
    if (this.sound.locked) return;
    if (c.current && c.current.key === key) return;
    const def = this.data[channel][key];
    const silent = !def || this.volumeOf(c.setting) <= 0;
    // the old loop keeps playing until the new one is ready
    if (!silent && !(await this.fetchLoop(`${channel}_${key}`, def.url))) return;
    if (c.wanted !== key || (!silent && (c.current?.key === key || this.volumeOf(c.setting) <= 0))) return; // changed again meanwhile
    if (c.current) this.fadeTo(c.current.sound, 0, true);
    c.current = null;
    if (silent) return;
    const sound = this.sound.add(`${channel}_${key}`, { loop: true, volume: 0 });
    sound.level = 0; // our own copy: the audio engine's value lags behind setVolume
    sound.play();
    c.current = { key, sound };
    this.fadeTo(sound, this.target(channel, key));
  }

  /** Download and decode a loop once. Resolves false if it cannot be had (offline, blocked). */
  fetchLoop(cacheKey, url) {
    this.recent = [...this.recent.filter((k) => k !== cacheKey), cacheKey];
    const cache = this.game.cache.audio;
    if (cache.exists(cacheKey)) return Promise.resolve(true);
    const context = this.sound.context;
    if (!context) return Promise.resolve(false); // no Web Audio: effects only
    if (!this.loading.has(cacheKey)) {
      const load = fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
        .then((data) => context.decodeAudioData(data))
        .then((buffer) => { cache.add(cacheKey, buffer); return true; })
        .catch((err) => { console.warn(`[Audio] could not load ${url}`, err); return false; })
        .finally(() => this.loading.delete(cacheKey));
      this.loading.set(cacheKey, load);
    }
    return this.loading.get(cacheKey);
  }

  /** Drop decoded loops that have not been used for a while. */
  trim() {
    const playing = new Set(this.sound.sounds.map((s) => s.key));
    for (const k of this.recent.slice(0, -KEEP_LOOPS)) {
      if (playing.has(k)) continue;
      this.game.cache.audio.remove(k);
      this.recent.splice(this.recent.indexOf(k), 1);
    }
  }

  /** Settings changed: follow the volumes (starting or stopping loops if needed). */
  applyVolume() {
    for (const [name, c] of Object.entries(this.channels)) {
      const on = this.volumeOf(c.setting) > 0;
      if (!on || !c.current) {
        if (on && c.wanted) this.loop(name, c.wanted);
        else if (c.current) { this.fadeTo(c.current.sound, 0, true); c.current = null; }
        continue;
      }
      this.fading = this.fading.filter((f) => f.sound !== c.current.sound);
      c.current.sound.level = this.target(name, c.current.key);
      c.current.sound.setVolume(c.current.sound.level);
    }
  }

  fadeTo(sound, target, stop = false) {
    this.fading = this.fading.filter((f) => f.sound !== sound);
    this.fading.push({ sound, target, stop });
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
        if (f.stop) {
          f.sound.destroy();
          this.trim();
        }
      }
    }
  }
}
