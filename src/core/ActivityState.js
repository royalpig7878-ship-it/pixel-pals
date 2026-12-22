// The game-state side of the room activities (version 1.9.0, ADR-50): the records they keep in the
// save and the rewards they give. Mixed into GameStateStore (see the end of GameState.js); the pure
// rules are in systems/RoomActivities.js and the pet's part in systems/ActivityBehaviors.js.
import { EVENTS } from '../config/constants.js';
import { aOrAn, capitalise as cap } from './words.js';
import { dayKey } from '../systems/TimeSystem.js';
import { routinePeriod } from '../systems/WeatherSystem.js';
import {
  createPetActivity, createPlayerActivity, sleepStyleFor, nightlightColor, favouritePlush, missingPlush, plushIds,
  puzzleSeconds, courseSeconds, recordTime, makePainting, paintingPalette, collect, feederFull, bakeServings, birthdayNow, catchChance,
} from '../systems/RoomActivities.js';
import { bump } from '../systems/ProgressionSystem.js';
import { countFor } from '../systems/QuestSystem.js';

export const ActivityState = {
  /** activities.json (an empty object for old test content). */
  get acts() { return this.content.activities ?? {}; },
  /** The player's activity record; older saves get one on first use. */
  get playerActs() { return (this.data.player.activity ??= createPlayerActivity()); },
  /** A pet's activity record (puzzle, course, paintings, wet fur). */
  petActs(pet = this.pet) { return pet ? (pet.activity ??= createPetActivity()) : null; },
  /** spring | summer | autumn | winter (from the weather data; spring without it). */
  get season() { return this.weather?.season ?? 'spring'; },

  // ------------------------------------------------------------------ sleep and the nightlight
  /** Which way the pet sleeps this time (a clip name; 'sleep' is the plain one). */
  sleepStyle(spot = null, roll = Math.random()) {
    const cfg = this.acts.sleep;
    if (!cfg || !this.pet) return 'sleep';
    return sleepStyleFor(cfg, { personality: this.pet.personality.primary, weather: this.weather, roll, spot });
  },
  /** { on, color, label, tint } */
  get nightlight() {
    const rec = this.playerActs.nightlight;
    const cfg = this.acts.nightlight;
    const def = cfg ? nightlightColor(cfg, rec.color) : { id: 'star', label: 'Starlight', tint: '#ffd77a' };
    return { on: rec.on, color: def.id, label: def.label, tint: def.tint };
  },
  /** Pick a colour, or switch it off (null). */
  setNightlight(color) {
    const rec = this.playerActs.nightlight;
    rec.on = !!color;
    if (color) rec.color = color;
    this.events.emit(EVENTS.NIGHTLIGHT_CHANGED, this.nightlight);
    return this.nightlight;
  },
  /** Slept through the night with a nightlight on: a little better rested. Once a night. */
  sleptSoundly(now = Date.now()) {
    const cfg = this.acts.nightlight;
    if (!cfg || !this.pet) return false;
    const day = dayKey(now);
    const rec = this.petActs();
    if (rec.soundSleep === day) return false;
    rec.soundSleep = day;
    this.adjustNeeds(cfg.soundSleep, 'nightlight');
    return true;
  },

  // ------------------------------------------------------------------ plushies
  /** Plushie item ids the player owns. */
  get plushies() { return this.acts.plush ? plushIds(this.acts.plush).filter((id) => this.itemCount(id) > 0) : []; },
  /** The one this pet likes best, or null. */
  get favouritePlush() { return this.acts.plush ? favouritePlush(this.acts.plush, this.plushies, this.pet?.creatureId) : null; },
  /** A plushie for the collection; the long-term quests count them. */
  givePlush(id, now = Date.now()) {
    if (!id || this.itemCount(id) > 0) return false;
    this.addItem(id, 1);
    this.events.emit(EVENTS.INVENTORY_CHANGED, id, 1);
    this.player.stats.plushies = this.plushies.length;
    this.track('plushGot', 1, now);
    return true;
  },
  /**
   * The claw machine paid out: the first plushie won each day is one the player does not have yet
   * (or coins once all eight are home). Returns { plush } | { coins } | { already: true }.
   */
  /**
   * The claw machine's first catch of the day: the plushie it caught, if that one is new, or a few
   * coins for a plushie already on the shelf (`caught` null: any missing one, for older callers).
   */
  clawPrize(caught = null, now = Date.now(), roll = Math.random()) {
    const cfg = this.acts.plush;
    const rec = this.playerActs.claw;
    const day = dayKey(now);
    if (rec.day !== day) { rec.day = day; rec.won = 0; }
    if (rec.won >= (cfg?.clawPerDay ?? 1)) return { already: true };
    rec.won += 1;
    const owned = this.plushies;
    const id = caught ? (owned.includes(caught) ? null : caught) : cfg ? missingPlush(cfg, owned, roll) : null;
    if (caught && !id) return { coins: this.earn(cfg?.allOwnedCoins ?? 15, 'claw', now), owned: caught };
    if (id) {
      this.givePlush(id, now);
      this.addMemory('plush_won', `${this.pet.name} won the ${this.itemDef(id).name} at the claw machine!`, { item: id }, now);
      return { plush: id };
    }
    return { coins: this.earn(cfg?.allOwnedCoins ?? 15, 'claw', now) };
  },

  // ------------------------------------------------------------------ wet fur
  isWet(now = Date.now(), pet = this.pet) { return (pet?.activity?.wetUntil ?? 0) > now; },
  /** A bath, a shower, a swim or the rain: wet for a while. */
  makeWet(now = Date.now()) {
    const cfg = this.acts.wet;
    if (!cfg || !this.pet) return;
    this.petActs().wetUntil = now + cfg.minutes * 60_000;
    this.events.emit(EVENTS.PET_WET, true);
  },
  /** Dried with a towel or the hair dryer. True (and a small reward) if it was wet. */
  dryOff(now = Date.now()) {
    if (!this.isWet(now)) return false;
    this.petActs().wetUntil = 0;
    this.adjustNeeds(this.acts.wet.dryBonus, 'dried');
    this.events.emit(EVENTS.PET_WET, false);
    return true;
  },

  // ------------------------------------------------------------------ playroom: puzzle, course, paintings
  /** How long the puzzle takes this time, and whether a treat is inside. */
  puzzlePlan(refillMinutes, now = Date.now()) {
    const rec = this.petActs().puzzle;
    const seconds = puzzleSeconds(this.acts.puzzle, rec.solves, this.pet.personality.primary);
    return { seconds, treat: now - (rec.treatAt ?? 0) >= refillMinutes * 60_000, best: rec.best };
  },
  /** The puzzle is solved: keep the time, and the treat if there was one. */
  solvePuzzle(seconds, cfg, now = Date.now()) {
    const rec = this.petActs().puzzle;
    const plan = this.puzzlePlan(cfg.refillMinutes, now);
    rec.solves += 1;
    const newBest = recordTime(rec, seconds);
    if (plan.treat) rec.treatAt = now;
    this.applyActivity('puzzle', plan.treat ? { ...cfg.needs, ...cfg.treat } : cfg.needs, { kind: this.kindOf('puzzle', 'puzzle_box'), now });
    this.track('puzzles', 1, now);
    return { newBest, best: rec.best, treat: plan.treat, solves: rec.solves };
  },
  /** One lap of the obstacle course. */
  runCourse(cfg, now = Date.now(), roll = Math.random()) {
    const rec = this.petActs().course;
    const seconds = courseSeconds(this.acts.course, { energy: this.pet.needs.energy, runs: rec.runs, personality: this.pet.personality.primary, roll });
    rec.runs += 1;
    const newBest = recordTime(rec, seconds);
    this.applyActivity('course', cfg.needs, { kind: this.kindOf('course', 'agility_course'), now });
    this.track('courseRuns', 1, now);
    this.addBond('play', { now });
    return { seconds, newBest, best: rec.best, runs: rec.runs };
  },
  /** The pet painted a picture: it goes in the album as a memory. */
  paint(roomId, phase, cfg, now = Date.now()) {
    const rec = this.petActs();
    rec.paintings += 1;
    const painting = makePainting(this.acts.painting, {
      seed: `${this.pet.uid}:${rec.paintings}:${now}`, personality: this.pet.personality.primary, palette: paintingPalette(roomId, phase),
    });
    this.applyActivity('paint', cfg.needs, { kind: this.kindOf('paint', 'easel'), now });
    this.addMemory('painting', `${this.pet.name} painted a picture${rec.paintings === 1 ? ' for the first time' : ''}.`, { painting, number: rec.paintings }, now);
    this.track('paintings', 1, now);
    return painting;
  },
  /** The newest painting of any pet (the easel shows it), or null. */
  get latestPainting() {
    for (let i = this.data.memories.length - 1; i >= 0; i--) if (this.data.memories[i].painting) return this.data.memories[i].painting;
    return null;
  },

  // ------------------------------------------------------------------ the garden: feeder, birds, bugs, themes
  feederFull(now = Date.now()) {
    const hours = this.content.furniture?.bird_feeder?.actions?.feedbirds?.hours ?? 3;
    return feederFull(this.playerActs.feeder, hours, now);
  },
  /** Put seed in the feeder: uses one bag of bird seed. False without one (or when it is still full). */
  fillFeeder(now = Date.now()) {
    if (this.feederFull(now) || !this.takeItem('bird_seed')) return false;
    this.playerActs.feeder.filledAt = now;
    this.events.emit(EVENTS.FEEDER_CHANGED, true);
    return true;
  },
  /** A bird came to the feeder. Returns true the first time this kind is seen. */
  seeBird(id, now = Date.now()) {
    const book = this.playerActs.birds;
    const first = collect(book, id);
    this.player.stats.birdSpecies = Object.keys(book).length;
    this.track('birds', 1, now);
    if (first) {
      const label = this.acts.birds.species[id].label;
      this.addMemory(`bird_${id}`, `${cap(aOrAn(label))} came to the bird feeder. A new bird for the book!`, { bird: id }, now);
    }
    return first;
  },
  /** Chance the pet catches this bug. */
  bugChance(id) { return catchChance(this.acts.bugs, id, { personality: this.pet.personality.primary, energy: this.pet.needs.energy }); },
  /** The pet caught a bug (and let it go again). True the first time this kind is caught. */
  catchBug(id, now = Date.now()) {
    const cfg = this.acts.bugs;
    const first = collect(this.playerActs.bugs, id);
    this.player.stats.bugSpecies = Object.keys(this.playerActs.bugs).length;
    this.applyActivity('bugs', cfg.caught, { kind: this.kindOf('chase'), now });
    this.track('bugs', 1, now);
    if (first) this.addMemory(`bug_${id}`, `${this.pet.name} caught a ${cfg.species[id].label.toLowerCase()} and let it go again. A new bug for the book!`, { bug: id }, now);
    return first;
  },
  get gardenTheme() { return this.playerActs.gardenTheme ?? 'meadow'; },
  get gardenThemes() {
    const cfg = this.acts.gardenThemes ?? {};
    return Object.entries(cfg).filter(([id]) => id !== '_doc').map(([id, t]) => ({ id, ...t, owned: this.playerActs.themes.includes(id), on: this.gardenTheme === id }));
  },
  /** Buy (if needed) and use a view over the garden fence. False if it cannot be paid for. */
  setGardenTheme(id, now = Date.now()) {
    const t = this.acts.gardenThemes?.[id];
    if (!t) return false;
    const rec = this.playerActs;
    if (!rec.themes.includes(id)) {
      if (!this.spend(t.price, `theme:${id}`, now)) return false;
      rec.themes.push(id);
    }
    rec.gardenTheme = id;
    this.events.emit(EVENTS.GARDEN_THEME, id);
    return true;
  },

  // ------------------------------------------------------------------ the kitchen
  /** Bake a recipe; quality from the oven timing ('perfect' | 'good' | 'raw' | 'burnt'). */
  bake(recipeId, quality, now = Date.now()) {
    const cfg = this.content.recipes;
    const recipe = cfg.recipes[recipeId];
    if (!recipe?.bake) return null;
    const res = this.cook(recipeId, now, { servings: bakeServings(cfg.bake, recipe.makes[1], quality), activity: 'bake' });
    if (!res) return null;
    if (quality === 'perfect') this.adjustNeeds(cfg.bake.needs, 'bake');
    this.track('baked', 1, now);
    if (!this.hasMemory('first_bake')) this.addMemory('first_bake', `${this.pet.name} baked ${res.def.name.toLowerCase()} in the oven. It smells wonderful!`, { food: res.id }, now);
    return { ...res, quality };
  },
  /** A birthday cake eaten within a couple of days after a birthday: a party! Once per birthday. */
  birthdayParty(now = Date.now()) {
    const cfg = this.acts.birthday;
    const pet = this.pet;
    if (!cfg || !birthdayNow(pet, cfg.days, now)) return null;
    const rec = this.petActs();
    const last = pet.birthdays.at(-1);
    if (rec.party === last) return null;
    rec.party = last;
    this.adjustNeeds(cfg.party, 'party');
    const coins = this.earn(cfg.coins, 'birthday', now);
    this.addBond('play', { now });
    this.addMemory('birthday_party', `${pet.name} blew out the candles on a birthday cake. Happy birthday!`, { days: last }, now);
    return { coins, days: last };
  },

  // ------------------------------------------------------------------ small helpers
  /** Use one of an item from the bag. */
  takeItem(id) {
    if (this.itemCount(id) <= 0) return false;
    this.consumeOne(id);
    this.events.emit(EVENTS.INVENTORY_CHANGED, id, this.itemCount(id));
    return true;
  },
  /** The routine period now (morning, day...), as the pet's day knows it. */
  get period() { return this.content.routines ? routinePeriod(new Date(), this.content.routines).id : null; },
  /** Count something for the pet's personal quests and the player's stats. */
  countActivity(key, now = Date.now()) {
    bump(this.player.stats, key);
    countFor(this.pet, key);
    return now;
  },
};
