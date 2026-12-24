// The single source of truth for the player's game. Scenes and entities READ from here and
// WRITE through its methods; they never keep their own copy of pet state. This is what lets
// the same pet persist across rooms, scene restarts and browser sessions.
import { trimPhotos } from '../systems/PhotoSystem.js';
import { EventBus } from './EventBus.js';
import { EVENTS, SAVE_VERSION } from '../config/constants.js';
import { createInitialNeeds, tickNeeds, simulateOffline, clampNeed } from '../systems/NeedsSystem.js';
import { createEggRecord, eggProgress, warmEgg, rollCreature, rollEggOffer, sanitizeName } from '../systems/EggSystem.js';
import { itemDef, addItem, consumeItem, countOf, starterInventory, weightedItem } from '../systems/InventorySystem.js';
import {
  createCareRecord, createConditionRecord, feedResult, recordMeal, activityGain, scaleHappiness, updateCondition, illness,
  medicineResult, cure, needRateMultipliers, needRequest, markRequested, fridgeFind,
} from '../systems/CareSystem.js';
import {
  createEvolutionRecord, recordCare, growthSteps, chooseForm, formName, dueBirthdays, birthdayText,
  recordPastimeCategory, spriteFor, growFromFood
} from '../systems/EvolutionSystem.js';
import {
  createPersonalityRecord, pickSecondary, secondaryFromUid, personalityRates, combineRates, observeBehavior,
  kindOf, enjoyment, recordPastime, createRelationship, markInteraction, streakBonus, revealClue, graceReady
} from '../systems/PersonalitySystem.js';
import { earn, spend, ensureWallet } from '../systems/CurrencySystem.js';
import { buy, shopDay } from '../systems/ShopSystem.js';
import {
  bump, checkAchievements, ensureDaily, checkDaily, dailyBonus, eventReward,
} from '../systems/ProgressionSystem.js';
import { cannotPlay, gameRewards, recordGame, playsToday, levelDef } from '../systems/MiniGameSystem.js';
import { dayKey } from '../systems/TimeSystem.js';
import { createHabits, noteSpot } from '../systems/PetHabits.js';
import { createBond, gainBond, tickTogether, bondInfo, bondActivities, presentDue } from '../systems/Bond.js';
import { weatherFor, weatherOf } from '../systems/WeatherSystem.js';
import {
  createPetQuests, createPlayerQuests, countFor, assignQuests, personalProgress, finishPersonal, longProgress, finishLongStep, rewardText,
} from '../systems/QuestSystem.js';
import {
  effectiveRooms, editableItems, placementProblem, clampPlacement, newUid, findSpot, defaultItems, missingEssentials, placedCount, findAction,
  roomMismatch, addNewContent,
} from '../systems/LayoutSystem.js';
import {
  createGardenRecord, plotView, plant, water, harvest, growSpots, removeSpot, rollDig, addPrints, ripenAll, markSpots
} from '../systems/GardenSystem.js';
import { recipeList, cook } from '../systems/CookingSystem.js';
import { ActivityState } from './ActivityState.js';
import { CollectionState } from './CollectionState.js';
import { EventState } from './EventState.js';
import { createContests } from '../systems/ContestSystem.js';
import { createFinds } from '../systems/Collections.js';
import { createPetActivity, createPlayerActivity, missingPlush } from '../systems/RoomActivities.js';
import {
  allPets, swapPet, restNeeds, petsIn, roam, spread, eggPrice, eggForFamily, seededRandom, recordInBook, recordLook, bookProgress,
} from '../systems/FamilySystem.js';
import { trickList, learnedTricks, cannotTrain, lesson, showReward, trainingDay } from '../systems/TrainingSystem.js';

const MAX_MUD = 6;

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
    outfit: { head: null, face: null, neck: null },
    tricks: {}, // trickId -> { xp, learnedAt }
    training: null, // { day, lessons, shown }
    mud: 0, // muddy paw prints still to leave indoors
    habits: createHabits(), // learned habits, e.g. a favourite resting spot (ADR-46)
    bond: createBond(), // long-term relationship with the player (ADR-47)
    quests: createPetQuests(), // this pet's personal quests (ADR-49)
    activity: createPetActivity(), // puzzle and course times, paintings, wet fur (ADR-50)
  };
}

/** Everything except the pet: shared by the egg start and the direct-adoption start. */
function createBaseData({ now, roomId, inventory = {} }) {
  return {
    meta: { createdAt: now, lastActive: now, lastTick: now, playSeconds: 0 },
    egg: null,
    pet: null, // the pet the player is with
    family: [], // the other pets of the home (ADR-40)
    player: { coins: 50, inventory, stats: {}, ledger: [], achievements: {}, daily: null, shop: null, minigames: {}, collection: {}, worn: [], book: {}, quests: createPlayerQuests(), activity: createPlayerActivity(), contests: createContests(), festivals: {}, away: [] },
    home: { currentRoom: roomId, rooms: {}, layouts: {}, garden: null, graves: [], contentVersion: SAVE_VERSION },
    memories: [],
    settings: { ...DEFAULT_SETTINGS },
    flags: {},
  };
}

export const DEFAULT_SETTINGS = Object.freeze({ musicVolume: 0.6, sfxVolume: 0.8, ambienceVolume: 0.7, batterySaver: false, fullscreen: null, routines: true, petDeath: true });

/** Every ill pet's illness counts from now (when pets can die again, ADR-52). */
function restartIllness(data, now = Date.now()) {
  for (const pet of allPets(data)) if (pet.condition?.sick) pet.condition.sick.since = now;
}

/** Direct adoption (no egg). Used by tests and debug tools. */
export function createNewGameData({ creature, personalityId, secondaryId, name, now, needsConfig, roomId, spawn, inventory }) {
  const data = createBaseData({ now, roomId, inventory });
  data.pet = createPetRecord({ creature, personalityId, secondaryId, name, now, needsConfig, roomId, spawn });
  recordInBook(data.player.book, data.pet, { hatched: true });
  data.memories.push({ id: uid('mem'), type: 'adopted', at: now, text: `${name} came home for the first time.`, pet: data.pet.uid });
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
  // v5 -> v6 (Phase 7): customised rooms. No entry = the room's default layout from rooms.json,
  // so existing homes look exactly as before.
  5: (data) => ({ ...data, home: { ...data.home, layouts: { ...(data.home?.layouts ?? {}) } } }),
  // v6 -> v7: the garden, wearables, tricks, cooking. contentVersion 6 makes load() bring the new
  // furniture and the garden door into rooms the player had already rearranged.
  6: (data) => ({
    ...data,
    player: { ...data.player, collection: data.player?.collection ?? {}, worn: data.player?.worn ?? [], needsSeeds: true },
    home: { ...data.home, garden: data.home?.garden ?? null, contentVersion: 6 },
    pet: data.pet ? { ...data.pet, outfit: { head: null, face: null, neck: null, ...(data.pet.outfit ?? {}) }, tricks: data.pet.tricks ?? {}, training: data.pet.training ?? null, mud: data.pet.mud ?? 0 } : null,
  }),
  // v7 -> v8: a family of pets and the collection book. Every memory so far is about the one pet
  // there was, and that pet is the first page of the book.
  7: (data) => {
    const book = { ...(data.player?.book ?? {}) };
    if (data.pet && !book[data.pet.creatureId]) recordInBook(book, data.pet, { hatched: true });
    return {
      ...data,
      family: data.family ?? [],
      egg: data.egg ? { ...data.egg, room: data.egg.room ?? data.home?.currentRoom ?? 'bedroom' } : null,
      memories: (data.memories ?? []).map((m) => (data.pet && !m.pet && m.type !== 'egg_chosen' ? { ...m, pet: data.pet.uid } : m)),
      player: { ...data.player, book },
    };
  },
  // v8 -> v9: pets can die of a long illness (ADR-43). A pet that is ill already gets the full time
  // from the update on, not from when it fell ill under the old rules.
  8: (data) => {
    const now = Date.now();
    const fresh = (pet) => (pet?.condition?.sick ? { ...pet, condition: { ...pet.condition, sick: { ...pet.condition.sick, since: now } } } : pet);
    return { ...data, pet: fresh(data.pet), family: (data.family ?? []).map(fresh), home: { ...data.home, graves: data.home?.graves ?? [] } };
  },
  // v9 -> v10 (expansion phase 1, ADR-46): every pet learns habits (a favourite resting spot...)
  9: (data) => {
    const withHabits = (pet) => (pet ? { ...pet, habits: pet.habits ?? createHabits() } : pet);
    return { ...data, pet: withHabits(data.pet), family: (data.family ?? []).map(withHabits) };
  },
  // v10 -> v11 (expansion phase 2, ADR-47): every pet starts a bond with the player, as a stranger
  10: (data) => {
    const withBond = (pet) => (pet ? { ...pet, bond: pet.bond ?? createBond() } : pet);
    return { ...data, pet: withBond(data.pet), family: (data.family ?? []).map(withBond) };
  },
  // v11 -> v12 (expansion phase 4, ADR-49): quests, for each pet and for the player
  11: (data) => {
    const withQuests = (pet) => (pet ? { ...pet, quests: pet.quests ?? createPetQuests() } : pet);
    return { ...data, pet: withQuests(data.pet), family: (data.family ?? []).map(withQuests), player: { ...data.player, quests: data.player?.quests ?? createPlayerQuests() } };
  },
  // v12 -> v13 (expansion phase 5, ADR-50): room activities. New pieces for every house (rooms.json
  // `since: 13`) are put in by LayoutSystem.addNewContent.
  12: (data) => {
    const withActivity = (pet) => (pet ? { ...pet, activity: pet.activity ?? createPetActivity() } : pet);
    return { ...data, pet: withActivity(data.pet), family: (data.family ?? []).map(withActivity), player: { ...data.player, activity: data.player?.activity ?? createPlayerActivity() } };
  },
  // v13 -> v14 (expansion phase 6, ADR-51): treasure sets and the mystery egg. Pets get their look
  // (pattern, eyes, habit, trait) when the save is loaded, since that needs looks.json.
  13: (data) => ({ ...data, player: { ...data.player, finds: data.player?.finds ?? createFinds() } }),
  // v14 -> v15 (expansion phase 7, ADR-52): contests, festivals and the reports of the time away.
  // Best scores stay as they are (the normal level); streaks go on, with a grace day ready.
  14: (data) => ({
    ...data,
    player: { ...data.player, contests: data.player?.contests ?? createContests(), festivals: data.player?.festivals ?? {}, away: data.player?.away ?? [] },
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
    this.roomCache = null; // { data, rooms }: see `rooms`
  }

  /** @param {{saveSystem:SaveSystem, content:{needs,creatures,personalities,eggs}}} deps */
  init({ saveSystem, content }) {
    this.saveSystem = saveSystem;
    this.content = content;
    return this;
  }

  get isLoaded() { return this.data !== null; }
  get pet() { return this.data?.pet ?? null; }
  /** The incubating egg, or null. The very first one is all there is; later ones lie beside the pets. */
  get egg() { return this.data?.egg ?? null; }
  /** Nothing but an egg yet: the home waits for its first pet. */
  get eggOnly() { return !!this.egg && !this.pet; }
  get eggDef() { return this.egg ? this.content.eggs.eggs[this.egg.type] : null; }
  get creature() { return this.content.creatures[this.pet.creatureId]; }
  get personality() { return this.content.personalities[this.pet.personality.primary]; }
  get secondaryPersonality() { return this.content.personalities[this.pet.personality.secondary] ?? null; }
  get evo() { return this.content.evolution; }
  get stageDef() { return this.evo?.stages[this.pet.stage] ?? null; }
  /** Sprite for the pet's current stage/form. */
  get spriteDef() { return spriteFor(this.creature, this.pet); }
  get formName() { return this.formNameOf(this.pet); }

  // ------------------------------------------------------------------ the family (ADR-40)
  /** The pets the player is not with right now. */
  get family() { return this.data ? (this.data.family ??= []) : []; }
  /** Every pet of the home, oldest first. */
  get pets() { return allPets(this.data); }
  petByUid(id) { return this.pets.find((p) => p.uid === id) ?? null; }
  creatureOf(pet) { return this.content.creatures[pet.creatureId]; }
  spriteOf(pet) { return spriteFor(this.creatureOf(pet), pet); }
  formNameOf(pet) { return formName(this.creatureOf(pet), pet.evolution?.form, this.evo); }
  /** The others in a room right now. */
  companions(roomId) { return petsIn(this.family, roomId); }

  /** Be with another pet. The one the player was with stays where it is and joins the others. */
  switchPet(id, now = Date.now()) {
    const was = this.pet;
    const next = swapPet(this.data, id);
    if (!next) return false;
    was.sleeping = false;
    was.roamAt = null;
    delete next.roamAt;
    // a pet that was out exploring comes to where the player is
    next.position.room ??= this.data.home.currentRoom;
    this.data.home.currentRoom = next.position.room;
    this.#gather();
    this.markInteraction(now);
    this.track('switched', 1, now);
    this.#checkQuests(now); // (the next pet's personal quests)
    this.save(now);
    this.events.emit(EVENTS.PET_CHANGED, this.pet);
    return true;
  }

  /** Company, but no crowd: someone joins the player when nobody else is in the room. */
  #gather() {
    if (this.content.family && this.content.rooms) spread(this.family, Object.keys(this.content.rooms), this.content.family);
    const here = this.pet?.position.room;
    if (!this.family.length || !here || petsIn(this.family, here).length) return;
    const pet = this.family[Math.floor(Math.random() * this.family.length)];
    pet.position = { ...pet.position, room: here, x: null, y: null };
    pet.roamAt = null;
  }

  /** Somebody tags along when the player's pet goes to another room. Returns the pet, or null. */
  followPet(from, to, now = Date.now(), random = Math.random) {
    const cfg = this.content.family?.roam;
    if (!cfg || petsIn(this.family, to).length >= cfg.perRoom) return null;
    const pet = petsIn(this.family, from)[0];
    if (!pet || random() > cfg.followChance) return null;
    pet.position = { ...pet.position, room: to, x: null, y: null };
    pet.roamAt = now + cfg.minutes[0] * 60_000;
    this.events.emit(EVENTS.FAMILY_MOVED, { pet, from, to });
    return pet;
  }

  /** Time passes for the others: they rest, get well, and wander through the house. */
  #tickFamily(seconds, now) {
    const cfg = this.content.family;
    if (!cfg || !this.family.length) return;
    for (const pet of this.family) {
      pet.needs = restNeeds(pet.needs, seconds, cfg);
      if (pet.condition?.sick) updateCondition(pet, this.content.needs, now);
    }
    if (!this.content.rooms) return;
    for (const move of roam(this.family, Object.keys(this.content.rooms), { here: this.pet.position.room }, cfg, now)) {
      this.events.emit(EVENTS.FAMILY_MOVED, move);
    }
  }

  /** The player says hello to one of the others. Returns false when it just had a cuddle. */
  sayHello(id, now = Date.now()) {
    const pet = this.family.find((p) => p.uid === id);
    const cfg = this.content.family.hello;
    if (!pet || now - (pet.helloAt ?? 0) < cfg.cooldownSeconds * 1000) return false;
    pet.helloAt = now;
    for (const [k, n] of Object.entries(cfg.needs)) pet.needs[k] = clampNeed((pet.needs[k] ?? 0) + n);
    pet.stats.timesPetted += 1;
    this.markInteraction(now);
    this.addBond('hello', { pet, now });
    this.track('hellos', 1, now);
    return true;
  }

  /** The pet and one of the others had a moment together. Returns false when they just did. */
  friendsMeet(id, now = Date.now()) {
    const other = this.family.find((p) => p.uid === id);
    const cfg = this.content.family.friends;
    if (!other || now - (other.friendAt ?? 0) < cfg.cooldownSeconds * 1000) return false;
    other.friendAt = now;
    for (const [k, n] of Object.entries(cfg.needs)) other.needs[k] = clampNeed((other.needs[k] ?? 0) + n);
    this.adjustNeeds(cfg.needs, 'friends');
    this.track('friends', 1, now);
    const pair = [this.pet.uid, other.uid];
    if (!this.data.memories.some((m) => m.type === 'friends' && pair.includes(m.pet) && pair.includes(m.with))) {
      this.addMemory('friends', `${this.pet.name} and ${other.name} became friends.`, { with: other.uid }, now);
    }
    return true;
  }

  // ------------------------------------------------------------------ eggs beside the pets
  /** The room with the nest. */
  get eggRoom() {
    return this.egg?.room ?? Object.keys(this.content.rooms ?? {}).find((id) => this.content.rooms[id].eggSpot) ?? this.data.home.currentRoom;
  }

  get firstExtraEgg() { return !this.data.flags.extraEggs; }
  eggPrice(eggType) {
    return eggPrice(this.content.family, this.content.eggs.eggs[eggType], { free: this.firstExtraEgg || !this.pets.length });
  }

  /** The eggs on offer today: they stay the same until tomorrow or until one was taken. */
  eggOffer(now = Date.now()) {
    return rollEggOffer(this.content.eggs, seededRandom(`eggs:${dayKey(now)}:${this.data.flags.extraEggs ?? 0}:${this.data.meta.createdAt}`));
  }

  /** Put another egg in the nest. Nothing else changes. Returns { ok } or { ok:false, reason }. */
  addEgg({ eggType, now = Date.now(), random = Math.random }) {
    const eggDef = this.content.eggs.eggs[eggType];
    if (!eggDef) throw new Error(`Unknown egg '${eggType}'`);
    if (this.egg) return { ok: false, reason: 'egg' };
    const price = this.eggPrice(eggType);
    if (price > this.coins || (price && !this.spend(price, `egg:${eggType}`, now))) return { ok: false, reason: 'coins' };
    this.data.flags.extraEggs = (this.data.flags.extraEggs ?? 0) + 1;
    this.layEgg(eggType, now, random);
    return { ok: true, price };
  }

  /** An egg in the nest, the pet beside it (no price: see addEgg). Returns the egg, or null if the nest is taken. */
  layEgg(eggType, now = Date.now(), random = Math.random) {
    const eggDef = this.content.eggs.eggs[eggType];
    if (!eggDef || this.egg) return null;
    const creatureId = rollCreature(eggForFamily(this.content.family, eggDef, this.book), this.content.creatures, this.content.eggs.rarities, random);
    const room = this.eggRoom;
    // the pet goes along to look at the nest
    const [x, y] = this.content.rooms?.[room]?.eggSpot ?? [250, 222];
    if (this.pet) Object.assign(this.pet.position, { room, x: x - 50, y, facing: 1 });
    this.data.home.currentRoom = room;
    this.data.egg = { ...createEggRecord({ eggType, eggDef, creatureId, now, uid: uid('egg') }), room };
    this.addMemory('egg_chosen', eggType === 'mystery_egg' ? `The ${eggDef.name} from the garden went into the nest.` : `You chose a ${eggDef.name}.`, { egg: eggType }, now);
    this.save(now);
    this.events.emit(EVENTS.EGG_CHANGED, this.egg);
    return this.egg;
  }

  // ------------------------------------------------------------------ the collection book
  get book() { return (this.player.book ??= {}); }
  get bookProgress() { return bookProgress(this.book, this.content.creatures, this.evo?.formOrder ?? [], { rare: this.evo?.rareOrder ?? [], looks: this.content.looks }); }

  /** Write a pet into the collection book (its form, its look) and pay for what is new. */
  discoverPet(pet, now = Date.now()) { this.#discover(pet, { now }); }

  /** Write a pet in the book; something new is worth coins (but not the very first pet). */
  #discover(pet, { hatched = false, now = Date.now() } = {}) {
    const found = recordInBook(this.book, pet, { hatched });
    recordLook(this.book, pet);
    const cfg = this.content.family?.book;
    if (!cfg) return;
    const reward = (found.creature && this.pets.length > 1 ? cfg.creature[this.creatureOf(pet).rarity] ?? 0 : 0) + (found.form ? cfg.form : 0);
    if (!reward) return;
    const what = found.form ? this.formNameOf(pet) : this.creatureOf(pet).name;
    this.events.emit(EVENTS.BOOK_NEW, { what, reward, ...found });
    this.earn(reward, `book:${pet.creatureId}${found.form ? `:${found.form}` : ''}`, now);
  }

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
    const was = this.settings[key];
    this.settings[key] = value;
    // pets can die again: an illness that went on meanwhile starts counting now
    const restart = key === 'petDeath' && value && was === false;
    if (restart && this.data) restartIllness(this.data);
    if (this.data) this.save();
    else if (this.saveSystem.hasSave()) {
      // title screen: only the settings change, the pet's "last seen" time must stay as it is
      const stored = this.saveSystem.load();
      if (stored.ok && restart) restartIllness(stored.data);
      if (stored.ok) this.saveSystem.save({ ...stored.data, settings: { ...this.settings } }, stored.savedAt);
    }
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
    this.giveLook(this.data.pet, now);
    this.lastOfflineReport = null;
    this.lastDeath = null;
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
    this.data.egg = { ...createEggRecord({ eggType, eggDef, creatureId, now, uid: uid('egg') }), room: roomId };
    this.data.memories.push({ id: uid('mem'), type: 'egg_chosen', at: now, text: `You chose a ${eggDef.name}.`, egg: eggType });
    this.lastOfflineReport = null;
    this.lastDeath = null;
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
    const roomId = egg.room ?? this.data.home.currentRoom;
    const was = this.pet;
    if (was) {
      was.sleeping = false;
      this.family.push(was);
    }
    this.data.home.currentRoom = roomId;
    this.data.pet = createPetRecord({
      creature, personalityId, secondaryId: pickSecondary(pool, personalityId, random), name: clean, now, needsConfig: this.content.needs, roomId, spawn,
      origin: { egg: egg.type, laidAt: egg.laidAt, pats: egg.pats },
    });
    this.data.egg = null;
    this.data.meta.lastTick = now;
    if (egg.uid && this.looksCfg) this.pet.look = this.eggLook(egg); // (the look the hatching showed)
    this.giveLook(this.pet, now);
    const eggName = this.content.eggs.eggs[egg.type]?.name ?? 'egg';
    this.data.memories.push({ id: uid('mem'), type: 'hatched', at: now, text: `${clean} the ${creature.name} hatched from a ${eggName}.`, creature: creature.id, pet: this.pet.uid });
    this.#gather();
    this.#discover(this.pet, { hatched: true, now });
    this.#progress(now);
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
    this.lastDeath = null;
    // settings changed on the title screen win over the stored ones
    this.data.settings = { ...DEFAULT_SETTINGS, ...this.data.settings, ...this.bootSettings };
    this.bootSettings = null;
    if (this.data.player.needsStarterPantry) {
      // migrated v2 save: hand out the pantry the new food system starts with
      delete this.data.player.needsStarterPantry;
      const starter = this.#starter();
      for (const [id, n] of Object.entries(starter)) this.data.player.inventory[id] = (this.data.player.inventory[id] ?? 0) + n;
    }
    if (this.data.player.needsSeeds) {
      // older save: the packets of seeds a new game starts with (v2 saves got them with the pantry)
      delete this.data.player.needsSeeds;
      for (const [id, n] of Object.entries(this.content.garden?.starterSeeds ?? {})) this.data.player.inventory[id] ??= n;
    }
    this.#deliverNewContent();
    this.#gather();
    this.giveLooks(now);
    this.lastOfflineReport = this.pet ? this.#catchUp(now) : null;
    this.#checkQuests(now);
    return { ...res, offline: this.lastOfflineReport };
  }

  /** Furniture and doors added to the game since this save was made (LayoutSystem.addNewContent). */
  #deliverNewContent() {
    const home = this.data.home;
    const from = home.contentVersion ?? SAVE_VERSION;
    home.contentVersion = SAVE_VERSION;
    if (from >= SAVE_VERSION || !this.content.rooms) return;
    for (const id of addNewContent(this.content.rooms, this.content.furniture, this.layouts, from)) addItem(this.data.player.inventory, this.content, id, 1);
    this.roomCache = null;
  }

  // ------------------------------------------------------------------ save files (backup, other device)
  /** The whole save as text, for a file the player keeps. */
  exportSave(now = Date.now()) {
    return this.saveSystem.exportString(this.data, now);
  }

  /** Replace the stored save with one from a file. Nothing changes unless it is a valid save. */
  importSave(text, now = Date.now()) {
    const res = this.saveSystem.importString(String(text ?? ''));
    if (!res.ok) return /newer version/.test(res.error) ? res : { ok: false, error: 'This is not a Pixel Pals save' };
    const { pet, egg, family = [] } = res.data;
    const known = family.some((p) => !this.content.creatures[p.creatureId]) ? null : pet ? this.content.creatures[pet.creatureId] : egg ? this.content.eggs.eggs[egg.type] : null;
    if (!known || !res.data.home || !res.data.player) return { ok: false, error: 'This is not a Pixel Pals save' };
    if (!this.saveSystem.save(res.data, res.savedAt || now)) return { ok: false, error: 'There is no room to store it' };
    return { ok: true, name: pet?.name ?? null };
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
    if (this.content.bond && !this.pet.sleeping) {
      for (let i = tickTogether(this.bondOf(), this.content.bond, Math.min(elapsed, 5)); i > 0; i--) this.addBond('time', { now });
    }
    if (this.evo) recordCare(this.pet, this.pet.needs, elapsed * this.timeScale, this.evo);
    this.events.emit(EVENTS.NEEDS_CHANGED, this.pet.needs, before);
    this.#checkCondition(now);
    this.#tickFamily(elapsed * this.timeScale, now);
    this.checkGrowth(now);
    this.startDay(now);
    this.tickGarden(now);
    this.#checkDeath(now);
  }

  /** Need-rate multipliers: creature x personality x growth stage x sickness. */
  get rateMultipliers() {
    const base = combineRates(
      this.creature.baseStats.needRates,
      personalityRates(this.content.personalities, this.pet.personality),
      this.stageDef?.needRates,
    );
    // muddy paw prints in the room make the pet grubby faster
    const prints = this.data.home.rooms[this.pet.position.room]?.prints?.length ?? 0;
    if (prints) base.hygiene = (base.hygiene ?? 1) * (1 + prints * 0.08);
    return needRateMultipliers(base, this.pet, this.content.needs);
  }

  // ------------------------------------------------------------------ growth & evolution (Phase 5)
  /**
   * Grow the pet to the stage its age calls for (one step at a time, so a long absence still
   * records every stage) and choose the evolution form on reaching adulthood. Also celebrates
   * birthdays. The whole family grows. Returns the stages the player's pet grew through.
   */
  checkGrowth(now = Date.now()) {
    if (!this.pet || !this.evo) return [];
    const steps = this.#grow(this.pet, now);
    for (const pet of this.family) this.#grow(pet, now);
    return steps;
  }

  #grow(pet, now) {
    const creature = this.creatureOf(pet);
    const steps = growthSteps(creature, pet, now);
    for (const stage of steps) {
      const from = pet.stage;
      pet.stage = stage;
      const def = this.evo.stages[stage];
      this.giveLook(pet, now); // grown up: its upbringing trait (ADR-51)
      let form = null;
      if (def?.evolves && !pet.evolution.form) {
        form = chooseForm(pet, creature, this.evo, now);
        pet.evolution.form = form;
        pet.evolution.evolvedAt = now;
        this.addMemory('evolution', `${pet.name} evolved into a ${this.formNameOf(pet)}!`, { stage, form, pet: pet.uid }, now);
        this.#discover(pet, { now });
      } else {
        this.addMemory('grew', `${pet.name} grew into ${aOrAn(def?.label ?? stage)}!`, { stage, pet: pet.uid }, now);
      }
      this.events.emit(EVENTS.PET_STAGE_CHANGED, { from, to: stage, form, pet: pet.uid });
    }
    for (const days of dueBirthdays(pet, this.evo, now)) {
      pet.birthdays.push(days);
      this.addMemory('birthday', birthdayText(pet.name, days), { days, pet: pet.uid }, now);
    }
    return steps;
  }

  renamePet(name) {
    const clean = sanitizeName(name);
    if (!this.pet || !clean || clean === this.pet.name) return false;
    this.pet.name = clean;
    this.save();
    this.events.emit(EVENTS.PET_RENAMED, clean);
    return true;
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
        countFor(this.pet, `player:${kind}`);
        countFor(this.pet, `room:${this.data.home.currentRoom}`); // (rooms they did something in together)
        if (this.content.preferences?.kinds[kind]?.evolution === 'play') {
          bump(stats, 'played');
          countFor(this.pet, 'played');
          this.addBond('play', { now });
        }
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
    return this.#personalityClue(observeBehavior(this.pet.personality, this.content.personalities, behavior, this.personalityConfig, now), now);
  }

  /** Turn a personality discovery into a memory and tell the UI. */
  #personalityClue(res, now) {
    if (!res || res.event === 'clue') return res;
    const p = this.content.personalities[res.trait];
    if (res.event === 'reveal') this.addMemory('personality', `You figured ${this.pet.name} out: ${p.name.toLowerCase()}! (${p.hint})`, { trait: res.trait }, now);
    if (res.event === 'secondary') this.addMemory('personality2', `${this.pet.name} is also a bit ${p.name.toLowerCase()}.`, { trait: res.trait }, now);
    this.events.emit(EVENTS.PERSONALITY_DISCOVERED, res);
    return res;
  }

  /** Care streak: the player was here today. A day with one pet counts for the whole family. */
  markInteraction(now = Date.now()) {
    if (!this.evo) return null;
    for (const p of this.family) markInteraction((p.relationship ??= createRelationship()), this.evo.relationship, now);
    this.pet.relationship ??= createRelationship();
    const res = markInteraction(this.pet.relationship, this.evo.relationship, now);
    if (res?.grace) this.events.emit(EVENTS.TOAST, `You missed a day, and that is fine: still ${res.streak} days in a row with ${this.pet.name}!`, 4200);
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

  /** The pet's learned habits (ADR-46); older pets get them on first use. */
  get habits() { return this.pet ? (this.pet.habits ??= createHabits()) : null; }
  /** The pet rested on this piece: it may become its favourite spot. */
  noteRestSpot(furnitureId) { return this.pet ? noteSpot(this.habits, furnitureId) : 0; }

  // ------------------------------------------------------------------ weather (ADR-48)
  /** The weather now: { kind, season, label, overcast, fall, cover... }, or null without weather data. */
  weatherAt(now = Date.now()) {
    const cfg = this.content.weather;
    if (!cfg) return null;
    const w = weatherFor(now, cfg, this.data?.meta.createdAt ?? '');
    return this.weatherOverride ? weatherOf(this.weatherOverride, w.season, cfg) : w;
  }
  get weather() { return this.weatherAt(); }

  // ------------------------------------------------------------------ bond (ADR-47)
  /** A pet's bond record; older pets get one on first use. */
  bondOf(pet = this.pet) { return pet ? (pet.bond ??= createBond()) : null; }
  /** For the journal: level, name, progress to the next level and what it unlocks. */
  /** Is a missed day forgiven if it comes now? (ADR-52) */
  get graceReady() { return !!this.pet && !!this.evo && graceReady(this.pet.relationship, this.evo.relationship); }
  get bond() { return this.content.bond && this.pet ? bondInfo(this.bondOf(), this.content.bond) : null; }
  get bondLevel() { return this.pet?.bond?.level ?? 1; }
  /** Play-menu activities the bond has unlocked (Friend: dance together). */
  get bondActivities() { return this.content.bond && this.pet ? bondActivities(this.bondOf(), this.content.bond) : []; }
  get presentDue() { return !!this.content.bond && presentDue(this.pet?.bond, this.content.bond); }

  /** Something that brings the player and a pet closer (bond.json sources). */
  addBond(source, { pet = this.pet, now = Date.now() } = {}) {
    const cfg = this.content.bond;
    if (!cfg || !pet) return null;
    const res = gainBond(this.bondOf(pet), cfg, source, now);
    if (res.levelUp) this.#bondLevelUp(pet, res.levelUp, now);
    return res;
  }

  #bondLevelUp(pet, level, now) {
    const cfg = this.content.bond;
    const def = cfg.levels[level - 1];
    if (pet === this.pet) this.adjustNeeds(cfg.levelUp, 'bond');
    else for (const [k, n] of Object.entries(cfg.levelUp)) pet.needs[k] = clampNeed((pet.needs[k] ?? 0) + n);
    if (def.gift && !this.itemCount(def.gift)) {
      this.addItem(def.gift, 1);
      this.events.emit(EVENTS.INVENTORY_CHANGED, def.gift, this.itemCount(def.gift));
    }
    const name = def.name.toLowerCase();
    this.addMemory(`bond_${level}`, `You and ${pet.name} are ${level === 5 ? 'soulmates' : `${name}s`} now. Unlocked: ${def.unlock}.`, { pet: pet.uid, level }, now);
    this.events.emit(EVENTS.BOND_LEVEL, { pet: pet.uid, level, name: def.name, unlock: def.unlock, gift: def.gift ?? null });
  }

  /** The pet asked for something (a need, a cuddle): answering soon counts for the bond. */
  askedFor(need, now = Date.now()) {
    if (this.content.bond) this.asking = { need, until: now + this.content.bond.requestSeconds * 1000 };
  }

  /** The player just helped with `need`: was that what the pet asked for? */
  answered(need, now = Date.now()) {
    const a = this.asking;
    if (!a || a.need !== need || now > a.until) return null;
    this.asking = null;
    countFor(this.pet, 'answered');
    return this.addBond('request', { now });
  }

  /** Best Friend and up: today's present, added to the bag. Returns the item id or null. */
  takePresent(now = Date.now(), random = Math.random) {
    if (!this.content.bond || !presentDue(this.pet?.bond, this.content.bond, now)) return null;
    const id = weightedItem(this.content.bond.present.pool, random);
    if (!id) return null;
    this.bondOf().presentDay = dayKey(now);
    this.addItem(id, 1);
    this.events.emit(EVENTS.INVENTORY_CHANGED, id, this.itemCount(id));
    return id;
  }

  /** Something that can be used `perDay` times a day (the gumball machine). Uses one; false when none are left. */
  takeDaily(key, perDay, now = Date.now()) {
    const today = dayKey(now);
    const daily = this.data.flags.daily?.day === today ? this.data.flags.daily : (this.data.flags.daily = { day: today, used: {} });
    if ((daily.used[key] ?? 0) >= perDay) return false;
    daily.used[key] = (daily.used[key] ?? 0) + 1;
    return true;
  }

  /** How ill the pet is and how long it has left: see CareSystem.illness. */
  illness(now = Date.now()) {
    return illness(this.pet, this.content.needs, now, { canDie: this.data?.settings?.petDeath !== false });
  }

  get graves() { return (this.data.home.graves ??= []); }

  /** The pet that died and has not been told about yet (taken once), or null. */
  takeDeath() {
    const grave = this.lastDeath ?? null;
    this.lastDeath = null;
    return grave;
  }

  /** Ill too long without care: the pet dies (ADR-43). Returns its grave, or null. */
  #checkDeath(now) {
    if (this.illness(now)?.level !== 'dead') return null;
    const pet = this.pet;
    const sick = pet.condition.sick;
    const cfg = this.content.needs.sickness;
    const days = cfg.death.afterHours / 24;
    const grave = {
      uid: pet.uid, name: pet.name, creatureId: pet.creatureId, form: this.formNameOf(pet), bornAt: pet.bornAt,
      diedAt: Math.min(now, sick.since + cfg.death.afterHours * 3_600_000), illness: sick.type,
    };
    this.graves.push(grave);
    this.addMemory('passed_away', `${pet.name} died after ${days === 1 ? 'a day' : `${days} days`} of being ill without care.`, { illness: sick.type }, now);
    // the oldest of the others is who the player is with now; with nobody left, a new egg is chosen
    this.data.pet = null;
    const next = this.pets[0];
    if (next) {
      swapPet(this.data, next.uid);
      delete next.roamAt;
      next.sleeping = false;
      next.position.room ??= this.data.home.currentRoom;
      this.data.home.currentRoom = next.position.room;
      this.#gather();
    }
    this.lastDeath = grave;
    this.save(now);
    this.events.emit(EVENTS.PET_DIED, grave);
    return grave;
  }

  #checkCondition(now, since = now) {
    const change = updateCondition(this.pet, this.content.needs, now, since);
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
  /** Use up one of an item (no events: see takeItem). */
  consumeOne(id) { return consumeItem(this.inventory, this.content, id); }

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
    this.addBond('feed', { now });
    this.answered('hunger', now);
    recordMeal(this.pet, food, result, this.content.food, now);
    result.growth = growFromFood(this.pet, food, this.content.food.growth, dayKey(now));
    this.pet.stats.interactions += 1;
    if (this.content.progression) {
      bump(this.player.stats, 'meals');
      bump(this.player.stats, `meal:${food.category}`);
      countFor(this.pet, 'meals');
    }
    this.markInteraction(now);
    if (result.discovered) {
      this.addMemory('favorite_food', `${this.pet.name} loves ${food.name.toLowerCase()}! A new favourite food.`, { food: foodId }, now);
    }
    this.events.emit(EVENTS.INVENTORY_CHANGED, foodId, this.itemCount(foodId));
    if (food.tags?.includes('party')) result.party = this.birthdayParty(now);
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
    this.answered('health', now);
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
    const toy = /^(?:play|toy):(.+)$|^(wand)$/.exec(activityId);
    const fond = toy && this.#playedWith(toy[1] ?? toy[2], Boolean(kind), now) ? this.content.preferences.favoriteToy.multiplier : 1;
    let d = scaleHappiness(deltas, boredom * joy.multiplier * fond);
    if (share !== 1) d = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Math.round(v * share * 10) / 10]));
    this.adjustNeeds(d, activityId);
    if (byPlayer) for (const [need, v] of Object.entries(d)) if (v > 0) this.answered(need, now);
    this.pet.stats.interactions += 1;
    const noted = this.noteActivity(kind, { byPlayer, now });
    if (byPlayer) this.festivalBonus(activityId, now);
    return { deltas: d, boredom, enjoyment: joy.multiplier, favorite: joy.favorite, discovered: noted.discovered };
  }

  /** Count a game with a toy; the one it plays with most becomes its favourite. True = it is the favourite. */
  #playedWith(toy, count, now) {
    const cfg = this.content.preferences?.favoriteToy;
    if (!cfg) return false;
    const prefs = this.pet.preferences;
    const plays = (prefs.toys ??= {});
    if (!count) return prefs.favoriteToy === toy; // (later rounds of the same game)
    const n = bump(plays, toy);
    if (!prefs.favoriteToy && n >= cfg.plays && Object.entries(plays).every(([id, k]) => id === toy || k < n)) {
      prefs.favoriteToy = toy;
      this.addMemory('favorite_toy', `${this.pet.name} has a favourite toy: the ${this.toyName(toy).toLowerCase()}!`, { toy }, now);
    }
    return prefs.favoriteToy === toy;
  }

  toyName(toy) {
    if (toy === 'wand') return 'Feather Wand';
    return itemDef(this.content, toy)?.name ?? this.content.furniture?.[toy]?.name ?? toy;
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

  // ------------------------------------------------------------------ customization (Phase 7)
  /**
   * The house as the player arranged it: rooms.json with the saved layouts applied. Everything
   * that asks "what is in which room?" must read this instead of the raw rooms.json.
   */
  get rooms() {
    const { rooms, furniture, surfaces } = this.content;
    if (!this.data || !rooms) return rooms ?? {};
    if (this.roomCache?.data !== this.data) {
      this.roomCache = { data: this.data, rooms: effectiveRooms(rooms, furniture, surfaces, (this.data.home.layouts ??= {})) };
    }
    return this.roomCache.rooms;
  }

  get layouts() { return (this.data.home.layouts ??= {}); }

  #layoutChanged(roomId) {
    this.roomCache = null;
    this.events.emit(EVENTS.LAYOUT_CHANGED, roomId);
  }

  /** Why a piece can't stand at (x, y) in a room (null = it can). `uid` is null for a new piece. */
  placementProblem(roomId, id, x, y, uid = null) {
    return placementProblem(this.rooms[roomId], this.content.furniture, this.rooms[roomId].furniture, { uid, id, x, y });
  }

  /** Nearest allowed wall / floor position for a piece type. */
  clampPlacement(roomId, id, x, y) {
    return clampPlacement(this.rooms[roomId], this.content.furniture[id], x, y);
  }

  findSpot(roomId, id, wish) {
    const room = this.rooms[roomId];
    return findSpot(room, this.content.furniture, room.furniture, id, wish);
  }

  /** Take a piece out of storage and stand it in a room. */
  placeFurniture(roomId, id, x, y, now = Date.now()) {
    if (this.itemCount(id) < 1) return { ok: false, reason: 'none' };
    const reason = this.placementProblem(roomId, id, x, y);
    if (reason) return { ok: false, reason };
    const isNew = !this.player.placedTypes?.includes(id) && !Object.values(this.content.rooms).some((r) => r.furniture.some((p) => p.id === id));
    const items = editableItems(this.content.rooms[roomId], this.layouts, roomId);
    const uid = newUid(this.content.rooms[roomId], items, id);
    consumeItem(this.inventory, this.content, id);
    items.push({ uid, id, x, y });
    delete this.roomState(roomId).objects[uid];
    this.#layoutChanged(roomId);
    this.events.emit(EVENTS.INVENTORY_CHANGED, id, this.itemCount(id));
    if (isNew) {
      // counted once per type, so moving the same chair in and out earns nothing
      (this.player.placedTypes ??= []).push(id);
      this.track('decorated', 1, now);
    }
    return { ok: true, uid, isNew };
  }

  moveFurniture(roomId, uid, x, y) {
    const piece = this.rooms[roomId].furniture.find((p) => p.uid === uid);
    if (!piece || piece.door) return { ok: false, reason: 'fixed' };
    const reason = this.placementProblem(roomId, piece.id, x, y, uid);
    if (reason) return { ok: false, reason };
    const item = editableItems(this.content.rooms[roomId], this.layouts, roomId).find((p) => p.uid === uid);
    Object.assign(item, { x, y });
    const state = this.roomState(roomId).objects;
    if (state[uid]) { delete state[uid].x; delete state[uid].y; }
    this.#layoutChanged(roomId);
    return { ok: true };
  }

  /** Put a placed piece away into storage. */
  storeFurniture(roomId, uid) {
    const piece = this.rooms[roomId].furniture.find((p) => p.uid === uid);
    if (!piece || piece.door) return { ok: false, reason: 'fixed' };
    const items = editableItems(this.content.rooms[roomId], this.layouts, roomId);
    items.splice(items.findIndex((p) => p.uid === uid), 1);
    delete this.roomState(roomId).objects[uid];
    this.#layoutChanged(roomId);
    this.addItem(piece.id, 1);
    return { ok: true, id: piece.id };
  }

  /** Use an owned wallpaper, panel or floor in a room. */
  setSurface(roomId, id, now = Date.now()) {
    const def = itemDef(this.content, id);
    if (def?.kind !== 'surface') return { ok: false, reason: 'unknown' };
    if (this.itemCount(id) < 1) return { ok: false, reason: 'none' };
    if (!!def.outdoor !== !!this.rooms[roomId].outdoor) return { ok: false, reason: 'outdoor' };
    if (this.surfaceIn(roomId, def.slot) === id) return { ok: true, changed: false };
    (this.layouts[roomId] ??= {})[def.slot] = id;
    this.#layoutChanged(roomId);
    this.track('surfaces', 1, now);
    return { ok: true, changed: true };
  }

  /** Does a piece or surface belong in this room (indoors / outdoors)? */
  fitsRoom(roomId, id) {
    const def = itemDef(this.content, id);
    const room = this.rooms[roomId];
    return def?.kind === 'surface' ? !!def.outdoor === !!room.outdoor : !roomMismatch(room, def);
  }

  /** Id of the wallpaper / panel / floor a room is using. */
  surfaceIn(roomId, slot) {
    const key = { wallpaper: 'wallpaper', panel: 'wainscot', floor: 'floor' }[slot];
    const texture = this.rooms[roomId].surfaces[key]?.texture;
    return Object.entries(this.content.surfaces[slot]).find(([, s]) => s.texture === texture)?.[0] ?? null;
  }

  /**
   * Back to the room's original look. Added pieces go to storage; original pieces come back out
   * of storage. Returns how many originals are missing because they stand in another room.
   */
  resetRoom(roomId) {
    const room = this.content.rooms[roomId];
    const moved = this.rooms[roomId].furniture.filter((p) => !p.door);
    for (const p of moved) addItem(this.inventory, this.content, p.id, 1);
    const items = [];
    let missing = 0;
    for (const p of defaultItems(room)) {
      if (consumeItem(this.inventory, this.content, p.id)) items.push(p);
      else missing += 1;
    }
    if (missing) this.layouts[roomId] = { items };
    else delete this.layouts[roomId];
    this.roomState(roomId).objects = {};
    this.#layoutChanged(roomId);
    this.events.emit(EVENTS.INVENTORY_CHANGED, null, 0);
    return { missing };
  }

  /** Essential furniture that stands nowhere in the house, e.g. ['bed']. */
  get missingEssentials() { return missingEssentials(this.rooms, this.content.furniture); }

  /** Name of the room where something can be done ('medicine' -> 'Bathroom'), or null. */
  whereIs(action) {
    const at = findAction(this.rooms, this.content.furniture, action);
    return at ? this.rooms[at.room].name : null;
  }

  /** How many of a furniture type stand somewhere in the house. */
  placedCount(id) { return placedCount(this.rooms, id); }

  // ------------------------------------------------------------------ the garden (ADR-29)
  get gardenCfg() { return this.content.garden ?? null; }
  get garden() {
    return this.gardenCfg ? (this.data.home.garden ??= createGardenRecord(this.gardenCfg, this.data.meta.lastTick)) : null;
  }
  #gardenChanged() { this.events.emit(EVENTS.GARDEN_CHANGED); }

  /** What grows in each plot of the vegetable bed (null = bare soil). */
  plots(now = Date.now()) {
    return this.garden ? this.garden.plots.map((p) => plotView(this.gardenCfg, p, now)) : [];
  }

  /** Seeds the player has: [{ id, def, count }]. */
  get seeds() {
    return Object.values(this.gardenCfg?.crops ?? {})
      .map((c) => ({ id: c.seed, def: itemDef(this.content, c.seed), count: this.itemCount(c.seed) }))
      .filter((s) => s.count > 0);
  }

  /** New dig spots appear with time. */
  tickGarden(now = Date.now(), random = Math.random) {
    if (!this.garden || !this.pet) return;
    if (growSpots(this.gardenCfg, this.garden, now, random)) this.#gardenChanged();
  }

  /**
   * Work in the vegetable bed. action: 'plant' (plot, seed), 'water' or 'harvest' (plot, or every
   * plot that needs it when plot is null). Returns { count, items: {id: n} }; count 0 = nothing to do.
   */
  tendGarden(action, { plot = null, seed = null } = {}, now = Date.now(), random = Math.random) {
    const cfg = this.gardenCfg, garden = this.garden;
    const which = plot === null ? garden.plots.map((_, i) => i) : [plot];
    const out = { count: 0, items: {} };
    for (const i of which) {
      if (action === 'plant') {
        if (this.itemCount(seed) < 1 || !plant(cfg, garden, i, seed, now)) continue;
        consumeItem(this.inventory, this.content, seed);
        this.events.emit(EVENTS.INVENTORY_CHANGED, seed, this.itemCount(seed));
        out.count += 1;
        break;
      } else if (action === 'water') {
        if (water(cfg, garden, i, now)) out.count += 1;
      } else {
        const got = harvest(cfg, garden, i, now, random);
        if (!got) continue;
        this.addItem(got.item, got.count);
        out.items[got.item] = (out.items[got.item] ?? 0) + got.count;
        out.count += 1;
      }
    }
    if (!out.count) return out;
    this.applyActivity('gardening', cfg.care[action] ?? {}, { kind: this.kindOf('garden', 'garden_bed'), now });
    if (action === 'harvest') this.festivalBonus('harvest', now);
    if (action !== 'water') this.addMud(1);
    this.track({ plant: 'planted', water: 'watered', harvest: 'harvested' }[action], out.count, now);
    if (action === 'harvest' && !this.hasMemory('first_harvest')) {
      this.addMemory('first_harvest', `${this.pet.name} helped to bring in the first harvest from the garden.`, {}, now);
    }
    this.#gardenChanged();
    return out;
  }

  /** The pet digs up a spot. Returns { type, id?, def?, amount?, isNew?, rarity?, coins? } or null. */
  digSpot(id, { byPlayer = false, now = Date.now(), random = Math.random, plushRoll = Math.random() } = {}) {
    if (!this.garden || !removeSpot(this.gardenCfg, this.garden, id, now)) return null;
    const first = !this.player.stats.dug;
    const find = rollDig(this.gardenCfg, { first, owns: (s) => this.itemCount(s) > 0, nose: this.nose, eggReady: this.mysteryEggReady(now) }, random);
    const out = { ...find };
    if (find.type === 'coins') out.coins = this.earn(find.amount, 'dig', now);
    else if (find.type === 'treasure') {
      Object.assign(out, this.#collect(find.id, now));
      out.sets = this.claimSets(now); // a finished set pays out (ADR-51)
    } else {
      out.def = itemDef(this.content, find.id);
      this.addItem(find.id, 1);
      if (find.type === 'special') this.addMemory('special_find', `${this.pet.name} dug up something special: a ${out.def.name.toLowerCase()}!`, { item: find.id }, now);
      if (find.type === 'egg') {
        this.finds.mysteryEggAt = now;
        this.addMemory('mystery_egg', `${this.pet.name} dug up a Mystery Egg! It's in the bag, waiting for the nest.`, { item: find.id }, now);
        this.events.emit(EVENTS.MYSTERY_EGG);
      }
    }
    // now and then a lost plushie is buried there too (ADR-50)
    const plush = this.acts.plush;
    if (plush && plushRoll < plush.digChance) {
      const pid = missingPlush(plush, this.plushies, plushRoll / plush.digChance);
      if (pid && this.givePlush(pid, now)) {
        out.plush = pid;
        this.addMemory('plush_dug', `${this.pet.name} dug up a muddy ${this.itemDef(pid).name}! A quick wash and it's on the shelf.`, { item: pid }, now);
      }
    }
    this.applyActivity('dig', this.gardenCfg.spots.needs, { kind: this.kindOf('dig'), byPlayer, now });
    this.addMud(2);
    this.track('dug', 1, now);
    this.#gardenChanged();
    return out;
  }

  /** A treasure for the collection in the journal. The first of its kind is worth more. */
  #collect(id, now) {
    const def = this.gardenCfg.treasures[id];
    const rarity = this.gardenCfg.rarities[def.rarity];
    const col = this.collection;
    const isNew = !col[id];
    col[id] = (col[id] ?? 0) + 1;
    const coins = this.earn(isNew ? rarity.reward : rarity.duplicate, `treasure:${id}`, now);
    if (isNew) this.addMemory('treasure', `${this.pet.name} found a treasure: ${def.name}!`, { treasure: id }, now);
    return { def, isNew, rarity: def.rarity, coins };
  }

  get collection() { return (this.player.collection ??= {}); }

  /** Something may fall out of the tree (garden.json "finds"). Returns an item id or null. */
  findAt(source, now = Date.now(), random = Math.random) {
    const cfg = this.gardenCfg?.finds[source];
    if (!cfg) return null;
    const last = (this.garden.finds ??= {});
    if (now - (last[source] ?? 0) < cfg.cooldownMinutes * 60_000) return null;
    const id = weightedItem(cfg.pool, random);
    if (id) {
      last[source] = now;
      this.addItem(id, 1);
    }
    return id;
  }

  // ------------------------------------------------------------------ muddy paws & cleaning
  addMud(n) { this.pet.mud = Math.min(MAX_MUD, (this.pet.mud ?? 0) + n); }
  washMud() { this.pet.mud = 0; }

  /** The pet walks into a room with muddy paws: prints along `points`. Returns how many. */
  leavePrints(roomId, points) {
    if (!this.pet.mud || !this.gardenCfg) return 0;
    const n = addPrints(this.gardenCfg, this.roomState(roomId), points.slice(0, this.pet.mud));
    this.pet.mud = Math.max(0, this.pet.mud - Math.max(1, n));
    if (n) this.events.emit(EVENTS.PRINTS_CHANGED, roomId);
    return n;
  }

  /** Wipe away one print (or all of them when index is null). */
  wipePrints(roomId, index = null, now = Date.now()) {
    const prints = this.roomState(roomId).prints ?? [];
    const gone = index === null ? prints.splice(0) : prints.splice(index, 1);
    if (!gone.length) return 0;
    this.track('cleaned', gone.length, now);
    this.events.emit(EVENTS.PRINTS_CHANGED, roomId);
    return gone.length;
  }

  /** Rooms with muddy prints or something knocked over. */
  get messyRooms() {
    return Object.entries(this.data.home.rooms)
      .filter(([id, r]) => this.content.rooms?.[id] && (r.prints?.length || Object.values(r.objects ?? {}).some((o) => o.knocked)))
      .map(([id]) => id);
  }

  // ------------------------------------------------------------------ outfits (ADR-30)
  get outfit() { return (this.pet.outfit ??= { head: null, face: null, neck: null }); }

  /** The others that are wearing an accessory. */
  wearers(id) {
    const slot = itemDef(this.content, id)?.slot;
    return this.family.filter((p) => p.outfit?.[slot] === id);
  }

  /** Put an owned accessory on, or take it off when it is already worn. */
  toggleWear(id, now = Date.now()) {
    const def = itemDef(this.content, id);
    if (def?.category !== 'accessory' || this.itemCount(id) < 1) return { ok: false };
    const on = this.outfit[def.slot] !== id;
    // a hat can only be on one head at a time
    const wearers = on ? this.wearers(id) : [];
    if (wearers.length >= this.itemCount(id)) wearers[0].outfit[def.slot] = null;
    this.outfit[def.slot] = on ? id : null;
    const worn = (this.player.worn ??= []);
    const isNew = on && !worn.includes(id);
    if (isNew) {
      worn.push(id);
      this.track('worn', 1, now);
      if (!this.hasMemory('first_outfit')) this.addMemory('first_outfit', `${this.pet.name} dressed up for the first time: ${def.name.toLowerCase()}!`, { item: id }, now);
    }
    this.events.emit(EVENTS.OUTFIT_CHANGED, this.outfit);
    return { ok: true, on, slot: def.slot, isNew };
  }

  // ------------------------------------------------------------------ cooking (ADR-31)
  /** Recipes for the stove (cooked) in this season. */
  get recipes() { return recipeList(this.content, this.inventory, { season: this.season, bake: false }); }
  /** Recipes for the oven (baked) in this season. */
  get bakes() { return recipeList(this.content, this.inventory, { season: this.season, bake: true }); }

  /** Finish a dish: ingredients are used now, the food goes to the pantry. */
  cook(recipeId, now = Date.now(), { servings = null, activity = 'cook' } = {}) {
    const res = cook(this.content, this.inventory, recipeId, { season: this.season, servings });
    if (!res) return null;
    for (const i of res.used) this.events.emit(EVENTS.INVENTORY_CHANGED, i.id, this.itemCount(i.id));
    this.events.emit(EVENTS.INVENTORY_CHANGED, res.id, this.itemCount(res.id));
    this.applyActivity(activity, this.content.recipes.needs, { kind: this.kindOf('cook', 'counter_stove'), now });
    bump(this.player.stats, `recipe:${recipeId}`); // (every recipe: a long-term quest)
    this.track('cooked', 1, now);
    if (!this.hasMemory('first_cooking')) this.addMemory('first_cooking', `${this.pet.name} helped to cook: ${res.def.name}!`, { food: res.id }, now);
    return res;
  }

  // ------------------------------------------------------------------ tricks (ADR-32)
  get tricks() { return trickList(this.content.tricks, this.pet); }
  get learnedTricks() { return this.content.tricks ? learnedTricks(this.content.tricks, this.pet) : []; }
  get lessonsLeft() { return this.content.tricks.lessonsPerDay - trainingDay(this.pet, dayKey()).lessons; }
  cannotTrain(id, now = Date.now()) { return cannotTrain(this.content.tricks, this.pet, id, dayKey(now)); }

  /** One lesson on the show stage: { gain, xp, learned } or null. */
  teachTrick(id, now = Date.now(), random = Math.random) {
    const cfg = this.content.tricks;
    const res = lesson(cfg, this.pet, id, dayKey(now), now, random);
    if (!res) return null;
    this.applyActivity('train', cfg.needs, { kind: this.kindOf('train', 'trick_stage'), now });
    this.track('lessons', 1, now);
    this.addBond('trick', { now });
    if (res.learned) this.addMemory('trick', `${this.pet.name} learned a new trick: ${cfg.tricks[id].name}!`, { trick: id }, now);
    return res;
  }

  /** The show is over: applause, and coins for the first one each day. */
  finishShow(now = Date.now()) {
    const cfg = this.content.tricks;
    const day = dayKey(now);
    const reward = showReward(cfg, this.pet, day);
    if (reward) trainingDay(this.pet, day).shown = true;
    this.applyActivity('show', cfg.show.needs, { kind: this.kindOf('show', 'trick_stage'), now });
    const coins = reward ? this.earn(reward, 'show', now) : 0;
    this.track('shows', 1, now);
    this.addBond('trick', { now });
    if (!this.hasMemory('first_show')) this.addMemory('first_show', `${this.pet.name} gave a show on the stage. Encore!`, {}, now);
    return { coins };
  }

  addMemory(type, text, extra = {}, now = Date.now()) {
    const mem = { id: uid('mem'), type, at: now, text, pet: this.pet?.uid, ...extra };
    this.data.memories.push(mem);
    this.events.emit(EVENTS.MEMORY_ADDED, mem);
    if (type === 'photo') this.track('photos', 1, now);
    const source = this.content.bond?.memories?.[type];
    if (source) this.addBond(source, { pet: mem.pet === this.pet?.uid ? this.pet : this.family.find((p) => p.uid === mem.pet), now });
    // discoveries and special events (growing up, birthdays...) earn coins
    if (this.content.progression) {
      const reward = eventReward(this.content.progression, type);
      if (reward) this.earn(reward, `event:${type}`, now);
      this.#progress(now);
    }
    return mem;
  }

  /** Put a photo (PhotoSystem recipe) with a memory; the oldest photos make room. */
  attachPhoto(memoryId, photo) {
    const mem = this.data.memories.find((m) => m.id === memoryId);
    const cfg = this.content.memories;
    if (!mem || !photo || !cfg) return null;
    mem.photo = photo;
    const dropped = trimPhotos(this.data.memories, cfg.maxPhotos, (m) => cfg.milestones.some((s) => s.types.includes(m.type)));
    // a photo the player took is nothing without its picture
    this.data.memories = this.data.memories.filter((m) => m.type !== 'photo' || !dropped.includes(m));
    this.events.emit(EVENTS.PHOTO_ADDED, mem);
    return mem;
  }

  /** Throw a photo away. A photo the player took goes completely, other memories keep their text. */
  removePhoto(memoryId) {
    const i = this.data.memories.findIndex((m) => m.id === memoryId);
    if (i < 0) return;
    if (this.data.memories[i].type === 'photo') this.data.memories.splice(i, 1);
    else delete this.data.memories[i].photo;
  }

  /** Has the pet the player is with had this moment? Every pet has its own first times. */
  hasMemory(type) {
    const id = this.pet?.uid;
    return this.data.memories.some((m) => m.type === type && (m.pet ?? id) === id);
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
    countFor(this.pet, key, n); // (for the pet's personal quests)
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
            const mem = { id: uid('mem'), type: 'achievement', at: now, text: `Achievement: ${def.name}! (${def.text})`, achievement: def.id, pet: this.pet.uid };
            this.data.memories.push(mem);
            this.events.emit(EVENTS.MEMORY_ADDED, mem);
          }
          this.events.emit(EVENTS.ACHIEVEMENT_UNLOCKED, def);
        }
      }
    } finally {
      this.inProgress = false;
    }
    this.#checkQuests(now);
  }

  // ------------------------------------------------------------------ quests (expansion phase 4, ADR-49)
  /** What the quest rules need to know: content, what the player owns, what the house has. */
  get questCtx() {
    return {
      content: this.content,
      owns: (id) => this.itemCount(id) > 0 || this.placedCount(id) > 0,
      has: (r) => {
        if (r === 'garden') return !!this.rooms.garden;
        if (r === 'family') return this.family.length > 0;
        if (r.startsWith('action:')) return !!findAction(this.rooms, this.content.furniture, r.slice(7));
        return false;
      },
    };
  }

  /** The current pet's personal quests and the long-term quests, with their progress. */
  get quests() {
    const cfg = this.content.quests;
    if (!cfg || !this.pet) return { personal: [], long: [], ready: 0 };
    const ctx = this.questCtx;
    const personal = (this.pet.quests?.active ?? []).map((entry) => {
      const def = cfg.personal.find((d) => d.id === entry.id);
      return def && { kind: 'personal', def, entry, title: this.questTitle(def), ...personalProgress(this.data, this.pet, entry, def, ctx) };
    }).filter(Boolean);
    const long = cfg.long.map((def) => ({ kind: 'long', def, title: def.title, ...longProgress(this.data, def, ctx) }));
    return { personal, long, ready: [...personal, ...long].filter((q) => q.complete).length };
  }

  questTitle(def) { return def.title.replaceAll('{name}', this.pet?.name ?? ''); }
  questReward(reward) { return rewardText(reward, (id) => this.itemDef(id)?.name ?? id); }

  /** Hand out new personal quests and tell the player (once) about quests that can be claimed. */
  #checkQuests(now = Date.now()) {
    const cfg = this.content.quests;
    if (!cfg || !this.pet || !this.data?.player || this.checkingQuests) return;
    this.checkingQuests = true;
    try {
      assignQuests(this.data, this.pet, cfg, this.questCtx, now);
      const long = ((this.data.player.quests ??= createPlayerQuests()).long ??= {});
      const { personal, long: longQuests } = this.quests;
      for (const q of personal.concat(longQuests)) {
        if (!q.complete) continue;
        if (q.kind === 'personal') {
          if (q.entry.told) continue;
          q.entry.told = now;
        } else {
          const rec = (long[q.def.id] ??= { step: 0 });
          if (rec.told === q.step) continue;
          rec.told = q.step;
        }
        this.events.emit(EVENTS.QUEST_READY, { kind: q.kind, def: q.def, title: q.title });
      }
    } finally {
      this.checkingQuests = false;
    }
  }

  /**
   * Claim a finished quest's reward. The quest is marked done before anything is paid, so a
   * reward can only ever be paid once. Returns { ok, title, text } or { ok: false }.
   */
  claimQuest(kind, id, now = Date.now()) {
    const cfg = this.content.quests;
    if (!cfg || !this.pet) return { ok: false };
    const ctx = this.questCtx;
    let def, reward, title, last = false;
    if (kind === 'personal') {
      def = finishPersonal(this.data, this.pet, cfg, id, ctx, now);
      reward = def?.reward;
      title = def && this.questTitle(def);
    } else {
      def = cfg.long.find((d) => d.id === id);
      const step = def && finishLongStep(this.data, def, ctx, now);
      reward = step?.reward;
      title = def?.title;
      last = !!step && step === def.steps.at(-1);
    }
    if (!reward) return { ok: false };
    const text = this.#payReward(reward, `quest:${id}`, now);
    if (def.effect === 'brave') (this.pet.habits ??= createHabits()).brave = now;
    if (kind === 'personal' || last) {
      const extra = def.effect === 'brave' ? ` ${this.pet.name} feels much braver now.` : '';
      this.addMemory('quest', `Quest done: ${title}!${extra}`, { quest: id }, now);
    }
    this.#checkQuests(now); // (a new personal quest takes its place)
    this.events.emit(EVENTS.QUEST_CLAIMED, { kind, def, title, text });
    this.save(now);
    return { ok: true, title, text };
  }

  /** Coins and items; an accessory the player already has is paid in coins instead. Returns "40 coins and Bow Tie". */
  /** Hand out { coins, items } (an accessory the player has already becomes coins). Returns it as text. */
  giveReward(reward, reason, now = Date.now()) { return this.#payReward(reward, reason, now); }

  #payReward(reward, reason, now) {
    let coins = reward.coins ?? 0;
    const items = {};
    for (const [id, n] of Object.entries(reward.items ?? {})) {
      const def = this.itemDef(id);
      if (!def) continue;
      if (def.maxOwned && this.itemCount(id) >= def.maxOwned) {
        const price = this.content.shop?.stock?.[id]?.price ?? 40;
        coins += Math.round(price * (this.content.quests.ownedAccessoryCoins ?? 0.5));
        continue;
      }
      this.addItem(id, n);
      items[id] = n;
    }
    if (coins) this.earn(coins, reason, now);
    return this.questReward({ coins, items });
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
    if (item.use) return this.#useSpecial(id, item, now);
    if (!consumeItem(this.inventory, this.content, id)) return { refused: 'none' };
    this.adjustNeeds(item.effects ?? {}, `item:${id}`);
    this.markInteraction(now);
    this.events.emit(EVENTS.INVENTORY_CHANGED, id, this.itemCount(id));
    return { used: true, deltas: item.effects };
  }

  /** Special items (items.json "use"): nothing is used up when there is nothing to do. */
  #useSpecial(id, item, now) {
    if (this.itemCount(id) < 1) return { refused: 'none' };
    const out = { used: true, use: item.use };
    if (item.use === 'map') {
      out.count = this.garden ? markSpots(this.gardenCfg, this.garden, now) : 0;
      if (!out.count) return { refused: 'nothing', use: item.use };
    } else if (item.use === 'grow') {
      out.count = this.garden ? ripenAll(this.gardenCfg, this.garden, now) : 0;
      if (!out.count) return { refused: 'nothing', use: item.use };
    } else if (item.use === 'egg') {
      // the mystery egg (ADR-51): into the nest, which uses it up
      const res = this.placeMysteryEgg(now);
      if (!res.ok) return { refused: res.reason === 'egg' ? 'nest' : 'none', use: item.use };
      this.markInteraction(now);
      return out;
    } else if (item.use === 'clue') {
      out.clue = this.#personalityClue(this.evo ? revealClue(this.pet.personality, this.content.personalities, this.personalityConfig, now) : null, now);
      if (!out.clue) return { refused: 'nothing', use: item.use };
    }
    consumeItem(this.inventory, this.content, id);
    this.markInteraction(now);
    this.events.emit(EVENTS.INVENTORY_CHANGED, id, this.itemCount(id));
    if (item.use !== 'clue') this.#gardenChanged();
    return out;
  }

  /** Why the pet can't play a mini-game right now (null = it can). */
  get cannotPlay() { return cannotPlay(this.pet, this.content.minigames); }

  /**
   * A mini-game ended with `score`: coins, maybe an item, needs, bests, memories, stats.
   * @returns {{game, score, stars, coins, reduced, drop, needs, best, newBest}}
   */
  finishMiniGame(gameId, score, now = Date.now(), random = Math.random, { level = 'normal' } = {}) {
    const cfg = this.content.minigames;
    if (!cfg.games[gameId]) throw new Error(`Unknown mini-game '${gameId}'`);
    const def = levelDef(cfg, cfg.games[gameId], level);
    const day = dayKey(now);
    const r = gameRewards(def, cfg, score, playsToday(this.player, gameId, day), random);
    const rec = recordGame(this.player, gameId, score, day, def.level);
    const joy = this.enjoyment('minigame').multiplier;
    this.adjustNeeds(scaleHappiness(r.needs, joy), `game:${gameId}`);
    this.markInteraction(now);
    if (r.drop) this.addItem(r.drop, 1);
    bump(this.player.stats, 'games');
    countFor(this.pet, 'games');
    if (r.stars >= 3) bump(this.player.stats, 'stars3');
    this.earn(r.coins, `game:${gameId}`, now);
    const name = this.pet.name;
    if (!this.hasMemory('first_minigame')) this.addMemory('first_minigame', `${name} played ${def.name} for the first time (score ${score}).`, { game: gameId }, now);
    else if (rec.newBest && r.stars >= 2) this.addMemory('game_best', `New best in ${def.name}: ${score}!`, { game: gameId, score }, now);
    this.noteActivity('minigame', { byPlayer: true, now });
    const tokens = this.festivalPlayed(gameId, r.stars, now);
    return { game: gameId, level: def.level, score, ...r, best: rec.best, newBest: rec.newBest, tokens };
  }

  #catchUp(now) {
    const meta = this.data.meta;
    const from = Math.min(now, meta.lastTick);
    const stagesBefore = Object.fromEntries(this.pets.map((p) => [p.uid, p.stage]));
    const wellBefore = !this.isSick;
    const awaySeconds = Math.max(0, (now - meta.lastTick) / 1000);
    const before = { ...this.pet.needs };
    const wasSleeping = this.pet.sleeping;
    const sim = simulateOffline(before, awaySeconds, this.content.needs, {
      sleeping: wasSleeping,
      rateMultipliers: this.rateMultipliers,
      sick: this.isSick,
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
    // (fell ill while away: the illness counts from then)
    this.#checkCondition(now, sim.sickAt === null ? now : now - (awaySeconds - sim.sickAt) * 1000);
    this.#tickFamily(awaySeconds, now);
    this.checkGrowth(now);
    this.startDay(now);
    this.tickGarden(now);
    const report = { awaySeconds, before, after: this.pet.needs, wasSleeping, sleeping: sim.sleeping };
    const grave = this.#checkDeath(now);
    if (grave) return { ...report, died: grave };
    // what it did meanwhile (ADR-52): done to the save, then told
    const life = this.liveAway({ from, to: now, seconds: sim.simulatedSeconds, naps: sim.naps, stagesBefore, wellBefore });
    if (life) this.events.emit(EVENTS.NEEDS_CHANGED, this.pet.needs, report.after, 'offline');
    return { ...report, after: this.pet.needs, life };
  }
}

// room activities (ADR-50): records and rewards, kept in their own file
Object.defineProperties(GameStateStore.prototype, Object.getOwnPropertyDescriptors(ActivityState));
Object.defineProperties(GameStateStore.prototype, Object.getOwnPropertyDescriptors(CollectionState));
Object.defineProperties(GameStateStore.prototype, Object.getOwnPropertyDescriptors(EventState));

export const gameState = new GameStateStore();
