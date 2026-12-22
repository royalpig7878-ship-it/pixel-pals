import { gameState } from '../core/GameState.js';
import { CancelToken, wait, randRange, pick, weightedPick } from '../core/Cancel.js';
import { ANIM_STATES } from '../systems/AnimationStateMachine.js';
import { orBaby } from '../systems/CreatureSheets.js';
import { view } from '../config/view.js';
import { Pet } from './Pet.js';

const BESIDE = 27; // how far apart two pets stand when they meet

/** Is this spot behind the buttons at the bottom of the screen? Nobody would see a pet there. */
const hidden = ({ x, y }) => !view.tall && y > 232 && (x < 212 || x > 345);

/** A random free spot in the room where the pet can be seen. */
export function openSpot(rooms, options, isBad = () => false) {
  let p = rooms.randomWalkablePoint(options);
  for (let i = 0; i < 12 && (hidden(p) || isBad(p)); i++) p = rooms.randomWalkablePoint(options);
  return p;
}

/**
 * One of the OTHER pets of the home, while it is in the room on screen (ADR-40). It looks like any
 * pet (it owns a Pet view) but has a small life of its own: it strolls, sits, naps and goes to see
 * its friends. It never uses the furniture, so it is never in the way of the pet the player is with.
 */
export class Companion {
  /** others(): views this pet can visit, [{ view, uid, free }] (uid null = the player's pet). */
  constructor(scene, { record, rooms, x, y, getPhase, others }) {
    this.scene = scene;
    this.record = record;
    this.rooms = rooms;
    this.getPhase = getPhase;
    this.others = others;
    this.roomId = record.position.room;
    const creature = gameState.creatureOf(record);
    this.personality = gameState.content.personalities[record.personality.primary];
    this.view = new Pet(scene, { creature, spriteDef: this.sheet, speed: this.speed, x, y, facing: record.position.facing ?? 1, record });
    this.view.sprite.setData('kind', 'friend').setData('uid', record.uid);
    this.view.setOutfit(record.outfit);
    this.view.setPetLook(record.look);
    this.view.setCareState({ sick: !!record.condition?.sick });
    this.running = true;
    this.next = null;
    this.napping = false;
    this.loop();
  }

  get uid() { return this.record.uid; }
  get sheet() { return orBaby(this.scene, gameState.spriteOf(this.record), gameState.creatureOf(this.record)); }
  get speed() {
    const stage = gameState.evo?.stages[this.record.stage];
    return gameState.creatureOf(this.record).baseStats.walkSpeed * this.personality.walkSpeedMultiplier * (stage?.walkSpeed ?? 1) * 0.9;
  }

  async loop() {
    while (this.running) {
      const t = (this.token = new CancelToken());
      const job = this.next;
      this.next = null;
      try {
        await (job ? job(t) : this[this.choose()](t));
      } catch (err) {
        console.error('[Companion]', err);
      }
      t.cancel();
      if (this.running && !this.next) await wait(this.scene, 80);
    }
  }

  command(fn) {
    this.next = fn;
    this.token?.cancel();
  }

  choose() {
    if (hidden(this.view)) return (this.last = 'wander');
    const night = this.getPhase() === 'night';
    const w = { rest: 4, wander: 3, nap: night ? 7 : 0.8, meet: night ? 0.4 : 2.5, romp: night ? 0 : 0.8 };
    const b = this.personality.behaviorWeights;
    w.nap *= b.nap ?? 1;
    w.romp *= (b.play ?? 2) / 2.5;
    w.meet *= (b.cuddle ?? 1) * 0.5 + 0.6;
    if (this.last) w[this.last] *= 0.4;
    return (this.last = weightedPick(w) ?? 'rest');
  }

  goTo(point, t) {
    return this.view.walkTo(this.rooms.findPath(this.view, point), t);
  }

  // ------------------------------------------------------------------ what it does all day
  async rest(t) {
    const habit = weightedPick(this.personality.idleHabits ?? { idle: 1 }) ?? 'idle';
    if (ANIM_STATES[habit]?.loop) this.view.play(habit);
    else await this.view.playOnce(habit, t);
    if (!t.cancelled) await wait(this.scene, randRange(2500, 6500), t);
    this.view.play('idle');
  }

  wander(t) {
    return this.goTo(openSpot(this.rooms, { near: this.view, radius: 150 }), t);
  }

  /** A nap, on a rug if there is one. */
  async nap(t) {
    const rug = pick(this.rooms.furniture.filter((f) => f.def.category === 'rug'));
    const spot = rug && Math.random() < 0.7 ? this.rooms.clampToWalkable(rug.x + randRange(-34, 34), rug.y - randRange(4, 14)) : null;
    const taken = spot && this.others(this).some(({ view: v }) => Math.abs(v.x - spot.x) < 26 && Math.abs(v.y - spot.y) < 12);
    if (spot && !taken && !(await this.goTo(spot, t))) return;
    this.napping = true;
    this.view.play('sleep');
    const end = this.scene.time.now + randRange(14_000, 34_000);
    while (!t.cancelled && this.scene.time.now < end) {
      this.view.burst('zed', 1, { spread: 4, rise: 14 });
      await wait(this.scene, 2600, t);
    }
    this.napping = false;
    if (this.view.destroyed) return;
    this.view.play('idle');
    if (!t.cancelled) await this.view.playOnce('stretch', t);
  }

  /** Go and see a friend: the player's pet, or another one in the room. */
  async meet(t) {
    const friend = pick(this.others(this).filter((o) => o.free));
    if (!friend) return this.wander(t);
    const side = this.view.x < friend.view.x ? -1 : 1;
    const at = (s) => this.rooms.clampToWalkable(friend.view.x + s * BESIDE, friend.view.y + 1);
    const spot = Math.abs(at(side).x - friend.view.x) >= 16 ? at(side) : at(-side);
    if (!(await this.goTo(spot, t))) return;
    if (friend.view.destroyed || Math.hypot(friend.view.x - this.view.x, friend.view.y - this.view.y) > 48) return; // it walked off
    this.view.faceTowards(friend.view.x);
    if (!friend.view.isMoving) friend.view.faceTowards(this.view.x);
    this.view.showEmote('heart', 1300);
    await this.view.playOnce('happy', t);
    if (t.cancelled || friend.view.destroyed) return;
    if (!friend.uid) gameState.friendsMeet(this.uid);
    friend.view.showEmote('heart', 1300);
    this.view.burst('heart', 2, { spread: 8 });
    this.view.play('sit');
    await wait(this.scene, randRange(1800, 4000), t);
    this.view.play('idle');
  }

  /** A quick run through the room. */
  async romp(t) {
    const off = t.onCancel(() => this.view.setSpeedBoost());
    this.view.setSpeedBoost(1.7);
    for (let i = 0; i < 3 && !t.cancelled; i++) await this.goTo(openSpot(this.rooms, { near: this.view, radius: 170 }), t);
    off();
    this.view.setSpeedBoost();
    if (!t.cancelled) await this.view.playOnce('pounce', t);
  }

  // ------------------------------------------------------------------ the player, and doors
  /** Tapped: it looks up, is happy, and stays put for a while so the player can choose it. */
  hello(ms = 5000) {
    const isNew = gameState.sayHello(this.uid);
    const shy = this.record.personality?.primary === 'shy';
    this.command(async (t) => {
      if (shy && isNew) {
        // a shy pet needs a moment: a startled step back, a peek, then a hello (ADR-46)
        this.view.showEmote('exclaim', 700);
        this.view.face(-this.view.facing);
        await wait(this.scene, 700, t);
        if (t.cancelled) return;
        await this.view.playOnce('look', t);
        this.view.face(-this.view.facing);
      }
      this.view.play('idle');
      this.view.speak('happy');
      this.view.showEmote('heart', 1400);
      if (isNew) this.view.burst('heart', 3);
      await this.view.playOnce('happy', t);
      if (!t.cancelled) this.view.play('sit');
      await wait(this.scene, ms, t);
      this.view.play('idle');
    });
  }

  /** Hurry to a spot next to the player's pet for a photo. Resolves when it stands there. */
  pose(point) {
    return new Promise((resolve) => {
      this.command(async (t) => {
        this.view.setSpeedBoost(2);
        const ok = await this.goTo(point, t);
        this.view.setSpeedBoost();
        resolve();
        if (!ok) return;
        this.view.play(pick(['sit', 'idle']));
        await wait(this.scene, 1600, t);
        this.view.play('idle');
      });
    });
  }

  /** Walk to a door and out of the room. Resolves when it is gone. */
  leave(door) {
    return new Promise((resolve) => {
      this.command(async (t) => {
        const ok = door && (await this.goTo(door.approachPoint(), t));
        if (ok) {
          door.setState('open');
          this.view.play('walk');
          await this.fade(0, { x: door.x, y: door.y + 6 });
          if (this.scene.sys.isActive() && door.sprite?.active) door.setState('closed');
        }
        this.destroy();
        resolve();
      });
    });
  }

  /** Step into the room through a door. */
  enter(door) {
    const to = this.rooms.clampToWalkable(door.approachPoint().x, door.approachPoint().y + 4);
    this.view.setPosition(door.x, door.y + 6);
    this.view.setAlpha(0);
    this.command(async () => {
      door.setState('open');
      this.view.play('walk');
      await this.fade(1, to);
      if (this.view.destroyed) return;
      this.view.play('idle');
      if (door.sprite?.active) door.setState('closed');
    });
  }

  fade(alpha, { x, y }) {
    const v = this.view;
    return new Promise((resolve) => {
      const state = { alpha: v.alpha, x: v.x, y: v.y };
      this.scene.tweens.add({
        targets: state, alpha, x, y, duration: 420,
        onUpdate: () => { if (!v.destroyed) v.setAlpha(state.alpha).setPosition(state.x, state.y); },
        onComplete: resolve,
      });
    });
  }

  /** It grew up: swap to the new sheet. */
  refreshLook() {
    this.view.setLook(this.sheet, this.speed);
  }

  update(delta) {
    this.view.update(delta);
  }

  destroy() {
    if (!this.running) return;
    this.running = false;
    this.next = null;
    this.token?.cancel();
    if (this.view.alpha === 1 && this.record.position.room === this.roomId) Object.assign(this.record.position, { x: Math.round(this.view.x), y: Math.round(this.view.y), facing: this.view.facing });
    this.view.destroy();
  }
}
