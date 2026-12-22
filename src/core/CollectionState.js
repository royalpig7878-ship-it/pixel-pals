// The game-state side of evolution and collectibles (version 1.10.0, expansion phase 6, ADR-51): pet
// looks, rare forms, treasure sets and the mystery egg. Mixed into GameStateStore (see the end of
// GameState.js); the pure rules are in systems/PetLooks.js, RareForms.js and Collections.js.
import { EVENTS } from '../config/constants.js';
import { rollLook, upbringingTrait, lookWords } from '../systems/PetLooks.js';
import { rareForms, rareGoal, rareOffers, rareStageOk } from '../systems/RareForms.js';
import { createFinds, setProgress, setsToClaim, noseFor, mysteryEggReady } from '../systems/Collections.js';
import { evolutionMetrics } from '../systems/EvolutionSystem.js';
import { learnedTricks } from '../systems/TrainingSystem.js';
import { recordLook } from '../systems/FamilySystem.js';

export const CollectionState = {
  /** looks.json (null for old test content). */
  get looksCfg() { return this.content.looks ?? null; },

  // ------------------------------------------------------------------ looks
  /**
   * Give a pet its look if it has none (picked from its uid, so always the same one), and its
   * upbringing trait once it is grown up. Also writes the look into the collection book.
   */
  giveLook(pet, now = Date.now()) {
    const cfg = this.looksCfg;
    if (!cfg || !pet) return null;
    pet.look ??= rollLook(cfg, pet.uid);
    if (pet.look.trait === undefined && ['adult', 'elder'].includes(pet.stage) && this.evo) {
      pet.look.trait = upbringingTrait(cfg, evolutionMetrics(pet, this.evo, now));
    }
    recordLook(this.book, pet);
    return pet.look;
  },

  /** The look the pet in this egg will hatch with (picked from the egg, so the hatching can show it). */
  eggLook(egg = this.egg) { return this.looksCfg && egg?.uid ? rollLook(this.looksCfg, egg.uid) : null; },

  /** Every pet in the home gets its look (older saves, ADR-51). */
  giveLooks(now = Date.now()) {
    for (const pet of this.pets) this.giveLook(pet, now);
  },

  /** { pattern, eyes, habit, trait } names of a pet's look. */
  lookWords(pet = this.pet) { return this.looksCfg ? lookWords(this.looksCfg, pet?.look) : {}; },

  // ------------------------------------------------------------------ rare forms
  /** What a rare form's goal is measured with, for one pet. */
  rareCtx(pet = this.pet, now = Date.now()) {
    const g = this.gardenCfg;
    const col = this.collection;
    return {
      stage: pet.stage,
      personality: pet.personality?.primary,
      metrics: this.evo ? evolutionMetrics(pet, this.evo, now) : {},
      setFound: (id) => g?.sets?.[id]?.treasures.filter((t) => col[t] > 0).length ?? 0,
      setSize: (id) => g?.sets?.[id]?.treasures.length ?? 1,
      setName: (id) => g?.sets?.[id]?.name ?? id,
      achievements: Object.keys(this.data.player.achievements ?? {}).length,
      bond: pet.bond?.level ?? 1,
      bondName: (level) => this.content.bond?.levels?.[level - 1]?.name ?? `bond ${level}`,
      tricks: this.content.tricks ? learnedTricks(this.content.tricks, pet).length : 0,
      quests: Object.keys(pet.quests?.done ?? {}).length,
      days: pet.relationship?.days?.length ?? 0,
      personalityName: (id) => this.content.personalities?.[id]?.name ?? id,
    };
  },

  /** Every rare form with the pet's progress: [{ form, def, goal, stageOk, current }]. */
  rareStatus(pet = this.pet, now = Date.now()) {
    if (!this.evo || !pet) return [];
    const ctx = this.rareCtx(pet, now);
    return rareForms(this.evo).map((form) => {
      const def = this.evo.forms[form];
      return { form, def, goal: rareGoal(def, ctx), stageOk: rareStageOk(def, pet.stage), current: pet.evolution?.form === form };
    });
  },

  /** The rare form the pet the player is with could take now (null if none). */
  rareOffer(now = Date.now()) {
    if (!this.evo || !this.pet || this.pet.dead) return null;
    return rareOffers(this.evo, this.pet, this.rareCtx(this.pet, now))[0] ?? null;
  },

  /** Can this pet take this rare form right now (goal met, right stage, not its form already)? */
  canTakeRare(form, pet = this.pet, now = Date.now()) {
    const def = this.evo?.forms[form];
    if (!def?.rare || !pet?.evolution?.form || pet.evolution.form === form || !rareStageOk(def, pet.stage)) return false;
    return rareGoal(def, this.rareCtx(pet, now)).met;
  },

  /** The pet becomes a rare form: it changes before the player's eyes (PET_STAGE_CHANGED). */
  takeRareForm(form, now = Date.now()) {
    const pet = this.pet;
    if (!this.canTakeRare(form, pet, now)) return false;
    const was = this.formNameOf(pet);
    pet.evolution.baseForm ??= pet.evolution.form;
    pet.evolution.form = form;
    pet.evolution.rareAt = now;
    pet.evolution.declined = (pet.evolution.declined ?? []).filter((f) => f !== form);
    this.addMemory('rare_form', `${pet.name} the ${was} became a ${this.formNameOf(pet)}!`, { form, stage: pet.stage }, now);
    this.discoverPet(pet, now);
    this.track('rareForms', 1, now);
    this.save(now);
    this.events.emit(EVENTS.PET_STAGE_CHANGED, { from: pet.stage, to: pet.stage, form, pet: pet.uid, rare: true });
    return true;
  },

  /** The player said no: this form is not offered again (the collection book can still do it). */
  declineRareForm(form, now = Date.now()) {
    if (!this.pet?.evolution) return;
    const list = (this.pet.evolution.declined ??= []);
    if (!list.includes(form)) list.push(form);
    this.save(now);
  },

  // ------------------------------------------------------------------ treasure sets
  /** player.finds (older saves get it on first use). */
  get finds() { return (this.data.player.finds ??= createFinds()); },

  /** Every treasure set with its progress. */
  get sets() { return this.gardenCfg ? setProgress(this.gardenCfg, this.collection, this.finds.sets) : []; },

  /** The set the pet the player is with has a nose for (or null). */
  get nose() { return this.gardenCfg && this.pet ? noseFor(this.gardenCfg, this.pet.personality.primary) : null; },

  /** Pay out every finished set that was not paid yet. Returns them. */
  claimSets(now = Date.now()) {
    const cfg = this.gardenCfg;
    if (!cfg) return [];
    const done = setsToClaim(cfg, this.collection, this.finds.sets);
    for (const s of done) {
      this.finds.sets[s.id] = now;
      const r = s.def.reward ?? {};
      const coins = r.coins ? this.earn(r.coins, `set:${s.id}`, now) : 0;
      if (r.item) this.addItem(r.item, 1);
      const item = r.item ? this.itemDef(r.item)?.name : null;
      this.addMemory('set_done', `${this.pet?.name ?? 'You'} finished the ${s.def.name} set${item ? ` and won the ${item}` : ''}!`, { set: s.id }, now);
      this.track('sets', 1, now);
      this.events.emit(EVENTS.SET_DONE, { id: s.id, name: s.def.name, coins, item });
    }
    return done;
  },

  // ------------------------------------------------------------------ the mystery egg
  /** Can a dig turn up a mystery egg now? */
  mysteryEggReady(now = Date.now()) {
    const cfg = this.gardenCfg;
    if (!cfg?.mysteryEgg) return false;
    const egg = cfg.mysteryEgg.item;
    return mysteryEggReady(cfg, { ownsOne: this.itemCount(egg) > 0 || this.data.egg?.type === 'mystery_egg', lastAt: this.finds.mysteryEggAt, now });
  },

  /** The bag's mystery egg goes into the nest. Returns { ok } or { ok:false, reason: 'egg'|'none' }. */
  placeMysteryEgg(now = Date.now(), random = Math.random) {
    const id = this.gardenCfg?.mysteryEgg?.item ?? 'mystery_egg';
    if (this.itemCount(id) < 1) return { ok: false, reason: 'none' };
    if (this.egg) return { ok: false, reason: 'egg' };
    const res = this.layEgg('mystery_egg', now, random);
    if (!res) return { ok: false, reason: 'egg' };
    this.consumeOne(id);
    this.events.emit(EVENTS.INVENTORY_CHANGED, id, this.itemCount(id));
    return { ok: true };
  },
};
