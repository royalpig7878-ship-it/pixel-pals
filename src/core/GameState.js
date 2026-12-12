// The single source of truth for the player's game. Scenes and entities READ from here and
// WRITE through its methods; they never keep their own copy of pet state. This is what lets
// the same pet persist across rooms, scene restarts and browser sessions.
import { EventBus } from './EventBus.js';
import { EVENTS } from '../config/constants.js';
import { createInitialNeeds, tickNeeds, simulateOffline, clampNeed } from '../systems/NeedsSystem.js';
import { createEggRecord, eggProgress, warmEgg, rollCreature, sanitizeName } from '../systems/EggSystem.js';
import { itemDef, addItem, consumeItem, countOf, starterInventory, weightedItem } from '../systems/InventorySystem.js';
import {
  createCareRecord, createConditionRecord, feedResult, recordMeal, activityGain, scaleHappiness, updateCondition,
  medicineResult, cure, needRateMultipliers, needRequest, markRequested, fridgeFind,
} from '../systems/CareSystem.js';
import {
  createEvolutionRecord, recordCare, growthSteps, chooseForm, formName, dueBirthdays, birthdayText,
  recordPastimeCategory, spriteFor,
} from '../systems/EvolutionSystem.js';
import {
  createPersonalityRecord, pickSecondary, secondaryFromUid, personalityRates, combineRates, observeBehavior,
  kindOf, enjoyment, recordPastime, createRelationship, markInteraction, streakBonus,
} from '../systems/PersonalitySystem.js';
import { earn, spend, ensureWallet } from '../systems/CurrencySystem.js';
import { buy, shopDay } from '../systems/ShopSystem.js';
import {
  bump, checkAchievements, ensureDaily, checkDaily, dailyBonus, eventReward,
} from '../systems/ProgressionSystem.js';
import { cannotPlay, gameRewards, recordGame, playsToday } from '../systems/MiniGameSystem.js';
import { dayKey } from '../systems/TimeSystem.js';

const uid = (prefix) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

/** A living pet record. `origin` remembers which egg it came from (null for direct adoption). */
export function createPetRecord({ creature, personalityId, secondaryId = null, name, now, needsConfig, roomId, spawn, origin = null }) {
  return {
    uid: uid('pet'),
    creatureId: creature.id,
    name,
    stage: 'baby',
    bornAt: now,
    origin,
    personality: createPersonalityRecord(personalityId, secondaryId),
    needs: createInitialNeeds(needsConfig),
    sleeping: false,
    condition: createConditionRecord(),
    care: createCareRecord(),
    evolution: createEvolutionRecord(),
    preferences: { discoveredFoods: [], discoveredActivities: [], dislikedFoods: [], pastimes: {} },
    relationship: createRelationship(),
    birthdays: [],
    position: { room: roomId, x: spawn[0], y: spawn[1], facing: 1 },
    stats: { timesPetted: 0, interactions: 0 },
  };
}

/** Everything except the pet: shared by the egg start and the direct-adoption start. */
function createBaseData({ now, roomId, inventory = {} }) {
  return {
    meta: { createdAt: now, lastActive: now, lastTick: now, playSeconds: 0 },
    egg: null,
    pet: null,
    player: { coins: 50, inventory, stats: {}, ledger: [], achievements: {}, daily: null, shop: null, minigames: {} },
    home: { currentRoom: roomId, rooms: {} },
    memories: [],
    settings: { ...DEFAULT_SETTINGS },
    flags: {},
  };
}

export const DEFAULT_SETTINGS = Object.freeze({ musicVolume: 0.6, sfxVolume: 0.8, showHints: true });

/** Direct adoption (no egg). Used by tests and debug tools. */
export function createNewGameData({ creature, personalityId, secondaryId, name, now, needsConfig, roomId, spawn, inventory }) {
  const data = createBaseData({ now, roomId, inventory });
  data.pet = createPetRecord({ creature, personalityId, secondaryId, name, now, needsConfig, roomId, spawn });
  data.memories.push({ id: uid('mem'), type: 'adopted', at: now, text: `${name} came home for the first time.` });
  return data;
}

/**
 * Save migrations: MIGRATIONS[n] upgrades a version-n save to n+1. Never edit an old step;
 * add a new one and bump SAVE_VERSION.
 */
export const MIGRATIONS = {
  // v1 -> v2 (Phase 2): eggs. v1 saves always contain a hatched pet.
  1: (data) => ({
    ...data,
    egg: null,
    pet: data.pet ? { ...data.pet, origin: data.pet.origin ?? null } : null,
  }),
  // v2 -> v3 (Phase 4): care state, sickness, and a starter pantry for existing players.
  // (The pantry contents come from food.json at load time, see GameStateStore.load.)
  2: (data) => ({
    ...data,
    player: { ...data.player, inventory: { ...(data.player?.inventory ?? {}) }, needsStarterPantry: true },
    pet: data.pet ? { ...data.pet, condition: data.pet.condition ?? createConditionRecord(), care: data.pet.care ?? createCareRecord() } : null,
  }),
  // v3 -> v4 (Phase 5): personality discovery record (with a stable secondary trait), evolution
  // care log, relationship streak, birthdays, preference counters. The pet keeps its stage; it
  // grows to its real age on the next update.
  3: (data) => {
    const pet = data.pet;
    if (!pet) return { ...data };
    const old = pet.personality ?? {};
    const pool = ['playful', 'lazy', 'curious', 'affectionate', 'mischievous', 'independent', 'shy', 'energetic'];
    const personality = createPersonalityRecord(old.primary, old.secondary ?? secondaryFromUid(pool, old.primary, pet.uid));
    personality.revealed = !!old.revealed;
    return {
      ...data,
      pet: {
        ...pet,
        personality,
        evolution: { ...createEvolutionRecord(), ...(pet.evolution ?? {}) },
        preferences: { dislikedFoods: [], pastimes: {}, discoveredActivities: [], discoveredFoods: [], ...(pet.preferences ?? {}) },
        relationship: pet.relationship ?? createRelationship(),
        birthdays: pet.birthdays ?? [],
      },
    };
  },
  // v4 -> v5 (Phase 6): progression. Coins were already saved; add stats, ledger, achievements,
  // daily tasks, shop limits and mini-game records. Stats start at zero; achievements that read
  // memories or the care streak unlock on the next check, so older pets get credit for them.
  4: (data) => ({
    ...data,
    player: {
      ...data.player,
      coins: data.player?.coins ?? 50,
      stats: { ...(data.player?.stats ?? {}) },
      ledger: data.player?.ledger ?? [],
      achievements: data.player?.achievements ?? {},
      daily: data.player?.daily ?? null,
      shop: data.player?.shop ?? null,
      minigames: data.player?.minigames ?? {},
    },
  }),
};

const aOrAn = (w) => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`);

export class GameStateStore {
  constructor() {
    this.events = new EventBus();
    this.data = null;
    this.saveSystem = null;
    this.content = null;
    this.timeScale = 1; // debug only: accelerates needs simulation
    this.lastOfflineReport = null;
  }

  /** @param {{saveSystem:SaveSystem, content:{needs,creatures,personalities,eggs}}} deps */
  init({ saveSystem, content }) {
    this.saveSystem = saveSystem;
    this.content = content;
    return this;
  }

  get isLoaded() { return this.data !== null; }
  get pet() { return this.data?.pet ?? null; }
  /** The incubating egg, or null once hatched. While an egg exists there is no pet yet. */
  get egg() { return this.data?.egg ?? null; }
  get hasEgg() { return !!this.data?.egg; }
  get eggDef() { return this.egg ? this.content.eggs.eggs[this.egg.type] : null; }
  get creature() { return this.content.creatures[this.pet.creatureId]; }
  get personality() { return this.content.personalities[this.pet.personality.primary]; }
  get secondaryPersonality() { return this.content.personalities[this.pet.personality.secondary] ?? null; }
  get evo() { return this.content.evolution; }
  get stageDef() { return this.evo?.stages[this.pet.stage] ?? null; }
  /** Sprite for the pet's current stage/form. */
  get spriteDef() { return spriteFor(this.creature, this.pet); }
  get formName() { return formName(this.creature, this.pet.evolution?.form, this.evo); }

  hasSave() { return this.saveSystem.hasSave(); }

  /**
   * Player settings (sound volumes...). Before a save is loaded (title screen) they are read from
   * the stored save without loading it, so a muted game stays muted from the first screen.
   */
  get settings() {
    if (this.data) return this.data.settings;
    if (!this.bootSettings) {
      const stored = this.saveSystem?.hasSave() ? this.saveSystem.load() : null;
      this.bootSettings = { ...DEFAULT_SETTINGS, ...(stored?.ok ? stored.data?.settings : null) };
    }
    return this.bootSettings;
  }

  setSetting(key, value) {
    this.settings[key] = value;
    if (this.data) this.save();
    this.events.emit(EVENTS.SETTINGS_CHANGED, key, value);
  }

  /** A new game keeps the player's settings. */
  #keepSettings(previous) {
    this.data.settings = { ...DEFAULT_SETTINGS, ...previous };
    this.bootSettings = null;
  }

  newGame({ creatureId, name, personalityId, roomId, spawn, now = Date.now(), random = Math.random }) {
    const creature = this.content.creatures[creatureId];
    if (!creature) throw new Error(`Unknown creature '${creatureId}'`);
    const pool = creature.personalityPool;
    const personality = personalityId ?? pool[Math.floor(random() * pool.length)];
    const settings = { ...this.settings };
    this.data = createNewGameData({
      creature, personalityId: personality, secondaryId: pickSecondary(pool, personality, random), name, now, needsConfig: this.content.needs, roomId, spawn, inventory: this.#starter(),
    });
    this.#keepSettings(settings);
    this.lastOfflineReport = null;
    this.save(now);
    return this.data;
  }

  /**
   * Start a new game with an egg. The creature inside is rolled here and stored hidden,
   * so closing the tab and reloading cannot re-roll it.
   */
  newEgg({ eggType, roomId, now = Date.now(), random = Math.random }) {
    const eggs = this.content.eggs;
    const eggDef = eggs.eggs[eggType];
    if (!eggDef) throw new Error(`Unknown egg '${eggType}'`);
    const creatureId = rollCreature(eggDef, this.content.creatures, eggs.rarities, random);
    if (!creatureId) throw new Error(`Egg '${eggType}' has an empty creature pool`);
    const settings = { ...this.settings };
    this.data = createBaseData({ now, roomId, inventory: this.#starter() });
    this.#keepSettings(settings);
    this.data.egg = createEggRecord({ eggType, eggDef, creatureId, now, uid: uid('egg') });
    this.data.memories.push({ id: uid('mem'), type: 'egg_chosen', at: now, text: `You chose a ${eggDef.name}.`, egg: eggType });
    this.lastOfflineReport = null;
    this.save(now);
    this.events.emit(EVENTS.EGG_CHANGED, this.egg);
    return this.data;
  }

  eggStatus(now = Date.now()) {
    return this.egg ? eggProgress(this.egg, now) : null;
  }

  /** Player warms the egg. Returns seconds of incubation saved by this pat. */
  warmEgg(now = Date.now()) {
    if (!this.egg) return 0;
    const gained = warmEgg(this.egg, this.eggDef);
    this.events.emit(EVENTS.EGG_CHANGED, this.egg, this.eggStatus(now));
    return gained;
  }

  /** Debug: make the egg ready right now. */
  debugFinishEgg(now = Date.now()) {
    if (!this.egg) return;
    this.egg.warmth = Math.max(this.egg.warmth, (this.egg.hatchAt - now) / 1000);
    this.events.emit(EVENTS.EGG_CHANGED, this.egg, this.eggStatus(now));
  }

  /**
   * Turn the ready egg into a pet. The pet is born now (when the player watches it hatch),
   * not when the timer ran out while they were away.
   */
  hatch({ name, spawn, now = Date.now(), random = Math.random }) {
    const egg = this.egg;
    if (!egg) throw new Error('No egg to hatch');
    if (!eggProgress(egg, now).ready) throw new Error('Egg is not ready to hatch');
    const clean = sanitizeName(name);
    if (!clean) throw new Error('A pet needs a name');
    const creature = this.content.creatures[egg.creatureId];
    const pool = creature.personalityPool;
    const personalityId = pool[Math.floor(random() * pool.length)];
    const roomId = this.data.home.currentRoom;
    this.data.pet = createPetRecord({
      creature, personalityId, secondaryId: pickSecondary(pool, personalityId, random), name: clean, now, needsConfig: this.content.needs, roomId, spawn,
      origin: { egg: egg.type, laidAt: egg.laidAt, pats: egg.pats },
    });
    this.data.egg = null;
    this.data.meta.lastTick = now;
    const eggName = this.content.eggs.eggs[egg.type]?.name ?? 'egg';
    this.data.memories.push({ id: uid('mem'), type: 'hatched', at: now, text: `${clean} the ${creature.name} hatched from a ${eggName}.`, creature: creature.id });
    this.save(now);
    this.events.emit(EVENTS.EGG_CHANGED, null);
    this.events.emit(EVENTS.PET_CHANGED, this.pet);
    return this.pet;
  }

  /** Load the save and catch up on time spent away. */
  load(now = Date.now()) {
    const res = this.saveSystem.load();
    if (!res.ok) return res;
    this.data = res.data;
    // settings changed on the title screen win over the stored ones
    this.data.settings = { ...DEFAULT_SETTINGS, ...this.data.settings, ...this.bootSettings };
    this.bootSettings = null;
    if (this.data.player.needsStarterPantry) {
      // migrated v2 save: hand out the pantry the new food system starts with
      delete this.data.player.needsStarterPantry;
      const starter = this.#starter();
      for (const [id, n] of Object.entries(starter)) this.data.player.inventory[id] = (this.data.player.inventory[id] ?? 0) + n;
    }
    this.lastOfflineReport = this.pet ? this.#catchUp(now) : null;
    return { ...res, offline: this.lastOfflineReport };
  }

  save(now = Date.now()) {
    if (!this.data) return false;
    this.data.meta.lastActive = now;
    const ok = this.saveSystem.save(this.data, now);
    if (ok) this.events.emit(EVENTS.SAVED, now);
    return ok;
  }

  /** Called regularly by the home scene; uses wall-clock time so background tabs catch up too. */
  update(now = Date.now()) {
    if (!this.data) return;
    const elapsed = (now - this.data.meta.lastTick) / 1000;
    if (elapsed <= 0) return;
    if (!this.pet) {
      // Egg phase: incubation is timestamp-based, only play time accumulates.
      this.data.meta.lastTick = now;
      this.data.meta.playSeconds += Math.min(elapsed, 5);
      return;
    }
    if (elapsed > this.content.needs.offline.thresholdSeconds) {
      this.lastOfflineReport = this.#catchUp(now);
      return;
    }
    const before = this.pet.needs;
    this.pet.needs = tickNeeds(before, elapsed * this.timeScale, this.content.needs, {
      sleeping: this.pet.sleeping,
      rateMultipliers: this.rateMultipliers,
      sleepMultiplier: this.sleepMultiplier,
    });
    this.data.meta.lastTick = now;
    this.data.meta.playSeconds += elapsed;
    if (this.evo) recordCare(this.pet, this.pet.needs, elapsed * this.timeScale, this.evo);
    this.events.emit(EVENTS.NEEDS_CHANGED, this.pet.needs, before);
    this.#checkCondition(now);
    this.checkGrowth(now);
    this.startDay(now);
  }

  /** Need-rate multipliers: creature x personality x growth stage x sickness. */
  get rateMultipliers() {
    const base = combineRates(
      this.creature.baseStats.needRates,
      personalityRates(this.content.personalities, this.pet.personality),
      this.stageDef?.needRates,
    );
    return needRateMultipliers(base, this.pet, this.content.needs);
  }

  // ------------------------------------------------------------------ growth & evolution (Phase 5)
  /**
   * Grow the pet to the stage its age calls for (one step at a time, so a long absence still
   * records every stage) and choose the evolution form on reaching adulthood. Also celebrates
   * birthdays. Returns the stages grown through.
   */
  checkGrowth(now = Date.now()) {
    if (!this.pet || !this.evo) return [];
    const steps = growthSteps(this.creature, this.pet, now);
    for (const stage of steps) {
      const from = this.pet.stage;
      this.pet.stage = stage;
      const def = this.evo.stages[stage];
      let form = null;
      if (def?.evolves && !this.pet.evolution.form) {
        form = chooseForm(this.pet, this.creature, this.evo, now);
        this.pet.evolution.form = form;
        this.pet.evolution.evolvedAt = now;
        this.addMemory('evolution', `${this.pet.name} evolved into a ${this.formName}!`, { stage, form }, now);
      } else {
        this.addMemory('grew', `${this.pet.name} grew into ${aOrAn(def?.label ?? stage)}!`, { stage }, now);
      }
      this.events.emit(EVENTS.PET_STAGE_CHANGED, { from, to: stage, form });
    }
    for (const days of dueBirthdays(this.pet, this.evo, now)) {
      this.pet.birthdays.push(days);
      this.addMemory('birthday', birthdayText(this.pet.name, days), { days }, now);
    }
    return steps;
  }

  /** Debug / tests: make the pet older by `hours` (moves its birth time back). */
  agePet(hours, now = Date.now()) {
    this.pet.bornAt -= hours * 3_600_000;
    return this.checkGrowth(now);
  }

  // ------------------------------------------------------------------ personality & preferences (Phase 5)
  get personalityConfig() { return this.evo.personality; }

  /** Pastime kind for a furniture action or a behaviour name (preferences.json). */
  kindOf(action, furnitureId = null) {
    return this.content.preferences ? kindOf(this.content.preferences, { furnitureId, action }) : null;
  }

  /**
   * The pet did something: count the pastime (evolution, favourite discovery), give a
   * personality clue if it was its own idea, and count today for the care streak when the
   * player asked for it.
   * @returns {{kind, favorite, discovered, personality}}
   */
  noteActivity(kind, { autonomous = false, behavior = null, byPlayer = false, now = Date.now() } = {}) {
    const out = { kind, favorite: false, discovered: false, personality: null };
    if (kind && this.content.progression) {
      const stats = this.player.stats;
      bump(stats, `pastime:${kind}`);
      if (byPlayer) {
        bump(stats, `player:${kind}`);
        if (this.content.preferences?.kinds[kind]?.evolution === 'play') bump(stats, 'played');
      }
      this.#progress(now);
    }
    if (kind && this.content.preferences) {
      recordPastimeCategory(this.pet, this.content.preferences.kinds[kind]?.evolution);
      const r = recordPastime(this.pet, this.creature, this.content.preferences, kind);
      out.favorite = r.favorite;
      out.discovered = r.discovered;
      if (r.discovered) {
        const label = this.content.preferences.kinds[kind].label.toLowerCase();
        this.addMemory('favorite_pastime', `${this.pet.name}'s favourite pastime: ${label}!`, { pastime: kind }, now);
      }
    }
    if (autonomous && behavior) out.personality = this.observeBehavior(behavior, now);
    if (byPlayer) this.markInteraction(now);
    return out;
  }

  /** Personality clue from a behaviour the pet chose itself. */
  observeBehavior(behavior, now = Date.now()) {
    if (!this.evo) return null;
    const res = observeBehavior(this.pet.personality, this.content.personalities, behavior, this.personalityConfig, now);
    if (!res || res.event === 'clue') return res;
    const p = this.content.personalities[res.trait];
    if (res.event === 'reveal') this.addMemory('personality', `You figured ${this.pet.name} out: ${p.name.toLowerCase()}! (${p.hint})`, { trait: res.trait }, now);
    if (res.event === 'secondary') this.addMemory('personality2', `${this.pet.name} is also a bit ${p.name.toLowerCase()}.`, { trait: res.trait }, now);
    this.events.emit(EVENTS.PERSONALITY_DISCOVERED, res);
    return res;
  }

  /** Care streak: the player looked after the pet today. */
  markInteraction(now = Date.now()) {
    if (!this.evo) return null;
    this.pet.relationship ??= createRelationship();
    const res = markInteraction(this.pet.relationship, this.evo.relationship, now);
    if (res?.milestone) {
      this.addMemory(`streak_${res.streak}`, `${res.streak} days in a row together with ${this.pet.name}.`, { streak: res.streak }, now);
    }
    return res;
  }

  get affectionBonus() {
    return this.evo ? streakBonus(this.pet.relationship, this.evo.relationship) : 1;
  }

  /** How much the pet enjoys a pastime kind (personality likes x favourite). */
  enjoyment(kind) {
    if (!this.content.preferences) return { multiplier: 1, favorite: false };
    return enjoyment(this.content.personalities, this.pet.personality, this.creature, this.content.preferences, kind);
  }

  /** Sleeping with the lights off in the pet's room restores energy faster. */
  get sleepMultiplier() {
    const room = this.data.home.rooms[this.pet.position.room];
    return room && room.lampOn === false ? this.content.needs.needs.energy.darkSleepMultiplier ?? 1 : 1;
  }

  get isSick() { return !!this.pet?.condition?.sick; }
  get sickness() {
    const s = this.pet?.condition?.sick;
    return s ? { ...s, ...this.content.needs.sickness.types[s.type] } : null;
  }

  #checkCondition(now) {
    const change = updateCondition(this.pet, this.content.needs, now);
    if (!change) return;
    const label = this.content.needs.sickness.types[change.type]?.label ?? 'a bug';
    if (change.event === 'sick') {
      this.addMemory('illness', `${this.pet.name} came down with ${label.toLowerCase()}.`, { illness: change.type }, now);
    } else {
      this.addMemory('recovered', `${this.pet.name} got over the ${label.toLowerCase()}.`, { illness: change.type }, now);
    }
    this.events.emit(EVENTS.PET_CONDITION_CHANGED, this.pet.condition, change);
  }

  // ------------------------------------------------------------------ inventory & care (Phase 4)
  #starter() {
    return this.content.food ? starterInventory(this.content) : {};
  }

  get inventory() { return this.data.player.inventory; }
  itemCount(id) { return countOf(this.inventory, this.content, id); }
  itemDef(id) { return itemDef(this.content, id); }

  addItem(id, n = 1) {
    const count = addItem(this.inventory, this.content, id, n);
    this.events.emit(EVENTS.INVENTORY_CHANGED, id, count);
    return count;
  }

  /** What eating this would do (no side effects): used by the food menu and the AI. */
  previewFood(foodId, now = Date.now()) {
    const food = itemDef(this.content, foodId);
    return feedResult(this.pet, food, this.creature, this.content.needs, this.content.food, now);
  }

  /**
   * The pet eats one of foodId. Consumes it, applies its effects and records the meal.
   * Refusals (too full) consume nothing.
   */
  feed(foodId, now = Date.now()) {
    const food = itemDef(this.content, foodId);
    if (!food || food.kind !== 'food') throw new Error(`Not a food: '${foodId}'`);
    const result = feedResult(this.pet, food, this.creature, this.content.needs, this.content.food, now);
    if (result.refused) return { ...result, food };
    if (!consumeItem(this.inventory, this.content, foodId)) return { ...result, refused: 'none', food };
    this.adjustNeeds(result.deltas, `eat:${foodId}`);
    recordMeal(this.pet, food, result, this.content.food, now);
    this.pet.stats.interactions += 1;
    if (this.content.progression) {
      bump(this.player.stats, 'meals');
      bump(this.player.stats, `meal:${food.category}`);
    }
    this.markInteraction(now);
    if (result.discovered) {
      this.addMemory('favorite_food', `${this.pet.name} loves ${food.name.toLowerCase()}! A new favourite food.`, { food: foodId }, now);
    }
    this.events.emit(EVENTS.INVENTORY_CHANGED, foodId, this.itemCount(foodId));
    this.#progress(now);
    return { ...result, food };
  }

  /** Give a care item (medicine). */
  giveMedicine(itemId = 'medicine', now = Date.now()) {
    const item = itemDef(this.content, itemId);
    if (!item) throw new Error(`Unknown item '${itemId}'`);
    const result = medicineResult(this.pet, item);
    if (result.refused) return result;
    if (!consumeItem(this.inventory, this.content, itemId)) return { ...result, refused: 'none' };
    this.adjustNeeds(result.deltas, `item:${itemId}`);
    this.markInteraction(now);
    if (result.cured) {
      const was = cure(this.pet);
      const label = this.content.needs.sickness.types[was.type]?.label ?? 'bug';
      this.addMemory('recovered', `${this.pet.name} took some medicine and got over the ${label.toLowerCase()}.`, { illness: was.type, medicine: true }, now);
      this.events.emit(EVENTS.PET_CONDITION_CHANGED, this.pet.condition, { event: 'recovered', type: was.type });
    }
    this.events.emit(EVENTS.INVENTORY_CHANGED, itemId, this.itemCount(itemId));
    return result;
  }

  /**
   * Apply the need changes of an activity, with less happiness for doing the same thing over
   * and over (boredom). `share` scales everything (interrupted activities).
   */
  applyActivity(activityId, deltas, { share = 1, now = Date.now(), kind = null, byPlayer = true } = {}) {
    const boredom = activityGain(this.pet, activityId, this.content.needs, now);
    const joy = this.enjoyment(kind);
    let d = scaleHappiness(deltas, boredom * joy.multiplier);
    if (share !== 1) d = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Math.round(v * share * 10) / 10]));
    this.adjustNeeds(d, activityId);
    this.pet.stats.interactions += 1;
    const noted = this.noteActivity(kind, { byPlayer, now });
    return { deltas: d, boredom, enjoyment: joy.multiplier, favorite: joy.favorite, discovered: noted.discovered };
  }

  /** The need the pet wants to ask about right now (or null), marking it as asked. */
  takeNeedRequest(now = Date.now()) {
    const need = needRequest(this.pet, this.content.needs, now);
    if (need) markRequested(this.pet, need, now);
    return need;
  }

  /** A fridge peek may turn up a snack. Returns the food id found, or null. */
  findInFridge(now = Date.now(), random = Math.random) {
    const id = fridgeFind(this.pet, this.content.food, now, random, weightedItem);
    if (id) this.addItem(id, 1);
    return id;
  }

  adjustNeeds(deltas, reason = '') {
    const before = { ...this.pet.needs };
    const bonus = this.affectionBonus;
    for (const [k, raw] of Object.entries(deltas)) {
      const d = k === 'affection' && raw > 0 ? raw * bonus : raw;
      this.pet.needs[k] = clampNeed((this.pet.needs[k] ?? 0) + d);
    }
    this.events.emit(EVENTS.NEEDS_CHANGED, this.pet.needs, before, reason);
  }

  setSleeping(sleeping) {
    if (this.pet.sleeping === sleeping) return;
    this.pet.sleeping = sleeping;
    this.events.emit(EVENTS.PET_SLEEP_CHANGED, sleeping);
  }

  /** The room on screen. The view always follows the pet, so both are updated together. */
  setCurrentRoom(roomId) {
    if (this.data.home.currentRoom === roomId && (!this.pet || this.pet.position.room === roomId)) return;
    const from = this.data.home.currentRoom;
    this.data.home.currentRoom = roomId;
    if (this.pet) this.pet.position.room = roomId;
    this.events.emit(EVENTS.ROOM_CHANGED, roomId, from);
  }

  setPetPosition(room, x, y, facing) {
    Object.assign(this.pet.position, { room, x: Math.round(x), y: Math.round(y), facing });
  }

  /** Persistent per-room state (lamp switches, moved toys, future layouts). */
  roomState(roomId) {
    if (!this.data.home.rooms[roomId]) this.data.home.rooms[roomId] = { objects: {}, lampOn: true };
    return this.data.home.rooms[roomId];
  }

  addMemory(type, text, extra = {}, now = Date.now()) {
    const mem = { id: uid('mem'), type, at: now, text, ...extra };
    this.data.memories.push(mem);
    this.events.emit(EVENTS.MEMORY_ADDED, mem);
    // discoveries and special events (growing up, birthdays...) earn coins
    if (this.content.progression) {
      const reward = eventReward(this.content.progression, type);
      if (reward) this.earn(reward, `event:${type}`, now);
      this.#progress(now);
    }
    return mem;
  }

  hasMemory(type) {
    return this.data.memories.some((m) => m.type === type);
  }

  // ------------------------------------------------------------------ progression (Phase 6)
  get player() { return ensureWallet(this.data.player); }
  get coins() { return this.data.player.coins; }
  get today() { return this.data.player.daily; }

  earn(amount, reason = '', now = Date.now()) {
    const n = earn(this.player, amount, reason, now, this.content.progression?.currency);
    if (n) {
      this.events.emit(EVENTS.COINS_CHANGED, this.coins, n, reason);
      this.#progress(now);
    }
    return n;
  }

  spend(amount, reason = '', now = Date.now()) {
    const ok = spend(this.player, amount, reason, now, this.content.progression?.currency);
    if (ok) this.events.emit(EVENTS.COINS_CHANGED, this.coins, -Math.round(amount), reason);
    return ok;
  }

  /** Count something for achievements and daily tasks. */
  track(key, n = 1, now = Date.now()) {
    bump(this.player.stats, key, n);
    this.#progress(now);
  }

  /**
   * Achievements and daily tasks. Rewards can complete further goals (coins earned...), so
   * this loops until nothing new happens. Guarded against re-entry from earn().
   */
  #progress(now) {
    const prog = this.content.progression;
    if (!prog || this.inProgress || !this.data?.player) return;
    this.inProgress = true;
    try {
      for (let guard = 0; guard < 10; guard++) {
        const daily = checkDaily(this.data, prog);
        const unlocked = checkAchievements(this.data, prog, now);
        if (!daily.completed.length && !daily.allDone && !unlocked.length) break;
        for (const def of daily.completed) {
          earn(this.player, def.reward, `daily:${def.id}`, now, prog.currency);
          this.events.emit(EVENTS.COINS_CHANGED, this.coins, def.reward, `daily:${def.id}`);
          this.events.emit(EVENTS.DAILY_TASK_DONE, def, { allDone: false });
        }
        if (daily.allDone) {
          const bonus = prog.daily.allDoneBonus;
          earn(this.player, bonus, 'daily:all', now, prog.currency);
          bump(this.player.stats, 'dailyAll');
          this.events.emit(EVENTS.COINS_CHANGED, this.coins, bonus, 'daily:all');
          this.events.emit(EVENTS.DAILY_TASK_DONE, null, { allDone: true, bonus });
        }
        for (const def of unlocked) {
          earn(this.player, def.reward, `achievement:${def.id}`, now, prog.currency);
          this.events.emit(EVENTS.COINS_CHANGED, this.coins, def.reward, `achievement:${def.id}`);
          if (this.pet) {
            const mem = { id: uid('mem'), type: 'achievement', at: now, text: `Achievement: ${def.name}! (${def.text})`, achievement: def.id };
            this.data.memories.push(mem);
            this.events.emit(EVENTS.MEMORY_ADDED, mem);
          }
          this.events.emit(EVENTS.ACHIEVEMENT_UNLOCKED, def);
        }
      }
    } finally {
      this.inProgress = false;
    }
  }

  /** First update of a new local day: new daily tasks, shop limits reset, daily bonus. */
  startDay(now = Date.now()) {
    const prog = this.content.progression;
    if (!prog || !this.pet) return null;
    const day = dayKey(now);
    if (!ensureDaily(this.data, prog, day)) return null;
    shopDay(this.player, day);
    const bonus = dailyBonus(prog, this.pet.relationship?.streak ?? 0);
    this.earn(bonus, 'daily:bonus', now);
    this.events.emit(EVENTS.NEW_DAY, { bonus, day });
    this.#progress(now);
    return { bonus, day };
  }

  /** Buy one item from the shop. */
  buyItem(id, now = Date.now()) {
    const day = dayKey(now);
    const res = buy(this.content.shop, this.content, this.player, id, day, now);
    if (!res.ok) return res;
    bump(this.player.stats, 'bought');
    this.events.emit(EVENTS.COINS_CHANGED, this.coins, -res.price, `buy:${id}`);
    this.events.emit(EVENTS.INVENTORY_CHANGED, id, this.itemCount(id));
    this.#progress(now);
    return res;
  }

  /** Use a care item from the bag on the spot (vitamins; medicine goes through giveMedicine). */
  useItem(id, now = Date.now()) {
    const item = itemDef(this.content, id);
    if (!item?.usable) return { refused: 'unusable' };
    if (item.cures) return this.giveMedicine(id, now);
    if (!consumeItem(this.inventory, this.content, id)) return { refused: 'none' };
    this.adjustNeeds(item.effects ?? {}, `item:${id}`);
    this.markInteraction(now);
    this.events.emit(EVENTS.INVENTORY_CHANGED, id, this.itemCount(id));
    return { used: true, deltas: item.effects };
  }

  /** Why the pet can't play a mini-game right now (null = it can). */
  get cannotPlay() { return cannotPlay(this.pet, this.content.minigames); }

  /**
   * A mini-game ended with `score`: coins, maybe an item, needs, bests, memories, stats.
   * @returns {{game, score, stars, coins, reduced, drop, needs, best, newBest}}
   */
  finishMiniGame(gameId, score, now = Date.now(), random = Math.random) {
    const cfg = this.content.minigames;
    const def = cfg.games[gameId];
    if (!def) throw new Error(`Unknown mini-game '${gameId}'`);
    const day = dayKey(now);
    const r = gameRewards(def, cfg, score, playsToday(this.player, gameId, day), random);
    const rec = recordGame(this.player, gameId, score, day);
    const joy = this.enjoyment('minigame').multiplier;
    this.adjustNeeds(scaleHappiness(r.needs, joy), `game:${gameId}`);
    this.markInteraction(now);
    if (r.drop) this.addItem(r.drop, 1);
    bump(this.player.stats, 'games');
    if (r.stars >= 3) bump(this.player.stats, 'stars3');
    this.earn(r.coins, `game:${gameId}`, now);
    const name = this.pet.name;
    if (!this.hasMemory('first_minigame')) this.addMemory('first_minigame', `${name} played ${def.name} for the first time (score ${score}).`, { game: gameId }, now);
    else if (rec.newBest && r.stars >= 2) this.addMemory('game_best', `New best in ${def.name}: ${score}!`, { game: gameId, score }, now);
    this.noteActivity('minigame', { byPlayer: true, now });
    return { game: gameId, score, ...r, best: rec.best, newBest: rec.newBest };
  }

  #catchUp(now) {
    const meta = this.data.meta;
    const awaySeconds = Math.max(0, (now - meta.lastTick) / 1000);
    const before = { ...this.pet.needs };
    const wasSleeping = this.pet.sleeping;
    const sim = simulateOffline(before, awaySeconds, this.content.needs, {
      sleeping: wasSleeping,
      rateMultipliers: this.rateMultipliers,
    });
    this.pet.needs = sim.needs;
    this.pet.sleeping = sim.sleeping;
    meta.lastTick = now;
    if (this.evo) {
      // time away counts towards the care log at the average of the before/after needs
      const mid = Object.fromEntries(Object.keys(before).map((k) => [k, (before[k] + sim.needs[k]) / 2]));
      recordCare(this.pet, mid, awaySeconds, this.evo);
    }
    this.events.emit(EVENTS.NEEDS_CHANGED, this.pet.needs, before, 'offline');
    this.#checkCondition(now);
    this.checkGrowth(now);
    this.startDay(now);
    return { awaySeconds, before, after: sim.needs, wasSleeping, sleeping: sim.sleeping };
  }
}

export const gameState = new GameStateStore();
