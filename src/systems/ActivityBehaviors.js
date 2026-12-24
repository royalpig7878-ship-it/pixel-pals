import { wait, randRange, randInt, pick } from '../core/Cancel.js';
import { gameState } from '../core/GameState.js';
import { EVENTS } from '../config/constants.js';
import { sfx } from './sfx.js';
import { hidingSpot, inSeason } from './RoomActivities.js';

const some = (name) => (/^[aeiou]/i.test(name) ? `an ${name}` : `a ${name}`);
const secs = (s) => `${s.toFixed(1)} s`;

/** Furniture actions handled here (the rest are in BehaviorSystem.useFurniture). */
export const ACTIVITY_ACTIONS = new Set([
  'hideout', 'lullaby', 'nightlight', 'cuddle', 'blowdry', 'music', 'fire', 'marshmallow', 'puzzle', 'paint', 'course',
  'feedbirds', 'swim', 'bake', 'bubblegame', 'dance', 'boardgame', 'claw', 'stack', 'fish', 'contest',
]);
/** Room activities without furniture (rooms.json `behavior`). */
export const ACTIVITY_BEHAVIORS = new Set(['hideSeek', 'bugHunt', 'puddleJump', 'buildSnowman', 'sunbathe', 'cloudWatch', 'gardenView']);

/**
 * The room activities of version 1.9.0 (expansion phase 5, ADR-50). Mixed into BehaviorSystem.prototype
 * like LivingBehaviors: every method gets a CancelToken and gives way to the player at once. The game
 * state side (records, rewards) is in core/ActivityState.js; the rules in RoomActivities.js.
 */
export const ActivityBehaviors = {
  get actsCfg() { return gameState.acts; },

  /** Start one of the actions above, or return null when it is not one of them. */
  activityAction(f, action, t, opts = {}) {
    const cfg = f.action(action);
    if (cfg.game) return this.playMachine(f, cfg, t);
    switch (action) {
      case 'lullaby': return this.lullaby(f, t, opts);
      case 'nightlight': return this.pickNightlight(f, t, opts);
      case 'cuddle': return this.cuddlePlush(f, t, opts);
      case 'blowdry': return this.blowDry(f, t, opts);
      case 'music': return this.putOnMusic(f, t, opts);
      case 'fire': return this.sitByFire(f, t, opts);
      case 'marshmallow': return this.toastMarshmallow(f, t, opts);
      case 'puzzle': return this.solvePuzzle(f, t, opts);
      case 'paint': return this.paintPicture(f, t, opts);
      case 'course': return this.runCourse(f, t, opts);
      case 'feedbirds': return this.fillFeeder(f, t, opts);
      case 'swim': return this.swimIn(f, t, opts);
      case 'bake': return this.bakeAt(f, t, opts);
      case 'contest': return this.enterContest(f, t);
      case 'bathe': return cfg.products ? this.bathWith(f, t, opts) : null;
      default: return null;
    }
  },

  // ------------------------------------------------------------------ the pet's own ideas
  /** Weights for the activities a pet may start by itself (BehaviorSystem.choose). */
  activityWeights(w, n, phase) {
    const has = (pred) => this.rooms.furniture.some((f) => !f.knocked && pred(f));
    const personality = gameState.pet.personality.primary;
    const weather = gameState.weather?.kind ?? 'clear';
    const day = phase === 'morning' || phase === 'day';
    w.doze = this.dozeSpots.length && n.energy < 70 && phase !== 'night' ? (personality === 'lazy' ? 2.4 : 1.1) : 0;
    w.warmUp = has((f) => f.def.category === 'fireplace' && f.active) ? (this.actsCfg.fire?.coldWeather?.includes(weather) ? 4 : 2) : 0;
    w.plushCuddle = has((f) => f.def.showcase === 'plush') && gameState.plushies.length && (!day || n.happiness < 60) ? 1 : 0;
    w.puzzleTime = has((f) => f.hasAction('puzzle')) && n.energy > 30 ? (personality === 'curious' ? 1.6 : 0.7) : 0;
    const garden = this.rooms.garden;
    w.bugHunt = garden?.visitors?.bugs.some((b) => b.alive) && n.energy > 30 ? 1.4 + (w.play ?? 0) * 0.5 : 0;
    w.birdWatch = garden?.visitors?.birds.length ? 2 : 0;
    w.sunbathe = garden && weather === 'clear' && day ? (personality === 'lazy' ? 1.5 : 0.6) : 0;
    w.cloudWatch = garden && weather === 'cloudy' && phase !== 'night' ? 0.8 : 0;
    w.puddleJump = garden?.visitors?.puddle && n.energy > 30 ? 1.5 + (w.play ?? 0) * 0.5 : 0;
  },

  /** Doze off somewhere comfy in this room (not a bed). */
  async doze(t) {
    const spots = this.dozeSpots;
    if (spots.length) await this.dozeOn(pick(spots), t);
  },

  async warmUp(t) {
    const fire = this.rooms.furniture.find((f) => f.def.category === 'fireplace' && f.active);
    if (fire) await this.sitByFire(fire, t);
  },

  async plushCuddle(t) {
    const shelf = this.rooms.furniture.find((f) => f.def.showcase === 'plush');
    if (shelf) await this.cuddlePlush(shelf, t);
  },

  async puzzleTime(t) {
    const box = this.rooms.furniture.find((f) => f.hasAction('puzzle'));
    if (box) await this.solvePuzzle(box, t);
  },

  async birdWatch(t) {
    const f = this.rooms.garden?.visitors?.feeder;
    if (f) await this.watchBirds(f, t);
  },

  // ------------------------------------------------------------------ sleeping (more spots, more poses)
  /** Sleep in the way this pet does (or as the spot suggests). */
  chooseSleepStyle(spot = null) {
    const style = gameState.sleepStyle(spot);
    this.pet.setSleepStyle(style === 'sleep' ? null : style);
  },

  /** Pieces in this room where the pet can doze off (sofa, beanbag, fort, a lit fire...). */
  get dozeSpots() {
    return this.rooms.furniture.filter((f) => f.def.doze && !f.knocked && (f.def.doze.needsActive ? f.active : !f.active));
  },

  /** A daytime doze on a sofa, in the fort, by the fire...: curled up or sprawled out. */
  async dozeOn(f, t) {
    const d = f.def.doze;
    const cfg = this.actsCfg.sleep?.doze ?? { seconds: [9, 14], energy: 8 };
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);
    const spot = { x: f.x + d.spot[0], y: f.y + d.spot[1] };
    this.onFurniture = { furniture: f, spot };
    this.pet.depthOverride = d.inside ? f.sprite.depth - 1 : f.sprite.depth + 1;
    this.pet.play('idle');
    await new Promise((resolve) => this.scene.tweens.add({ targets: this.pet, x: spot.x, y: spot.y, duration: 300, ease: 'Quad.Out', onComplete: resolve }));
    if (t.cancelled) return this.leaveFurniture();
    this.chooseSleepStyle(d);
    this.pet.play('sleep');
    const zzz = this.scene.time.addEvent({ delay: 1900, loop: true, callback: () => this.pet.burst('zed', 1, { spread: 3, rise: 12 }) });
    let ok = false;
    try {
      ok = await wait(this.scene, randRange(cfg.seconds[0] * 1000, cfg.seconds[1] * 1000), t);
    } finally {
      zzz.remove(false);
      if (!this.stopping) {
        this.leaveFurniture();
        this.pet.play('idle');
      }
    }
    if (!ok) return;
    gameState.adjustNeeds({ energy: cfg.energy }, 'doze');
    gameState.noteRestSpot(f.id);
    this.notePastime('nap', f.id);
    this.remember('first_doze', `${this.petName} dozed off on the ${f.def.name.toLowerCase()}.`);
    await this.pet.playOnce('stretch', t);
  },

  /** After a real night's sleep: a nightlight in the room means a sound sleep. */
  afterSleep(deep) {
    if (!deep || !['night', 'morning'].includes(this.scene.phase)) return;
    const nl = gameState.nightlight;
    const here = this.rooms.furniture.some((f) => f.def.category === 'nightlight');
    if (!here || !nl.on || !gameState.sleptSoundly()) return;
    this.pet.showEmote('heart', 1400);
    this.hooks.toast?.(`${this.petName} slept soundly under the ${nl.label.toLowerCase()} nightlight.`);
  },

  // ------------------------------------------------------------------ bedroom
  /** The mobile turns and plays a lullaby: a baby goes to bed and drifts off; older pets just watch. */
  async lullaby(f, t, { byPlayer = false } = {}) {
    const cfg = f.action('lullaby');
    const baby = (cfg.stages ?? ['baby']).includes(gameState.pet.stage);
    this.rooms.setActive(f, true, 'spin');
    this.hooks.playSong?.(cfg.song ?? 'lullaby');
    try {
      const bed = baby ? this.rooms.furnitureWith('nap')[0] : null;
      if (!bed) {
        if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
        this.pet.faceTowards(f.x);
        if (!(await this.pet.playOnce('look', t))) return;
        this.pet.showEmote('note', 1400);
        if (!baby && byPlayer) this.hooks.toast?.(`${this.petName} is too big for the mobile now, but still likes to watch it turn.`);
        gameState.applyActivity('gaze', { happiness: 3 }, { kind: gameState.kindOf('gaze', f.id), byPlayer });
        await this.strike('sit', 4500, t);
        return;
      }
      this.pet.showEmote('note', 1200);
      const ok = await this.napOn(bed, t, { deep: this.needs.energy < 45 });
      if (ok) {
        gameState.applyActivity('lullaby', cfg.needs, { kind: gameState.kindOf('nap', bed.id), byPlayer });
        this.remember(cfg.memory.type, cfg.memory.text.replace('{name}', this.petName));
      }
    } finally {
      if (!this.stopping) this.rooms.setActive(f, false, 'still');
      this.hooks.playSong?.(null);
    }
  },

  /** Pick the nightlight's colour (or switch it off); the pet comes to look. */
  async pickNightlight(f, t, { byPlayer = false } = {}) {
    if (byPlayer && !(await this.chooseNightlight(t))) return;
    return this.lookAtNightlight(f, t);
  },

  /** The colour list (also while the pet sleeps: HomeScene asks without waking it). True if picked. */
  async chooseNightlight(t) {
    const cfg = this.actsCfg.nightlight;
    if (!cfg) return false;
    const now = gameState.nightlight;
    const options = [
      ...cfg.colors.map((c) => ({ id: c.id, label: now.on && now.color === c.id ? `${c.label} (on)` : c.label })),
      { id: 'off', label: now.on ? 'Switch it off' : 'Off (now)' },
    ];
    const choice = await this.hooks.ask?.(EVENTS.PICK_MENU, t, { title: 'Nightlight colour', options });
    if (t.cancelled || !choice) return false;
    gameState.setNightlight(choice === 'off' ? null : choice);
    sfx('click');
    return true;
  },

  /** The pet notices the nightlight's new colour. */
  async lookAtNightlight(f, t) {
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);
    await this.pet.playOnce('look', t);
    this.pet.showEmote(gameState.nightlight.on ? 'sparkle' : 'dots', 1200);
    await this.idleFor(t, 800);
  },

  /** The plush shelf: the pet takes down its favourite plushie and hugs it. */
  async cuddlePlush(f, t, { byPlayer = false } = {}) {
    const cfg = f.action('cuddle');
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);
    const id = gameState.favouritePlush;
    if (!id) {
      await this.pet.playOnce('look', t);
      this.pet.showEmote('dots', 1300);
      if (byPlayer) this.hooks.toast?.('The plush shelf is empty. Win plushies at the claw machine, or look for them in the shop.');
      return this.idleFor(t, 900);
    }
    const def = gameState.itemDef(id);
    if (!(await this.pet.playOnce('look', t))) return;
    this.pet.showThought('food', def.icon, 2400);
    sfx('purr', { volume: 0.6 });
    const hearts = this.scene.time.addEvent({ delay: 800, loop: true, callback: () => this.pet.burst('heart', 1, { spread: 6, rise: 14 }) });
    const ok = await this.strike('sit', randRange(4500, 6000), t);
    hearts.remove(false);
    if (!ok) return;
    gameState.applyActivity('cuddle', cfg.needs, { kind: gameState.kindOf('play'), byPlayer });
    gameState.countActivity('plushCuddles');
    const plush = def.name.replace(' Plushie', '');
    this.remember(cfg.memory.type, cfg.memory.text.replace('{name}', this.petName).replace('{plush}', plush));
    await this.hop(t);
  },

  // ------------------------------------------------------------------ bathroom
  /** The bath, with a soap or bubble bath from the bag if there is one, and floating bath toys. */
  async bathWith(tub, t, { byPlayer = false } = {}) {
    const products = Object.entries(gameState.content.items.items).filter(([id, d]) => d.bath && gameState.itemCount(id) > 0);
    let product = null;
    if (products.length && byPlayer) {
      const options = [
        ...products.map(([id, d]) => ({ id, label: `${d.name} (${gameState.itemCount(id)})`, info: d.description })),
        { id: 'water', label: 'Just water' },
      ];
      const choice = await this.hooks.ask?.(EVENTS.PICK_MENU, t, { title: 'Bath time: add something?', options });
      if (t.cancelled) return;
      if (!choice) return this.idleFor(t, 400);
      if (choice !== 'water') product = choice;
    }
    if (product && !gameState.takeItem(product)) product = null;
    const toys = Object.entries(gameState.content.items.items).filter(([id, d]) => d.bathToy && gameState.itemCount(id) > 0).map(([id, d]) => ({ id, ...d.bathToy }));
    this.bathExtra = { product: product ? gameState.itemDef(product) : null, toys, tub };
    try {
      await this.performActivity(tub, 'bathe', t, { byPlayer });
    } finally {
      this.bathExtra = null;
    }
  },

  /** Called by performActivity while the bath runs: extra bubbles, toys bobbing about. */
  bathStarted(tub) {
    const extra = this.bathExtra;
    if (!extra || extra.tub !== tub) return () => {};
    const off = [];
    if (extra.toys.length) off.push(this.hooks.floatBathToys?.(tub, extra.toys) ?? (() => {}));
    if (extra.product) {
      const ev = this.scene.time.addEvent({ delay: 700, loop: true, callback: () => this.pet.burst(extra.product.bath.fx ?? 'bubble', 1, { spread: 14, rise: 18 }) });
      off.push(() => ev.remove(false));
    }
    return () => off.forEach((fn) => fn());
  },

  /** Called by performActivity when the bath is over. */
  bathFinished(tub) {
    const extra = this.bathExtra;
    if (!extra || extra.tub !== tub) return;
    const deltas = {};
    for (const toy of extra.toys) deltas.happiness = (deltas.happiness ?? 0) + (toy.happiness ?? 0);
    if (extra.product) for (const [k, v] of Object.entries(extra.product.bath)) if (typeof v === 'number') deltas[k] = (deltas[k] ?? 0) + v;
    if (Object.keys(deltas).length) gameState.adjustNeeds(deltas, 'bath extras');
    if (extra.product) this.hooks.toast?.(`${this.petName} enjoyed ${extra.product.bath.text}.`);
    if (extra.toys.length) this.remember('first_bath_toys', `${this.petName} played captain with the bath toys.`);
  },

  /** The hair dryer: whoosh, and wet fur is dry and fluffy. Shy pets don't like the noise much. */
  async blowDry(f, t, { byPlayer = false } = {}) {
    const cfg = f.action('blowdry');
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);
    if (!gameState.isWet()) {
      await this.pet.playOnce('look', t);
      this.pet.showEmote('question', 1200);
      if (byPlayer) this.hooks.toast?.(`${this.petName} is already dry. The dryer is for after a bath, a swim or the rain.`);
      return this.idleFor(t, 800);
    }
    const shy = gameState.pet.personality.primary === 'shy';
    this.rooms.setActive(f, true, 'on');
    sfx('whoosh');
    const puff = this.scene.time.addEvent({ delay: 260, loop: true, callback: () => this.pet.burst('puff', 1, { spread: 10, rise: 10 }) });
    const noise = this.scene.time.addEvent({ delay: 950, loop: true, callback: () => sfx('whoosh', { volume: 0.8 }) });
    let ok = false;
    try {
      this.pet.showEmote(shy ? 'sad' : 'exclaim', 900);
      ok = await this.strike(shy ? 'sad' : 'idle', randRange(cfg.duration[0], cfg.duration[1]), t);
    } finally {
      puff.remove(false);
      noise.remove(false);
      if (!this.stopping) this.rooms.setActive(f, false, 'off');
    }
    if (!ok) return;
    gameState.dryOff();
    gameState.applyActivity('blowdry', shy ? { ...cfg.needs, happiness: 0 } : cfg.needs, { kind: gameState.kindOf('dry'), byPlayer });
    this.pet.burst('sparkle', 4, { spread: 12 });
    await this.pet.playOnce('shake', t);
    this.pet.showEmote(shy ? 'dots' : 'heart', 1200);
    this.remember(cfg.memory.type, cfg.memory.text.replace('{name}', this.petName));
  },

  // ------------------------------------------------------------------ games played at one piece of furniture
  /** The bath, the record player, the board game, the claw machine, the Snack Stack cabinet. */
  async playMachine(f, cfg, t) {
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);
    const why = gameState.cannotPlay;
    if (why) return why === 'tired' || why === 'sick' ? this.refusePlay(t) : undefined;
    this.pet.showEmote('exclaim', 900);
    if (!(await wait(this.scene, 500, t))) return;
    if (cfg.state) this.rooms.setActive(f, true, cfg.state);
    const result = await this.hooks.playMiniGame?.(cfg.game);
    if (!this.stopping && cfg.state) this.rooms.setActive(f, false, cfg.after);
    if (!result || t.cancelled) return;
    if (result.prize?.plush) {
      const def = gameState.itemDef(result.prize.plush);
      this.pet.showThought('food', def.icon, 2600);
      this.hooks.toast?.(`The ${def.name} is on the plush shelf in the bedroom now.`);
    }
    this.pet.burst(result.stars >= 2 ? 'star' : 'note', 2 + result.stars, { delayStep: 60 });
    this.pet.showEmote(result.stars >= 2 ? 'heart' : 'note', 1300);
    await this.hop(t);
  },

  // ------------------------------------------------------------------ living room
  /** The record player: pick a song. Upbeat ones get the pet dancing, slow ones calm it down. */
  async putOnMusic(f, t, { byPlayer = false } = {}) {
    const cfg = this.actsCfg.music;
    const playing = this.hooks.currentSong?.();
    const options = [...cfg.songs.map((s) => ({ id: s.id, label: s.id === playing ? `${s.label} (playing)` : s.label })), ...(playing ? [{ id: 'stop', label: 'Stop the music' }] : [])];
    const choice = byPlayer ? await this.hooks.ask?.(EVENTS.PICK_MENU, t, { title: 'Put on a song', options }) : pick(cfg.songs).id;
    if (t.cancelled || !choice) return;
    if (choice === 'stop') {
      this.hooks.playSong?.(null);
      this.rooms.setActive(f, false, 'stopped');
      return this.idleFor(t, 500);
    }
    const song = cfg.songs.find((s) => s.id === choice);
    this.rooms.setActive(f, true, 'playing');
    this.hooks.playSong?.(song.music, { minutes: cfg.minutes, onEnd: () => this.rooms.byUid(f.uid) && this.rooms.setActive(f, false, 'stopped') });
    if (!(await this.goTo(this.rooms.clampToWalkable(f.x + (this.pet.x < f.x ? -34 : 34), f.y + 18), t))) return;
    this.pet.faceTowards(f.x);
    this.pet.showEmote('note', 1200);
    if (song.mood === 'dance') {
      const d = cfg.dance;
      const notes = this.scene.time.addEvent({ delay: 500, loop: true, callback: () => this.pet.burst('note', 1, { spread: 10, rise: 18 }) });
      const ok = await this.strike('dance', randRange(d.seconds[0] * 1000, d.seconds[1] * 1000), t);
      notes.remove(false);
      if (!ok) return;
      gameState.applyActivity('music', d.needs, { kind: gameState.kindOf('jam', 'toy_piano'), byPlayer });
      this.remember('first_record', `${this.petName} danced to ${song.label} on the record player.`);
      await this.hop(t);
    } else {
      const ok = await this.strike('sit', randRange(5000, 7000), t);
      if (!ok) return;
      gameState.applyActivity('music', cfg.calm.needs, { kind: gameState.kindOf('watch'), byPlayer });
      if (song.mood === 'sleepy' && this.needs.energy < 50 && this.dozeSpots.length) await this.dozeOn(pick(this.dozeSpots), t);
    }
  },

  /** The fireplace: light it (it burns a while), then warm up in front of it. Best in cold weather. */
  async sitByFire(f, t, { byPlayer = false } = {}) {
    const cfg = f.action('fire');
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);
    if (!f.active) {
      this.hooks.lightFire?.(f, cfg.minutes);
      sfx('crackle');
      this.pet.showEmote('exclaim', 900);
      if (!(await wait(this.scene, 700, t))) return;
    }
    const sparks = this.scene.time.addEvent({ delay: 900, loop: true, callback: () => sfx('crackle', { volume: 0.5 }) });
    const embers = this.scene.time.addEvent({ delay: 1300, loop: true, callback: () => this.pet.burst('ember', 1, { spread: 16, rise: 20 }) });
    let ok = false;
    try {
      this.pet.face(-this.pet.facing); // turn its back to the warmth, like a cat
      this.chooseSleepStyle(f.def.doze);
      this.pet.play('sit');
      ok = await wait(this.scene, randRange(4000, 5000), t);
      if (ok && this.needs.energy < 60) {
        this.pet.play('sleep');
        ok = await wait(this.scene, randRange(5000, 7000), t);
      }
    } finally {
      sparks.remove(false);
      embers.remove(false);
      if (!this.stopping) this.pet.play('idle');
    }
    if (!ok) return;
    const cold = (this.actsCfg.fire?.coldWeather ?? []).includes(gameState.weather?.kind) || gameState.isWet();
    gameState.applyActivity('fire', cold ? { ...cfg.needs, happiness: cfg.needs.happiness + cfg.cold.happiness } : cfg.needs, { kind: gameState.kindOf('rest'), byPlayer });
    if (gameState.isWet()) gameState.dryOff();
    if (cold) this.hooks.toast?.(`${this.petName} warmed up by the fire. Nothing beats it on a ${gameState.weather?.kind === 'snow' ? 'snowy' : 'rainy'} day.`);
    this.remember(cfg.memory.type, cfg.memory.text.replace('{name}', this.petName));
    this.pet.showEmote('heart', 1200);
  },

  /** Toast a marshmallow (the fire must be lit; three a day). */
  async toastMarshmallow(f, t, { byPlayer = false } = {}) {
    const cfg = f.action('marshmallow');
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);
    if (!f.active) {
      await this.pet.playOnce('look', t);
      this.pet.showEmote('question', 1200);
      if (byPlayer) this.hooks.toast?.('Light the fire first: tap the fireplace.');
      return;
    }
    if (!gameState.takeDaily(`marshmallow:${f.id}`, cfg.perDay)) {
      this.pet.showEmote('dots', 1200);
      if (byPlayer) this.hooks.toast?.('No more marshmallows today. Too many spoil dinner!');
      return;
    }
    this.pet.showThought('food', cfg.icon, 2600);
    const ok = await this.strike('sit', 2600, t);
    if (!ok) return;
    sfx('eat');
    this.pet.play('eat');
    if (!(await wait(this.scene, 1500, t))) return this.pet.play('idle');
    this.pet.play('idle');
    gameState.applyActivity('marshmallow', cfg.needs, { kind: gameState.kindOf('eat'), byPlayer });
    this.remember(cfg.memory.type, cfg.memory.text.replace('{name}', this.petName));
    this.pet.burst('sparkle', 3);
    await this.hop(t);
  },

  /** Hide and seek: the pet hides behind something big, you have three taps to find it. */
  async hideSeek(t, { byPlayer = false } = {}) {
    const cfg = this.actsCfg.hideSeek;
    if (byPlayer && (await this.refusePlay(t))) return;
    const spot = hidingSpot(this.rooms.furniture.filter((f) => !f.active && !f.knocked), Math.random());
    if (!spot) {
      if (byPlayer) this.hooks.toast?.('Nothing big enough to hide behind in here.');
      return;
    }
    const good = cfg.goodHiders.includes(gameState.pet.personality.primary);
    this.pet.play('idle');
    this.pet.showEmote('exclaim', 900);
    if (!(await this.pet.playOnce('wave', t))) return;
    gameState.events.emit(EVENTS.HIDE_SEEK, { state: 'counting' });
    this.hooks.cover?.(true); // the screen closes its eyes
    try {
      if (!(await wait(this.scene, 500, t))) return;
      const behind = this.rooms.clampToWalkable(spot.x + randInt(-8, 8), spot.y - 2);
      this.pet.setPosition(behind.x, behind.y);
      this.pet.depthOverride = spot.sprite.depth - 1;
      this.pet.play('sit');
      if (!(await wait(this.scene, 1800, t))) return;
    } finally {
      this.hooks.cover?.(false);
    }
    this.pet.setAlpha(good ? 0.0 : 0.35);
    this.seeking = { spot, guesses: cfg.guesses, found: null };
    gameState.events.emit(EVENTS.HIDE_SEEK, { state: 'seeking', guesses: cfg.guesses });
    const peekAt = this.scene.time.now + cfg.peekAfter * 1000;
    try {
      while (!this.seeking.found && !t.cancelled) {
        if (this.scene.time.now > peekAt && this.pet.alpha < 0.5) {
          this.pet.setAlpha(0.6); // a tail sticks out
          sfx('squeak', { volume: 0.5 });
        }
        if (!(await wait(this.scene, 200, t))) return;
      }
    } finally {
      this.pet.setAlpha(1);
      this.pet.depthOverride = null;
      const found = this.seeking?.found;
      this.seeking = null;
      if (!this.stopping) this.pet.play('idle');
      gameState.events.emit(EVENTS.HIDE_SEEK, { state: found === 'yes' ? 'found' : 'gave_up' });
    }
    const out = this.rooms.clampToWalkable(spot.approachPoint(this.pet.x).x, spot.approachPoint().y + 4);
    this.pet.setPosition(out.x, out.y);
    sfx('happy');
    this.pet.burst('star', 4);
    const foundIt = this.lastSeek === 'yes';
    gameState.applyActivity('hideSeek', foundIt ? cfg.found : cfg.notFound, { kind: gameState.kindOf('chase'), byPlayer: true });
    gameState.addBond('play');
    gameState.countActivity('hideSeek');
    if (foundIt) this.hooks.toast?.(`Found ${this.petName} behind the ${spot.def.name.toLowerCase()}!`);
    else this.hooks.toast?.(`${this.petName} was behind the ${spot.def.name.toLowerCase()} all along. Sneaky!`);
    this.remember('first_hide_seek', `${this.petName} played hide and seek${foundIt ? '' : ' and won'}.`);
    if (!(await this.pet.playOnce('happy', t))) return;
    await this.idleFor(t, 600);
  },

  /** A tap during hide and seek: is it behind this one? Returns true if the tap was used. */
  seekAt(f) {
    const s = this.seeking;
    if (!s || s.found) return false;
    if (f === s.spot) {
      s.found = 'yes';
      this.lastSeek = 'yes';
      return true;
    }
    s.guesses -= 1;
    f.wobble();
    sfx('miss', { volume: 0.6 });
    gameState.events.emit(EVENTS.HIDE_SEEK, { state: 'seeking', guesses: s.guesses, wrong: f.def.name });
    if (s.guesses <= 0) {
      s.found = 'no';
      this.lastSeek = 'no';
    }
    return true;
  },

  // ------------------------------------------------------------------ kitchen
  /** Bake: pick a recipe for the oven, then take it out at the right moment. */
  async bakeAt(stove, t) {
    if (!(await this.goTo(stove.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(stove.x);
    const id = await this.hooks.ask?.(EVENTS.COOK_MENU, t, { bake: true });
    if (t.cancelled || !id) return this.idleFor(t, 400);
    const recipe = gameState.content.recipes.recipes[id];
    if (!recipe || !inSeason(recipe, gameState.season)) return;
    this.pet.showEmote('exclaim', 900);
    sfx('sizzle', { volume: 0.4 });
    const steam = this.scene.time.addEvent({ delay: 700, loop: true, callback: () => this.pet.burst('steam', 1, { spread: 8, rise: 20 }) });
    this.pet.play('sit');
    const quality = await this.hooks.ask?.(EVENTS.BAKE_MENU, t, { recipe: id });
    steam.remove(false);
    this.pet.play('idle');
    if (t.cancelled || !quality) return;
    const res = gameState.bake(id, quality);
    if (!res) return;
    const def = res.def;
    this.pet.showThought('food', def.icon, 2400);
    const say = { perfect: `Perfect! Golden ${def.name.toLowerCase()} (+${res.count}).`, good: `${def.name} is ready (+${res.count}).`, raw: `A bit doughy, but still ${def.name.toLowerCase()} (+${res.count}).`, burnt: `Slightly crispy ${def.name.toLowerCase()} (+${res.count}).` };
    this.hooks.toast?.(say[quality]);
    if (quality === 'perfect') this.pet.burst('star', 4);
    this.pet.showEmote(quality === 'burnt' ? 'dots' : 'heart', 1300);
    await this.hop(t);
  },

  // ------------------------------------------------------------------ playroom
  /** The treat puzzle: faster every time; a treat inside every so often. */
  async solvePuzzle(f, t, { byPlayer = false } = {}) {
    const cfg = f.action('puzzle');
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);
    const plan = gameState.puzzlePlan(cfg.refillMinutes);
    this.pet.showEmote('question', 1000);
    const nudge = this.scene.time.addEvent({ delay: 900, loop: true, callback: () => { f.wobble(); sfx('click', { volume: 0.5 }); } });
    const ok = await this.strike('sit', plan.seconds * 1000, t);
    nudge.remove(false);
    if (!ok) return;
    this.rooms.setActive(f, true, 'open');
    sfx(plan.treat ? 'golden' : 'pop');
    const res = gameState.solvePuzzle(plan.seconds, cfg);
    this.pet.showEmote('exclaim', 900);
    const best = res.newBest && res.solves > 1 ? ' New best!' : '';
    if (byPlayer || res.newBest) this.hooks.toast?.(`${this.petName} solved the puzzle in ${secs(plan.seconds)}.${best}${res.treat ? ' A treat was inside!' : ' (Empty: it refills in a while.)'}`);
    if (res.treat) {
      this.pet.play('eat');
      await wait(this.scene, 1400, t);
      this.pet.play('idle');
    }
    this.remember(cfg.memory.type, cfg.memory.text.replace('{name}', this.petName));
    if (!this.stopping) this.rooms.setActive(f, false, 'shut');
    await this.hop(t);
  },

  /** The easel: paint a picture for the album. */
  async paintPicture(f, t, { byPlayer = false } = {}) {
    const cfg = f.action('paint');
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);
    if (byPlayer && (await this.refusePlay(t))) return;
    if (!gameState.takeDaily(`paint:${f.id}`, cfg.perDay)) {
      this.pet.showEmote('dots', 1200);
      if (byPlayer) this.hooks.toast?.(`${this.petName} has painted enough for today. The paint needs to dry!`);
      return;
    }
    this.pet.showEmote('exclaim', 900);
    const strokes = this.scene.time.addEvent({ delay: 450, loop: true, callback: () => { this.pet.burst(Math.random() < 0.5 ? 'paint' : 'paint_blue', 1, { spread: 8, rise: 10 }); f.wobble(); } });
    const scribble = this.scene.time.addEvent({ delay: 1100, loop: true, callback: () => sfx('scribble', { volume: 0.7 }) });
    let ok = false;
    try {
      ok = await this.strike('groom', randRange(cfg.duration[0], cfg.duration[1]), t);
    } finally {
      strokes.remove(false);
      scribble.remove(false);
    }
    if (!ok) return;
    gameState.paint(this.rooms.current.id, this.scene.phase, cfg);
    sfx('sparkle');
    this.pet.burst('sparkle', 4);
    this.hooks.toast?.(`${this.petName} painted a picture! It's in the journal's album.`);
    await this.hop(t);
  },

  /** The obstacle course: over the hurdle, through the hoop, into the tunnel. Timed. */
  async runCourse(f, t, { byPlayer = false } = {}) {
    const cfg = f.action('course');
    if (byPlayer && (await this.refusePlay(t))) return;
    const start = f.approachPoint(this.pet.x);
    if (!(await this.goTo(start, t))) return;
    this.pet.face(1);
    this.pet.showEmote('exclaim', 700);
    if (!(await wait(this.scene, 500, t))) return;
    const plan = gameState.runCourse(cfg);
    const total = plan.seconds * 1000 * 0.6; // (the game runs it faster than the clock says)
    const y = f.y + 4;
    const legs = [
      { x: f.x - 44, jump: 18 }, // over the hurdle
      { x: f.x - 4, jump: 10 }, // through the hoop
      { x: f.x + 16 }, { x: f.x + 64, hide: true }, // into the tunnel and out
      { x: f.x + 76 },
    ];
    this.pet.setSpeedBoost(1.8);
    this.pet.depthOverride = f.sprite.depth + 1;
    try {
      for (const leg of legs) {
        if (leg.hide) this.pet.depthOverride = f.sprite.depth - 1;
        this.pet.play('walk');
        await new Promise((resolve) => this.scene.tweens.add({ targets: this.pet, x: leg.x, y, duration: total / legs.length, onComplete: resolve }));
        if (t.cancelled) return;
        if (leg.jump) { sfx('jump', { volume: 0.6 }); this.leap(leg.jump, 360); }
        if (leg.hide) this.pet.depthOverride = f.sprite.depth + 1;
      }
    } finally {
      this.pet.setSpeedBoost(1);
      this.pet.depthOverride = null;
      if (!this.stopping) this.pet.play('idle');
    }
    const p = this.rooms.clampToWalkable(this.pet.x, this.pet.y);
    this.pet.setPosition(p.x, p.y);
    sfx(plan.newBest ? 'fanfare' : 'happy');
    this.pet.burst('star', plan.newBest ? 5 : 2);
    this.hooks.toast?.(`Course time: ${secs(plan.seconds)}${plan.newBest && plan.runs > 1 ? ' - a new best!' : `. Best: ${secs(plan.best)}`}`);
    this.remember(cfg.memory.type, cfg.memory.text.replace('{name}', this.petName).replace('{time}', plan.seconds.toFixed(1)));
    await this.hop(t);
  },

  // ------------------------------------------------------------------ garden
  /** Fill the bird feeder with seed from the bag; birds come while it is full. */
  async fillFeeder(f, t, { byPlayer = false } = {}) {
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);
    if (gameState.feederFull()) {
      if (byPlayer) this.hooks.toast?.('The feeder is still full. Sit quietly and the birds will come.');
      return this.watchBirds(f, t);
    }
    if (!gameState.fillFeeder()) {
      await this.pet.playOnce('look', t);
      this.pet.showEmote('dots', 1200);
      if (byPlayer) this.hooks.toast?.('No bird seed in the bag. The shop sells it (Special).');
      return;
    }
    this.rooms.setActive(f, false, 'full');
    sfx('rustle');
    this.pet.showEmote('note', 1000);
    gameState.applyActivity('feedbirds', f.action('feedbirds').needs, { kind: gameState.kindOf('gaze'), byPlayer });
    this.hooks.toast?.('The feeder is full. Birds will drop by for a few hours.');
    this.rooms.garden?.visitors?.callBird();
    await this.watchBirds(f, t);
  },

  /** Sit near the feeder and watch who comes. */
  async watchBirds(f, t) {
    const p = this.rooms.clampToWalkable(f.x - 30, f.y + 14);
    if (!(await this.goTo(p, t))) return;
    this.pet.faceTowards(f.x);
    await this.strike('sit', randRange(5000, 7000), t);
  },

  /** Swim a lap of the pond (water-loving creatures; the others paddle). */
  async swimIn(pond, t, { byPlayer = false } = {}) {
    const cfg = pond.action('swim');
    const cats = cfg.categories ?? [];
    if (!cats.includes(gameState.creature?.category)) {
      if (byPlayer) this.hooks.toast?.(`${this.petName} would rather paddle at the edge than swim.`);
      return this.performActivity(pond, 'paddle', t, { byPlayer });
    }
    if (byPlayer && (await this.refusePlay(t))) return;
    if (!(await this.goTo(pond.approachPoint(this.pet.x), t))) return;
    const reach = pond.def.size[0] / 2 - 22; // (the pet's own half width, plus the stone rim)
    const water = { x1: pond.x - reach, x2: pond.x + reach, y: pond.y - 12 };
    this.onFurniture = { furniture: pond, spot: { x: water.x1, y: water.y } };
    this.pet.depthOverride = pond.sprite.depth + 1;
    sfx('splash');
    const hide = this.hooks.waterline?.(true, water.y + 1);
    const ring = this.scene.add.image(this.pet.x, water.y - 2, 'water_ring').setDepth(this.pet.depthOverride + 0.5);
    const follow = this.scene.time.addEvent({ delay: 30, loop: true, callback: () => ring.setPosition(this.pet.x, this.pet.y - 2) });
    const drops = this.scene.time.addEvent({ delay: 600, loop: true, callback: () => { this.pet.burst('drop', 1, { spread: 8, rise: 8 }); } });
    let ok = true;
    try {
      this.pet.play('swim');
      for (const x of [water.x2, water.x1, water.x2 - 20]) {
        this.pet.faceTowards(x);
        await new Promise((resolve) => this.scene.tweens.add({ targets: this.pet, x, y: water.y, duration: 1800, ease: 'Sine.InOut', onComplete: resolve }));
        if (t.cancelled) { ok = false; break; }
      }
    } finally {
      follow.remove(false);
      drops.remove(false);
      ring.destroy();
      hide?.();
      if (!this.stopping) {
        this.leaveFurniture();
        this.pet.play('idle');
      }
    }
    if (!ok) return;
    gameState.applyActivity('swim', cfg.needs, { kind: gameState.kindOf('paddle', pond.id), byPlayer });
    gameState.washMud();
    gameState.makeWet();
    this.pet.burst('drop', 6, { spread: 12, rise: 10, delayStep: 40 });
    await this.pet.playOnce('shake', t);
    this.remember(cfg.memory.type, cfg.memory.text.replace('{name}', this.petName));
    await this.hop(t);
  },

  /** Look for bugs in the garden: go to the nearest one and pounce. */
  async bugHunt(t, { byPlayer = false } = {}) {
    const v = this.rooms.garden?.visitors;
    if (!v) return;
    let bug = v.nearestBug(this.pet);
    if (!bug && byPlayer) {
      v.spawnBug(true);
      bug = v.nearestBug(this.pet);
    }
    if (!bug) {
      if (byPlayer) this.hooks.toast?.('No bugs about right now.');
      return this.idleFor(t, 600);
    }
    return this.pounceOnBug(bug, t, { byPlayer });
  },

  /** The player tapped a bug in the garden. */
  bugCommand(bug) {
    if (!bug?.alive) return;
    this.lastPlayerAt = this.scene.time.now;
    this.command((t) => this.pounceOnBug(bug, t, { byPlayer: true }));
  },

  /** Creep up on a bug and pounce. */
  async pounceOnBug(bug, t, { byPlayer = false } = {}) {
    const cfg = this.actsCfg.bugs;
    const v = this.rooms.garden?.visitors;
    if (!v) return;
    bug.stalked = true;
    const near = this.rooms.clampToWalkable(bug.x - (bug.x > this.pet.x ? 16 : -16), Math.max(bug.y + 6, this.rooms.walkable.y1));
    this.pet.setSpeedBoost(0.6);
    try {
      if (!(await this.goTo(near, t))) return;
    } finally {
      this.pet.setSpeedBoost(1);
    }
    if (!bug.alive) return this.idleFor(t, 400);
    this.pet.faceTowards(bug.x);
    sfx('jump', { volume: 0.6 });
    if (!(await this.pet.playOnce('pounce', t))) return;
    const caught = Math.random() < gameState.bugChance(bug.id);
    const label = cfg.species[bug.id].label.toLowerCase();
    if (caught) {
      const first = gameState.catchBug(bug.id);
      v.release(bug, true);
      this.pet.showEmote('heart', 1200);
      this.pet.burst('sparkle', 3);
      this.hooks.toast?.(`${this.petName} caught ${some(label)}${first ? ' - a new one for the bug book!' : '!'} (and let it go)`);
      await this.hop(t);
    } else {
      v.release(bug, false);
      gameState.applyActivity('bugs', cfg.missed, { kind: gameState.kindOf('chase'), byPlayer });
      this.pet.showEmote('dots', 1100);
      if (byPlayer) this.hooks.toast?.(`The ${label} got away!`);
      await this.idleFor(t, 600);
    }
  },

  /** The view over the garden fence: pick one (new ones cost coins once). The pet looks up at it. */
  async gardenView(t, { byPlayer = false } = {}) {
    if (!byPlayer) return;
    const options = gameState.gardenThemes.map((th) => ({
      id: th.id,
      label: th.on ? `${th.label} (now)` : th.owned ? th.label : `${th.label} - ${th.price} coins`,
      enabled: !th.on && (th.owned || gameState.coins >= th.price),
    }));
    const choice = await this.hooks.ask?.(EVENTS.PICK_MENU, t, { title: 'The view over the fence', options });
    if (t.cancelled || !choice) return;
    const owned = gameState.gardenThemes.find((th) => th.id === choice)?.owned;
    if (!gameState.setGardenTheme(choice)) return;
    sfx(owned ? 'click' : 'coin');
    const p = this.rooms.clampToWalkable(this.pet.x, this.rooms.walkable.y1 + 6);
    if (!(await this.goTo(p, t))) return;
    if (!(await this.pet.playOnce('look', t))) return;
    this.pet.showEmote('sparkle', 1400);
    gameState.adjustNeeds({ happiness: 3 }, 'new view');
    await this.idleFor(t, 900);
  },

  /** Rain: jump in the puddles. Muddy, wet and very happy. */
  async puddleJump(t, { byPlayer = false } = {}) {
    const cfg = this.actsCfg.weather.puddleJump;
    const v = this.rooms.garden?.visitors;
    const puddle = v?.puddle;
    if (!puddle || gameState.weather?.kind !== 'rain') return this.idleFor(t, 400);
    if (byPlayer && (await this.refusePlay(t))) return;
    for (let i = 0; i < 3; i++) {
      const p = this.rooms.clampToWalkable(puddle.x + randInt(-14, 14), puddle.y + 2);
      if (!(await this.goTo(p, t))) return;
      sfx('splash');
      this.leap(12, 340);
      this.pet.burst('drop', 5, { spread: 14, rise: 12, delayStep: 30 });
      if (!(await this.pet.playOnce('happy', t))) return;
    }
    gameState.applyActivity('puddles', cfg.needs, { kind: gameState.kindOf('paddle'), byPlayer });
    gameState.addMud(cfg.mud);
    gameState.makeWet();
    this.remember('first_puddle', `${this.petName} jumped in every puddle in the garden. Splosh!`);
    this.pet.showEmote('heart', 1200);
  },

  /** Snow: roll a snowman. It stays while the snow does. */
  async buildSnowman(t, { byPlayer = false } = {}) {
    const cfg = this.actsCfg.weather.buildSnowman;
    const v = this.rooms.garden?.visitors;
    if (!v || gameState.weather?.kind !== 'snow') return this.idleFor(t, 400);
    if (byPlayer && (await this.refusePlay(t))) return;
    const at = v.snowmanSpot();
    if (!(await this.goTo(this.rooms.clampToWalkable(at.x - 20, at.y + 4), t))) return;
    this.pet.face(1);
    for (let stage = 0; stage < 3; stage++) {
      this.pet.burst('snow', 4, { spread: 12, rise: 8 });
      sfx('rustle');
      if (!(await this.strike('groom', (cfg.seconds * 1000) / 3, t))) return;
      v.setSnowman(stage);
    }
    gameState.applyActivity('snowman', cfg.needs, { kind: gameState.kindOf('garden'), byPlayer });
    gameState.countActivity('snowmen');
    this.pet.burst('sparkle', 5);
    sfx('fanfare', { volume: 0.6 });
    this.remember('first_snowman', `${this.petName} built a snowman in the garden, carrot nose and all.`);
    await this.hop(t);
  },

  /** A sunny day: stretch out in the sun. */
  async sunbathe(t, { byPlayer = false } = {}) {
    const cfg = this.actsCfg.weather.sunbathe;
    const p = this.rooms.clampToWalkable(randInt(150, 330), randInt(210, 240));
    if (!(await this.goTo(p, t))) return;
    this.pet.setSleepStyle('sleep_sprawl');
    this.pet.showEmote('sparkle', 900);
    const ok = await this.strike('sleep', randRange(cfg.seconds[0] * 1000, cfg.seconds[1] * 1000), t);
    if (!ok) return;
    gameState.applyActivity('sunbathe', cfg.needs, { kind: gameState.kindOf('rest'), byPlayer });
    if (gameState.isWet()) gameState.dryOff();
    this.remember('first_sunbathe', `${this.petName} lay in the sun until it was warm all the way through.`);
    await this.pet.playOnce('stretch', t);
  },

  /** A cloudy day: lie on the grass and find shapes in the clouds. */
  async cloudWatch(t, { byPlayer = false } = {}) {
    const cfg = this.actsCfg.weather.cloudWatch;
    const p = this.rooms.clampToWalkable(randInt(120, 360), randInt(205, 235));
    if (!(await this.goTo(p, t))) return;
    this.pet.play('sit');
    if (!(await this.pet.playOnce('look', t))) return;
    const ok = await this.strike('sit', randRange(cfg.seconds[0] * 1000, cfg.seconds[1] * 1000), t);
    if (!ok) return;
    const shape = pick(cfg.shapes);
    this.pet.showEmote('exclaim', 1100);
    this.hooks.toast?.(`${this.petName} thinks that cloud looks like ${shape}.`);
    gameState.applyActivity('clouds', cfg.needs, { kind: gameState.kindOf('gaze'), byPlayer });
    this.remember('first_clouds', `${this.petName} saw ${shape} in the clouds.`);
  },
};
