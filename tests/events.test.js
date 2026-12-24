import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import rawCreatures from '../src/data/creatures.json' with { type: 'json' };
import animationSets from '../src/data/animation-sets.json' with { type: 'json' };
import evolution from '../src/data/evolution.json' with { type: 'json' };
import fishing from '../src/data/fishing.json' with { type: 'json' };
import contests from '../src/data/contests.json' with { type: 'json' };
import festivals from '../src/data/festivals.json' with { type: 'json' };
import away from '../src/data/away.json' with { type: 'json' };
import minigames from '../src/data/minigames.json' with { type: 'json' };
import furniture from '../src/data/furniture.json' with { type: 'json' };
import assets from '../src/data/assets.json' with { type: 'json' };
import rooms from '../src/data/rooms.json' with { type: 'json' };
import { resolveCreatures } from '../src/data/resolve.js';
import { GameStateStore, MIGRATIONS } from '../src/core/GameState.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';
import { SAVE_VERSION } from '../src/config/constants.js';
import { fishAt, biteAt, fishPoints, reel, realFish, castDepth } from '../src/systems/FishingSystem.js';
import { rivalsFor, grade, skillScore, petBonus, standings, cupBlocked, createContests, placeCoins, cupOrder } from '../src/systems/ContestSystem.js';
import { festivalOn, nextFestival, createFestival, openFestival, findsToday, playTokens, yearlyPrize } from '../src/systems/FestivalSystem.js';
import { planAway, awayRandom, awakeStretches } from '../src/systems/AwaySystem.js';
import { levelDef, bestAt, recordGame, raceTrack, racePlace, starsFor } from '../src/systems/MiniGameSystem.js';
import { createRelationship, markInteraction, graceReady } from '../src/systems/PersonalitySystem.js';
import { activityOnOffer } from '../src/systems/RoomActivities.js';
import { seededRandom } from '../src/systems/FamilySystem.js';

// Competitions, festivals, new games, the time away, the kinder streak and the death setting (ADR-52).
const names = ['personalities', 'needs', 'eggs', 'furniture', 'food', 'items', 'evolution', 'preferences', 'shop', 'progression', 'minigames', 'rooms',
  'surfaces', 'garden', 'recipes', 'tricks', 'family', 'behaviors', 'bond', 'memories', 'quests', 'weather', 'routines', 'activities', 'looks', 'fishing', 'contests', 'festivals', 'away'];
const Data = { creatures: resolveCreatures(rawCreatures, animationSets, evolution) };
for (const n of names) Data[n] = JSON.parse(readFileSync(new URL(`../src/data/${n}.json`, import.meta.url)));

class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const HOUR = 3_600_000, DAY = 24 * HOUR;
const T0 = new Date(2026, 11, 22, 9).getTime(); // in the Winter Festival
const make = (storage = new FakeStorage(), version = SAVE_VERSION) => new GameStateStore().init({
  saveSystem: new SaveSystem({ key: 'g', version, storage, migrations: MIGRATIONS }), content: Data,
});
const start = (gs = make(), now = T0) => {
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'playful', roomId: 'bedroom', spawn: [250, 222], now });
  return gs;
};
const thing = (id) => Data.items.items[id] ?? Data.food.foods?.[id] ?? Data.food[id] ?? Data.furniture[id];

// ------------------------------------------------------------------ data
test('event data: every prize, game, room, picture and bonus is real', () => {
  const gs = start();
  const real = (where, reward) => { for (const id of Object.keys(reward?.items ?? {})) assert.ok(gs.itemDef(id) && thing(id), `${where}: ${id}`); };
  const sources = ['core/GameState.js', 'core/ActivityState.js', 'systems/BehaviorSystem.js', 'systems/ActivityBehaviors.js', 'systems/HomeActivities.js', 'systems/LivingBehaviors.js']
    .map((f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')).join('\n');
  const all = Object.entries(festivals.festivals);
  assert.deepEqual(all.map(([id]) => id), assets.frameNames.festival, 'the pictures are in this order');
  for (const [id, f] of all) {
    assert.ok(minigames.games[f.game]?.place === 'festival', `${id}: ${f.game}`);
    for (const r of f.rooms) assert.ok(rooms[r], `${id}: room ${r}`);
    f.prizes.forEach((p, i) => { real(id, p); if (i) assert.ok(p.at > f.prizes[i - 1].at, `${id}: prizes climb`); });
    for (const b of f.bonus.on) {
      const done = b === 'costume' || Object.values(furniture).some((d) => d.actions?.[b]?.duration) || new RegExp(`(applyActivity|activity:|festivalBonus)\\(? ?'${b}'`).test(sources);
      assert.ok(done, `${id}: nothing gives the bonus for ${b}`);
    }
  }
  for (const [id, c] of Object.entries(contests.contests)) for (const cup of cupOrder(contests)) {
    real(`${id} ${cup}`, c.first[cup]);
    assert.ok((c.course ?? c.routine)[cup], `${id}: ${cup}`);
  }
  assert.ok(furniture[contests.shelf].showcase === 'cups');
  for (let i = 0; i < 16; i++) assert.ok(furniture.cup_shelf.frames[`c${i}`] !== undefined, `cup shelf c${i}`);
  for (const id of Object.keys(contests.rivals)) assert.ok(Data.creatures[contests.rivals[id].creature]);
  assert.deepEqual(Object.keys(fishing.fish), assets.frameNames.fish);
  for (const t of away.toys) assert.ok(furniture[t], t);
  for (const [id, g] of Object.entries(minigames.games)) if (g.machine) assert.ok(furniture[g.machine]?.actions && Object.values(furniture[g.machine].actions).some((a) => a.game === id), `${id} is played at ${g.machine}`);
});

// ------------------------------------------------------------------ difficulty
test('levels: easier or harder pace and goals, a best score for each', () => {
  const def = minigames.games.berry_catch;
  const easy = levelDef(minigames, def, 'easy'), normal = levelDef(minigames, def), hard = levelDef(minigames, def, 'hard');
  assert.ok(easy.pace < normal.pace && normal.pace < hard.pace);
  assert.equal(normal.pace, 1);
  assert.deepEqual(normal.stars, def.stars, 'normal plays as before');
  for (const l of [easy, normal, hard]) assert.equal(starsFor(l, l.stars[2]), 3);
  const player = { minigames: {} };
  recordGame(player, 'berry_catch', 20, '2026-12-22');
  recordGame(player, 'berry_catch', 9, '2026-12-22', 'hard');
  assert.equal(bestAt(player.minigames.berry_catch), 20);
  assert.equal(bestAt(player.minigames.berry_catch, 'hard'), 9);
  assert.equal(bestAt(player.minigames.berry_catch, 'easy'), 0);
  assert.equal(player.minigames.berry_catch.level, 'hard', 'offered again the next time');
  for (const g of Object.values(minigames.games)) if (g.levels?.hard?.pairs) assert.equal((g.levels.hard.pairs * 2) % 4, 0, 'full rows');
});

test('levels: hard pays more than easy for the same stars', () => {
  const coins = (level) => {
    const gs = start();
    const stars = levelDef(minigames, minigames.games.berry_catch, level).stars;
    return gs.finishMiniGame('berry_catch', stars[2], T0, () => 0.99, { level }).coins;
  };
  assert.ok(coins('easy') < coins('normal') && coins('normal') < coins('hard'));
});

// ------------------------------------------------------------------ fishing
test('fish: season, weather, time and depth decide who bites', () => {
  const ids = (depth, when) => fishAt(fishing, depth, when).map(([id]) => id);
  assert.ok(ids(1, { season: 'winter', weather: 'clear', phase: 'day' }).includes('frost_carp'));
  assert.ok(!ids(1, { season: 'summer', weather: 'clear', phase: 'day' }).includes('frost_carp'));
  assert.ok(ids(0, { season: 'summer', weather: 'rain', phase: 'day' }).includes('rain_eel'));
  assert.ok(ids(2, { season: 'summer', weather: 'clear', phase: 'night' }).includes('lantern_fish'));
  assert.ok(!ids(0, {}).includes('catfish'));
  assert.deepEqual([castDepth(0.1), castDepth(0.5), castDepth(1)], [0, 1, 2]);
  const random = seededRandom('fish');
  for (let i = 0; i < 400; i++) {
    const b = biteAt(fishing, i % 3, { season: 'winter', weather: 'snow', phase: 'day' }, random);
    assert.ok(b.size >= b.def.size[0] && b.size <= b.def.size[1]);
    assert.ok(fishPoints(b.def, b.size) >= b.def.points);
  }
  assert.equal(realFish(fishing).length, 12);
});

test('reeling: winding when it rests lands every fish, holding on snaps the line for a strong one', () => {
  const play = (fight, clever) => {
    const line = { distance: 0.6, tension: 0 };
    for (let t = 0; t < 60_000; t += 16) {
      const pulling = t % 2200 > 1300;
      const res = reel(line, { holding: clever ? !pulling && line.tension < 0.85 : true, pulling, fight, dt: 16 });
      if (res) return res;
    }
    return 'never';
  };
  for (const f of Object.values(fishing.fish)) assert.equal(play(f.fight, true), 'landed', f.label);
  assert.equal(play(0.95, false), 'snapped');
});

test('the fish book: first catch, records, coins once, and the boot does not count', () => {
  const gs = start();
  const coins = gs.coins;
  const a = gs.catchFish('minnow', 5, T0);
  assert.ok(a.isNew && a.coins > 0);
  const b = gs.catchFish('minnow', 8, T0);
  assert.ok(!b.isNew && b.record && b.coins === 0);
  assert.ok(gs.coins >= coins + a.coins);
  gs.catchFish('old_boot', 28, T0);
  assert.deepEqual(Object.keys(gs.fishBook), ['minnow']);
  assert.deepEqual(gs.fishBook.minnow, { n: 2, best: 8 });
  assert.equal(gs.player.stats.fishSpecies, 1);
  assert.ok(gs.hasMemory('first_fishing'));
});

test('the race track always has a way through', () => {
  const track = raceTrack({ length: 6000 }, seededRandom('track'));
  assert.ok(track.length > 30);
  for (const at of new Set(track.map((o) => o.at))) {
    const blocked = new Set(track.filter((o) => o.at === at && o.kind !== 'boost').map((o) => o.lane));
    assert.ok(blocked.size <= 2);
  }
  assert.equal(racePlace(10, [5, 12, 3]), 2);
  assert.equal(racePlace(10, [10, 3]), 1);
});

// ------------------------------------------------------------------ contests
test('contests: the rivals are known before the start, and timing alone can win every cup', () => {
  for (const id of Object.keys(contests.contests)) for (const cup of cupOrder(contests)) {
    const r = rivalsFor(contests, id, cup, '2026-12-22');
    assert.deepEqual(r, rivalsFor(contests, id, cup, '2026-12-22'), 'the same all day');
    assert.equal(new Set(r.map((x) => x.name)).size, 3);
    assert.ok(r.every((x) => x.score > 0 && x.score <= 85));
    for (let d = 1; d <= 28; d++) assert.ok(skillScore(contests, [1, 1, 1]) > rivalsFor(contests, id, cup, `2026-11-${d}`)[0].score, 'perfect timing beats them on any day');
  }
  const def = contests.contests.agility;
  assert.equal(grade(def, 10).grade, 'perfect');
  assert.equal(grade(def, -120).grade, 'good');
  assert.equal(grade(def, 900).worth, 0);
  assert.equal(skillScore(contests, [1, 1]), 90);
  assert.equal(skillScore(contests, []), 0);
  assert.equal(petBonus(contests, 'tricks', { tricks: 7, needs: { happiness: 100, affection: 100 } }), 10);
  assert.ok(petBonus(contests, 'agility', {}) < 5);
  assert.equal(standings([{ name: 'A', score: 50 }], { name: 'Me', score: 50 }).place, 1, 'level: the player goes first');
});

test('contests: cups open one after the other, tricks are needed, places pay less after a few a day', () => {
  const rec = createContests();
  assert.equal(cupBlocked(contests, rec, 'agility', 'bronze'), null);
  assert.equal(cupBlocked(contests, rec, 'agility', 'silver'), 'locked');
  assert.equal(cupBlocked(contests, rec, 'tricks', 'bronze', { tricks: 0 }), 'tricks');
  rec.cups.agility = { bronze: 1 };
  assert.equal(cupBlocked(contests, rec, 'agility', 'silver'), null);
  assert.equal(placeCoins(contests, 'gold', 1, 0), 40);
  assert.equal(placeCoins(contests, 'gold', 1, 4), 16);
  assert.equal(placeCoins(contests, 'gold', 4, 0), 0);
});

test('GameState: a cup is won once, with its prize; the shelf comes with the first; it survives a reload', () => {
  const storage = new FakeStorage();
  const gs = start(make(storage));
  const perfect = Array(12).fill(1);
  const r = gs.finishContest('agility', 'bronze', perfect, T0);
  assert.equal(r.place, 1);
  assert.ok(r.newCup && r.items.includes('cup_shelf') && r.coins >= 40);
  assert.equal(gs.itemCount('cup_shelf'), 1);
  assert.equal(gs.cupFrame, 4);
  gs.save(T0);
  const again = make(storage);
  assert.ok(again.load(T0 + 1000).ok);
  const r2 = again.finishContest('agility', 'bronze', perfect, T0 + 2000);
  assert.ok(!r2.newCup && r2.items.length === 0 && r2.coins === 18);
  assert.equal(again.itemCount('cup_shelf'), 1);
  assert.equal(again.cups, 1);
  const lost = again.finishContest('agility', 'silver', Array(15).fill(0), T0 + 3000);
  assert.equal(lost.place, 4);
  assert.equal(lost.score, 0, 'nothing for nothing');
  assert.equal(lost.coins, 0);
  assert.equal(again.contestList()[0].cups[1].blocked, null);
});

// ------------------------------------------------------------------ festivals
test('festivals: five a year, about two weeks, the winter one over New Year', () => {
  const on = (...d) => festivalOn(festivals, new Date(...d).getTime());
  const w = on(2026, 11, 22, 12);
  assert.equal(w.id, 'winter');
  assert.equal(w.year, 2026);
  assert.equal(on(2027, 0, 2, 23).id, 'winter');
  assert.equal(on(2027, 0, 2, 23).year, 2026, 'still the same one');
  assert.equal(on(2027, 0, 2, 12).daysLeft, 1);
  assert.equal(on(2027, 0, 3, 0, 1), null);
  assert.equal(on(2026, 11, 17, 23), null);
  const days = {};
  for (let d = 0; d < 365; d++) { const f = on(2027, 0, 1 + d, 12); if (f) days[f.id] = (days[f.id] ?? 0) + 1; }
  assert.deepEqual(Object.keys(days).sort(), ['birthday', 'halloween', 'spring', 'summer', 'winter']);
  for (const n of Object.values(days)) assert.ok(n >= 14 && n <= 16, String(n));
  assert.deepEqual([nextFestival(festivals, new Date(2027, 0, 5).getTime()).id, nextFestival(festivals, w.def && T0).id], ['spring', 'spring']);
  assert.equal(nextFestival(festivals, new Date(2026, 10, 20).getTime()).days, 28);
});

test('festivals: tokens stay for next year, the present comes every year, things to find every day', () => {
  const rec = openFestival(createFestival(), { year: 2026 }, T0);
  rec.tokens = 12; rec.earned = 12; rec.yearly = 2026; rec.found.push(1);
  assert.equal(yearlyPrize(festivals, rec).ready, false);
  openFestival(rec, { year: 2026 }, T0 + DAY);
  assert.deepEqual([rec.found, rec.earned], [[], 12]);
  openFestival(rec, { year: 2027 }, T0 + 365 * DAY);
  assert.deepEqual([rec.tokens, rec.earned], [12, 0]);
  rec.earned = 10;
  assert.ok(yearlyPrize(festivals, rec).ready, 'again in the new year');
  const a = findsToday(festivals, 'winter', '2026-12-22', 1);
  assert.equal(a.length, festivals.finds.perDay);
  assert.deepEqual(a, findsToday(festivals, 'winter', '2026-12-22', 1));
  assert.notDeepEqual(a, findsToday(festivals, 'winter', '2026-12-23', 1));
  for (const f of a) assert.ok(f.u >= 0 && f.u < 1 && f.v >= 0 && f.v < 1 && rooms[f.room]);
  assert.equal(playTokens(festivals, 3, 0), 7);
  assert.equal(playTokens(festivals, 3, 3), 1);
});

test('GameState: finds, games and bonuses earn tokens; a prize is won once, also after a reload', () => {
  const storage = new FakeStorage();
  const gs = start(make(storage));
  assert.equal(gs.festivalNow(T0).id, 'winter');
  assert.ok(gs.greetFestival(T0));
  assert.equal(gs.greetFestival(T0), null, 'announced once');
  for (let i = 0; i < 5; i++) assert.equal(gs.takeFestivalFind(i, T0).tokens, 1);
  assert.equal(gs.takeFestivalFind(0, T0), null, 'gone');
  assert.equal(gs.takeFestivalFind(9, T0), null);
  assert.equal(gs.festivalBonus('snowman', T0), 1);
  assert.equal(gs.festivalBonus('dance', T0), 0);
  for (let i = 0; i < 5; i++) gs.festivalBonus('fire', T0);
  assert.equal(gs.festivalNow(T0).rec.bonus, 3);
  const played = gs.finishMiniGame('fest_winter', 9999, T0, () => 0.99);
  assert.equal(played.tokens.n, 7);
  assert.equal(gs.finishMiniGame('berry_catch', 5, T0).tokens, null);
  const board = gs.festivalBoard(T0);
  assert.equal(board.rec.tokens, 15);
  assert.equal(board.ready, 2);
  const coins = gs.coins;
  assert.ok(gs.claimFestival(0, T0));
  assert.ok(gs.claimFestival('yearly', T0));
  assert.equal(gs.coins, coins + 30 + 40);
  assert.equal(gs.claimFestival(1, T0), null, 'not enough yet');
  gs.save(T0);
  const again = make(storage);
  again.load(T0 + 1000);
  assert.equal(again.claimFestival(0, T0 + 1000), null);
  assert.equal(again.claimFestival('yearly', T0 + 1000), null);
  assert.equal(again.festivalNow(T0 + 1000).rec.found.length, 5);
});

test('Halloween: a sweet found in a costume counts double', () => {
  const t = new Date(2026, 9, 25, 12).getTime();
  const gs = start(make(), t);
  assert.equal(gs.takeFestivalFind(0, t).tokens, 1);
  gs.addItem('wizard_hat', 1);
  gs.pet.outfit = { ...gs.pet.outfit, head: 'wizard_hat' };
  assert.equal(gs.takeFestivalFind(1, t).tokens, 2);
});

test('no festival: nothing to find, no stall, and the activity is not offered', () => {
  const t = new Date(2026, 5, 15, 12).getTime();
  const gs = start(make(), t);
  assert.equal(gs.festivalNow(t), null);
  assert.deepEqual(gs.festivalFinds('garden', t), []);
  assert.equal(gs.festivalBoard(t), null);
  assert.equal(gs.festivalPlayed('fest_summer', 3, t), null);
  const a = rooms.garden.activities.find((x) => x.festival);
  assert.equal(activityOnOffer(a, { weather: 'clear', phase: 'day' }), false);
  assert.equal(activityOnOffer(a, { weather: 'clear', phase: 'day', festival: true }), true);
});

// ------------------------------------------------------------------ the time away
test('away plan: only what is possible, only when awake, never at night, not too much', () => {
  assert.deepEqual(awakeStretches([[100, 200], [400, 500]], 600), [[0, 100], [200, 400], [500, 600]]);
  for (let i = 0; i < 40; i++) {
    const naps = [[7200, 14_400]];
    const ev = planAway(away, { seconds: 48 * 3600, naps, can: { play: ['a'], friend: [], garden: true, window: true, flop: true, bird: true, puzzle: false }, personality: 'lazy', random: awayRandom(`p${i}`), quiet: (s) => (s / 3600) % 24 > 13, birdUntil: 0 });
    assert.ok(ev.length <= away.maxEvents);
    assert.ok(ev.filter((e) => e.kind === 'garden').length <= 1);
    for (const e of ev) {
      assert.ok(!['friend', 'puzzle', 'bird'].includes(e.kind), e.kind);
      assert.ok(!(e.at > 7200 && e.at < 14_400), 'asleep');
      assert.ok((e.at / 3600) % 24 <= 13.01, 'night');
    }
  }
});

test('GameState: the away report tells what really happened, and it is in the save', () => {
  let gardenTrips = 0;
  for (let i = 0; i < 25; i++) {
    const storage = new FakeStorage();
    const gs = start(make(storage));
    gs.pet.uid = `pet_away_${i}`;
    gs.startDay(T0); // (today's coins are already here)
    gs.save(T0);
    const back = make(storage);
    const coins = gs.coins;
    const bag = structuredClone(gs.inventory);
    back.load(T0 + 7 * HOUR);
    const report = back.lastOfflineReport.life;
    assert.ok(report && report.lines.length, 'something to tell');
    assert.ok(report.lines.length <= away.maxLines);
    assert.deepEqual(back.awayReports[0], report);
    for (const l of report.lines) assert.ok(l.at >= T0 && l.at <= T0 + 7 * HOUR && /[.!]$/.test(l.text), l.text);
    const found = report.lines.map((l) => /found (\d+) coins/.exec(l.text)).find(Boolean);
    if (found) { gardenTrips += 1; assert.equal(back.coins, coins + Number(found[1])); }
    const brought = report.lines.some((l) => /brought back/.test(l.text));
    if (brought) assert.notDeepEqual(back.inventory, bag);
    if (!found) assert.equal(back.coins, coins, 'no coins without telling');
    for (const v of Object.values(back.pet.needs)) assert.ok(v >= 0 && v <= 100);
  }
  assert.ok(gardenTrips > 0);
});

test('a short break has no report', () => {
  const storage = new FakeStorage();
  const gs = start(make(storage));
  gs.save(T0);
  const back = make(storage);
  back.load(T0 + 20 * 60_000);
  assert.equal(back.lastOfflineReport?.life ?? null, null);
  assert.equal(back.awayReports.length, 0);
});

// ------------------------------------------------------------------ the kinder streak
test('streak: one missed day is forgiven, a second soon after is not', () => {
  const R = evolution.relationship;
  const rel = createRelationship();
  for (let d = 0; d < 4; d++) markInteraction(rel, R, T0 + d * DAY);
  assert.ok(graceReady(rel, R));
  assert.deepEqual(markInteraction(rel, R, T0 + 5 * DAY), { streak: 5, milestone: R.streakMilestones?.includes(5) ?? false, grace: true });
  assert.equal(graceReady(rel, R), false);
  markInteraction(rel, R, T0 + 7 * DAY);
  assert.equal(rel.streak, 1, 'too soon after the last one');
  assert.equal(rel.best, 5);
  for (let d = 8; d < 8 + R.graceAfter; d++) markInteraction(rel, R, T0 + d * DAY);
  assert.ok(graceReady(rel, R));
  markInteraction(rel, R, T0 + (8 + R.graceAfter + 2) * DAY);
  assert.equal(rel.streak, 1, 'two days in a row are too many');
});

// ------------------------------------------------------------------ pet death as a setting
test('pets can die by default; switched off, an ill pet waits for care', () => {
  for (const on of [true, false]) {
    const storage = new FakeStorage();
    const gs = start(make(storage));
    if (!on) gs.setSetting('petDeath', false);
    gs.pet.condition.sick = { type: Object.keys(Data.needs.sickness.types)[0], since: T0 };
    gs.save(T0);
    const back = make(storage);
    back.load(T0 + 30 * DAY);
    assert.equal(!!back.pet, !on, on ? 'as it always was' : 'still here');
    if (on) continue;
    assert.equal(back.illness(T0 + 30 * DAY).level, 'critical');
    assert.equal(back.illness(T0 + 30 * DAY).safe, true);
    back.setSetting('petDeath', true);
    assert.notEqual(back.illness(Date.now()).level, 'dead', 'switching it on again starts a fresh clock');
  }
});

// ------------------------------------------------------------------ old saves
test('an old save (version 14) keeps everything and starts with empty records', () => {
  const storage = new FakeStorage();
  const old = start(make(storage, 14));
  for (const k of ['contests', 'festivals', 'away']) delete old.data.player[k];
  delete old.data.settings.petDeath;
  old.data.player.minigames.berry_catch = { best: 44, plays: 3 };
  old.save(T0);
  const gs = make(storage);
  assert.equal(gs.load(T0 + 1000).ok, true);
  assert.equal(SAVE_VERSION, 15);
  assert.deepEqual(gs.player.contests, createContests());
  assert.deepEqual(gs.player.away, []);
  assert.equal(gs.settings.petDeath, true, 'nothing changes unless the player says so');
  assert.equal(bestAt(gs.player.minigames.berry_catch), 44);
  assert.equal(gs.pet.name, 'Pip');
  assert.equal(gs.cupFrame, 0);
});
