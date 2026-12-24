import Phaser from 'phaser';
import { CancelToken, wait, randRange, randInt, pick, weightedPick } from '../core/Cancel.js';
import { gameState } from '../core/GameState.js';
import { findRoute, canPerform } from './HomeNavigation.js';
import { findAction, ESSENTIALS } from './LayoutSystem.js';
import { isTired, scaleHappiness } from './CareSystem.js';
import { blendedWeights } from './PersonalitySystem.js';
import { HomeActivities, some } from './HomeActivities.js';
import { ANIM_STATES } from './AnimationStateMachine.js';
import { sfx } from './sfx.js';
import { EVENTS } from '../config/constants.js';
import { applyRules, favoriteSpot } from './PetHabits.js';
import { LivingBehaviors } from './LivingBehaviors.js';
import { RoutineBehaviors } from './RoutineBehaviors.js';
import { ActivityBehaviors } from './ActivityBehaviors.js';
import { EventBehaviors } from './EventBehaviors.js';
import { HandBehaviors } from './HandBehaviors.js';
import { routinePeriod, routineWeights, momentDone, markMoment, momentChance } from './WeatherSystem.js';

const REQUEST_TEXT = {
  hunger: (n) => `${n} is hungry! (Activities > Feed)`,
  hygiene: (n) => `${n} feels grubby and wants a bath.`,
  happiness: (n) => `${n} is bored. Play together?`,
  health: (n, room) => `${n} isn't feeling well.${room ? ` Medicine is in the ${room}.` : ''}`,
};

/**
 * Autonomous pet AI. Each behaviour is an async function that receives a CancelToken; the
 * player can interrupt anything at any moment with command(). Behaviour choice is weighted
 * by personality (src/data/personalities.json), current needs and time of day.
 *
 * Behaviour names match the keys of personality.behaviorWeights.
 */
export class BehaviorSystem {
  constructor(scene, { pet, rooms, getPhase, hooks = {} }) {
    this.scene = scene;
    this.pet = pet;
    this.rooms = rooms;
    this.getPhase = getPhase;
    // { toggleLight(f), setLights(on), passThroughDoor(door, hop), toast(text), chooseFood(token),
    //   showBowlFood(f, foodId|null), startWand(), stopWand(), wandPoint(), standUp(f),
    //   ask(EVENT, token, info) -> what the player picked in a menu, find(action) -> {room, uid} }
    this.hooks = hooks;
    this.running = false;
    this.token = null;
    this.pending = null;
    this.last = null;
    this.current = null;
    this.onBed = null;
    this.onFurniture = null; // {furniture, spot} while sitting in the bath, on the sofa...
    this.uninterruptible = false; // true while walking through a doorway (room is being swapped)
    this.lastPlayerAt = 0; // scene time of the last player command (boredom, exploring)
    this.cuddleUntil = 0; // the pet asked for a cuddle until this scene time
    this.manualActive = false;
    this.lastManualInput = 0;
    // living-pet behaviour (ADR-46)
    this.used = {}; // behaviour -> scene time it last started (cooldowns)
    this.toyOffer = null; // {toy, until}: the pet brought a toy and waits for the player
    this.movedPieces = new Set(); // furniture uids the player moved or placed (curious pets check them)
  }

  get rules() { return gameState.content.behaviors ?? {}; }
  /** Toys in this room that are free to bat about. */
  get looseToys() { return this.rooms.furniture.filter((f) => f.def.movable && f.hasAction('play') && !f.active && !f.knocked); }
  /** Pieces in this room the player moved or put out that the pet hasn't checked yet. */
  get movedHere() { return this.rooms.furniture.filter((f) => this.movedPieces.has(f.uid)); }
  /** Beds, sofas, beanbags... in this room. */
  get restSpots() { return this.rooms.furniture.filter((f) => !f.active && (f.hasAction('nap') || f.hasAction('rest'))); }

  get personality() { return gameState.personality; }
  get needs() { return gameState.pet.needs; }
  get petName() { return gameState.pet.name; }

  start() {
    if (this.running) return;
    this.running = true;
    this.loop();
  }

  stop() {
    this.stopping = true; // scene is shutting down: keep persistent state (e.g. asleep) as is
    this.running = false;
    this.pending = null;
    this.token?.cancel();
  }

  /** Interrupt whatever the pet is doing and run fn(token) next. */
  /** Run fn next (cancelling the current behaviour). An uninterruptible command can't be cut short. */
  command(fn, { uninterruptible = false } = {}) {
    this.pending = !uninterruptible ? fn : async (t) => {
      this.uninterruptible = true;
      try {
        await fn(t);
      } finally {
        this.uninterruptible = false;
      }
    };
    // A door transition finishes first; the travel routine then yields to the new command.
    if (!this.uninterruptible && !this.held) this.token?.cancel();
  }

  /**
   * Make the pet stand still (decorate mode) until release(). Resolves once whatever it was doing
   * has wound down. A sleeping pet just sleeps on.
   */
  hold() {
    this.held = true;
    this.pending = null;
    if (gameState.pet.sleeping && this.onBed) return Promise.resolve();
    if (!this.uninterruptible) this.token?.cancel();
    return new Promise((resolve) => { this.onHeld = resolve; });
  }

  release() {
    this.held = false;
  }

  async loop() {
    while (this.running) {
      if (this.held) {
        this.current = 'held';
        this.pet.play('idle');
        this.onHeld?.();
        this.onHeld = null;
        await wait(this.scene, 100);
        continue;
      }
      const token = (this.token = new CancelToken());
      try {
        if (this.pending) {
          const cmd = this.pending;
          this.pending = null;
          this.current = 'command';
          await cmd(token);
        } else {
          const name = this.choose();
          this.current = name;
          this.last = name;
          await this[name](token);
          // A behaviour the pet chose itself (and finished) can reveal its personality.
          if (!token.cancelled && !this.stopping) gameState.observeBehavior(name);
        }
      } catch (err) {
        console.error('[BehaviorSystem]', err);
      }
      this.current = null;
      token.cancel(); // release listeners left by the finished behaviour
      if (this.running && !this.pending) await wait(this.scene, 60);
    }
  }

  choose() {
    const w = gameState.evo
      ? blendedWeights(gameState.content.personalities, gameState.pet.personality, gameState.personalityConfig)
      : { ...this.personality.behaviorWeights };
    const n = this.needs;
    const phase = this.getPhase();
    // Phase 5 behaviours only where they make sense
    if (n.energy < 50 || phase === 'night') w.zoomies = (w.zoomies ?? 0) * 0.1;
    if (!this.rooms.furniture.some((f) => f.def.knockable && !f.knocked)) w.knockOver = 0;
    if (!this.rooms.furniture.some((f) => f.def.snoopable)) w.snoop = 0;
    if (!this.rooms.furniture.some((f) => f.def.hideBehind)) w.hide = 0;
    if (phase === 'night' || this.scene.time.now - this.lastPlayerAt < 60_000) w.explore = (w.explore ?? 0) * 0.2;
    // the garden: buried things to find, butterflies to chase
    if (this.rooms.garden) {
      w.forage = gameState.garden.spots.length ? 2 : 0.6;
      w.chase = n.energy > 30 ? 1 + (w.play ?? 0) * 0.5 : 0;
    }
    if (gameState.learnedTricks.length && n.energy > 30) w.showOff = 0.5 + gameState.learnedTricks.length * 0.1;
    w.startle = (w.startle ?? 0) * 0.4;
    if (this.quirks.length) w.quirk = 1.6;
    // its very own habit (ADR-51)
    if (gameState.pet.look?.habit && n.energy > 20) w.habit = gameState.content.looks?.habitWeight ?? 0.7;
    // nothing to do for a while and not very happy: boredom shows
    if (n.happiness < 60 && this.scene.time.now - this.lastPlayerAt > 240_000) w.bored = 2.5;
    if (n.energy < 30) w.nap *= 6;
    else if (n.energy > 85) w.nap *= 0.15;
    if (phase === 'night') w.nap *= 2.5;
    if (n.energy < 25) { w.play *= 0.2; w.wander *= 0.4; }
    if (n.happiness < 30) w.sad = 4;
    if (gameState.isSick) {
      w.nap = (w.nap ?? 1) * 3; w.play = (w.play ?? 0) * 0.1; w.wander *= 0.5; w.mischief = 0;
      w.quirk = 0; w.zoomies = 0; w.knockOver = 0; w.explore = 0; w.chase = 0; w.showOff = 0;
      w.feelSick = 3;
    }
    // Ask the player for help with a low need (walks to the right room, thought bubble).
    if (Math.random() < gameState.content.needs.care.requestChance) {
      const need = gameState.takeNeedRequest();
      if (need) {
        this.requestedNeed = need;
        return 'request';
      }
    }
    if (n.energy < gameState.content.needs.sleep.autoSleepBelow) return 'goToBed';
    if (!this.rooms.furnitureWith('nap').length) w.nap = 0;
    if (!this.rooms.furnitureWith('play').length) w.play = 0;
    if (!this.rooms.byCategory('window')) w.window = 0;
    if (!this.rooms.furnitureWith('nudge').length) w.mischief = 0;
    // living-pet behaviours (ADR-46): only where they make sense, then cooldowns and gates
    if (!this.looseToys.length) w.bringToy = w.soloPlay = w.hideToy = 0;
    if (!this.movedHere.length) w.inspectNew = 0;
    if (!this.rooms.furniture.some((f) => f.def.hideBehind && f.footprint)) w.peekOut = 0;
    if (!this.restSpots.length && !favoriteSpot(gameState.habits)) w.favoriteSpot = 0;
    if (phase === 'night') { w.sprint = (w.sprint ?? 0) * 0.1; w.bringToy = (w.bringToy ?? 0) * 0.3; }
    // Best Friend and up: once a day it brings the player a little present (ADR-47)
    w.bringPresent = gameState.presentDue && phase !== 'night' && !gameState.isSick ? 4 : 0;
    const now = this.scene.time.now;
    // a shy pet that was helped to feel braver (its quest, ADR-49) hides much less
    if (gameState.pet.habits?.brave) {
      if (w.hide) w.hide *= 0.35;
      if (w.peekOut) w.peekOut *= 0.5;
    }
    // things to do with the room activities (ADR-50)
    this.activityWeights(w, n, phase);
    // the weather and the time of day (ADR-48)
    this.weatherWeights(w);
    const routine = this.routineMoment(w, n, now);
    if (routine) return routine;
    const ruled = applyRules(w, { cfg: this.rules, used: this.used, now, needs: n, sick: gameState.isSick });
    if (this.last && ruled[this.last]) ruled[this.last] *= 0.35;
    const name = weightedPick(ruled);
    if (!name || typeof this[name] !== 'function') return 'idle';
    this.used[name] = now;
    return name;
  }

  // ------------------------------------------------------------------ routine & weather (ADR-48)
  /** The routine period now (routines.json); `routineOverride` = a period id (debug). */
  get routinePeriod() {
    const cfg = gameState.content.routines;
    if (!cfg) return null;
    return cfg.periods.find((p) => p.id === this.routineOverride) ?? routinePeriod(new Date(), cfg);
  }

  /** Rain and snow: watch from a window indoors; outdoors shake it off or play in the snow. */
  weatherWeights(w) {
    const weather = gameState.weather;
    const cfg = gameState.content.routines?.weather ?? {};
    w.watchWeather = w.shakeOff = w.snowPlay = 0;
    if (!weather?.fall) return;
    if (!this.rooms.garden) {
      if (this.rooms.furniture.some((f) => f.def.glass)) w.watchWeather = cfg.watchWeather ?? 3;
    } else if (weather.fall === 'rain') {
      w.shakeOff = 4;
      w.chase = 0;
      w.forage = (w.forage ?? 0) * 0.5;
    } else {
      w.snowPlay = gameState.isSick ? 0 : 0.6 + (w.play ?? 0) * 0.9;
      w.chase = 0;
    }
  }

  /**
   * Routine: nudge the weights for this time of day, and maybe start its moment (once per period,
   * only when the pet is well and the player hasn't just asked for something). Returns its name or null.
   */
  routineMoment(w, n, now) {
    const cfg = gameState.content.routines;
    const period = this.routinePeriod;
    if (!cfg || !period || gameState.settings.routines === false) return null;
    Object.assign(w, routineWeights(w, period));
    if (!period.moment || gameState.isSick || now - this.lastPlayerAt < cfg.quietSeconds * 1000) return null;
    if (Object.entries(n).some(([k, v]) => k !== 'hunger' && v < 20)) return null; // (a real need comes first)
    const date = new Date();
    const habits = gameState.habits;
    if (momentDone(habits?.routine, date, period)) return null;
    if (Math.random() >= momentChance(cfg, period, gameState.pet.personality.primary)) return null;
    markMoment(habits, date, period);
    return period.moment;
  }

  // ------------------------------------------------------------------ helpers
  idleFor(t, ms) {
    this.pet.play('idle');
    return wait(this.scene, ms, t);
  }

  /** Hold a looping pose for a while, then stand up again (also when interrupted). */
  async strike(anim, ms, t) {
    this.pet.play(anim);
    const ok = await wait(this.scene, ms, t);
    if (!this.stopping) this.pet.play('idle');
    return ok;
  }

  goTo(point, t) {
    return this.pet.walkTo(this.rooms.findPath(this.pet, point), t);
  }

  async hop(t) {
    const ok = await this.pet.playOnce('happy', t);
    if (ok) this.pet.play('idle');
    return ok;
  }

  remember(type, text) {
    if (!gameState.hasMemory(type)) gameState.addMemory(type, text);
  }

  saveObjectPosition(f) {
    const state = gameState.roomState(this.rooms.current.id);
    state.objects[f.uid] = { x: Math.round(f.x), y: Math.round(f.y) };
  }

  // ------------------------------------------------------------------ autonomous behaviours
  async idle(t) {
    const [a, b] = this.personality.idleDuration;
    const ms = randRange(a, b);
    const { primary, secondary } = gameState.pet.personality;
    const who = gameState.content.personalities[secondary && Math.random() < 0.3 ? secondary : primary] ?? this.personality;
    const w = { ...(who.idleHabits ?? { idle: 1 }) };
    if (this.needs.energy < 40) { w.sit = (w.sit ?? 0) + 2; w.stretch = (w.stretch ?? 0) + 2; w.dance = w.pounce = 0; }
    if (this.needs.happiness < 40) w.dance = w.wave = 0;
    const habit = weightedPick(w) ?? 'idle';
    if (habit === 'idle') return this.idleFor(t, ms);
    if (habit === 'dance') this.pet.burst('note', 2, { delayStep: 500 });
    if (habit === 'wave') this.pet.speak('happy', 0.6);
    if (ANIM_STATES[habit].loop) {
      if (!(await this.strike(habit, ms * 1.3, t))) return;
      return this.idleFor(t, 500);
    }
    if (!(await this.pet.playOnce(habit, t))) return;
    await this.idleFor(t, ms * 0.6);
  }

  /** Something only this pet does (looks.json habits, ADR-51): chasing its tail, little hops... */
  async habit(t) {
    const p = this.pet;
    const step = (ms) => wait(this.scene, ms, t);
    switch (gameState.pet.look?.habit) {
      case 'tail_chase':
        for (let i = 0; i < 7; i++) {
          p.face(-p.facing);
          if (!(await step(150))) return;
        }
        p.burst('star', 2, { spread: 10, rise: 16 });
        p.showEmote('dots', 1000);
        break;
      case 'hops':
        for (let i = 0; i < 3; i++) if (!(await this.hop(t))) return;
        break;
      case 'big_stretch':
        if (!(await p.playOnce('stretch', t))) return;
        p.showEmote('sleep', 900);
        if (!(await p.playOnce('stretch', t))) return;
        break;
      case 'wiggle':
        if (!(await p.playOnce('shake', t))) return;
        if (!(await p.playOnce('shake', t))) return;
        p.burst('sparkle', 2);
        break;
      case 'sniff':
        for (let i = 0; i < 2; i++) {
          if (!(await p.playOnce('look', t))) return;
          p.face(-p.facing);
        }
        p.showEmote('question', 900);
        break;
      case 'paw_wave':
        p.showEmote('note', 900);
        if (!(await this.strike('wave', 1600, t))) return;
        break;
      case 'twirl':
        p.burst('note', 2, { delayStep: 300 });
        for (let i = 0; i < 4; i++) {
          p.face(-p.facing);
          if (!(await step(220))) return;
        }
        if (!(await p.playOnce('happy', t))) return;
        break;
      default:
        return this.idle(t);
    }
    gameState.adjustNeeds({ happiness: 1 }, 'habit');
    await this.idleFor(t, 900);
  }

  // ------------------------------------------------------------------ Phase 8: room habits, sounds
  /** This room's little habits (rooms.json "quirks") that are possible right now. */
  get quirks() {
    const phase = this.getPhase();
    return (this.rooms.current.def.quirks ?? []).filter((q) => (!q.phases || q.phases.includes(phase)) && (!q.at || this.quirkTarget(q)));
  }

  quirkTarget(q) {
    return this.rooms.furniture.find((f) => (f.id === q.at || f.def.category === q.at) && !f.knocked && !f.active) ?? null;
  }

  /** Something the pet only does in this room: waving at the mirror, waiting at the fridge... */
  async quirk(t) {
    const q = pick(this.quirks);
    if (!q) return this.idle(t);
    const f = q.at ? this.quirkTarget(q) : null;
    const spot = !f ? this.rooms.randomWalkablePoint()
      : f.layer === 'decal' ? { x: f.x + randRange(-12, 12), y: f.y - f.sprite.height / 2 } : f.approachPoint(this.pet.x);
    if (!(await this.goTo(spot, t))) return;
    if (f && f.layer !== 'decal') this.pet.faceTowards(f.x);
    if (!(await this.idleFor(t, 400))) return;
    const extras = () => {
      if (q.sound) sfx(q.sound);
      if (q.fx) this.pet.burst(q.fx, q.count ?? 2, { spread: 12 });
      if (q.need) this.pet.showThought('icons', gameState.content.needs.needs[q.need].icon, 2200);
      else if (q.emote) this.pet.showEmote(q.emote, 1200);
      if (q.wobble) f?.wobble();
    };
    if (ANIM_STATES[q.anim].loop) {
      this.scene.time.delayedCall(500, () => !t.cancelled && !this.stopping && extras());
      if (!(await this.strike(q.anim, q.ms ?? 3000, t))) return;
    } else {
      const done = this.pet.playOnce(q.anim, t);
      if (!(await wait(this.scene, 550, t))) return;
      extras();
      if (!(await done)) return;
    }
    gameState.adjustNeeds({ happiness: 1 }, 'quirk');
    if (q.memory) this.remember(q.memory.type, q.memory.text.replace('{name}', this.petName));
    await this.idleFor(t, 900);
  }

  /** A sound from somewhere (x): an idle pet pricks up its ears and looks that way. */
  hear(x) {
    if (this.current !== 'idle' || gameState.pet.sleeping || Math.random() < 0.4) return;
    this.pet.faceTowards(x);
    this.pet.playOnce('look');
  }

  async wander(t) {
    const p = Math.random() < 0.6
      ? this.rooms.randomWalkablePoint({ near: this.pet, radius: 90 })
      : this.rooms.randomWalkablePoint();
    if (!(await this.goTo(p, t))) return;
    await this.idleFor(t, randRange(600, 1800));
  }

  async look(t) {
    if (Math.random() < 0.5) this.pet.face(-this.pet.facing);
    if (!(await this.pet.playOnce('look', t))) return;
    if (Math.random() < 0.35) this.pet.showEmote('question');
    await this.idleFor(t, randRange(700, 1500));
  }

  async investigate(t) {
    const options = this.rooms.furnitureWith('inspect');
    if (!options.length) return this.idle(t);
    await this.useFurniture(pick(options), t, 'inspect');
  }

  async play(t) {
    const toy = this.rooms.furnitureWith('play')[0];
    if (toy) await this.useFurniture(toy, t, 'play');
  }

  async nap(t) {
    const bed = this.rooms.furnitureWith('nap')[0];
    if (bed) await this.useFurniture(bed, t, 'nap');
  }

  async window(t) {
    const win = this.rooms.byCategory('window');
    if (win) await this.useFurniture(win, t, 'gaze');
  }

  async mischief(t) {
    const target = this.rooms.furnitureWith('nudge')[0];
    if (target) await this.useFurniture(target, t, 'nudge');
  }

  async seekAttention(t) {
    const w = this.rooms.walkable;
    const p = this.rooms.clampToWalkable(240 + randRange(-60, 60), w.y2 - randRange(0, 8));
    if (!(await this.goTo(p, t))) return;
    this.pet.face(pick([-1, 1]));
    this.pet.showEmote('heart');
    this.pet.speak('asking');
    gameState.askedFor('affection');
    if (!(await this.pet.playOnce('wave', t))) return;
    await this.strike('sit', randRange(2000, 3500), t);
  }

  // ------------------------------------------------------------------ Phase 5: pastimes & personality
  /** Count a pastime (evolution, favourite discovery) and celebrate a favourite. */
  notePastime(action, furnitureId = null, { byPlayer = false } = {}) {
    const kind = gameState.kindOf(action, furnitureId);
    if (!kind) return null;
    const r = gameState.noteActivity(kind, { byPlayer });
    if (r.favorite && Math.random() < 0.5) this.pet.burst('heart', 1);
    return r;
  }

  /** Energetic: dash around the room at full speed. */
  async zoomies(t) {
    this.pet.showEmote('exclaim', 700);
    this.pet.setSpeedBoost(2.4);
    try {
      for (let i = 0; i < randInt(3, 5); i++) {
        this.pet.burst('dust', 2, { spread: 4, rise: 3 });
        if (!(await this.goTo(this.rooms.randomWalkablePoint(), t))) return;
      }
    } finally {
      this.pet.setSpeedBoost(1);
    }
    gameState.adjustNeeds({ energy: -3, happiness: 2 }, 'zoomies');
    this.notePastime('zoomies');
    this.pet.burst('dust', 3, { spread: 8, rise: 4 });
    if (!(await this.hop(t))) return;
    this.remember('first_zoomies', `${this.petName} had the zoomies and raced around the ${this.rooms.current.def.name.toLowerCase()}.`);
    await this.idleFor(t, 900);
  }

  /** Curious: open and rummage through cupboards, shelves and the fridge. */
  async snoop(t) {
    const options = this.rooms.furniture.filter((f) => f.def.snoopable && !f.active);
    if (!options.length) return this.idle(t);
    const f = pick(options);
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);
    if (!(await this.pet.playOnce('look', t))) return;
    const canOpen = f.def.frames?.open !== undefined;
    if (canOpen) this.rooms.setActive(f, true, 'open');
    else f.wobble();
    this.pet.showEmote('question', 1200);
    const ok = await wait(this.scene, randRange(1500, 2600), t);
    if (canOpen && !this.stopping) this.rooms.setActive(f, false, 'closed');
    if (!ok) return;
    this.pet.showEmote(pick(['sparkle', 'exclaim', 'dots']), 1100);
    this.notePastime('snoop');
    this.remember('first_snoop', `${this.petName} snooped through the ${f.def.name.toLowerCase()}.`);
    await this.idleFor(t, 900);
  }

  /** Mischievous: tip a plant over, then act innocent. The player can stand it back up. */
  async knockOver(t) {
    const options = this.rooms.furniture.filter((f) => f.def.knockable && !f.knocked);
    if (!options.length) return this.idle(t);
    const f = pick(options);
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);
    if (!(await this.pet.playOnce('look', t))) return;
    this.pet.showEmote('exclaim', 600);
    if (!(await wait(this.scene, 500, t))) return;
    const dir = f.x > 240 ? -1 : 1; // always topple towards the middle of the room, never off-screen
    this.pet.playOnce('happy');
    sfx('crash');
    await f.setKnocked(true, true, dir);
    const state = gameState.roomState(this.rooms.current.id);
    state.objects[f.uid] = { ...(state.objects[f.uid] ?? {}), knocked: true };
    this.pet.burst('crumb', 4, { spread: 10, rise: 6, delayStep: 30 });
    this.pet.burst('dust', 2, { spread: 10, rise: 4 });
    gameState.adjustNeeds({ happiness: 3 }, 'mischief');
    this.notePastime('knockOver');
    this.remember('first_knock', `${this.petName} knocked over the ${f.def.name.toLowerCase()}. Oops.`);
    if (!(await wait(this.scene, 500, t))) return;
    this.pet.face(-this.pet.facing);
    this.pet.showEmote('note', 1300); // whistling innocently
    await this.idleFor(t, 1500);
  }

  /** Shy: tuck in behind a big piece of furniture and peek out (peek: then creep out slowly and wave). */
  async hide(t, { peek = false } = {}) {
    const options = this.rooms.furniture.filter((f) => f.def.hideBehind && f.footprint);
    if (!options.length) return this.idle(t);
    const f = pick(options);
    const fp = f.footprint;
    const side = this.pet.x < f.x ? -1 : 1;
    const edgeX = side < 0 ? fp.x + 2 : fp.right - 2; // half tucked in, half peeking out
    const outside = this.rooms.clampToWalkable(edgeX + side * 10, f.y + 6);
    if (!(await this.goTo(outside, t))) return;
    const spot = { x: edgeX, y: f.y - 2 };
    this.onFurniture = { furniture: f, spot };
    this.pet.depthOverride = f.sprite.depth - 1;
    await new Promise((r) => this.scene.tweens.add({ targets: this.pet, x: spot.x, y: spot.y, duration: 350, ease: 'Quad.Out', onComplete: r }));
    if (t.cancelled) return this.leaveFurniture();
    try {
      this.pet.face(side);
      this.pet.play('sad'); // ears down, crouched
      if (!(await wait(this.scene, randRange(1800, 3000), t))) return;
      this.pet.play('idle');
      if (!(await this.pet.playOnce('look', t))) return;
      this.pet.showEmote('dots', 1000);
      if (!(await wait(this.scene, randRange(1000, 2000), t))) return;
      this.remember('first_hide', `${this.petName} hid behind the ${f.def.name.toLowerCase()}. Peekaboo!`);
    } finally {
      if (!this.stopping) {
        this.leaveFurniture();
        this.pet.play('idle');
      }
    }
    if (peek && !t.cancelled) {
      // creep out, slowly, with a look around first
      this.pet.setSpeedBoost(0.45);
      try {
        if (!(await this.goTo(this.rooms.clampToWalkable(this.pet.x + side * 34, this.pet.y + 6), t))) return;
      } finally {
        this.pet.setSpeedBoost(1);
      }
      if (!(await this.pet.playOnce('look', t))) return;
      this.pet.showEmote(this.needs.affection > 50 ? 'heart' : 'dots', 1100);
      if (!(await this.pet.playOnce('wave', t))) return;
      this.remember('first_peek_out', `${this.petName} crept out from hiding and gave a tiny wave.`);
    }
    await this.idleFor(t, 700);
  }

  /** Lazy: flop down wherever it is for a little doze (not a real sleep). */
  async flop(t) {
    this.pet.play('sleep');
    const zzz = this.scene.time.addEvent({ delay: 1700, loop: true, callback: () => this.pet.burst('zed', 1, { spread: 3, rise: 12 }) });
    const ok = await wait(this.scene, randRange(4000, 8000), t);
    zzz.remove(false);
    if (!this.stopping) this.pet.play('idle'); // also when interrupted: nothing can play over the sleeping pose
    if (!ok) return;
    gameState.adjustNeeds({ energy: 2 }, 'flop');
    this.notePastime('flop');
    this.remember('first_flop', `${this.petName} flopped down for a lazy floor nap.`);
    await this.idleFor(t, 600);
  }

  /** Independent / curious: wander off to another room on its own. */
  async explore(t) {
    const doors = this.rooms.doors;
    if (!doors.length) return this.wander(t);
    // the weather (ADR-48): nobody goes out in the rain by choice; a sunny day draws it outside
    const weather = gameState.weather;
    const outdoors = (to) => !!this.rooms.rooms[to]?.outdoor;
    const dry = doors.filter((d) => !outdoors(d.door.to));
    const sunny = weather?.kind === 'clear' && this.getPhase() !== 'night' && doors.find((d) => outdoors(d.door.to));
    const to = sunny && Math.random() < (gameState.content.routines?.weather?.sunnyGarden ?? 0) ? sunny.door.to
      : pick(weather?.fall && dry.length ? dry : doors).door.to;
    if (!(await this.travelTo(to, t))) return;
    this.notePastime('explore');
    if (!(await this.pet.playOnce('look', t))) return;
    await this.wander(t);
  }

  /** Reacting to a sound (a thump somewhere in the house); the reaction depends on personality. */
  async startle(t) {
    // a thump from a neighbouring room (or behind the garden fence)
    const from = pick(this.rooms.doors)?.x ?? pick([0, 480]);
    sfx(pick(['door', 'crash', 'bonk']), { volume: 0.35, rate: 0.6 });
    this.scene.cameras.main.shake(140, 0.003);
    if (!(await wait(this.scene, 220, t))) return;
    this.pet.showEmote('exclaim', 900);
    this.pet.faceTowards(from);
    if (!(await this.pet.playOnce('look', t))) return;
    const p = gameState.pet.personality.primary;
    if (p === 'shy') return this.hide(t);
    if (p === 'curious' || p === 'independent') {
      const door = this.rooms.doors.find((d) => d.x === from);
      if (door && !(await this.goTo(door.approachPoint(this.pet.x), t))) return;
      this.pet.showEmote('question', 1200);
      return this.idleFor(t, 1500);
    }
    if (p === 'energetic' || p === 'playful') return this.zoomies(t);
    this.pet.showEmote('question', 1000);
    await this.idleFor(t, 1200);
  }

  /** Affectionate: come to the front and ask for a cuddle. Petting it now is extra special. */
  async cuddle(t) {
    const w = this.rooms.walkable;
    const p = this.rooms.clampToWalkable(240 + randRange(-50, 50), w.y2 - randRange(0, 6));
    if (!(await this.goTo(p, t))) return;
    this.pet.face(pick([-1, 1]));
    this.cuddleUntil = this.scene.time.now + 6000;
    gameState.askedFor('affection');
    this.pet.showThought('icons', gameState.content.needs.needs.affection.icon, 2600);
    this.pet.speak('asking');
    if (!(await this.hop(t))) return;
    if (!(await this.strike('sit', 4000, t))) return;
    this.pet.showEmote('dots', 900);
    await this.idleFor(t, 800);
  }

  /** Bored: nothing has happened for a while. */
  async bored(t) {
    this.pet.showEmote('dots', 1400);
    this.pet.play('sad');
    if (!(await wait(this.scene, 1600, t))) return;
    this.pet.play('idle');
    if (!(await this.pet.playOnce('look', t))) return;
    this.pet.face(-this.pet.facing);
    if (!(await this.pet.playOnce('look', t))) return;
    this.remember('first_bored', `${this.petName} looked a bit bored. Time to play?`);
    await this.idleFor(t, 1200);
  }

  /** Walk to the room that fixes the need and ask for it with a thought bubble. `text` replaces the usual toast. */
  async request(t, { text = null } = {}) {
    const need = this.requestedNeed;
    this.requestedNeed = null;
    const cfg = gameState.content.needs.requests[need];
    if (!cfg) return this.idle(t);
    if (need === 'energy') return this.goToBed(t);
    // wherever the player put the right piece (its usual room first); nowhere = ask from here
    const at = findAction(this.rooms.rooms, this.rooms.furnitureDefs, cfg.action, cfg.room);
    if (at && this.rooms.current.id !== at.room && !(await this.travelTo(at.room, t))) return;
    const f = at && this.rooms.byUid(at.uid);
    if (f && !(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    if (f) this.pet.faceTowards(f.x);
    this.pet.speak(need === 'health' ? 'sad' : 'asking');
    const needDef = gameState.content.needs.needs[need];
    this.pet.showThought('icons', needDef.icon, 3200);
    gameState.askedFor(need);
    const missing = !at && ESSENTIALS[cfg.action] ? ` There's no ${ESSENTIALS[cfg.action]} in the house!` : '';
    const where = at ? this.rooms.rooms[at.room].name.toLowerCase() : null;
    this.hooks.toast?.((text ?? REQUEST_TEXT[need]?.(this.petName, where) ?? `${this.petName} needs something.`) + missing);
    if (!(await this.idleFor(t, 1800))) return;
    this.pet.play('sad');
    await wait(this.scene, 1800, t);
    this.pet.play('idle');
  }

  /** Exhausted: head to bed without being asked. */
  async goToBed(t) {
    const rooms = this.rooms.rooms;
    const isBed = (p) => this.rooms.furnitureDefs[p.id]?.actions?.nap !== undefined;
    const here = this.rooms.current.id;
    const bedRoom = rooms[here].furniture.some(isBed) ? here : Object.keys(rooms).find((id) => rooms[id].furniture.some(isBed));
    if (bedRoom && bedRoom !== here && !(await this.travelTo(bedRoom, t))) return;
    const bed = this.rooms.furnitureWith('nap')[0];
    if (!bed) return this.napOnFloor(t);
    this.pet.showEmote('sleep', 1200);
    await this.napOn(bed, t, { deep: true });
  }

  /** Every bed is in storage: doze off on the spot. Not restful, but better than nothing. */
  async napOnFloor(t) {
    this.pet.showEmote('sleep', 1200);
    this.pet.play('sleep');
    const ok = await wait(this.scene, randRange(8000, 12000), t);
    this.pet.play('idle');
    if (!ok) return;
    gameState.adjustNeeds({ energy: 8, happiness: -1 }, 'floor nap');
    this.remember('floor_nap', `${this.petName} fell asleep on the floor. A bed would be nice.`);
  }

  /** The player just decorated: go and have a look at a new piece. */
  admireCommand(uid, isNew) {
    if (gameState.pet.personality.primary === 'curious' && !isNew && this.movedPieces.size > 1) {
      this.command((t) => this.inspectNew(t));
      return;
    }
    this.command(async (t) => {
      const f = this.rooms.byUid(uid);
      if (!f) return;
      const spot = f.layer === 'decal' ? { x: f.x, y: f.y - Math.round(f.sprite.height / 3) } : f.approachPoint(this.pet.x);
      if (!(await this.goTo(spot, t))) return;
      if (f.layer !== 'decal') this.pet.faceTowards(f.x);
      if (!(await this.pet.playOnce('look', t))) return;
      this.pet.showEmote(isNew ? 'heart' : 'sparkle', 1400);
      if (isNew) {
        this.pet.burst('heart', 3);
        gameState.adjustNeeds({ happiness: 4 }, 'new furniture');
        this.remember('first_decor', `${this.petName} inspected the new ${f.def.name.toLowerCase()} and approved.`);
      }
      if (!(await this.hop(t))) return;
      await this.idleFor(t, 1200);
    });
  }

  async feelSick(t) {
    this.pet.play('sad');
    const sneeze = this.pet.playOnce('sneeze', t);
    if (!(await wait(this.scene, 520, t))) return;
    this.pet.showEmote('sick', 1600);
    this.pet.burst('drop', 3, { spread: 6, rise: 6, delayStep: 40 });
    if (!(await sneeze)) return;
    if (!(await wait(this.scene, randRange(2500, 4000), t))) return;
    this.pet.play('idle');
  }

  async sad(t) {
    this.pet.play('sad');
    this.pet.speak('sad', 0.7);
    this.pet.showEmote(pick(['dots', 'sad']), 2000);
    if (!(await wait(this.scene, randRange(2500, 4000), t))) return;
    this.pet.play('idle');
  }

  // ------------------------------------------------------------------ furniture interactions
  async useFurniture(f, t, action = f.primaryAction, { byPlayer = false } = {}) {
    if (!action) return;
    if (action === 'enter') return f.door && this.travelTo(f.door.to, t);
    if (action === 'toggleLight') return this.toggleLight(f, t);
    if (action === 'nap') return this.napOn(f, t);
    if (action === 'play') return byPlayer ? this.throwToy(f, t) : this.playWith(f, t); // (with the player: ADR-53)
    if (action === 'bedtime') return this.bedtime(f, t);
    if (action === 'medicine') return this.medicine(f, t);
    if (action === 'wand') return this.playTogether(f, t);
    if (action === 'games') return this.playGames(f, t);
    if (action === 'toys') return this.toyChest(f, t);
    if (action === 'garden') return this.tendGarden(f, t);
    if (action === 'mop') return this.cleanTogether(f, t);
    if (action === 'cook') return this.cookAt(f, t);
    if (action === 'dress') return this.dressUp(f, t);
    if (action === 'train') return this.trainAt(f, t);
    if (action === 'show') return this.putOnShow(f, t);
    if (action === 'awards') return this.lookAtAwards(f, t, { byPlayer });

    const cfg = f.action(action);
    const special = this.activityAction(f, action, t, { byPlayer }); // room activities (ADR-50)
    if (special) return special;
    if (cfg.select === 'food') return this.feedAt(f, t);
    if (cfg.duration) return this.performActivity(f, action, t, { byPlayer });
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);
    if (f.knocked) {
      // it's lying on the floor: just sniff it
      if (!(await this.pet.playOnce('look', t))) return;
      this.pet.showEmote('question', 1000);
      return this.idleFor(t, 1000);
    }

    if (action === 'nudge') {
      this.pet.showEmote('exclaim', 700);
      await f.wobble();
      if (t.cancelled) return;
      this.pet.showEmote(pick(cfg.emotes ?? ['note']));
      gameState.adjustNeeds({ happiness: 2 }, 'mischief');
      this.notePastime('nudge', f.id, { byPlayer });
      this.remember('first_mischief', `${this.petName} knocked into the ${f.def.name.toLowerCase()}... on purpose?`);
      await this.hop(t);
      return;
    }

    if (!(await this.pet.playOnce('look', t))) return;
    this.pet.showEmote(pick(cfg.emotes ?? ['question']));
    if (action === 'gaze') {
      gameState.applyActivity('gaze', cfg.needs ?? { happiness: 4 }, { kind: gameState.kindOf('gaze', f.id), byPlayer });
      if (Math.random() < 0.5) this.pet.burst('sparkle', 2);
    } else if (byPlayer) {
      gameState.adjustNeeds({ happiness: 1 }, 'inspect');
    }
    this.notePastime(action, f.id, { byPlayer });
    if (action === 'gaze') await this.strike('sit', randRange(2500, 4500), t);
    else await this.idleFor(t, randRange(1000, 2000));
  }

  /** The trophy shelf: the pet admires it, and the journal opens on the awards. */
  async lookAtAwards(f, t, { byPlayer = false } = {}) {
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);
    if (!(await this.pet.playOnce('look', t))) return;
    this.pet.showEmote(pick(f.action('awards').emotes ?? ['sparkle']), 1200);
    this.pet.burst('sparkle', 3);
    if (byPlayer) gameState.events.emit(EVENTS.OPEN_JOURNAL, 'awards');
    await this.idleFor(t, 1200);
  }

  /**
   * Generic timed activity driven entirely by the furniture.json action config (ADR-15):
   * bathe, brush, eat, watch, rest, scratch, peek... Fields (all optional except duration):
   *   spot [dx,dy] + inside   hop onto / into the furniture (inside = drawn behind it, e.g. bath)
   *   anim / settle            creature loop during the activity / later in it (e.g. sleep)
   *   state / after            furniture frame or animation while active / afterwards
   *   fx, fxEvery, hopEvery    particles and little hops while it runs
   *   ring                     ripples around the feet (standing in water)
   *   wobbleFurniture          shake the furniture (scratching post)
   *   needs                    need deltas, scaled down if the activity is interrupted
   *   requires.categories      only these creature categories can do it
   *   emoteStart, emoteEnd, memory {type, text with {name}}
   */
  async performActivity(f, action, t, { byPlayer = false } = {}) {
    const cfg = f.action(action);
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);

    if (!canPerform(cfg, gameState.creature)) {
      if (!(await this.pet.playOnce('look', t))) return;
      this.pet.showEmote(pick(cfg.requires.refuseEmotes ?? ['question']));
      this.hooks.toast?.(`${this.petName} sniffs the ${f.def.name.toLowerCase()} but doesn't get it.`);
      await this.idleFor(t, 1400);
      return;
    }
    if (cfg.play && (await this.refusePlay(t))) return;
    if (cfg.perDay && !gameState.takeDaily(`${action}:${f.id}`, cfg.perDay)) {
      // (e.g. the gumball machine: one a day)
      if (!(await this.pet.playOnce('look', t))) return;
      this.pet.showEmote('dots', 1200);
      if (byPlayer && cfg.empty) this.hooks.toast?.(cfg.empty);
      return this.idleFor(t, 1000);
    }
    if (cfg.lookFirst && !(await this.pet.playOnce('look', t))) return;
    if (cfg.emoteStart) this.pet.showEmote(cfg.emoteStart, 1100);

    if (cfg.spot) {
      const spot = { x: f.x + cfg.spot[0], y: f.y + cfg.spot[1] };
      this.onFurniture = { furniture: f, spot };
      this.pet.depthOverride = cfg.inside ? f.sprite.depth - 1 : f.sprite.depth + 1;
      this.pet.play('idle');
      await new Promise((resolve) => {
        this.scene.tweens.add({ targets: this.pet, x: spot.x, y: spot.y, duration: 300, ease: 'Quad.Out', onComplete: resolve });
      });
      if (t.cancelled) return this.leaveFurniture();
      this.pet.face(cfg.spotFacing ?? this.pet.facing);
    }

    this.rooms.setActive(f, true, cfg.state);
    this.pet.play(cfg.anim ?? 'idle');
    if (cfg.sound) sfx(cfg.sound);
    // a curtain (or a lid...) drawn over the pet while it is inside: furniture frame `cover`, pulled shut from the right
    let cover = null;
    if (cfg.cover && f.def.frames?.[cfg.cover] !== undefined) {
      const s = f.sprite;
      cover = this.scene.add.image(s.x, s.y, s.texture.key, f.def.frames[cfg.cover])
        .setOrigin(s.originX, s.originY).setFlipX(s.flipX).setDepth((this.pet.depthOverride ?? s.depth) + 0.6);
      const w = cover.width, h = cover.height, open = { x: w * 0.8 };
      const crop = () => (s.flipX ? cover.setCrop(0, 0, w - open.x, h) : cover.setCrop(open.x, 0, w - open.x, h));
      crop();
      this.scene.tweens.add({ targets: open, x: 0, duration: 380, ease: 'Quad.Out', onUpdate: crop });
      sfx('rustle');
    }
    const duration = randRange(cfg.duration[0], cfg.duration[1] ?? cfg.duration[0]);
    const started = this.scene.time.now;
    const timers = [];
    const every = (ms, fn) => ms && timers.push(this.scene.time.addEvent({ delay: ms, loop: true, callback: fn }));
    every(cfg.fxEvery, () => this.pet.burst(cfg.fx, 1, { spread: 8, rise: 16 }));
    every(cfg.loopSound ? cfg.loopSoundEvery ?? 1500 : 0, () => sfx(cfg.loopSound));
    every(cfg.hopEvery, () => { if (['idle', 'sit', 'groom', 'dance'].includes(this.pet.currentAnim)) this.pet.playOnce('happy'); });
    every(cfg.wobbleFurniture ? 650 : 0, () => f.wobble());
    if (cfg.settle) timers.push(this.scene.time.delayedCall(duration * 0.35, () => {
      if (cfg.settle === 'sleep') this.chooseSleepStyle(f.def.doze);
      this.pet.play(cfg.settle);
    }));
    const extrasOff = this.bathStarted(f); // soaps and bath toys (ADR-50)

    let ring = null;
    if (cfg.ring) {
      ring = this.scene.add.image(this.pet.x, this.pet.y - 2, 'water_ring').setDepth(this.pet.depthOverride + 0.5);
      this.scene.tweens.add({ targets: ring, scaleX: 1.12, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }

    let finished = false;
    try {
      finished = await wait(this.scene, duration, t);
    } finally {
      for (const tm of timers) tm.remove(false);
      extrasOff();
      ring?.destroy();
      if (cover) { this.scene.tweens.killTweensOf(cover); cover.destroy(); if (finished) sfx('rustle'); }
      if (!this.stopping) {
        const share = finished ? 1 : Math.min(1, (this.scene.time.now - started) / duration);
        if (share > 0.5 && action === 'rest') gameState.noteRestSpot(f.id);
        if (share > 0.15 && cfg.needs) {
          gameState.applyActivity(action, cfg.needs, { share, kind: gameState.kindOf(action, f.id), byPlayer });
          if (cfg.needs.hygiene >= 10 && share > 0.5) gameState.washMud();
        }
        this.rooms.setActive(f, false, cfg.after);
        if (this.onFurniture) this.leaveFurniture();
        this.pet.play('idle');
      }
    }
    if (!finished) return;
    this.bathFinished(f);
    if (cfg.shakeOff) gameState.makeWet(); // (the hair dryer, the fire or the sun dry it again)
    if (cfg.shakeOff) {
      // shake the water off: a wobble and a spray of drops
      this.pet.burst('drop', 6, { spread: 12, rise: 10, delayStep: 40 });
      await this.pet.playOnce('shake', t);
    }
    if (cfg.endSound) sfx(cfg.endSound);
    if (cfg.emoteEnd) this.pet.showEmote(cfg.emoteEnd);
    this.pet.burst('sparkle', 2);
    if (cfg.memory) this.remember(cfg.memory.type, cfg.memory.text.replace('{name}', this.petName));
    if (cfg.findItem) {
      // `true` = the fridge, otherwise a named source in garden.json ("finds")
      const source = cfg.findItem === true ? null : cfg.findItem;
      const found = source ? gameState.findAt(source) : gameState.findInFridge();
      if (found) {
        const def = gameState.itemDef(found);
        this.pet.showThought('food', def.icon, 2000);
        this.hooks.toast?.(`${this.petName} found ${some(def.name)} ${source ? gameState.gardenCfg.finds[source].place : 'in the fridge'}! (+1 ${def.name})`);
      } else if (source && byPlayer) {
        this.hooks.toast?.('Only leaves this time. The tree needs a while to grow something new.');
      }
    }
    if (!(await this.hop(t))) return;
    await this.idleFor(t, 900);
  }

  /** Too tired or too sick to play: say so and return true. */
  async refusePlay(t) {
    let why = null;
    if (gameState.isSick) why = `${this.petName} doesn't feel well enough to play.`;
    else if (isTired(this.needs, gameState.content.needs)) why = `${this.petName} is too tired to play. Bedtime?`;
    if (!why) return false;
    this.pet.showEmote(gameState.isSick ? 'sick' : 'sleep', 1400);
    this.pet.play('sad');
    this.hooks.toast?.(why);
    await wait(this.scene, 1400, t);
    this.pet.play('idle');
    return true;
  }

  // ------------------------------------------------------------------ Phase 4 care flows
  /**
   * FEEDING (brief: select feeding -> kitchen -> food menu -> walk to bowl -> eat -> hunger).
   * The food is consumed when the pet starts eating; refusals consume nothing.
   */
  async feedAt(bowl, t, preset = null) {
    const cfg = bowl.def.actions?.eat ?? bowl.action(bowl.primaryAction); // (the bowl, or a meal at the table)
    this.pet.faceTowards(bowl.x);
    this.pet.showThought('icons', gameState.content.needs.needs.hunger.icon, 1800);
    const foodId = preset ?? (await this.hooks.chooseFood?.(t));
    if (t.cancelled) return;
    if (!foodId) {
      this.pet.showEmote('dots', 1000);
      return this.idleFor(t, 800);
    }
    const preview = gameState.previewFood(foodId);
    const food = gameState.itemDef(foodId);
    if (preview.refused === 'full') {
      if (!(await this.goTo(bowl.approachPoint(this.pet.x), t))) return;
      this.pet.faceTowards(bowl.x);
      if (!(await this.pet.playOnce('look', t))) return;
      this.pet.showEmote('dots', 1400);
      this.hooks.toast?.(`${this.petName} is too full for ${food.name.toLowerCase()}. Maybe a snack?`);
      return this.idleFor(t, 1200);
    }
    if (!(await this.goTo(bowl.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(bowl.x);
    this.hooks.showBowlFood?.(bowl, foodId);
    this.rooms.setActive(bowl, true, cfg.state);
    sfx('pop');
    this.pet.showEmote(preview.favorite ? 'heart' : 'exclaim', 900);
    if (!(await wait(this.scene, 500, t))) return this.clearBowl(bowl, cfg);
    const result = gameState.feed(foodId);
    this.pet.play('eat');
    sfx(result.disliked ? 'yuck' : 'eat');
    // counts from the first bite, even if something interrupts the meal
    this.remember('first_meal', `${this.petName} ate their first meal at home: ${food.name.toLowerCase()}.`);
    const crumbs = this.scene.time.addEvent({
      delay: cfg.fxEvery ?? 600, loop: true,
      callback: () => {
        this.pet.burst(cfg.fx ?? 'crumb', 1, { spread: 8, rise: 8 });
        sfx('eat', { volume: 0.7 });
      },
    });
    const ok = await wait(this.scene, randRange(cfg.duration[0], cfg.duration[1]), t);
    crumbs.remove(false);
    if (!this.stopping) {
      this.clearBowl(bowl, cfg);
      this.pet.play('idle'); // also when interrupted: one-shots can't play over the eating pose
    }
    if (!ok) return;
    if (result.tooManyTreats) {
      this.pet.showEmote('sick', 1600);
      this.hooks.toast?.(`That's a lot of treats today... ${this.petName}'s tummy grumbles.`);
    } else if (result.favorite) {
      this.pet.showEmote('heart', 1600);
      this.pet.burst('heart', 4);
    } else {
      this.pet.showEmote(pick(['note', 'sparkle']), 1300);
    }
    if (!(await this.hop(t))) return;
    await this.idleFor(t, 900);
  }

  // ------------------------------------------------------------------ Phase 6: games, toys, items
  /** The arcade cabinet: pick a mini-game, play it (MiniGameScene), react to how it went. */
  async playGames(arcade, t) {
    const cfg = arcade.action('games');
    if (!(await this.goTo(arcade.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(arcade.x);
    const why = gameState.cannotPlay;
    if (why) {
      if (why === 'tired' || why === 'sick') return this.refusePlay(t);
      return;
    }
    this.pet.showEmote('exclaim', 900);
    const gameId = await this.hooks.chooseGame?.(t);
    if (t.cancelled) return;
    if (!gameId) {
      this.pet.showEmote('dots', 1000);
      return this.idleFor(t, 800);
    }
    this.rooms.setActive(arcade, true, cfg.state);
    const result = await this.hooks.playMiniGame?.(gameId);
    if (!this.stopping) this.rooms.setActive(arcade, false, cfg.after);
    if (!result || t.cancelled) return;
    this.pet.face(1);
    if (result.stars >= 2) {
      this.pet.burst('star', 3 + result.stars, { delayStep: 60 });
      this.pet.showEmote('heart', 1400);
      if (!(await this.hop(t))) return;
    } else {
      this.pet.showEmote(result.stars ? 'note' : 'dots', 1300);
    }
    await this.idleFor(t, 1000);
  }

  /** The toy chest: take out one of your toys and play with it (or find it empty). */
  async toyChest(chest, t) {
    if (!(await this.goTo(chest.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(chest.x);
    if (await this.refusePlay(t)) return;
    this.rooms.setActive(chest, true, 'open');
    sfx('fridge', { rate: 1.3 });
    const ok = await this.pet.playOnce('look', t);
    const toys = this.ownedToys();
    if (!ok || !toys.length) {
      if (!this.stopping) this.rooms.setActive(chest, false, 'closed');
      if (!ok) return;
      this.pet.showEmote('question', 1200);
      this.hooks.toast?.('The toy chest is empty. Toys are sold in the shop.');
      return this.idleFor(t, 1000);
    }
    const id = pick(toys);
    this.pet.showEmote('exclaim', 700);
    if (!(await wait(this.scene, 500, t))) return this.rooms.setActive(chest, false, 'closed');
    this.rooms.setActive(chest, false, 'closed');
    const spot = this.rooms.clampToWalkable(chest.x + 34, chest.y + 22);
    if (!(await this.goTo(spot, t))) return;
    await this.playToy(id, t, { byPlayer: true });
  }

  ownedToys() {
    return Object.entries(gameState.content.items.items)
      .filter(([id, def]) => def.category === 'toy' && gameState.itemCount(id) > 0)
      .map(([id]) => id);
  }

  /** Play with a toy item right here (from the bag or the chest). */
  async playToy(itemId, t, { byPlayer = true } = {}) {
    const def = gameState.itemDef(itemId);
    const cfg = def.play;
    if (await this.refusePlay(t)) return;
    const dir = this.pet.facing;
    const p = this.rooms.clampToWalkable(this.pet.x + dir * 18, this.pet.y + 2);
    const toy = this.scene.add.image(p.x, p.y, 'food', def.icon).setOrigin(0.5, 1).setDepth(this.pet.sprite.depth + 1);
    const bubbles = cfg.fx === 'bubble';
    if (bubbles) sfx('bubbles');
    const fx = this.scene.time.addEvent({
      delay: bubbles ? 260 : 900, loop: true,
      callback: () => {
        if (bubbles) this.pet.burst('bubble', 1, { spread: 26, rise: 30 });
        else {
          this.pet.burst(cfg.fx ?? 'note', 1, { spread: 6, rise: 12 });
          this.scene.tweens.add({ targets: toy, y: toy.y - 4, duration: 120, yoyo: true });
        }
      },
    });
    try {
      const end = this.scene.time.now + randRange(cfg.seconds[0], cfg.seconds[1]);
      while (this.scene.time.now < end) {
        if (bubbles) {
          // chase and pop bubbles
          this.pet.face(pick([-1, 1]));
          if (!(await this.pet.playOnce('happy', t))) return;
          sfx('pop');
          this.pet.burst('sparkle', 1, { spread: 8, rise: 18 });
          if (!(await wait(this.scene, randRange(300, 700), t))) return;
        } else {
          // pounce on the squeaky toy and bat it around
          this.pet.faceTowards(toy.x);
          if (!(await this.pet.playOnce('pounce', t))) return;
          const nx = Phaser.Math.Clamp(toy.x + pick([-1, 1]) * randRange(10, 24), this.rooms.walkable.x1 + 8, this.rooms.walkable.x2 - 8);
          this.scene.tweens.add({ targets: toy, x: nx, duration: 300, ease: 'Quad.Out' });
          sfx('squeak');
          this.pet.showEmote(pick(['note', 'sparkle', 'heart']), 700);
          if (!(await wait(this.scene, randRange(400, 800), t))) return;
          if (Math.abs(toy.x - this.pet.x) > 16 && !(await this.goTo({ x: toy.x - Math.sign(toy.x - this.pet.x) * 14, y: this.pet.y }, t))) return;
        }
      }
      const res = gameState.applyActivity(`toy:${itemId}`, { happiness: cfg.happiness ?? 6, energy: cfg.energy ?? -2, affection: cfg.affection ?? 0 }, {
        kind: gameState.kindOf(itemId), byPlayer,
      });
      this.pet.showEmote(res.favorite ? 'heart' : 'sparkle', 1200);
      this.remember(`first_toy_${itemId}`, `${this.petName} played with the ${def.name.toLowerCase()} for the first time.`);
      await this.idleFor(t, 800);
    } finally {
      fx.remove(false);
      toy.destroy();
    }
  }

  /** Feed a food chosen in the bag: go to the bowl and eat it. */
  feedCommand(foodId) {
    this.lastPlayerAt = this.scene.time.now;
    this.command(async (t) => {
      const bowlRoom = this.hooks.bowlRoom?.();
      if (bowlRoom && this.rooms.current.id !== bowlRoom && !(await this.travelTo(bowlRoom, t))) return;
      const bowl = this.rooms.furnitureWith('eat')[0] ?? this.rooms.furniture.find((f) => f.action(f.primaryAction).select === 'food');
      if (!bowl) {
        this.pet.showEmote('question', 1200);
        this.hooks.toast?.(`There's no food bowl in the house. Take one out of storage (Decorate).`);
        return this.idleFor(t, 1000);
      }
      if (!(await this.goTo(bowl.approachPoint(this.pet.x), t))) return;
      await this.feedAt(bowl, t, foodId);
    });
  }

  /** Use a care item or a toy from the bag, right where the pet is. */
  itemCommand(itemId) {
    this.lastPlayerAt = this.scene.time.now;
    const def = gameState.itemDef(itemId);
    this.command(async (t) => {
      if (def.category === 'toy') return this.playToy(itemId, t, { byPlayer: true });
      if (def.use) return this.useSpecial(itemId, def, t);
      if (!(await this.pet.playOnce('look', t))) return;
      const res = gameState.useItem(itemId);
      if (res.refused === 'healthy') {
        this.pet.showEmote('yuck', 1400);
        this.hooks.toast?.(`${this.petName} is healthy and refuses the ${def.name.toLowerCase()}.`);
        return this.idleFor(t, 1000);
      }
      if (res.refused) return;
      this.pet.showEmote(def.cures ? 'yuck' : 'sparkle', 1200);
      this.pet.burst('sparkle', 3);
      if (res.cured) this.hooks.toast?.(`${this.petName} feels much better!`);
      if (!(await this.hop(t))) return;
      await this.idleFor(t, 800);
    });
  }

  clearBowl(bowl, cfg) {
    this.rooms.setActive(bowl, false, cfg.after);
    this.hooks.showBowlFood?.(bowl, null);
  }

  /** HEALTH: medicine from the bathroom shelf. Healthy pets refuse it. */
  async medicine(shelf, t) {
    const itemId = shelf.action('medicine').item ?? 'medicine';
    if (!(await this.goTo(shelf.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(shelf.x);
    if (gameState.itemCount(itemId) < 1) {
      this.pet.showEmote('question', 1200);
      this.hooks.toast?.(`No ${gameState.itemDef(itemId).name.toLowerCase()} left.`);
      return this.idleFor(t, 1000);
    }
    if (!(await this.pet.playOnce('look', t))) return;
    const result = gameState.giveMedicine(itemId);
    if (result.refused === 'healthy') {
      this.pet.showEmote('yuck', 1400);
      this.hooks.toast?.(`${this.petName} is healthy and refuses the medicine. Yuck!`);
      return this.idleFor(t, 1200);
    }
    this.pet.showEmote('yuck', 1200);
    this.pet.play('sad');
    if (!(await wait(this.scene, 1300, t))) return;
    this.pet.play('idle');
    if (result.cured) {
      this.pet.burst('sparkle', 4);
      this.pet.showEmote('heart', 1400);
      this.hooks.toast?.(`${this.petName} feels much better!`);
    } else {
      this.pet.showEmote('sparkle', 1200);
    }
    await this.idleFor(t, 1000);
  }

  /** SLEEPING from the menu: lights out, sleep until rested, lights back on, stretch. */
  async bedtime(bed, t) {
    const cfg = bed.action('bedtime');
    if (!(await this.goTo(bed.approachPoint(), t))) return;
    this.pet.faceTowards(bed.x);
    if (this.needs.energy > (cfg.refuseAbove ?? 85) && !gameState.isSick) {
      if (!(await this.pet.playOnce('look', t))) return;
      this.pet.showEmote('exclaim', 1200);
      this.hooks.toast?.(`${this.petName} isn't sleepy yet!`);
      await this.hop(t);
      return;
    }
    // lights out only matters (and only happens) after dark; sleeping in the dark rests better
    const dark = ['evening', 'night'].includes(this.getPhase());
    const lightsOut = cfg.lightsOut && dark && this.hooks.setLights?.(false);
    this.hooks.toast?.(lightsOut ? `Lights out. Sleep tight, ${this.petName}.` : `Sleep tight, ${this.petName}.`);
    const rested = await this.lieDown(bed, t, { deep: true });
    if (lightsOut && !this.stopping) this.hooks.setLights?.(true);
    if (rested && !this.stopping) this.hooks.toast?.(`${this.petName} woke up full of energy!`);
  }

  /**
   * PLAYING together: the player waves a feather wand (pointer / arrows); the pet chases and
   * pounces. Each catch is happiness + affection, at an energy and hygiene cost.
   */
  async playTogether(basket, t) {
    const cfg = basket.action('wand');
    if (!(await this.goTo(basket.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(basket.x);
    if (await this.refusePlay(t)) return;
    this.hooks.startWand?.();
    this.pet.setSpeedBoost(cfg.speedBoost ?? 1.6);
    // boredom is judged once per session; each catch then pays out straight away
    const { boredom, enjoyment } = gameState.applyActivity('wand', {}, { kind: gameState.kindOf('wand', basket.id) });
    let catches = 0;
    let lastCatch = 0;
    let caughtAt = null; // the pet only pounces again once the feather has moved

    const until = this.scene.time.now + cfg.seconds * 1000;
    try {
      while (this.scene.time.now < until && !this.hooks.wandDone?.()) {
        if (t.cancelled) return;
        const w = this.hooks.wandPoint?.();
        if (!w) break;
        const target = this.rooms.clampToWalkable(w.x, Math.max(w.y + 14, this.rooms.walkable.y1));
        const d = Math.hypot(target.x - this.pet.x, target.y - this.pet.y);
        if (d > 12) {
          this.pet.walkTo(this.rooms.findPath(this.pet, target), t);
          if (!(await wait(this.scene, 150, t))) return;
        } else if (this.scene.time.now - lastCatch > 900 && (!caughtAt || Math.hypot(w.x - caughtAt.x, w.y - caughtAt.y) > 18)) {
          caughtAt = { x: w.x, y: w.y };
          this.pet.stopMotion(false);
          this.pet.faceTowards(w.x);
          lastCatch = this.scene.time.now;
          catches += 1;
          this.pet.playOnce('happy');
          this.pet.burst(catches % 3 ? 'heart' : 'sparkle', 1);
          if (catches <= cfg.maxCatches) gameState.adjustNeeds(scaleHappiness(cfg.perCatch, boredom * enjoyment), 'wand');
          if (isTired(this.needs, gameState.content.needs) || catches >= cfg.maxCatches * 2) break;
          if (!(await wait(this.scene, 450, t))) return;
        } else if (!(await wait(this.scene, 120, t))) return;
      }
    } finally {
      this.pet.stopMotion?.(false);
      this.pet.setSpeedBoost?.(1);
      this.hooks.stopWand?.();
    }
    if (!catches) {
      this.pet.showEmote('question', 1000);
      return this.idleFor(t, 800);
    }
    this.pet.showEmote('heart', 1500);
    this.pet.burst('heart', 3);
    this.remember(cfg.memory.type, cfg.memory.text.replace('{name}', this.petName));
    if (catches >= 3) this.hooks.toast?.(`${this.petName} caught the feather ${catches} times!`);
    await this.idleFor(t, 1000);
  }

  leaveFurniture() {
    const on = this.onFurniture;
    if (!on) return;
    this.onFurniture = null;
    this.scene.tweens.killTweensOf(this.pet);
    this.pet.depthOverride = null;
    const ap = on.furniture.approachPoint(this.pet.x);
    const p = this.rooms.clampToWalkable(ap.x, ap.y);
    this.pet.setPosition(p.x, p.y);
  }

  // ------------------------------------------------------------------ moving between rooms
  /**
   * Walk to the next door, through it, and on until the pet is in roomId (ADR-14).
   * Resolves true when it arrives, false if interrupted or there is no way there.
   */
  async travelTo(roomId, t) {
    const route = findRoute(this.rooms.rooms, this.rooms.current.id, roomId);
    if (!route) return false;
    // the house is long: trot when the destination is more than one door away
    if (route.length > 1) this.pet.setSpeedBoost(Math.min(2.4, 1.2 + route.length * 0.35));
    try {
      return await this.followRoute(route, t);
    } finally {
      if (route.length > 1 && !this.stopping) this.pet.setSpeedBoost(1);
    }
  }

  async followRoute(route, t) {
    for (const hop of route) {
      const door = this.rooms.byUid(hop.exit);
      if (!door) return false;
      if (!(await this.goTo(door.approachPoint(), t))) return false;
      this.uninterruptible = true;
      try {
        await this.hooks.passThroughDoor(door, hop);
      } finally {
        this.uninterruptible = false;
      }
      if (this.pending || this.held || t.cancelled || this.stopping) return false; // the player asked for something else meanwhile
    }
    return true;
  }

  goToRoomCommand(roomId) {
    this.lastPlayerAt = this.scene.time.now;
    this.command(async (t) => {
      if (!(await this.travelTo(roomId, t))) return;
      const w = this.rooms.walkable;
      const p = this.rooms.randomWalkablePoint({ near: { x: this.pet.x, y: (w.y1 + w.y2) / 2 }, radius: 40 });
      if (!(await this.goTo(p, t))) return;
      this.pet.showEmote(pick(['sparkle', 'note', 'heart']), 1200);
      await this.idleFor(t, 1800);
    });
  }

  /** Contextual menu activity: go to its room if needed, then use the furniture. */
  activityCommand(activity) {
    this.lastPlayerAt = this.scene.time.now;
    this.command(async (t) => {
      if (this.rooms.current.id !== activity.room && !(await this.travelTo(activity.room, t))) return;
      if (activity.behavior) return this[activity.behavior](t, { byPlayer: true });
      const f = this.rooms.byUid(activity.furniture);
      if (!f) return;
      await this.useFurniture(f, t, activity.action, { byPlayer: true });
    });
  }

  async toggleLight(f, t) {
    this.hooks.toggleLight?.(f);
    this.pet.faceTowards(f.x);
    this.pet.showEmote('exclaim', 800);
    await this.idleFor(t, 1200);
  }

  /** On its own: it bats the toy about. */
  async playWith(toy, t) {
    const cfg = toy.action('play');
    if ((gameState.isSick || isTired(this.needs, gameState.content.needs)) && (await this.refusePlay(t))) return;
    const p = gameState.pet.personality.primary;
    const rounds = randInt(1, p === 'playful' || p === 'energetic' ? 3 : 2);
    for (let i = 0; i < rounds; i++) {
      if (!(await this.goTo(toy.approachPoint(this.pet.x), t))) return;
      this.pet.faceTowards(toy.x);
      const dir = Math.sign(toy.x - this.pet.x) || this.pet.facing;
      const pounce = i === 0; // stalk it the first time, then just chase
      const kick = this.pet.playOnce(pounce ? 'pounce' : 'happy', t);
      if (!(await wait(this.scene, pounce ? 560 : 170, t))) return;
      const target = this.rooms.clampToWalkable(toy.x + dir * randRange(50, 110), toy.y + randRange(-14, 14));
      const rolled = toy.rollTo(target.x, target.y);
      sfx('boing');
      this.pet.showEmote(pick(cfg.emotes ?? ['note']), 1000);
      gameState.applyActivity(`play:${toy.id}`, { happiness: cfg.happiness ?? 3, energy: -1, hygiene: cfg.hygiene ?? 0 }, {
        kind: i === 0 ? gameState.kindOf('play', toy.id) : null, byPlayer: false,
      });
      if (this.rooms.garden && i === 0) gameState.addMud(1);
      if (!(await kick)) return;
      this.pet.play('idle');
      await rolled;
      this.saveObjectPosition(toy);
      if (t.cancelled) return;
    }
    this.remember('first_play', `${this.petName} played with the ${toy.def.name.toLowerCase()} for the first time.`);
    this.pet.burst('note', 2);
    await this.idleFor(t, 1000);
  }

  async napOn(bed, t, opts = {}) {
    if (!(await this.goTo(bed.approachPoint(), t))) return false;
    this.pet.faceTowards(bed.x);
    return this.lieDown(bed, t, opts);
  }

  /** Lie on a bed until rested (deep sleep) or for a short catnap. */
  async lieDown(bed, t, { resume = false, deep: forceDeep = false } = {}) {
    const [sx, sy] = bed.action('nap').spot;
    const spot = { x: bed.x + sx, y: bed.y + sy };
    this.onBed = bed;
    this.pet.depthOverride = bed.sprite.depth + 1;
    if (resume) {
      this.pet.setPosition(spot.x, spot.y);
    } else {
      this.pet.play('idle');
      await new Promise((resolve) => {
        this.scene.tweens.add({ targets: this.pet, x: spot.x, y: spot.y, duration: 280, ease: 'Quad.Out', onComplete: resolve });
      });
      if (t.cancelled) {
        this.getOffBed();
        return false;
      }
    }
    this.pet.face(-1); // head towards the pillow
    this.chooseSleepStyle(bed.def.doze ?? null);
    this.pet.play('sleep');
    gameState.setSleeping(true);
    if (!resume) {
      this.notePastime('nap', bed.id);
      gameState.noteRestSpot(bed.id);
    }
    const zzz = this.scene.time.addEvent({ delay: 1800, loop: true, callback: () => this.pet.burst('zed', 1, { spread: 3, rise: 14 }) });
    const deep = resume || forceDeep || this.needs.energy < 30;
    let rested = false;
    try {
      if (deep) {
        const wakeAt = gameState.content.needs.sleep.wakeAbove;
        while (this.needs.energy < wakeAt) {
          if (!(await wait(this.scene, 2000, t))) return false;
        }
      } else {
        if (!(await wait(this.scene, randRange(12000, 25000), t))) return false;
        gameState.adjustNeeds({ energy: 3 }, 'catnap');
      }
      rested = true;
    } finally {
      zzz.remove(false);
      if (!this.stopping) {
        gameState.setSleeping(false);
        this.getOffBed();
      }
      if (rested && !this.stopping) {
        this.afterSleep(deep);
        // wake-up routine: a big stretch and a sparkle
        this.pet.showEmote('sparkle');
        sfx('yawn', { volume: 0.7 });
        await this.pet.playOnce('stretch', t);
      }
    }
    await this.idleFor(t, 800);
    return rested;
  }

  getOffBed() {
    const bed = this.onBed;
    if (!bed) return;
    this.onBed = null;
    this.scene.tweens.killTweensOf(this.pet);
    this.pet.depthOverride = null;
    const ap = this.rooms.clampToWalkable(bed.approachPoint().x, bed.approachPoint().y);
    this.pet.setPosition(ap.x, ap.y);
    this.pet.play('idle');
  }

  // ------------------------------------------------------------------ player-driven reactions
  walkCommand(x, y) {
    this.lastPlayerAt = this.scene.time.now;
    this.command(async (t) => {
      if (!(await this.goTo({ x, y }, t))) return;
      await this.idleFor(t, 2500);
    });
  }

  petCommand() {
    if (this.takeToyOffer()) return;
    this.lastPlayerAt = this.scene.time.now;
    this.command(async (t) => {
      const reaction = this.personality.petReaction;
      const pet = gameState.pet;
      pet.stats.timesPetted += 1;
      const joy = gameState.enjoyment(gameState.kindOf('pet')).multiplier;
      const cuddle = this.scene.time.now < this.cuddleUntil;
      this.cuddleUntil = 0;
      gameState.adjustNeeds({ affection: (cuddle ? 5 : 2) * joy, happiness: cuddle ? 3 : 1 }, 'petted');
      gameState.answered('affection');
      sfx('purr');
      this.pet.speak('happy', 0.8);
      gameState.noteActivity(gameState.kindOf(cuddle ? 'cuddle' : 'pet'), { byPlayer: true });
      if (cuddle) {
        this.pet.burst('heart', 5, { delayStep: 60 });
        this.remember('first_cuddle', `${this.petName} asked for a cuddle and got one.`);
      }
      this.remember('first_pet', `${this.petName} was petted for the first time.`);
      if (reaction === 'shy' && pet.needs.affection < 40) {
        this.pet.showEmote('exclaim', 700);
        this.pet.face(-this.pet.facing);
        if (!(await wait(this.scene, 700, t))) return;
        this.pet.face(-this.pet.facing);
        this.pet.burst('heart', 1);
      } else if (reaction === 'content') {
        this.pet.showEmote('heart');
        this.pet.burst('heart', 2);
      } else {
        this.pet.burst('heart', reaction === 'love' ? 4 : 3);
        if (reaction === 'love') this.pet.showEmote('heart');
        if (!(await this.hop(t))) return;
      }
      await this.idleFor(t, 1800);
    });
  }

  wakeCommand() {
    this.lastPlayerAt = this.scene.time.now;
    this.command(async (t) => {
      this.pet.play('sad');
      this.pet.showEmote('dots', 1200);
      gameState.adjustNeeds({ happiness: -1 }, 'woken');
      if (!(await wait(this.scene, 1300, t))) return;
      await this.idleFor(t, 1500);
    });
  }

  furnitureCommand(f) {
    if (this.takeToyOffer(f)) return;
    this.lastPlayerAt = this.scene.time.now;
    this.command((t) => this.useFurniture(f, t, f.primaryAction, { byPlayer: true }));
  }

  resumeSleep() {
    const bed = this.rooms.furnitureWith('nap')[0];
    if (!bed) {
      gameState.setSleeping(false);
      return;
    }
    this.command((t) => this.lieDown(bed, t, { resume: true }));
  }

  /** Keyboard driving. HomeScene feeds input through setManualInput each frame. */
  setManualInput(vx, vy, now) {
    if (vx || vy) {
      this.lastPlayerAt = this.scene.time.now;
      this.lastManualInput = now;
      if (!this.manualActive) this.command((t) => this.manualDrive(t));
    }
    if (this.pet.manual) {
      this.pet.manual.vx = vx;
      this.pet.manual.vy = vy;
    }
  }

  async manualDrive(t) {
    this.manualActive = true;
    this.pet.manual = { vx: 0, vy: 0, bounds: this.rooms.walkable, blocked: (x, y) => this.rooms.isBlocked(x, y) };
    try {
      while (this.scene.time.now - this.lastManualInput < 3000) {
        if (!(await wait(this.scene, 100, t))) return;
      }
    } finally {
      this.pet.manual = null;
      this.manualActive = false;
      if (this.pet.currentAnim === 'walk') this.pet.play('idle');
    }
  }
}

Object.assign(BehaviorSystem.prototype, HomeActivities, LivingBehaviors, RoutineBehaviors);
Object.defineProperties(BehaviorSystem.prototype, Object.getOwnPropertyDescriptors(ActivityBehaviors));
Object.defineProperties(BehaviorSystem.prototype, Object.getOwnPropertyDescriptors(EventBehaviors));
Object.defineProperties(BehaviorSystem.prototype, Object.getOwnPropertyDescriptors(HandBehaviors));
