import Phaser from 'phaser';
import { DEPTH, EVENTS } from '../config/constants.js';
import { gameState } from '../core/GameState.js';
import { frameIndex } from '../data/index.js';
import { sfx } from '../systems/sfx.js';
import { animKey } from '../systems/AnimationSystem.js';
import { heldAt, flickSpeed, flick, lob, stepBall, scrubAmount } from '../systems/HandTools.js';

const DRAG = 5; // pixels a finger may wobble and still be tapping
const MOP_LIFT = 26; // game pixels between a finger and the mop head it moves
const HELD_SIZE = 2; // a toy in the hand is close to the player
const STREAK = 9; // pixels of mopping between two wet spots

/**
 * The player's own hand in the room (ADR-53): a toy to throw, a mop to clean with. What the pet does
 * meanwhile is systems/HandBehaviors.js. Mixed into HomeScene.
 */
export const HomeHandViews = {
  resetHands() {
    this.toss = null; // { toy, where: 'hand' | 'air' | 'floor' | 'pet', ball, spot, press, trail, aim }
    this.mop = null; // { img, x, y, from, count, rubbed, shine, movedAt }
  },

  /** Something is in the player's hand: taps and arrow keys are for that. */
  get holding() { return !!(this.wand || this.toss || this.mop); },

  handHooks() {
    return {
      startToss: (toy) => this.startToss(toy),
      stopToss: () => this.endToss(),
      toss: () => this.toss && { where: this.toss.where, held: !!this.toss.press, spot: this.toss.spot, ...this.toss.ball },
      petTakes: () => this.petTakes(),
      tossBack: () => this.tossBack(),
      startMop: (opts) => this.startMop(opts),
      stopMop: () => this.endMop(),
      mopHere: () => this.mopHere(),
      mop: () => this.mop && { x: this.mop.x, y: this.mop.y, idle: this.time.now - this.mop.movedAt, shiny: this.mop.shine >= gameState.content.activities.mop.shineAfter },
    };
  },

  /** "Put away", Esc, or the space bar: whatever it is, out of the hand. */
  putAway() {
    if (this.wand) return this.endWand();
    if (this.toss) return this.endToss();
    if (this.mop) return this.endMop();
    return false;
  },

  /** The space bar or E. Returns true when it was used. */
  handAction() {
    if (!this.toss) return this.putAway();
    if (this.toss.where === 'hand') {
      const { aim, ball } = this.toss;
      this.throwAt(aim ?? { x: ball.x + (ball.x < 240 ? 90 : -90), y: this.rooms.walkable.y1 + 34 });
    }
    return true;
  },

  handDown(pointer) {
    if (this.wand) this.pointWand(pointer);
    else if (this.toss) this.pressToss(pointer);
    else if (this.mop) this.pointMop(pointer);
  },

  handMove(pointer) {
    if (this.wand) this.pointWand(pointer);
    else if (this.toss) this.dragToss(pointer);
    else if (this.mop && (!pointer.wasTouch || pointer.isDown)) this.pointMop(pointer);
  },

  handKeys(vx, vy, delta) {
    if (this.wand && (vx || vy)) this.moveWand(this.wand.x + vx * delta * 0.14, this.wand.y + vy * delta * 0.1);
    else if (this.toss && (vx || vy)) this.aimToss(vx, vy, delta);
    else if (this.mop && (vx || vy)) {
      this.mop.keys = true;
      this.moveMop(this.mop.x + vx * delta * 0.17, this.mop.y + vy * delta * 0.12);
    }
  },

  updateHands(delta) {
    if (this.toss) this.updateToss(delta);
    if (this.mop) this.updateMop(delta);
  },

  // ------------------------------------------------------------------ throwing a toy
  /** A press on a loose toy picks it up at once. Returns false when the pet can't play now. */
  grabToy(toy, pointer) {
    if (this.holding || !this.behavior.canThrow(toy)) return false;
    if (gameState.pet.sleeping) return false; // (that tap wakes it)
    this.startToss(toy);
    this.pressToss(pointer, true);
    this.behavior.throwCommand(toy);
    return true;
  },

  startToss(toy) {
    if (this.toss) return this.toss.toy === toy;
    if (!toy.sprite?.scene || this.wand || this.mop) return false;
    toy.stopRoll();
    this.setHover(null);
    const shadow = this.add.ellipse(toy.x, toy.y, 10, 4, 0x1a1423, 0.28).setDepth(DEPTH.FLOOR_DECAL + 2);
    this.toss = { toy, shadow, where: 'hand', ball: { x: toy.x, y: toy.y, z: 0 }, size: 1, spot: this.handSpot(), press: null, trail: [], aim: null, throws: 0 };
    sfx('pop', { volume: 0.6 });
    gameState.events.emit(EVENTS.WAND_MODE, 'throw');
    return true;
  },

  /** Where a toy waits for the next throw: at the bottom of the picture, in the middle. */
  handSpot() {
    return { x: Math.round(this.roomView.middle), y: this.rooms.walkable.y2 - 2 };
  },

  endToss() {
    const s = this.toss;
    if (!s) return false;
    this.toss = null;
    s.shadow.destroy();
    s.marker?.destroy();
    if (s.toy.sprite?.scene) {
      const p = this.rooms.clampToWalkable(s.ball.x, s.ball.y);
      s.toy.sprite.stop();
      s.toy.sprite.setScale(1).setAngle(0);
      s.toy.moveTo(p.x, p.y);
      this.behavior.saveObjectPosition(s.toy);
    }
    gameState.events.emit(EVENTS.WAND_MODE, false);
    return true;
  },

  pressToss(pointer, grabbed = false) {
    const s = this.toss;
    const at = this.roomView.toRoom(pointer);
    if (s.where !== 'hand') {
      // the player may pick it up before the pet gets there
      if (s.where === 'pet' || Math.hypot(at.x - s.ball.x, at.y - (s.ball.y - s.ball.z)) > 18) return;
      s.where = 'hand';
      grabbed = true;
    }
    s.press = { pointer, grabbed, moved: false, x: pointer.x, y: pointer.y };
    s.trail = [{ ...at, t: performance.now() }];
  },

  dragToss(pointer) {
    const s = this.toss;
    if (s.press?.pointer !== pointer || !pointer.isDown) return;
    if (!s.press.moved && Math.hypot(pointer.x - s.press.x, pointer.y - s.press.y) < DRAG) return;
    s.press.moved = true;
    s.trail.push({ ...this.roomView.toRoom(pointer), t: performance.now() });
    if (s.trail.length > 24) s.trail.shift();
  },

  releaseToss() {
    const s = this.toss;
    const { grabbed, moved } = s.press;
    s.press = null;
    if (s.where !== 'hand') return;
    const at = s.trail[s.trail.length - 1];
    if (!moved) {
      if (!grabbed) this.throwAt(at); // a tap: there, please
      return;
    }
    const speed = flickSpeed(s.trail, performance.now());
    if (Math.hypot(speed.vx, speed.vy) < 0.12) return; // held still: it stays in the hand
    const b = this.rooms.walkable;
    this.launch(flick(heldAt(at.x, at.y, b), speed));
  },

  throwAt(point) {
    const b = this.rooms.walkable;
    const to = { x: Phaser.Math.Clamp(point.x, b.x1, b.x2), y: Phaser.Math.Clamp(point.y, b.y1, b.y2) };
    const { x, y, z } = this.toss.ball;
    this.launch(lob({ x, y, z: Math.max(z, 6) }, to));
  },

  launch(ball) {
    const s = this.toss;
    s.where = 'air';
    s.ball = ball;
    s.throws += 1;
    s.spot = this.handSpot();
    s.marker?.setVisible(false);
    const key = animKey(s.toy.def.texture.key, 'roll');
    if (ball.vx < 0) s.toy.sprite.playReverse({ key, repeat: -1 });
    else s.toy.sprite.play({ key, repeat: -1 });
    sfx('whoosh', { volume: 0.7 });
  },

  petTakes() {
    if (!this.toss || !['air', 'floor'].includes(this.toss.where)) return false;
    this.toss.where = 'pet';
    this.toss.press = null;
    this.toss.toy.sprite.stop();
    return true;
  },

  tossBack() {
    if (this.toss?.where !== 'pet') return false;
    this.toss.where = 'hand';
    this.toss.spot = this.handSpot();
    if (this.toss.aim) this.toss.marker.setVisible(true);
    sfx('pop', { volume: 0.5 });
    return true;
  },

  /** Arrow keys: a mark on the floor shows where the space bar will throw it. */
  aimToss(vx, vy, delta) {
    const s = this.toss, b = this.rooms.walkable;
    s.aim ??= { x: s.ball.x, y: b.y1 + 34 };
    s.aim.x = Phaser.Math.Clamp(s.aim.x + vx * delta * 0.2, b.x1, b.x2);
    s.aim.y = Phaser.Math.Clamp(s.aim.y + vy * delta * 0.12, b.y1, b.y2);
    s.marker ??= this.add.image(0, 0, 'pointer').setDepth(DEPTH.FX);
    s.marker.setPosition(Math.round(s.aim.x), Math.round(s.aim.y) - 6).setVisible(s.where === 'hand');
  },

  updateToss(delta) {
    const s = this.toss;
    if (!s.toy.sprite?.scene || !this.behavior.tossing) return this.endToss(); // (the pet was called away)
    if (s.press && !s.press.pointer.isDown) this.releaseToss();
    const { ball, toy } = s;
    if (s.where === 'hand') {
      if (!s.press) s.spot = this.handSpot();
      const at = s.press?.moved ? s.trail[s.trail.length - 1] : null;
      const to = at ? heldAt(at.x, at.y, this.rooms.walkable) : { ...s.spot, z: 4 + Math.sin(this.time.now / 260) * 2 };
      const k = 1 - Math.exp(-delta / (at ? 22 : 90));
      for (const a of ['x', 'y', 'z']) ball[a] += (to[a] - ball[a]) * k;
    } else if (s.where === 'air') {
      const { bounces } = ball;
      const cfg = gameState.content.activities.fetch.toys[toy.id] ?? {};
      ball.wall = false;
      stepBall(s.ball, delta, this.rooms.walkable, cfg, (x, y) => this.rooms.isBlocked(x, y));
      if (ball.bounces !== bounces || ball.wall) {
        sfx(cfg.sound ?? 'boing', { volume: Math.max(0.2, 0.8 - ball.bounces * 0.18), rate: 1 + ball.bounces * 0.06 });
      }
      if (ball.resting) {
        s.where = 'floor';
        toy.sprite.stop();
        Object.assign(ball, this.rooms.clampToWalkable(ball.x, ball.y));
      }
    } else if (s.where === 'pet') {
      ball.x = this.pet.x + this.pet.facing * this.pet.spriteDef.frameWidth * 0.3;
      ball.y = this.pet.y;
      ball.z = this.pet.height * 0.2;
    }
    const size = s.where === 'hand' ? HELD_SIZE : 1;
    s.size += (size - s.size) * (1 - Math.exp(-delta / 110));
    toy.x = ball.x;
    toy.y = ball.y;
    toy.sprite.setPosition(Math.round(ball.x), Math.round(ball.y - ball.z)).setScale(s.size)
      .setDepth(s.where === 'hand' ? DEPTH.FX : s.where === 'pet' ? this.pet.sprite.depth + 1 : DEPTH.WORLD + Math.round(ball.y));
    s.shadow.setPosition(Math.round(ball.x), Math.round(ball.y)).setVisible(s.where !== 'pet').setScale(s.size * Math.max(0.5, 1 - ball.z / 160));
  },

  // ------------------------------------------------------------------ mopping the floor
  /** at: where the first print was tapped. shine: there is no mud, the player mops for the shine of it. */
  startMop({ at = null, shine = false } = {}) {
    if (this.mop) return true;
    if (this.wand || this.toss) return false;
    const from = at ?? this.roomView.toRoom(this.input.activePointer);
    this.setHover(null);
    const img = this.add.image(0, 0, 'mop').setOrigin(0.42, 0.94).setDepth(DEPTH.FX);
    this.mop = { img, x: 0, y: 0, from: null, count: 0, rubbed: 0, shine: 0, movedAt: this.time.now, keys: false, streak: 0 };
    this.moveMop(from.x, from.y);
    this.mop.from = { x: this.mop.x, y: this.mop.y };
    this.mopHere(!at);
    gameState.events.emit(EVENTS.WAND_MODE, shine ? 'shine' : 'mop');
    return true;
  },

  /** In this room now: bring the mop, and the first print, into the picture. */
  mopHere(show = true) {
    const m = this.mop;
    if (!m) return;
    m.room = this.rooms.current.id;
    m.movedAt = this.time.now;
    const next = this.nextPrint();
    if (next && show) this.roomView.snap(next.x);
    const w = this.roomView.win.w;
    if (Math.abs(m.x - this.roomView.middle) > w / 2 - 16) this.moveMop(this.roomView.middle, m.y);
    m.from = { x: m.x, y: m.y };
  },

  nextPrint() {
    const x = this.mop?.x ?? this.roomView.middle;
    return [...(this.rooms.prints ?? [])].sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] ?? null;
  },

  endMop() {
    if (!this.mop) return false;
    this.mop.img.destroy();
    this.mop = null;
    gameState.events.emit(EVENTS.WAND_MODE, false);
    return true;
  },

  /** Under a finger the mop head would be hidden: it is a little above. */
  pointMop(pointer) {
    const { x, y } = this.roomView.toRoom(pointer);
    this.mop.keys = false;
    this.moveMop(x, y - (pointer.wasTouch ? MOP_LIFT : 0));
  },

  moveMop(x, y) {
    const b = this.rooms.walkable;
    this.mop.x = Phaser.Math.Clamp(x, b.x1 - 8, b.x2 + 8);
    this.mop.y = Phaser.Math.Clamp(y, b.y1 - 4, b.y2 + 6);
  },

  updateMop(delta) {
    const m = this.mop;
    if (m.room !== this.rooms.current.id && !this.behavior.cleaning) return this.endMop();
    // upright: a finger at the edge of the picture looks further along the room
    const p = this.input.activePointer;
    if (p.isDown && this.roomView.edge(p, delta)) this.pointMop(p);
    const to = { x: m.x, y: m.y };
    const len = Math.hypot(to.x - m.from.x, to.y - m.from.y);
    m.img.setPosition(Math.round(to.x), Math.round(to.y));
    m.img.angle += (Phaser.Math.Clamp((to.x - m.from.x) * 3, -16, 16) - m.img.angle) * Math.min(1, delta / 70);
    if (len < 0.5) return this.restMop();
    m.movedAt = this.time.now;
    m.shine += Math.min(len, 60);
    m.streak += len;
    if (m.streak > STREAK) { m.streak = 0; this.wetSpot(to.x, to.y); }
    if (this.time.now > (m.soundAt ?? 0)) { m.soundAt = this.time.now + 420; sfx('brush', { volume: 0.5 }); }
    for (const print of [...this.rooms.prints]) {
      const rub = scrubAmount(print, m.from, to);
      if (!rub) continue;
      const left = print.getData('left') - rub;
      print.setData('left', left).setAlpha(0.25 + 0.75 * Math.max(0, left));
      if (left > 0) continue;
      this.printGone(print);
      break; // (the others were drawn afresh: next picture)
    }
    m.from = to;
  },

  /** The mop stands still: show the way to a print out of the picture; done when none is left. */
  restMop() {
    const m = this.mop;
    const idle = this.time.now - m.movedAt;
    if (this.input.activePointer.isDown || idle < 500) return;
    const next = this.nextPrint();
    if (next) {
      const { middle, win } = this.roomView;
      if (Math.abs(next.x - middle) > win.w / 2 - 8) this.roomView.show(next.x);
    } else if (!this.behavior.cleaning && idle > 700) {
      this.endMop();
      if (m.count) gameState.events.emit(EVENTS.TOAST, `All clean! ${m.count} paw print${m.count > 1 ? 's' : ''} mopped up`, 2600);
    }
  },

  printGone(print) {
    const { x, y } = print;
    this.mop.count += 1;
    sfx('sparkle', { volume: 0.7 });
    gameState.wipePrints(this.rooms.current.id, print.getData('index'));
    for (const dx of [-7, 0, 7]) {
      const star = this.add.image(x + dx, y - 2, 'fx', frameIndex('fx', 'sparkle')).setDepth(DEPTH.FX);
      this.tweens.add({ targets: star, y: y - 12 - Math.abs(dx), alpha: 0, delay: Math.abs(dx) * 12, duration: 600, onComplete: () => star.destroy() });
    }
  },

  /** The wet trail behind the mop, which dries. */
  wetSpot(x, y) {
    const img = this.add.image(Math.round(x), Math.round(y) - 2, 'wet_floor').setDepth(DEPTH.FLOOR_DECAL + 0.5).setAlpha(0.5);
    this.tweens.add({ targets: img, alpha: 0, delay: 500, duration: 1900, onComplete: () => img.destroy() });
  },

  /** A tap on a paw print fetches the mop; an awake pet comes to help. */
  onPrintTapped(img) {
    if (!this.startMop({ at: { x: img.x - 14, y: img.y } })) return;
    if (this.pet && !gameState.pet.sleeping) this.behavior.cleanCommand();
  },

  /** What the picture follows while something is in the hand (upright); undefined = the pet, as always. */
  handLook() {
    const s = this.toss;
    if (s) {
      if (s.press) return null;
      return s.where === 'air' || s.where === 'floor' ? s.ball.x : s.where === 'pet' ? this.pet.x : null;
    }
    if (this.mop) return this.mop.keys ? this.mop.x : null;
    if (this.wand && this.pet) return (this.pet.x * 2 + this.wand.x) / 3;
    return undefined;
  },
};
