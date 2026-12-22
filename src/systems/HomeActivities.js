import { wait, randRange, pick } from '../core/Cancel.js';
import { gameState } from '../core/GameState.js';
import { EVENTS } from '../config/constants.js';
import { sfx } from './sfx.js';
import { aOrAn } from '../core/words.js';

/** "a tomato", but "carrot seeds" without an article. */
export const some = (w) => (/s$/.test(w) ? w.toLowerCase() : aOrAn(w));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const nearest = (list, to) => list.reduce((a, b) => (distance(b, to) < distance(a, to) ? b : a));

/**
 * Behaviours added after the Phase 5 set: the garden, cleaning, cooking, dressing up and tricks.
 * Mixed into BehaviorSystem.prototype, so `this` is the BehaviorSystem and the same rules apply:
 * every method gets a CancelToken and stops when the player wants something else.
 */
export const HomeActivities = {
  // ------------------------------------------------------------------ garden
  /** Sniff around the garden and dig up something buried, if there is anything. */
  async forage(t, { byPlayer = false } = {}) {
    const garden = this.rooms.garden;
    if (!garden) return this.wander(t);
    const spots = [...gameState.garden.spots];
    if (!spots.length || (!byPlayer && Math.random() < 0.3)) {
      for (let i = 0; i < (byPlayer ? 3 : 2); i++) {
        if (!(await this.goTo(this.rooms.randomWalkablePoint(), t))) return;
        if (!(await this.pet.playOnce('look', t))) return;
        this.pet.showEmote(pick(['question', 'note', 'dots']), 900);
        this.pet.burst('leaf', 1, { spread: 8, rise: 10 });
        if (!(await wait(this.scene, 500, t))) return;
      }
      gameState.applyActivity('forage', { happiness: 4, energy: -2 }, { kind: gameState.kindOf('forage'), byPlayer });
      if (byPlayer && !spots.length) this.hooks.toast?.(`${this.petName} sniffed everywhere. Nothing is buried right now, try again a bit later.`);
      return this.idleFor(t, 900);
    }
    const points = spots.map((s) => ({ id: s.id, ...garden.spotPoint(s) }));
    await this.digAt(nearest(points, this.pet).id, t, { byPlayer });
  },

  /** Dig up one spot: hop, hop, hop, and something comes out. */
  async digAt(spotId, t, { byPlayer = false } = {}) {
    const garden = this.rooms.garden;
    const spot = gameState.garden?.spots.find((s) => s.id === spotId);
    if (!garden || !spot) return;
    const p = garden.spotPoint(spot);
    const side = this.pet.x < p.x ? -1 : 1;
    if (!(await this.goTo({ x: p.x + side * 13, y: p.y + 1 }, t))) return;
    this.pet.faceTowards(p.x);
    this.pet.showEmote('question', 800);
    if (!(await this.pet.playOnce('look', t))) return;
    for (let i = 0; i < 3; i++) {
      sfx('dig');
      this.scene.tweens.add({ targets: this.pet.pose, sy: { from: 0.82, to: 1 }, duration: 260, ease: 'Back.Out' });
      this.pet.burst('dust', 2, { spread: 8, rise: 8, delayStep: 40 });
      this.pet.burst('crumb', 2, { spread: 12, rise: 14, delayStep: 40 });
      if (!(await wait(this.scene, 420, t))) return;
    }
    const find = gameState.digSpot(spotId, { byPlayer });
    if (!find) return;
    garden.showHole(p.x, p.y);
    this.showFind(find);
    if (find.plush) this.scene.time.delayedCall(1400, () => this.pet?.showThought('food', gameState.itemDef(find.plush).icon, 2400));
    if (!(await this.hop(t))) return;
    await this.idleFor(t, 1200);
  },

  /** Thought bubble, sound and message for something that was dug up. */
  showFind(find) {
    const name = this.petName;
    if (find.type === 'coins') {
      sfx('coin');
      this.pet.showEmote('sparkle', 1300);
      this.hooks.toast?.(`${name} dug up ${find.coins} coins!`);
      return;
    }
    sfx('find');
    this.pet.showThought('food', find.def.icon, 2400);
    const special = find.rarity === 'legendary' || find.type === 'special' || find.type === 'egg';
    this.pet.burst(special ? 'star' : 'sparkle', find.isNew || special ? 5 : 2, { spread: 12, rise: 20, delayStep: 60 });
    if (find.type === 'food' || find.type === 'seed') this.hooks.toast?.(`${name} dug up ${some(find.def.name)}!`);
    // (a new treasure or special find is a memory, which shows its own message)
    else if (find.type === 'treasure' && !find.isNew) this.hooks.toast?.(`Another ${find.def.name.toLowerCase()}. You swap it for ${find.coins} coins.`);
    // a new treasure: how far its set is now (ADR-51)
    if (find.type === 'treasure' && find.isNew && !find.sets?.length) {
      const set = gameState.sets.find((s) => s.def.treasures.includes(find.id));
      if (set && !set.done) this.scene.time.delayedCall(3400, () => this.hooks.toast?.(`${set.def.name} set: ${set.found} of ${set.total} found.`));
    }
  },

  /** Run after butterflies (by day) or fireflies (after dark). They always get away. */
  async chase(t, { byPlayer = false } = {}) {
    const garden = this.rooms.garden;
    if (!garden) return this.zoomies(t);
    if (byPlayer && (await this.refusePlay(t))) return;
    const flyers = garden.awake;
    this.pet.showEmote('exclaim', 700);
    this.pet.setSpeedBoost(1.9);
    try {
      for (let i = 0; i < (byPlayer ? 4 : 3); i++) {
        const b = flyers.length ? nearest(flyers, this.pet) : null;
        const goal = b ? this.rooms.clampToWalkable(b.x, b.y + 22) : this.rooms.randomWalkablePoint();
        if (!(await this.goTo(goal, t))) return;
        if (b) {
          this.pet.faceTowards(b.x);
          garden.flyOn(b, this.pet);
        }
        sfx('jump', { volume: 0.6 });
        this.leap(14, 360);
        if (!(await this.pet.playOnce('happy', t))) return;
        this.pet.speak('happy', 0.6);
        this.pet.burst(b ? 'note' : 'sparkle', 1);
        if (!(await wait(this.scene, 250, t))) return;
      }
    } finally {
      this.pet.setSpeedBoost(1);
    }
    gameState.applyActivity('chase', { happiness: 8, energy: -5 }, { kind: gameState.kindOf('chase'), byPlayer });
    gameState.addMud(1);
    this.pet.showEmote('heart', 1200);
    this.remember('first_chase', `${this.petName} chased ${flyers.length ? 'butterflies' : 'fireflies'} around the garden.`);
    await this.idleFor(t, 1000);
  },

  /** A little arc off the ground (cooking, butterflies). */
  leap(height, ms) {
    this.scene.tweens.add({ targets: this.pet.pose, lift: height, duration: ms / 2, yoyo: true, ease: 'Quad.Out' });
  },

  /** Plant, water and harvest together: the menu opens again after each job until it is closed. */
  async tendGarden(bed, t, { first = null } = {}) {
    if (!(await this.goTo(bed.approachPoint(this.pet.x), t))) return;
    let op = first;
    let jobs = 0;
    while (!t.cancelled) {
      op ??= await this.hooks.ask?.(EVENTS.GARDEN_MENU, t);
      if (t.cancelled || !op) break;
      const p = Number.isInteger(op.plot) ? this.rooms.garden?.plotPoint(op.plot) : null;
      if (p && !(await this.goTo({ x: p.x, y: bed.y + 9 }, t))) return;
      if (p) this.pet.faceTowards(p.x);
      const res = gameState.tendGarden(op.action, op);
      if (res.count) {
        jobs += 1;
        this.showGardenWork(op.action, res);
        if (!(await this.hop(t))) return;
        if (!(await wait(this.scene, 350, t))) return;
      }
      op = null;
    }
    if (t.cancelled) return;
    if (jobs) this.remember('first_garden_work', `${this.petName} got muddy paws helping in the vegetable bed.`);
    this.pet.showEmote(jobs ? 'heart' : 'dots', 1000);
    await this.idleFor(t, 900);
  },

  showGardenWork(action, res) {
    if (action === 'water') {
      sfx('water');
      this.pet.burst('drop', 6, { spread: 20, rise: 4, delayStep: 60 });
    } else if (action === 'plant') {
      sfx('dig');
      this.pet.burst('dust', 3, { spread: 10, rise: 6, delayStep: 50 });
    } else {
      sfx('pop');
      const items = Object.entries(res.items);
      this.pet.showThought('food', gameState.itemDef(items[0][0]).icon, 1500);
      this.pet.burst('leaf', 4, { spread: 14, rise: 16, delayStep: 40 });
      this.hooks.toast?.(`Harvest: ${items.map(([id, n]) => `${gameState.itemDef(id).name} x${n}`).join(', ')}!`);
    }
  },

  /** A packet of seeds used from the bag: walk to the garden and plant it. */
  plantCommand(seedId) {
    this.lastPlayerAt = this.scene.time.now;
    this.command(async (t) => {
      const at = this.hooks.find?.('garden');
      if (!at) return this.hooks.toast?.('The vegetable bed is in storage. Put it back in the garden first (Decorate).');
      if (this.rooms.current.id !== at.room && !(await this.travelTo(at.room, t))) return;
      const bed = this.rooms.byUid(at.uid);
      if (!bed) return;
      const plot = gameState.plots().findIndex((v) => !v);
      if (plot < 0) {
        this.hooks.toast?.('Every plot is taken. Pick something ripe first.');
        return this.tendGarden(bed, t);
      }
      await this.tendGarden(bed, t, { first: { action: 'plant', plot, seed: seedId } });
    });
  },

  /** A special item from the bag: treasure map, plant food, crystal ball. */
  async useSpecial(itemId, def, t) {
    this.pet.showThought('food', def.icon, 1800);
    if (!(await this.pet.playOnce('look', t))) return;
    const res = gameState.useItem(itemId);
    if (res.refused) {
      this.pet.showEmote('dots', 1200);
      this.hooks.toast?.({
        map: 'The garden has enough marked spots already. Dig those up first.',
        grow: 'Nothing is growing in the vegetable bed right now.',
        clue: `The crystal ball stays dark: you know all about ${this.petName}'s personality.`,
        egg: 'There is already an egg in the nest. Hatch that one first.',
      }[res.use] ?? 'That does nothing right now.');
      return this.idleFor(t, 900);
    }
    sfx(res.use === 'clue' ? 'sparkle' : 'find');
    this.pet.burst(res.use === 'grow' ? 'leaf' : 'sparkle', 6, { spread: 14, rise: 22, delayStep: 60 });
    if (res.use === 'map') this.hooks.toast?.(`The map marks ${res.count} new place${res.count > 1 ? 's' : ''} to dig in the garden!`);
    if (res.use === 'grow') this.hooks.toast?.(`Whoosh! ${res.count === 1 ? 'The plant in the garden is' : `${res.count} plants in the garden are`} ripe.`);
    if (res.use === 'egg') {
      // the mystery egg is in the nest now: everyone goes to look (ADR-51)
      this.pet.showEmote('exclaim', 1000);
      if (!(await wait(this.scene, 900, t))) return;
      return this.hooks.newEgg?.();
    }
    if (!(await this.hop(t))) return;
    await this.idleFor(t, 900);
  },

  digCommand(spotId) {
    this.lastPlayerAt = this.scene.time.now;
    this.command((t) => this.digAt(spotId, t, { byPlayer: true }));
  },

  // ------------------------------------------------------------------ cleaning
  /** Mop up every muddy print in the house and stand knocked-over things back up. */
  async cleanHouse(bucket, t) {
    if (!(await this.goTo(bucket.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(bucket.x);
    const rooms = gameState.messyRooms;
    bucket.wobble();
    sfx('brush');
    if (!rooms.length) {
      if (!(await this.pet.playOnce('look', t))) return;
      this.pet.showEmote('sparkle', 1200);
      this.hooks.toast?.('The house is spotless already!');
      return this.idleFor(t, 1000);
    }
    const here = this.rooms.current.id;
    rooms.sort((a, b) => (b === here) - (a === here));
    let wiped = 0, tidied = 0;
    for (const room of rooms) {
      if (this.rooms.current.id !== room && !(await this.travelTo(room, t))) return;
      while (this.rooms.prints.length) {
        const print = nearest(this.rooms.prints, this.pet);
        if (!(await this.goTo({ x: print.x, y: print.y }, t))) return;
        sfx('brush');
        this.pet.burst('bubble', 3, { spread: 10, rise: 10, delayStep: 40 });
        if (!(await wait(this.scene, 450, t))) return;
        if (!print.scene) continue; // the player wiped it meanwhile
        wiped += gameState.wipePrints(room, print.getData('index'));
      }
      for (const f of this.rooms.furniture.filter((o) => o.knocked)) {
        if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
        this.hooks.standUp?.(f);
        tidied += 1;
        if (!(await wait(this.scene, 500, t))) return;
      }
    }
    gameState.applyActivity('mop', { happiness: 5, affection: 4, energy: -4 }, { kind: gameState.kindOf('mop', 'mop_bucket') });
    this.pet.showEmote('sparkle', 1400);
    this.pet.burst('sparkle', 4);
    const did = [wiped && `${wiped} paw print${wiped > 1 ? 's' : ''} mopped up`, tidied && `${tidied} thing${tidied > 1 ? 's' : ''} tidied`];
    this.hooks.toast?.(`All clean! ${did.filter(Boolean).join(', ')}`);
    this.remember('first_clean', `${this.petName} helped to clean the house.`);
    if (!(await this.hop(t))) return;
    await this.idleFor(t, 900);
  },

  // ------------------------------------------------------------------ cooking
  async cookAt(stove, t) {
    if (!(await this.goTo(stove.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(stove.x);
    const id = await this.hooks.ask?.(EVENTS.COOK_MENU, t);
    if (t.cancelled) return;
    const recipe = id && gameState.recipes.find((r) => r.id === id);
    if (!recipe?.ready) {
      this.pet.showEmote('dots', 1000);
      return this.idleFor(t, 800);
    }
    const [a, b] = gameState.content.recipes.seconds;
    const step = randRange(a, b) / (recipe.ingredients.length + 1);
    this.rooms.setActive(stove, true);
    try {
      // the ingredients go into the pot one by one
      for (const i of recipe.ingredients) {
        this.pet.showThought('food', i.def.icon, step - 350);
        sfx('pop');
        this.leap(6, 300);
        if (!(await wait(this.scene, step * 0.4, t))) return;
        sfx('sizzle');
        this.pet.burst('steam', 3, { spread: 16, rise: 24, delayStep: 120 });
        if (!(await wait(this.scene, step * 0.6, t))) return;
      }
      sfx('sizzle');
      this.pet.burst('steam', 5, { spread: 18, rise: 30, delayStep: 90 });
      if (!(await wait(this.scene, step, t))) return;
    } finally {
      if (!this.stopping) this.rooms.setActive(stove, false);
    }
    const dish = gameState.cook(id); // ingredients are only used up once the dish is done
    if (!dish) return;
    sfx('sparkle');
    this.pet.showThought('food', dish.def.icon, 2400);
    this.pet.burst('sparkle', 4);
    this.hooks.toast?.(`${dish.def.name} x${dish.count} is in the pantry. Dinner time?`);
    if (!(await this.hop(t))) return;
    await this.idleFor(t, 1200);
  },

  // ------------------------------------------------------------------ dressing up
  async dressUp(wardrobe, t) {
    if (!(await this.goTo(wardrobe.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(wardrobe.x);
    const opens = wardrobe.def.frames?.open !== undefined;
    this.rooms.setActive(wardrobe, true, opens ? 'open' : undefined);
    const before = JSON.stringify(gameState.outfit);
    try {
      await this.hooks.ask?.(EVENTS.WARDROBE_MENU, t);
    } finally {
      if (!this.stopping) this.rooms.setActive(wardrobe, false, opens ? 'closed' : undefined);
    }
    if (t.cancelled) return;
    if (JSON.stringify(gameState.outfit) === before) return this.idleFor(t, 600);
    await this.twirl(t);
  },

  /** A twirl in the new look. */
  async twirl(t) {
    this.pet.burst('sparkle', 4);
    for (let i = 0; i < 2; i++) {
      this.pet.face(-this.pet.facing);
      if (!(await wait(this.scene, 180, t))) return;
    }
    this.pet.showEmote('heart', 1200);
    if (!(await this.hop(t))) return;
    await this.idleFor(t, 900);
  },

  /** An accessory used from the bag: put it on (or take it off) right here. */
  wearCommand(id) {
    this.lastPlayerAt = this.scene.time.now;
    this.command(async (t) => {
      const res = gameState.toggleWear(id);
      if (!res.ok) return;
      sfx('brush');
      if (res.on) await this.twirl(t);
      else await this.idleFor(t, 600);
    });
  },

  // ------------------------------------------------------------------ tricks
  /** Hop onto the stage. Resolves false when interrupted. */
  async climbStage(stage, action, t) {
    if (!(await this.goTo(stage.approachPoint(this.pet.x), t))) return false;
    const [dx, dy] = stage.action(action).spot;
    const spot = { x: stage.x + dx, y: stage.y + dy };
    this.onFurniture = { furniture: stage, spot };
    this.pet.depthOverride = stage.sprite.depth + 1;
    this.pet.play('idle');
    await new Promise((r) => this.scene.tweens.add({ targets: this.pet, x: spot.x, y: spot.y, duration: 300, ease: 'Quad.Out', onComplete: r }));
    if (t.cancelled) {
      this.leaveFurniture();
      return false;
    }
    this.rooms.setActive(stage, true);
    return true;
  },

  climbDown(stage) {
    if (this.stopping) return;
    this.pet.resetPose();
    this.rooms.setActive(stage, false);
    this.leaveFurniture();
    this.pet.play('idle');
  },

  /** Lessons on the show stage: pick a trick, practise, pick again... */
  async trainAt(stage, t) {
    if (await this.refusePlay(t)) return;
    if (!(await this.climbStage(stage, 'train', t))) return;
    try {
      let last = null;
      while (!t.cancelled) {
        const id = await this.hooks.ask?.(EVENTS.TRAIN_MENU, t, { last });
        if (t.cancelled || !id) break;
        last = id;
        if (!(await this.giveLesson(id, t))) return;
        if (await this.refusePlay(t)) break;
      }
      if (last) this.remember('first_lesson', `${this.petName} had a first lesson on the stage.`);
    } finally {
      this.climbDown(stage);
    }
    if (!t.cancelled) await this.idleFor(t, 900);
  },

  /** One try at a trick. Resolves false when interrupted. */
  async giveLesson(id, t) {
    const trick = gameState.tricks.find((k) => k.id === id);
    if (trick.learned) return this.performTrick(id, t); // already known: just show it
    if (gameState.cannotTrain(id)) return true;
    this.pet.showEmote('question', 700);
    if (!(await wait(this.scene, 600, t))) return false;
    // the better it knows the trick, the more often it works; practice counts either way
    const worked = Math.random() < 0.35 + trick.progress * 0.6;
    if (!(worked ? await this.performTrick(id, t) : await this.fumble(t))) return false;
    const res = gameState.teachTrick(id);
    if (!res) return true;
    if (res.learned) {
      sfx('fanfare');
      this.pet.burst('star', 6, { spread: 14, rise: 24, delayStep: 50 });
      return (await this.performTrick(id, t)) && this.hop(t);
    }
    this.pet.showEmote(worked ? 'sparkle' : 'dots', 900);
    this.hooks.toast?.(`${trick.def.name}: ${Math.round((res.xp / gameState.content.tricks.learnAt) * 100)}% (+${res.gain})`);
    return wait(this.scene, 700, t);
  },

  /** That didn't quite work... */
  async fumble(t) {
    this.pet.play('idle');
    if (!(await this.tweenPose({ angle: this.pet.facing * 24, sy: 0.9 }, 220, t))) return false;
    sfx('boing', { volume: 0.7 });
    this.pet.burst('dust', 2, { spread: 8, rise: 4 });
    if (!(await this.tweenPose({ angle: 0, sy: 1 }, 260, t))) return false;
    return this.pet.playOnce('look', t);
  },

  /** The special activity: every trick it knows, one after another, for an audience. */
  async putOnShow(stage, t) {
    const known = gameState.learnedTricks;
    if (!known.length) {
      if (!(await this.goTo(stage.approachPoint(this.pet.x), t))) return;
      this.pet.showEmote('question', 1200);
      this.hooks.toast?.(`${this.petName} doesn't know any tricks yet. Try "Learn a trick" first.`);
      return this.idleFor(t, 1000);
    }
    if (await this.refusePlay(t)) return;
    if (!(await this.climbStage(stage, 'show', t))) return;
    try {
      sfx('drumroll');
      this.pet.showEmote('exclaim', 900);
      if (!(await wait(this.scene, 1000, t))) return;
      for (const id of known) {
        if (!(await this.performTrick(id, t))) return;
        if (!(await wait(this.scene, 350, t))) return;
      }
      // a bow
      if (!(await this.tweenPose({ sy: 0.75 }, 260, t))) return;
      if (!(await this.tweenPose({ sy: 1 }, 260, t))) return;
      sfx('win');
      this.pet.burst('star', 8, { spread: 26, rise: 30, delayStep: 60 });
      this.pet.burst('heart', 4, { spread: 22, rise: 26, delayStep: 90 });
      const { coins } = gameState.finishShow();
      this.hooks.toast?.(coins ? `What a show! The audience throws ${coins} coins.` : 'What a show! (The first one each day earns coins.)');
      if (!(await this.hop(t))) return;
    } finally {
      this.climbDown(stage);
    }
    await this.idleFor(t, 1200);
  },

  /** Autonomous: show a trick it has learned, just because. */
  async showOff(t) {
    const known = gameState.learnedTricks;
    if (!known.length) return this.idle(t);
    this.pet.showEmote('note', 800);
    if (!(await wait(this.scene, 400, t))) return;
    if (!(await this.performTrick(pick(known), t))) return;
    this.notePastime('showOff');
    await this.idleFor(t, 1000);
  },

  /** Tween the pose; resolves false (and stands up straight) when interrupted. */
  async tweenPose(to, ms, t, { yoyo = false, ease = 'Sine.InOut' } = {}) {
    const tween = this.scene.tweens.add({ targets: this.pet.pose, ...to, duration: yoyo ? ms / 2 : ms, yoyo, ease });
    const ok = await wait(this.scene, ms, t);
    if (!ok) {
      tween.stop();
      if (!this.stopping) this.pet.resetPose();
    }
    return ok;
  },

  /** Play the steps of a trick from tricks.json. Resolves false when interrupted. */
  async performTrick(id, t) {
    this.pet.play('idle');
    for (const step of gameState.content.tricks.tricks[id].steps) {
      if (!(await this.trickStep(step, t))) {
        if (!this.stopping) this.pet.resetPose();
        return false;
      }
    }
    this.pet.resetPose();
    return true;
  },

  async trickStep(s, t) {
    const pet = this.pet;
    if (s.emote) pet.showEmote(s.emote, 900);
    if (s.fx) pet.burst(s.fx, s.count ?? 2, { spread: 14, delayStep: 50 });
    if (s.once) return pet.playOnce(s.once, t);
    if (s.anim) {
      pet.play(s.anim);
      const ok = await wait(this.scene, s.ms, t);
      if (!this.stopping) pet.play('idle');
      return ok;
    }
    if (s.spin) {
      for (let i = 0; i < s.spin; i++) {
        pet.face(-pet.facing);
        if (!(await wait(this.scene, 120, t))) return false;
      }
      return true;
    }
    if (s.lift) {
      sfx('jump');
      const turn = s.flip && this.scene.tweens.add({ targets: pet.pose, angle: { from: 0, to: 360 * s.flip * pet.facing }, duration: s.ms, ease: 'Sine.InOut' });
      const ok = await this.tweenPose({ lift: s.lift }, s.ms, t, { yoyo: true, ease: 'Quad.Out' });
      if (turn) turn.stop();
      pet.pose.angle = 0;
      return ok;
    }
    if (s.roll) {
      sfx('boing', { volume: 0.6 });
      const ok = await this.tweenPose({ angle: 360 * s.roll * pet.facing }, s.ms, t);
      pet.pose.angle = 0;
      return ok;
    }
    if (s.squash) {
      return (await this.tweenPose({ sy: s.squash, sx: 2 - s.squash }, 160, t))
        && (await wait(this.scene, Math.max(0, s.ms - 300), t))
        && this.tweenPose({ sy: 1, sx: 1 }, 140, t);
    }
    return true;
  },
};
