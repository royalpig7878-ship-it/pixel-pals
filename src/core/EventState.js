// The game-state side of fishing, contests, festivals and the time away (version 1.11.0, expansion
// phase 7, ADR-52): the records in the save and the rewards. Mixed into GameStateStore (see the end of
// GameState.js); the pure rules are in systems/FishingSystem.js, ContestSystem.js, FestivalSystem.js
// and AwaySystem.js.
import { EVENTS } from '../config/constants.js';
import { capitalise as cap, aOrAn } from './words.js';
import { dayKey, dayPhaseFor, formatDuration } from '../systems/TimeSystem.js';
import { clampNeed } from '../systems/NeedsSystem.js';
import { plotView, addPrints } from '../systems/GardenSystem.js';
import { pickBird } from '../systems/RoomActivities.js';
import { biteAt, fishPoints } from '../systems/FishingSystem.js';
import { learnedTricks } from '../systems/TrainingSystem.js';
import {
  createContests, cupOrder, cupCount, cupLevel, cupBlocked, rivalsFor, skillScore, petBonus, standings, placeCoins,
} from '../systems/ContestSystem.js';
import { festivalOn, nextFestival, createFestival, openFestival, addTokens, playTokens, findsToday, prizeList, yearlyPrize } from '../systems/FestivalSystem.js';
import { planAway, awayRandom } from '../systems/AwaySystem.js';

export const EventState = {
  // ------------------------------------------------------------------ fishing
  /** Every kind of fish caught: { id: { n, best } }. */
  get fishBook() { return (this.playerActs.fish ??= {}); },
  /** Season, weather and time of day, as the fish see it. */
  fishWhen(now = Date.now()) {
    const w = this.weatherAt(now);
    return { season: w?.season ?? 'spring', weather: w?.kind ?? 'clear', phase: dayPhaseFor(new Date(now)) };
  },
  nextBite(depth, now = Date.now(), random = Math.random) { return biteAt(this.content.fishing, depth, this.fishWhen(now), random); },
  /** A fish is on land: it goes in the book at once (also when the game is left early). */
  catchFish(id, size, now = Date.now()) {
    const def = this.content.fishing.fish[id];
    const points = fishPoints(def, size);
    if (def.junk) return { def, size, points, isNew: false, record: false, coins: 0 };
    const isNew = !this.fishBook[id];
    const rec = (this.fishBook[id] ??= { n: 0, best: 0 });
    const record = !isNew && size > rec.best;
    rec.n += 1;
    rec.best = Math.max(rec.best, size);
    this.player.stats.fishSpecies = Object.keys(this.fishBook).length;
    this.track('fishCaught', 1, now);
    const coins = isNew ? this.earn(this.content.fishing.first, `fish:${id}`, now) : 0;
    if (!this.hasMemory('first_fishing')) this.addMemory('first_fishing', `${this.pet.name} caught a fish in the pond: ${aOrAn(def.label)} of ${size} cm!`, { fish: id }, now);
    else if (isNew) this.addMemory(`fish_${id}`, `${this.pet.name} caught ${aOrAn(def.label)} of ${size} cm. A new fish for the book!`, { fish: id }, now);
    return { def, size, points, isNew, record, coins };
  },

  // ------------------------------------------------------------------ contests
  get contestCfg() { return this.content.contests ?? null; },
  get contests() { return (this.player.contests ??= createContests()); },
  get cups() { return cupCount(this.player.contests); },
  /** The picture on the cup shelf: agility cup x 4 + tricks cup. */
  get cupFrame() {
    const cfg = this.contestCfg;
    return cfg ? cupLevel(cfg, this.player.contests, 'agility') * 4 + cupLevel(cfg, this.player.contests, 'tricks') : 0;
  },
  /** Everything the contest menu shows: [{ id, def, best, cups: [{ id, def, won, blocked, needTricks, first }] }]. */
  contestList() {
    const cfg = this.contestCfg;
    if (!cfg) return [];
    const tricks = this.learned.length;
    return Object.entries(cfg.contests).sort((a, b) => a[1].order - b[1].order).map(([id, def]) => ({
      id, def,
      cups: cupOrder(cfg).map((cup) => ({
        id: cup, def: cfg.cups[cup], won: !!this.contests.cups[id]?.[cup], best: this.contests.best[id]?.[cup] ?? 0,
        blocked: cupBlocked(cfg, this.contests, id, cup, { tricks }), needTricks: def.tricks?.[cup] ?? 0, first: def.first[cup],
      })),
    }));
  },
  /** Trick ids the pet knows. */
  get learned() { return this.content.tricks && this.pet ? learnedTricks(this.content.tricks, this.pet) : []; },
  /** Today's rivals in a contest. */
  contestRivals(contest, cup, now = Date.now()) { return rivalsFor(this.contestCfg, contest, cup, dayKey(now)); },
  /** What the pet's own practice and mood add to the score. */
  contestBonus(contest) {
    return petBonus(this.contestCfg, contest, {
      tricks: this.learned.length, allTricks: Object.keys(this.content.tricks?.tricks ?? {}).length || 7,
      courseRuns: this.petActs()?.course?.runs ?? 0, needs: this.pet.needs,
    });
  },
  /**
   * A contest is over. `worths`: 0..1 for every obstacle or move. Returns the standings and what was won.
   */
  finishContest(contest, cup, worths, now = Date.now()) {
    const cfg = this.contestCfg;
    const def = cfg.contests[contest];
    const rec = this.contests;
    const day = dayKey(now);
    if (rec.day !== day) { rec.day = day; rec.today = 0; }
    const skill = skillScore(cfg, worths);
    const bonus = skill > 0 ? this.contestBonus(contest) : 0; // (a pet nobody helps does not score on its own)
    const score = skill + bonus;
    const { list, place } = standings(this.contestRivals(contest, cup, now), { name: this.pet.name, creature: this.pet.creatureId, score });
    const best = ((rec.best[contest] ??= {})[cup] ?? 0);
    const newBest = score > best;
    if (newBest) rec.best[contest][cup] = score;
    const newCup = place === 1 && !rec.cups[contest]?.[cup];
    const out = { contest, cup, skill, bonus, score, best: Math.max(best, score), newBest, list, place, newCup, coins: 0, items: [], needs: { ...cfg.needs } };
    this.adjustNeeds(cfg.needs, `contest:${contest}`);
    this.markInteraction(now);
    if (newCup) {
      const firstEver = cupCount(rec) === 0;
      (rec.cups[contest] ??= {})[cup] = now;
      this.player.stats.cups = cupCount(rec);
      const prize = def.first[cup];
      out.items = Object.keys(prize.items ?? {}).filter((id) => this.itemDef(id) && !(this.itemDef(id).maxOwned && this.itemCount(id) >= this.itemDef(id).maxOwned));
      this.giveReward(prize, `cup:${contest}:${cup}`, now);
      if (firstEver && this.itemDef(cfg.shelf)) { this.addItem(cfg.shelf, 1); out.items.push(cfg.shelf); }
      out.coins = prize.coins ?? 0;
      this.addMemory(`cup_${contest}_${cup}`, `${this.pet.name} won the ${cfg.cups[cup].label.toLowerCase()} cup in the ${def.name}!`, { contest, cup, score }, now);
    } else {
      out.reduced = rec.today >= cfg.paidPerDay;
      out.coins = this.earn(placeCoins(cfg, cup, place, rec.today), `contest:${contest}`, now);
    }
    rec.today += 1;
    if (place === 1) this.track('contestWins', 1, now);
    this.track('contests', 1, now);
    this.noteActivity('tricks', { byPlayer: true, now });
    return out;
  },

  // ------------------------------------------------------------------ festivals
  get festivalCfg() { return this.content.festivals ?? null; },
  festivalRec(id) { return ((this.player.festivals ??= {})[id] ??= createFestival()); },
  /** The festival that is on, with the player's record brought up to today, or null. `festivalOverride`: debug. */
  festivalNow(now = Date.now()) {
    const cfg = this.festivalCfg;
    if (!cfg || !this.data?.player) return null;
    const f = this.festivalOverride ? { id: this.festivalOverride, def: cfg.festivals[this.festivalOverride], year: new Date(now).getFullYear(), daysLeft: 7 } : festivalOn(cfg, now);
    if (!f) return null;
    return { ...f, index: Object.keys(cfg.festivals).indexOf(f.id), rec: openFestival(this.festivalRec(f.id), f, now) };
  },
  nextFestival(now = Date.now()) { return this.festivalCfg ? nextFestival(this.festivalCfg, now) : null; },
  /** The first visit of this year's festival: true once (the home announces it). */
  greetFestival(now = Date.now()) {
    const f = this.festivalNow(now);
    if (!f || f.rec.greeted === f.year) return null;
    f.rec.greeted = f.year;
    return f;
  },
  /** What still lies about in a room today: [{ i, u, v }]. */
  festivalFinds(roomId, now = Date.now()) {
    const f = this.festivalNow(now);
    if (!f) return [];
    return findsToday(this.festivalCfg, f.id, f.rec.day, this.data.meta.createdAt).filter((x) => x.room === roomId && !f.rec.found.includes(x.i));
  },
  /** All of today's: { left, total }. */
  festivalFindCount(now = Date.now()) {
    const f = this.festivalNow(now);
    return f ? { left: this.festivalCfg.finds.perDay - f.rec.found.length, total: this.festivalCfg.finds.perDay } : { left: 0, total: 0 };
  },
  /** "3 sweets" */
  tokenText(f, n) { return `${n} ${f.def.token[n === 1 ? 0 : 1]}`; },
  /** The pet picked one up. Returns { tokens, costume } or null when it is gone already. */
  takeFestivalFind(i, now = Date.now()) {
    const f = this.festivalNow(now);
    if (!f || f.rec.found.includes(i) || i >= this.festivalCfg.finds.perDay) return null;
    f.rec.found.push(i);
    const costume = f.def.bonus.on.includes('costume') && Object.values(this.outfit ?? {}).some((id) => id && this.itemDef(id)?.costume);
    const tokens = festivalTokens(this, f, this.festivalCfg.findTokens * (costume ? 2 : 1));
    this.track('festivalFinds', 1, now);
    return { tokens, costume, total: f.rec.tokens, left: this.festivalCfg.finds.perDay - f.rec.found.length };
  },
  /** Something that fits the festival was done with the pet: an extra token, a few times a day. */
  festivalBonus(activityId, now = Date.now()) {
    const f = this.festivalNow(now);
    if (!f || !f.def.bonus.on.includes(activityId) || f.rec.bonus >= this.festivalCfg.bonusPerDay) return 0;
    f.rec.bonus += 1;
    festivalTokens(this, f, 1);
    this.events.emit(EVENTS.TOAST, `${f.def.name}: +${this.tokenText(f, 1)}!`, 2400);
    return 1;
  },
  /** Tokens for a game at the stall (counted before the play is). */
  festivalPlayed(gameId, stars, now = Date.now()) {
    const f = this.festivalNow(now);
    if (!f || f.def.game !== gameId) return null;
    const n = playTokens(this.festivalCfg, stars, f.rec.plays);
    f.rec.plays += 1;
    festivalTokens(this, f, n);
    return { n, text: this.tokenText(f, n), total: f.rec.tokens };
  },
  /** The stall's board: prizes, this year's present, and what is ready. */
  festivalBoard(now = Date.now()) {
    const f = this.festivalNow(now);
    if (!f) return null;
    const prizes = prizeList(this.festivalCfg, f.id, f.rec);
    const yearly = yearlyPrize(this.festivalCfg, f.rec);
    return { ...f, prizes, yearly, ready: prizes.filter((p) => p.ready).length + (yearly.ready ? 1 : 0), finds: this.festivalFindCount(now), playsLeft: Math.max(0, this.festivalCfg.paidPlays - f.rec.plays) };
  },
  /** Take a prize (its number, or 'yearly'). Returns the reward as text, or null. */
  claimFestival(which, now = Date.now()) {
    const b = this.festivalBoard(now);
    if (!b) return null;
    if (which === 'yearly') {
      if (!b.yearly.ready) return null;
      b.rec.yearly = b.rec.year;
      return this.giveReward({ coins: b.yearly.coins }, `festival:${b.id}`, now);
    }
    const p = b.prizes[which];
    if (!p?.ready) return null;
    b.rec.claimed[which] = now;
    const text = this.giveReward(p.def, `festival:${b.id}`, now);
    this.addMemory('festival_prize', `${this.pet.name} won ${text} at the ${b.def.name}!`, { festival: b.id }, now);
    this.track('festivalPrizes', 1, now);
    this.events.emit(EVENTS.FESTIVAL_CHANGED);
    return text;
  },

  // ------------------------------------------------------------------ while you were away
  /** The last few times the player was away: [{ from, to, pet, lines: [{ at, icon, text }] }], newest first. */
  get awayReports() { return (this.player.away ??= []); },
  /**
   * What the pet did in the time away. Everything is done to the save here and only then written down.
   * ctx: { from, to (ms), seconds (simulated), naps, stagesBefore: { uid: stage }, wellBefore }. Returns the report, or null.
   */
  liveAway({ from, to, seconds, naps, stagesBefore = {}, wellBefore = true }) {
    const cfg = this.content.away;
    if (!cfg || !this.pet || seconds < cfg.afterMinutes * 60) return null;
    const pet = this.pet;
    const at = (s) => from + s * 1000;
    const lines = [];
    const add = (when, icon, text) => lines.push({ at: Math.round(when), icon, text });

    // what the simulation did: naps, growing up, falling ill
    for (const [a, b] of naps) if (b - a >= 1200) add(at(a), 'energy', b >= seconds ? `${pet.name} went to sleep.` : `${pet.name} slept for ${formatDuration((b - a) * 1000)}.`);
    for (const p of this.pets) {
      const was = stagesBefore[p.uid];
      const label = this.content.evolution?.stages?.[p.stage]?.label;
      if (was && was !== p.stage && label) add(to, 'grow', `${p.name} grew up: now ${aOrAn(label)}!`);
    }
    if (this.isSick && wellBefore) add(pet.condition.sick.since, 'sick', `${pet.name} fell ill and needs medicine.`);
    else if (this.gardenCfg && this.garden) {
      this.garden.plots.forEach((plot) => {
        const now = plotView(this.gardenCfg, plot, to);
        if (now?.ripe && !plotView(this.gardenCfg, plot, from)?.ripe) add(to, 'leaf', `The ${now.def.name.toLowerCase()} in the garden ${/s$/.test(now.def.name) ? 'are' : 'is'} ready to pick.`);
      });
    }

    // what it did by itself, when it was well and awake
    if (!this.isSick && wellBefore) {
      const random = awayRandom(`away:${pet.uid}:${from}`);
      const placed = Object.entries(this.rooms).flatMap(([room, r]) => (r.furniture ?? []).map((p) => ({ room, ...p })));
      const defs = this.content.furniture ?? {};
      const toys = placed.filter((p) => cfg.toys.includes(p.id));
      const hour = (s) => new Date(at(s)).getHours();
      const events = planAway(cfg, {
        seconds, naps, personality: pet.personality.primary, random,
        can: {
          play: toys, friend: this.family, garden: !!this.garden && !!this.rooms.garden, window: placed.some((p) => defs[p.id]?.glass), flop: true,
          puzzle: placed.some((p) => p.id === 'puzzle_box'), bird: !!this.acts.birds,
        },
        quiet: (s) => hour(s) >= 22 || hour(s) < 6,
        birdUntil: this.playerActs.feeder.filledAt ? (this.playerActs.feeder.filledAt + this.feederHours * 3_600_000 - from) / 1000 : 0,
      });
      for (const e of events) {
        const text = awayEvent(this, cfg, e, at(e.at), random);
        if (text) add(at(e.at), text.icon, text.text);
      }
    }
    if (!lines.length) return null;
    lines.sort((a, b) => a.at - b.at);
    const report = { from, to, pet: pet.name, lines: lines.slice(-cfg.maxLines) };
    this.awayReports.unshift(report);
    this.awayReports.length = Math.min(this.awayReports.length, cfg.keepReports);
    return report;
  },
  get feederHours() { return this.content.furniture?.bird_feeder?.actions?.feedbirds?.hours ?? 3; },
};

/** Tokens go into the festival's jar; the stall and the menus hear about it. (Kept off the public list.) */
function festivalTokens(state, f, n) {
  addTokens(f.rec, n);
  if (!state.hasMemory(`festival_${f.id}`)) state.addMemory(`festival_${f.id}`, `${state.pet.name} joined in at the ${f.def.name}.`, { festival: f.id });
  state.events.emit(EVENTS.FESTIVAL_CHANGED);
  return n;
}

/** Carry out one event of the time away. Returns { icon, text }, or null when nothing came of it. */
function awayEvent(state, cfg, e, when, random) {
  const pet = state.pet, name = pet.name;
  const gain = (needs, who = pet) => {
    for (const [k, v] of Object.entries(needs ?? {})) {
      const now = who.needs[k] ?? 0;
      // nothing that happens while the player is away can wear a pet out
      who.needs[k] = v < 0 && now + v < cfg.floor ? Math.min(now, Math.max(cfg.floor, now + v)) : clampNeed(now + v);
    }
  };
  const roomName = (id) => state.content.rooms?.[id]?.name?.toLowerCase() ?? 'house';
  const itemName = (id) => state.content.furniture[id].name.toLowerCase();
  switch (e.kind) {
    case 'play': {
      const def = state.content.furniture[e.what.id];
      if (def.movable) {
        // the toy really lies somewhere else now
        const w = state.content.rooms[e.what.room]?.walkable;
        if (w) state.roomState(e.what.room).objects[e.what.uid] = { x: Math.round(w.x1 + 20 + random() * (w.x2 - w.x1 - 40)), y: Math.round(w.y1 + 10 + random() * (w.y2 - w.y1 - 20)) };
      }
      gain(cfg.needs.play);
      return { icon: 'happiness', text: `${name} played with the ${itemName(e.what.id)} in the ${roomName(e.what.room)}.` };
    }
    case 'friend':
      gain(cfg.needs.friend);
      gain(cfg.needs.friend, e.what);
      return { icon: 'affection', text: `${name} and ${e.what.name} played together.` };
    case 'garden': {
      gain(cfg.needs.garden);
      let found = '';
      if (random() < cfg.garden.chance) {
        if (random() < cfg.garden.itemChance) {
          const ids = Object.entries(cfg.garden.items).flatMap(([id, w]) => Array(w).fill(id));
          const id = ids[Math.floor(random() * ids.length)];
          state.addItem(id, 1);
          found = ` and brought back ${state.itemDef(id).name.toLowerCase()}`;
        } else {
          const [a, b] = cfg.garden.coins;
          const n = state.earn(Math.round(a + random() * (b - a)), 'away', when);
          found = ` and found ${n} coins`;
        }
      }
      // muddy paws: the prints are really there
      const room = pet.position.room, w = state.content.rooms[room]?.walkable;
      if (w && room !== 'garden' && random() < cfg.garden.printChance) {
        const x = w.x1 + 60 + random() * (w.x2 - w.x1 - 160), y = w.y1 + 20 + random() * (w.y2 - w.y1 - 40);
        if (addPrints(state.gardenCfg, state.roomState(room), Array.from({ length: cfg.garden.prints }, (_, i) => ({ x: x + i * 16, y: y + (i % 2) * 5, flip: false })))) found += found ? ' (and some mud)' : ', and came back muddy';
      }
      return { icon: 'leaf', text: `${name} went into the garden${found}.` };
    }
    case 'window':
      gain(cfg.needs.window);
      return { icon: 'home', text: `${name} watched the world from the window.` };
    case 'bird': {
      const w = state.weatherAt(when);
      const id = pickBird(state.acts.birds, { season: w?.season ?? 'spring', phase: dayPhaseFor(new Date(when)) }, random());
      if (!id) return null;
      const first = state.seeBird(id, when);
      gain(cfg.needs.bird);
      return { icon: 'leaf', text: `${cap(aOrAn(state.acts.birds.species[id].label))} came to the bird feeder.${first ? ' A new one for the book!' : ''}` };
    }
    case 'puzzle':
      state.petActs().puzzle.solves += 1;
      gain(cfg.needs.puzzle);
      return { icon: 'star', text: `${name} solved the puzzle box all alone.` };
    default:
      gain(cfg.needs.flop);
      return { icon: 'energy', text: `${name} had a lazy moment on the floor.` };
  }
}
