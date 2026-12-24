import { wait } from '../core/Cancel.js';
import { gameState } from '../core/GameState.js';
import { isTired, scaleHappiness } from './CareSystem.js';
import { sfx } from './sfx.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * What the pet does while the player throws a toy or mops the floor (ADR-53). The hand itself is
 * scenes/HomeHandViews.js. Mixed into BehaviorSystem.
 */
export const HandBehaviors = {
  get handCfg() { return gameState.content.activities ?? {}; },

  // ------------------------------------------------------------------ throw and fetch
  /** Is the pet in the mood, and is this toy free? (Otherwise a tap goes the usual way: it says why not.) */
  canThrow(toy) {
    return !!toy?.def.movable && toy.hasAction('play') && !toy.active && !toy.knocked
      && !(this.seeking && !this.seeking.found) && !this.uninterruptible && !this.held
      && !gameState.isSick && !isTired(this.needs, gameState.content.needs);
  },

  /** The player picked a toy up. */
  throwCommand(toy) {
    if (this.takeToyOffer(toy)) return void (this.tossFn = this.pending);
    this.lastPlayerAt = this.scene.time.now;
    this.command((t) => this.throwToy(toy, t));
    this.tossFn = this.pending;
  },

  /** Is the pet (about to be) playing along? If not, the toy goes back on the floor. */
  get tossing() { return this.fetching || (!!this.tossFn && this.pending === this.tossFn); },

  /** Walk after something that may be moving; a new way is only looked for when it moved. */
  chase(target, t) {
    if (this.pet.isMoving && this.chased && far(this.chased, target) < 8) return;
    this.chased = target;
    this.pet.walkTo(this.rooms.findPath(this.pet, target), t);
  },

  /** The player throws, the pet runs after it and brings it back, until one of them has had enough. */
  async throwToy(toy, t) {
    this.fetching = true;
    try {
      if (await this.refusePlay(t)) return;
      await this.fetchLoop(toy, t);
    } finally {
      this.fetching = false;
      this.chased = null;
      if (!this.stopping) {
        this.pet.stopMotion(false);
        this.pet.setSpeedBoost(1);
      }
      this.hooks.stopToss?.();
    }
  },

  async fetchLoop(toy, t) {
    const cfg = this.handCfg.fetch;
    const play = toy.action('play');
    const name = toy.def.name.toLowerCase();
    const clock = this.scene.time;
    if (!this.hooks.startToss?.(toy)) return;
    this.pet.setSpeedBoost(cfg.speedBoost);
    const side = this.pet.x < this.hooks.toss().spot.x ? -1 : 1; // where it waits, next to the player's hand
    const ready = (s) => this.rooms.clampToWalkable(s.spot.x + side * 30, s.spot.y - 16);
    let fetched = 0, fun = 1;
    let since = clock.now, asked = clock.now;
    let s;
    while ((s = this.hooks.toss?.())) {
      if (t.cancelled) return;
      if (s.where === 'hand') {
        const place = ready(s);
        if (far(this.pet, place) > 10) {
          this.chase(place, t);
        } else {
          this.pet.stopMotion(false);
          this.pet.faceTowards(s.x);
          if (s.held) since = clock.now;
          if (clock.now - since > cfg.waitSeconds * 1000) break; // nobody throws
          if (clock.now - asked > 2400) {
            asked = clock.now;
            this.pet.playOnce('pounce');
            this.pet.showEmote('note', 900);
          }
        }
        if (!(await wait(this.scene, 100, t))) return;
        continue;
      }
      // it is flying, rolling or lying there: after it
      since = clock.now;
      if (far(this.pet, s) > 15 || s.z > 16) {
        this.chase(this.rooms.clampToWalkable(s.x, s.y), t);
        if (!(await wait(this.scene, 80, t))) return;
        continue;
      }
      const inTheAir = s.where === 'air' && !s.bounces;
      if (!this.hooks.petTakes?.()) continue;
      this.pet.stopMotion(false);
      this.chased = null;
      fetched += 1;
      sfx('squeak', { volume: 0.7 });
      this.pet.playOnce('happy');
      this.pet.burst(inTheAir ? 'star' : 'sparkle', inTheAir ? 3 : 1);
      this.fetchReward(toy, play, cfg, fetched, fun, (f) => { fun = f; });
      if (fetched === 1 && this.rooms.garden) gameState.addMud(1);
      if (inTheAir) this.hooks.toast?.(`${this.petName} caught it in the air!`);
      if (!(await wait(this.scene, 260, t))) return;
      if (!(await this.goTo(ready(s), t))) return;
      this.pet.faceTowards(s.spot.x);
      if (!this.hooks.tossBack?.()) break;
      this.pet.burst('heart', 1);
      this.remember('first_throw', `You threw the ${name} and ${this.petName} brought it back for the first time.`);
      since = asked = clock.now;
      if (isTired(this.needs, gameState.content.needs) || fetched >= cfg.maxFetches) {
        this.pet.showEmote('sleep', 1400);
        this.hooks.toast?.(`${this.petName} has run enough for now.`);
        break;
      }
    }
    this.hooks.stopToss?.();
    if (!fetched) return this.idleFor(t, 700);
    this.pet.showEmote('heart', 1500);
    if (fetched >= 3) this.hooks.toast?.(`${this.petName} fetched the ${name} ${fetched} times!`);
    await this.idleFor(t, 1000);
  },

  /** Boredom and taste are judged on the first fetch; the next ones pay straight away, up to a limit. */
  fetchReward(toy, play, cfg, fetched, fun, setFun) {
    const gain = { ...cfg.perFetch, happiness: play.happiness ?? 4, hygiene: play.hygiene ? -0.5 : 0 };
    if (fetched === 1) {
      const res = gameState.applyActivity(`play:${toy.id}`, gain, { kind: gameState.kindOf('play', toy.id), byPlayer: true });
      setFun(res.boredom * res.enjoyment);
    } else {
      gameState.adjustNeeds(fetched <= cfg.maxPaid ? scaleHappiness(gain, fun) : { energy: gain.energy }, `play:${toy.id}`);
    }
  },

  // ------------------------------------------------------------------ mopping together
  /** The player started to mop here: the pet comes and helps, in this room only. */
  cleanCommand() {
    this.lastPlayerAt = this.scene.time.now;
    this.command((t) => this.cleanTogether(null, t));
    this.mopFn = this.pending;
  },

  get cleaning() { return this.mopping || (!!this.mopFn && this.pending === this.mopFn); },

  /**
   * The player mops; the pet puts fallen things back, and wipes a print itself when the player pauses.
   * From the bucket the two go on to every room that needs it; without it they stay in this one.
   */
  async cleanTogether(bucket, t) {
    this.mopping = true;
    try {
      if (bucket) {
        if (!(await this.goTo(bucket.approachPoint(this.pet.x), t))) return;
        this.pet.faceTowards(bucket.x);
        bucket.wobble();
        sfx('water');
      }
      await this.cleanRooms(!!bucket, t);
    } finally {
      this.mopping = false;
      this.hooks.stopMop?.();
    }
  },

  async cleanRooms(everywhere, t) {
    const cfg = this.handCfg.mop;
    const here = this.rooms.current.id;
    const rooms = gameState.messyRooms.filter((r) => everywhere || r === here).sort((a, b) => (b === here) - (a === here));
    if (!this.hooks.startMop?.({ shine: !rooms.length })) return;
    let wiped = 0, tidied = 0;
    for (const room of rooms) {
      if (this.rooms.current.id !== room) {
        this.hooks.toast?.(`Next: the ${gameState.rooms[room].name.toLowerCase()}!`);
        if (!(await this.travelTo(room, t))) return;
        this.hooks.mopHere?.();
      }
      const before = this.rooms.prints.length;
      let left = before;
      while ((left = this.rooms.prints.length) || this.rooms.furniture.some((f) => f.knocked)) {
        const m = this.hooks.mop?.();
        if (!m) break;
        const fallen = this.rooms.furniture.find((f) => f.knocked);
        if (fallen) {
          if (!(await this.goTo(fallen.approachPoint(this.pet.x), t))) return;
          if (fallen.knocked) { this.hooks.standUp?.(fallen); tidied += 1; }
          if (!(await wait(this.scene, 400, t))) return;
        } else if (m.idle > cfg.helpAfterSeconds * 1000) {
          if (!(await this.wipeOne(room, t))) return;
        } else {
          this.pet.faceTowards(m.x);
          if (!(await wait(this.scene, 200, t))) return;
        }
      }
      wiped += before - left;
      if (!this.hooks.mop?.()) break;
      if (!(await this.pet.playOnce('happy', t))) return;
      if (!(await wait(this.scene, 350, t))) return;
    }
    if (!rooms.length) {
      // no mud anywhere: mop it to a shine, just because
      let m;
      while ((m = this.hooks.mop?.()) && !m.shiny && m.idle < cfg.waitSeconds * 1000) {
        this.pet.faceTowards(m.x);
        if (!(await wait(this.scene, 200, t))) return;
      }
      if (!m?.shiny) return this.idleFor(t, 700);
    }
    const spotless = !!this.hooks.mop?.();
    this.hooks.stopMop?.();
    if (!wiped && !tidied && rooms.length) return this.idleFor(t, 700);
    gameState.applyActivity('mop', { happiness: 5, affection: 4, energy: -4 }, {
      kind: gameState.kindOf('mop', 'mop_bucket'), share: rooms.length ? Math.min(1, (wiped + tidied) / 3) : 0.4,
    });
    this.pet.showEmote('sparkle', 1400);
    this.pet.burst('sparkle', 4);
    const did = [wiped && `${wiped} paw print${wiped > 1 ? 's' : ''} mopped up`, tidied && `${tidied} thing${tidied > 1 ? 's' : ''} tidied`].filter(Boolean).join(', ');
    this.hooks.toast?.(!rooms.length ? 'The floor shines like a mirror!' : spotless ? `All clean! ${did}` : `Well done! ${did}`);
    this.remember('first_clean', `${this.petName} helped to clean the house.`);
    if (!(await this.hop(t))) return;
    await this.idleFor(t, 900);
  },

  /** The pet wipes the nearest print with its paws. False when it was interrupted. */
  async wipeOne(room, t) {
    const print = [...this.rooms.prints].sort((a, b) => far(a, this.pet) - far(b, this.pet))[0];
    if (!(await this.goTo({ x: print.x, y: print.y }, t))) return false;
    if (!print.scene) return true; // the player wiped it meanwhile
    sfx('brush');
    this.pet.burst('bubble', 3, { spread: 10, rise: 10, delayStep: 40 });
    if (!(await wait(this.scene, 500, t))) return false;
    if (print.scene) gameState.wipePrints(room, print.getData('index'));
    return true;
  },
};
