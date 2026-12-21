import { wait, randRange, randInt, pick } from '../core/Cancel.js';
import { gameState } from '../core/GameState.js';
import { sfx } from './sfx.js';
import { favoriteSpot, clearOf, comeOverChance } from './PetHabits.js';

/**
 * Living-pet behaviours (expansion phase 1, ADR-46): each personality has at least three things
 * of its own (personalities.json `signatures`), its own way of saying hello, and cooldowns and
 * gates from behaviors.json. Mixed into BehaviorSystem.prototype like HomeActivities, so `this`
 * is the BehaviorSystem: every method gets a CancelToken and gives way to the player at once.
 */
const aOrAn = (w) => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`);

export const LivingBehaviors = {
  // ------------------------------------------------------------------ playful, energetic: bring a toy
  /** Push a toy over to where the player is looking, then wait for them to play. */
  async bringToy(t) {
    const toy = this.pickToy();
    if (!toy) return this.idle(t);
    const front = this.frontSpot();
    const dir = Math.sign(front.x - toy.x) || 1;
    if (Math.abs(front.x - toy.x) > 30) {
      // get behind the toy, then knock it towards the player
      const behind = this.rooms.clampToWalkable(toy.x - dir * 16, toy.y);
      if (!(await this.goTo(behind, t))) return;
      this.pet.face(dir);
      if (!(await this.pet.playOnce('pounce', t))) return;
      sfx('boing');
      const rolled = toy.rollTo(front.x, front.y);
      this.pet.showEmote('exclaim', 800);
      if (!(await this.goTo(this.rooms.clampToWalkable(front.x - dir * 18, front.y), t))) return;
      await rolled;
      this.saveObjectPosition(toy);
      if (t.cancelled) return;
    } else if (!(await this.goTo(this.rooms.clampToWalkable(toy.x - dir * 18, toy.y), t))) {
      return;
    }
    this.pet.faceTowards(toy.x);
    this.remember('first_bring_toy', `${this.petName} brought you the ${toy.def.name.toLowerCase()}. Play?`);
    this.toyOffer = { toy, until: this.scene.time.now + (this.rules.toyOfferSeconds ?? 7) * 1000 };
    try {
      this.pet.speak('asking');
      this.pet.showEmote('note', 1600);
      while (this.toyOffer && this.scene.time.now < this.toyOffer.until) {
        if (!(await this.strike('sit', 1700, t))) return;
        if (!(await this.pet.playOnce('pounce', t))) return;
      }
    } finally {
      if (!this.stopping && this.toyOffer?.toy === toy) this.toyOffer = null;
    }
    // nobody came
    this.pet.showEmote('dots', 1100);
    await this.idleFor(t, 900);
  },

  /** The player took up the offer (tapped the pet or the toy): play, with a little extra joy. */
  async fetchToy(toy, t) {
    gameState.adjustNeeds({ happiness: 4, affection: 3 }, 'fetch');
    gameState.addBond('request'); // it asked, and you said yes (ADR-47)
    this.pet.burst('heart', 3, { delayStep: 60 });
    this.remember('first_fetch', `${this.petName} brought a toy and you played together.`);
    await this.playWith(toy, t, { byPlayer: true });
  },

  /** Is the pet waiting with a toy right now? Then the player's tap is an answer: play. */
  takeToyOffer(f = null) {
    const offer = this.toyOffer;
    if (!offer || this.scene.time.now > offer.until || (f && f !== offer.toy)) return false;
    this.toyOffer = null;
    this.lastPlayerAt = this.scene.time.now;
    this.command((t) => this.fetchToy(offer.toy, t));
    return true;
  },

  // ------------------------------------------------------------------ lazy, shy, independent: a favourite spot
  /** Go and rest on its favourite piece (learned from where it rests most). */
  async favoriteSpot(t) {
    const cfg = this.rules.favoriteSpot ?? {};
    const habits = gameState.habits;
    let here = this.restSpots;
    let favId = favoriteSpot(habits, here.map((f) => f.id), cfg.minVisits ?? 2);
    if (!favId) {
      // the favourite is in another room: sometimes it goes there on purpose
      const anywhere = favoriteSpot(habits, null, cfg.minVisits ?? 2);
      const room = anywhere && this.roomWith(anywhere);
      if (room && room !== this.rooms.current.id && Math.random() < (cfg.travelChance ?? 0.4)) {
        if (!(await this.travelTo(room, t))) return;
        here = this.restSpots;
        favId = anywhere;
      }
    }
    const f = (favId && here.find((p) => p.id === favId)) || pick(here);
    if (!f) return this.idle(t);
    const isFavorite = f.id === favId;
    if (isFavorite) {
      this.pet.showEmote('heart', 1200);
      this.remember('first_favorite_spot', `${this.petName} has a favourite spot: the ${f.def.name.toLowerCase()}.`);
    }
    if (f.hasAction('nap')) {
      if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
      this.pet.faceTowards(f.x);
      await this.lieDown(f, t);
    } else {
      await this.useFurniture(f, t, 'rest');
    }
  },

  /** The room that has a piece of this kind (where the pet's favourite spot is), or null. */
  roomWith(furnitureId) {
    const rooms = this.rooms.rooms;
    return Object.keys(rooms).find((id) => rooms[id].furniture.some((p) => p.id === furnitureId)) ?? null;
  },

  // ------------------------------------------------------------------ affectionate: come over
  /**
   * The player just did something by hand (wiped a paw print, stood a plant up...). A pet that
   * likes company comes over to watch. Only when it is idling about, never instead of care.
   */
  noticePlayer(x, y) {
    if (!this.running || this.held || this.pending || gameState.pet.sleeping || this.onBed || this.onFurniture) return;
    if (!['idle', 'wander', 'look', null].includes(this.current)) return;
    const now = this.scene.time.now;
    if (now - (this.used.comeOver ?? -1e9) < 20_000) return;
    if (Math.random() > comeOverChance(gameState.content.personalities, gameState.pet.personality)) return;
    this.used.comeOver = now;
    this.command((t) => this.comeOver(x, y, t));
  },

  async comeOver(x, y, t) {
    const cfg = this.rules.comeOver ?? {};
    const side = this.pet.x < x ? -1 : 1;
    const spot = this.rooms.clampToWalkable(x + side * (cfg.distance ?? 26), y + 4);
    if (!(await this.goTo(spot, t))) return;
    this.pet.faceTowards(x);
    this.pet.showEmote(pick(['heart', 'question', 'note']), 1200);
    gameState.observeBehavior('comeOver');
    this.remember('first_come_over', `${this.petName} came over to see what you were doing.`);
    const [a, b] = cfg.watchMs ?? [1800, 2800];
    await this.strike('sit', randRange(a, b), t);
  },

  // ------------------------------------------------------------------ shy: peek out
  /** Hide, then creep out slowly and give a small wave. */
  async peekOut(t) {
    await this.hide(t, { peek: true });
  },

  // ------------------------------------------------------------------ mischievous: hide a toy
  /** Roll a toy off somewhere else in the room, then act innocent. Never in front of doors, the bowl or a bed. */
  async hideToy(t) {
    const toys = this.looseToys;
    if (!toys.length) return this.idle(t);
    const toy = pick(toys);
    const dest = this.outOfTheWay(toy);
    if (!dest) return this.idle(t);
    const dir = Math.sign(dest.x - toy.x) || 1;
    if (!(await this.goTo(this.rooms.clampToWalkable(toy.x - dir * 16, toy.y), t))) return;
    this.pet.face(dir);
    if (!(await this.pet.playOnce('look', t))) return;
    this.pet.showEmote('exclaim', 700);
    if (!(await this.pet.playOnce('pounce', t))) return;
    sfx('boing');
    await toy.rollTo(dest.x, dest.y);
    this.saveObjectPosition(toy);
    if (t.cancelled) return;
    this.pet.face(-dir);
    this.pet.showEmote('note', 1400); // whistling innocently
    gameState.adjustNeeds({ happiness: 2 }, 'mischief');
    this.remember('first_hide_toy', `${this.petName} rolled the ${toy.def.name.toLowerCase()} away... and now looks very innocent.`);
    await this.idleFor(t, 1400);
  },

  /** A spot at least 60 px from the toy and clear of doors, beds, the bowl and other things the pet needs. */
  outOfTheWay(toy) {
    const keep = this.rooms.furniture
      .filter((f) => f.door || f.hasAction('nap') || f.hasAction('eat') || f.def.actions?.eat || f.action(f.primaryAction).select === 'food')
      .map((f) => f.approachPoint(f.x));
    const dist = this.rules.keepClear ?? 34;
    for (let i = 0; i < 16; i++) {
      const p = this.rooms.randomWalkablePoint();
      if (Math.hypot(p.x - toy.x, p.y - toy.y) >= 60 && clearOf(p, keep, dist)) return p;
    }
    return null;
  },

  // ------------------------------------------------------------------ independent: play alone
  /** Bat a toy about on its own for a while, then settle down beside it: no need for anyone. */
  async soloPlay(t) {
    const toy = this.pickToy();
    if (!toy) return this.idle(t);
    let dir = pick([-1, 1]);
    for (let i = 0; i < randInt(2, 4); i++) {
      if (!(await this.goTo(this.rooms.clampToWalkable(toy.x - dir * 15, toy.y), t))) return;
      this.pet.face(dir);
      if (!(await this.pet.playOnce('pounce', t))) return;
      sfx('boing', { volume: 0.6 });
      const to = this.rooms.clampToWalkable(toy.x + dir * randRange(22, 40), toy.y + randRange(-6, 6));
      await toy.rollTo(to.x, to.y);
      if (t.cancelled) return;
      dir = -dir; // bat it back the other way
    }
    this.saveObjectPosition(toy);
    gameState.applyActivity(`play:${toy.id}`, { happiness: 4, energy: -1 }, { kind: gameState.kindOf('play', toy.id), byPlayer: false });
    this.pet.faceTowards(toy.x);
    this.pet.showEmote('note', 1200);
    this.remember('first_solo_play', `${this.petName} played with the ${toy.def.name.toLowerCase()} all by itself.`);
    await this.strike('groom', randRange(1800, 2600), t);
  },

  // ------------------------------------------------------------------ energetic: laps
  /** Run laps of the room, end to end, with a hop at each turn. */
  async sprint(t) {
    const w = this.rooms.walkable;
    const y = Math.round((w.y1 + w.y2) / 2);
    const ends = [this.rooms.clampToWalkable(w.x1 + 18, y), this.rooms.clampToWalkable(w.x2 - 18, y)];
    if (Math.abs(this.pet.x - ends[0].x) < Math.abs(this.pet.x - ends[1].x)) ends.reverse();
    this.pet.showEmote('exclaim', 700);
    this.pet.setSpeedBoost(2.1);
    try {
      for (let lap = 0; lap < randInt(1, 2); lap++) {
        for (const end of ends) {
          this.pet.burst('dust', 2, { spread: 4, rise: 3 });
          if (!(await this.goTo(end, t))) return;
          if (!(await this.pet.playOnce('happy', t))) return;
        }
      }
    } finally {
      this.pet.setSpeedBoost(1);
    }
    gameState.adjustNeeds({ energy: -4, happiness: 3 }, 'sprint');
    this.remember('first_sprint', `${this.petName} ran laps of the ${this.rooms.current.def.name.toLowerCase()}. So fast!`);
    await this.idleFor(t, 1000);
  },

  // ------------------------------------------------------------------ curious: check what moved
  /** The player moved or placed things: sniff each one (up to three) in this room. */
  async inspectNew(t) {
    const pieces = this.movedHere.slice(0, 3);
    if (!pieces.length) return this.investigate(t);
    for (const f of pieces) {
      this.movedPieces.delete(f.uid);
      const spot = f.layer === 'decal' ? { x: f.x, y: f.y - Math.round(f.sprite.height / 3) } : f.approachPoint(this.pet.x);
      if (!(await this.goTo(spot, t))) return;
      if (f.layer !== 'decal') this.pet.faceTowards(f.x);
      this.pet.showEmote('question', 900);
      if (!(await this.pet.playOnce('look', t))) return;
      if (!(await wait(this.scene, 500, t))) return;
      this.pet.showEmote(pick(['sparkle', 'heart', 'exclaim']), 1000);
      if (!(await wait(this.scene, 500, t))) return;
    }
    gameState.adjustNeeds({ happiness: 2 }, 'inspect');
    this.remember('first_inspect_new', `${this.petName} had to check every single thing you moved.`);
    await this.idleFor(t, 900);
  },

  /** Furniture the player just moved or put out (decorating). Curious pets go and check it. */
  noteMoved(uids) {
    for (const uid of uids) this.movedPieces.add(uid);
  },

  // ------------------------------------------------------------------ welcome back, by personality
  /** Say hello the way this personality does (personalities.json `greeting.style`). */
  greetCommand(style, { celebrate = false } = {}) {
    if (gameState.pet.sleeping) return;
    this.command(async (t) => {
      const front = this.frontSpot();
      // Acquaintance and up (ADR-47): it knows you, and hurries over first
      if (!celebrate && gameState.bondLevel >= 2 && style !== 'run') {
        this.pet.showEmote('exclaim', 700);
        this.pet.speak('happy', 0.6);
        this.pet.setSpeedBoost(1.7);
        try { if (!(await this.goTo(front, t))) return; } finally { this.pet.setSpeedBoost(1); }
      }
      if (celebrate) {
        this.pet.burst('heart', 5, { delayStep: 70 });
        sfx('fanfare');
      }
      const wave = async () => {
        this.pet.faceTowards(front.x);
        this.pet.speak('happy');
        return this.pet.playOnce('wave', t);
      };
      switch (style) {
        case 'run': // affectionate
          this.pet.setSpeedBoost(2);
          try { if (!(await this.goTo(front, t))) return; } finally { this.pet.setSpeedBoost(1); }
          if (!(await wave())) return;
          this.pet.burst('heart', 4, { delayStep: 60 });
          this.pet.showEmote('heart', 1600);
          break;
        case 'peek': // shy
          if (!(await this.pet.playOnce('look', t))) return;
          this.pet.showEmote('dots', 900);
          if (!(await wait(this.scene, 700, t))) return;
          if (!(await wave())) return;
          this.pet.burst('heart', 1);
          break;
        case 'glance': // independent: a look, and back to its business
          this.pet.faceTowards(front.x);
          if (!(await this.pet.playOnce('look', t))) return;
          this.pet.showEmote('note', 900);
          break;
        case 'yawn': // lazy
          sfx('yawn');
          if (!(await this.pet.playOnce('stretch', t))) return;
          if (!(await wave())) return;
          break;
        case 'zoom': // energetic
          this.pet.setSpeedBoost(2.4);
          try {
            for (let i = 0; i < 2; i++) if (!(await this.goTo(this.rooms.randomWalkablePoint({ near: front, radius: 60 }), t))) return;
          } finally {
            this.pet.setSpeedBoost(1);
          }
          if (!(await wave())) return;
          this.pet.burst('star', 2);
          break;
        case 'bounce': // playful
          if (!(await this.hop(t))) return;
          if (!(await this.pet.playOnce('pounce', t))) return;
          if (!(await wave())) return;
          this.pet.showEmote('note', 1200);
          break;
        case 'sniff': // curious
          if (!(await this.goTo(front, t))) return;
          this.pet.showEmote('question', 900);
          if (!(await this.pet.playOnce('look', t))) return;
          if (!(await wave())) return;
          this.pet.showEmote('sparkle', 1000);
          break;
        case 'sly': // mischievous
          if (!(await wave())) return;
          this.pet.showEmote('note', 1400);
          this.pet.face(-this.pet.facing);
          break;
        default:
          if (!(await wave())) return;
          this.pet.showEmote('heart', 1400);
      }
      await this.idleFor(t, 800);
    });
  },

  // ------------------------------------------------------------------ bond unlocks (ADR-47)
  /** Friend and up, from the Play menu: a little dance together in front of the player. */
  async danceTogether(t) {
    if (await this.refusePlay(t)) return;
    const front = this.frontSpot();
    if (!(await this.goTo(front, t))) return;
    this.pet.face(pick([-1, 1]));
    sfx('happy');
    for (let i = 0; i < 2; i++) {
      this.pet.play('dance');
      this.pet.showEmote('note', 900);
      if (!(await wait(this.scene, 1300, t))) return;
      this.pet.face(-this.pet.facing);
    }
    if (!(await this.hop(t))) return;
    this.pet.burst('heart', 3, { delayStep: 80 });
    gameState.applyActivity('dance', { happiness: 8, affection: 4, energy: -3 }, { kind: 'play_together' });
    this.remember('first_dance_together', `${this.petName} danced with you. Friends do that.`);
    await this.strike('wave', 900, t);
  },

  /** Best Friend and up, once a day: walk over with a little present for the player. */
  async bringPresent(t) {
    if (!gameState.presentDue) return this.idle(t);
    if (!(await this.goTo(this.frontSpot(), t))) return;
    this.pet.faceTowards(this.scene.cameras.main.worldView.centerX);
    this.pet.showEmote('sparkle', 1200);
    if (!(await wait(this.scene, 900, t))) return;
    const id = gameState.takePresent();
    if (!id) return;
    sfx('find');
    this.pet.speak('happy');
    const name = gameState.content.items.items[id]?.name ?? id;
    this.hooks.toast?.(`${this.petName} brought you a present: ${aOrAn(name.toLowerCase())}! It's in your bag.`);
    this.pet.burst('heart', 2);
    this.remember('first_present', `${this.petName} brought you a present, just because.`);
    if (!(await this.pet.playOnce('wave', t))) return;
    await this.strike('sit', 1800, t);
  },

  // ------------------------------------------------------------------ helpers
  /** Its favourite toy if it is in this room, else any toy lying about. */
  pickToy() {
    const toys = this.looseToys;
    const fav = gameState.pet.preferences?.favoriteToy;
    return toys.find((f) => f.id === fav) ?? pick(toys) ?? null;
  },

  /** Near the bottom middle of what the player sees: "in front of the player". */
  frontSpot() {
    const view = this.scene.cameras.main.worldView;
    const w = this.rooms.walkable;
    return this.rooms.clampToWalkable(view.centerX + randRange(-16, 16), w.y2 - 8);
  },
};
