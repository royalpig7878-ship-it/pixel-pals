import { wait, randRange, randInt, pick } from '../core/Cancel.js';
import { gameState } from '../core/GameState.js';
import { findAction } from './LayoutSystem.js';
import { sfx } from './sfx.js';

/**
 * The daily routine and the weather (expansion phase 3, ADR-48). Mixed into BehaviorSystem.prototype
 * like LivingBehaviors: every method gets a CancelToken and gives way to the player at once.
 * Routine "moments" (routines.json) happen at most once per period; weather reactions are ordinary
 * weighted behaviours that choose() only offers when the weather calls for them.
 */
export const RoutineBehaviors = {
  // ------------------------------------------------------------------ weather
  /** Rain or snow outside: sit at a window and watch it come down. */
  async watchWeather(t) {
    const win = this.rooms.furniture.find((f) => f.def.glass);
    if (!win) return this.idle(t);
    const snow = gameState.weather?.fall === 'snow';
    if (!(await this.goTo(win.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(win.x);
    if (!(await this.pet.playOnce('look', t))) return;
    this.pet.showEmote(snow ? 'sparkle' : 'dots', 1400);
    if (snow && !(await this.hop(t))) return;
    this.notePastime('gaze', win.id);
    this.remember(snow ? 'first_snow' : 'first_rain', snow
      ? `${this.petName} saw snow falling outside and couldn't stop watching.`
      : `${this.petName} watched the rain run down the window.`);
    await this.strike('sit', randRange(3000, 5000), t);
  },

  /** Caught in the rain in the garden: shake it off (muddy paws) and head back in. */
  async shakeOff(t) {
    this.pet.showEmote('dots', 900);
    if (!(await this.pet.playOnce('shake', t))) return;
    sfx('splash', { volume: 0.4 });
    gameState.addMud(gameState.weather?.mud ?? 1);
    gameState.adjustNeeds({ hygiene: -2 }, 'rain');
    this.remember('first_rain', `${this.petName} got caught in the rain and shook like a little sprinkler.`);
    if (this.scene.time.now - this.lastPlayerAt < 60_000) return this.idleFor(t, 800); // (you sent it out: it stays)
    const inside = this.rooms.doors.map((d) => d.door.to).find((to) => !this.rooms.rooms[to]?.outdoor && to !== 'garden');
    if (inside) await this.travelTo(inside, t);
  },

  /** Snow in the garden: pounce on drifts and catch flakes. */
  async snowPlay(t) {
    this.pet.showEmote('exclaim', 700);
    for (let i = 0; i < randInt(2, 3); i++) {
      if (!(await this.goTo(this.rooms.randomWalkablePoint({ near: this.pet, radius: 70 }), t))) return;
      if (!(await this.pet.playOnce('pounce', t))) return;
      this.pet.burst('snow', 3, { spread: 12, rise: 14, delayStep: 60 });
      sfx('step_soft', { volume: 0.6 });
      if (!(await wait(this.scene, 300, t))) return;
    }
    gameState.applyActivity('snow', { happiness: 5, energy: -3, hygiene: -1 }, { kind: gameState.kindOf('forage'), byPlayer: false });
    this.remember('first_snow_play', `${this.petName} played in the snow for the very first time!`);
    if (!(await this.pet.playOnce('shake', t))) return;
    await this.idleFor(t, 600);
  },

  // ------------------------------------------------------------------ routine moments (routines.json)
  /** Morning: a long stretch and a yawn, then off to see about breakfast. */
  async morningRoutine(t) {
    sfx('yawn');
    if (!(await this.pet.playOnce('stretch', t))) return;
    if (!(await this.pet.playOnce('look', t))) return;
    if (this.needs.hunger < 85 && findAction(this.rooms.rooms, this.rooms.furnitureDefs, 'eat')) {
      this.requestedNeed = 'hunger';
      return this.request(t, { text: `${this.petName} stretches, yawns, and pads off to see about breakfast.` });
    }
    this.pet.showEmote('note', 1000);
    await this.hop(t);
  },

  /** Afternoon: out into the garden when the sun is out; otherwise TV, a book or the window. */
  async afternoonOut(t) {
    const w = gameState.weather;
    if (w?.kind === 'clear' && this.rooms.rooms.garden && this.getPhase() !== 'night') {
      if (!this.rooms.garden && !(await this.travelTo('garden', t))) return;
      if (!(await this.goTo(this.rooms.randomWalkablePoint(), t))) return;
      this.pet.showEmote('sparkle', 1200);
      this.notePastime('explore');
      if (!(await this.strike('sit', randRange(2500, 4000), t))) return;
      return this.rooms.garden?.awake.length ? this.chase(t) : this.wander(t);
    }
    for (const action of pick([['watch', 'read'], ['read', 'watch']])) {
      const at = findAction(this.rooms.rooms, this.rooms.furnitureDefs, action, this.rooms.current.id);
      if (!at) continue;
      if (at.room !== this.rooms.current.id && !(await this.travelTo(at.room, t))) return;
      const f = this.rooms.byUid(at.uid);
      if (f) return this.useFurniture(f, t, action);
    }
    return w?.fall ? this.watchWeather(t) : this.window(t);
  },

  /** Evening: wait by the bowl for dinner, or ask for some company. */
  async dinnerTime(t) {
    if (this.needs.hunger < 90 && findAction(this.rooms.rooms, this.rooms.furnitureDefs, 'eat')) {
      this.requestedNeed = 'hunger';
      return this.request(t, { text: `Dinner time? ${this.petName} is waiting by the bowl.` });
    }
    return this.seekAttention(t);
  },

  /** Night: a big yawn, and off to bed. */
  async bedtime(t) {
    sfx('yawn');
    this.pet.showEmote('sleep', 1400);
    if (!(await this.pet.playOnce('stretch', t))) return;
    if (this.needs.energy > 85) return this.favoriteSpot(t); // (not sleepy yet: a quiet spot instead)
    this.hooks.toast?.(`${this.petName} yawns. Bedtime.`);
    return this.goToBed(t);
  },
};
