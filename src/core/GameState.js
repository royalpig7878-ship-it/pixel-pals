// The single source of truth for the player's game. Scenes and entities READ from here and
// WRITE through its methods; they never keep their own copy of pet state. This is what lets
// the same pet persist across rooms, scene restarts and browser sessions.
import { EventBus } from './EventBus.js';
import { EVENTS } from '../config/constants.js';
import { createInitialNeeds, tickNeeds, simulateOffline, clampNeed } from '../systems/NeedsSystem.js';
import { createEggRecord, eggProgress, warmEgg, rollCreature, sanitizeName } from '../systems/EggSystem.js';

const uid = (prefix) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

/** A living pet record. `origin` remembers which egg it came from (null for direct adoption). */
export function createPetRecord({ creature, personalityId, name, now, needsConfig, roomId, spawn, origin = null }) {
  return {
    uid: uid('pet'),
    creatureId: creature.id,
    name,
    stage: 'baby',
    bornAt: now,
    origin,
    personality: { primary: personalityId, revealed: false, discoveredTraits: [] },
    needs: createInitialNeeds(needsConfig),
    sleeping: false,
    evolution: { points: {} },
    preferences: { discoveredFoods: [], discoveredActivities: [] },
    position: { room: roomId, x: spawn[0], y: spawn[1], facing: 1 },
    stats: { timesPetted: 0, interactions: 0 },
  };
}

/** Everything except the pet: shared by the egg start and the direct-adoption start. */
function createBaseData({ now, roomId }) {
  return {
    meta: { createdAt: now, lastActive: now, lastTick: now, playSeconds: 0 },
    egg: null,
    pet: null,
    player: { coins: 50, inventory: {} },
    home: { currentRoom: roomId, rooms: {} },
    memories: [],
    settings: { musicVolume: 0.6, sfxVolume: 0.8, showHints: true },
    flags: {},
  };
}

/** Direct adoption (no egg). Used by tests and debug tools. */
export function createNewGameData({ creature, personalityId, name, now, needsConfig, roomId, spawn }) {
  const data = createBaseData({ now, roomId });
  data.pet = createPetRecord({ creature, personalityId, name, now, needsConfig, roomId, spawn });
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
};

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

  hasSave() { return this.saveSystem.hasSave(); }

  newGame({ creatureId, name, personalityId, roomId, spawn, now = Date.now(), random = Math.random }) {
    const creature = this.content.creatures[creatureId];
    if (!creature) throw new Error(`Unknown creature '${creatureId}'`);
    const pool = creature.personalityPool;
    const personality = personalityId ?? pool[Math.floor(random() * pool.length)];
    this.data = createNewGameData({ creature, personalityId: personality, name, now, needsConfig: this.content.needs, roomId, spawn });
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
    this.data = createBaseData({ now, roomId });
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
      creature, personalityId, name: clean, now, needsConfig: this.content.needs, roomId, spawn,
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
      rateMultipliers: this.creature.baseStats.needRates,
    });
    this.data.meta.lastTick = now;
    this.data.meta.playSeconds += elapsed;
    this.events.emit(EVENTS.NEEDS_CHANGED, this.pet.needs, before);
  }

  adjustNeeds(deltas, reason = '') {
    const before = { ...this.pet.needs };
    for (const [k, d] of Object.entries(deltas)) this.pet.needs[k] = clampNeed((this.pet.needs[k] ?? 0) + d);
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
    return mem;
  }

  hasMemory(type) {
    return this.data.memories.some((m) => m.type === type);
  }

  #catchUp(now) {
    const meta = this.data.meta;
    const awaySeconds = Math.max(0, (now - meta.lastTick) / 1000);
    const before = { ...this.pet.needs };
    const wasSleeping = this.pet.sleeping;
    const sim = simulateOffline(before, awaySeconds, this.content.needs, {
      sleeping: wasSleeping,
      rateMultipliers: this.creature.baseStats.needRates,
    });
    this.pet.needs = sim.needs;
    this.pet.sleeping = sim.sleeping;
    meta.lastTick = now;
    this.events.emit(EVENTS.NEEDS_CHANGED, this.pet.needs, before, 'offline');
    return { awaySeconds, before, after: sim.needs, wasSleeping, sleeping: sim.sleeping };
  }
}

export const gameState = new GameStateStore();
