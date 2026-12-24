import Phaser from 'phaser';
import { COLORS } from '../config/constants.js';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { animKey } from '../systems/AnimationSystem.js';
import { raceTrack, racePlace } from '../systems/MiniGameSystem.js';
import { PixelText } from '../ui/PixelText.js';

const LANES = 4;
const BASE = 100; // px a second
const SWIPE = 14;
const PLACES = ['', '1st', '2nd', '3rd', '4th'];
const RIVAL_SPEEDS = [1.05, 1.17, 1.28]; // times the player's plain speed: arrows are needed to win

/**
 * Pet Racing (ADR-52): four pets, four lanes. Everybody runs by themselves; the player changes lanes to
 * take the gold arrows (faster for a moment) and to stay out of mud (slow) and cones (a bump). The
 * track is known from the start; the rivals run at their own steady speed.
 */
export class PetRacing {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.pace = ctx.def.pace;
    this.length = ctx.def.length;
    this.left = ctx.def.seconds * 1000;
    const { w, h, tall } = view;
    this.tall = tall;
    this.petX = tall ? 58 : 120;
    this.laneH = tall ? 74 : 42;
    this.top = tall ? Math.round(h * 0.26) : 78; // of the first lane
    this.drawTrack(w, h);
    this.dist = 0;
    this.speed = 0;
    this.boost = this.slow = 0;
    this.boosts = 0;
    this.lane = 1;
    this.pet = ctx.makePet(this.petX, this.laneY(1));
    this.pet.face(1);
    this.rivals = this.makeRivals();
    this.things = raceTrack({ length: this.length, lanes: LANES, gap: tall ? 105 : 125 }).map((t) => {
      const o = scene.add.image(-50, this.laneY(t.lane) - 4, 'event_props', frameIndex('event_props', t.kind)).setOrigin(0.5, 0.8).setScale(tall ? 1.8 : 1.5).setVisible(false);
      o.setDepth(this.depth(t.lane) - 1);
      return { ...t, o };
    });
    this.flag = scene.add.container(-100, 0).setDepth(3);
    for (let y = 0; y < LANES * this.laneH; y += 8) for (let x = 0; x < 3; x++) this.flag.add(scene.add.rectangle(x * 8, this.top + y, 8, 8, (x + y / 8) % 2 ? 0xffffff : 0x3a2433).setOrigin(0));
    // the whole race as a thin bar
    this.map = scene.add.graphics().setDepth(60);
    this.keys = scene.input.keyboard.addKeys('UP,DOWN,W,S');
    this.up = () => this.changeLane(this.lane - 1);
    this.down = () => this.changeLane(this.lane + 1);
    for (const k of ['UP', 'W']) this.keys[k].on('down', this.up);
    for (const k of ['DOWN', 'S']) this.keys[k].on('down', this.down);
    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointerup', this.onUp, this);
    this.place();
    this.drawMap();
    ctx.setStatus('');
  }

  laneY(lane) { return Math.round(this.top + lane * this.laneH + this.laneH * 0.8); }
  depth(lane) { return 10 + Math.round(lane * 5); }

  drawTrack(w, h) {
    const s = this.scene;
    const g = s.add.graphics().setDepth(0);
    g.fillStyle(0x9cd7ff).fillRect(0, 0, w, h);
    this.clouds = [0, 1, 2].map((i) => s.add.image(30 + i * (w / 3), 48 + (i % 2) * 14, 'cloud').setAlpha(0.9).setDepth(0));
    this.hedge = s.add.graphics().setDepth(1);
    for (let x = 0; x < w + 60; x += 30) this.hedge.fillStyle(0x5fae6e).fillEllipse(x, this.top - 4, 40, 30).fillStyle(0x7cc48b).fillEllipse(x - 4, this.top - 10, 18, 9);
    const height = LANES * this.laneH;
    g.fillStyle(0x7cc48b).fillRect(0, this.top - 6, w, h);
    for (let i = 0; i < LANES; i++) g.fillStyle(i % 2 ? 0xd9a47a : 0xe2b288).fillRect(0, this.top + i * this.laneH, w, this.laneH);
    g.fillStyle(0xfffaf2).fillRect(0, this.top - 2, w, 3).fillRect(0, this.top + height - 1, w, 3);
    // dashes between the lanes run along with the ground
    this.dashes = [];
    for (let i = 1; i < LANES; i++) for (let x = 0; x < w + 40; x += 40) this.dashes.push(s.add.rectangle(x, this.top + i * this.laneH, 16, 2, 0xfff1dc, 0.8).setDepth(1));
  }

  makeRivals() {
    const { creatures, contests } = gameState.content;
    const pool = Phaser.Utils.Array.Shuffle([...(contests?.rivals ?? [])].filter((r) => r.creature !== gameState.pet.creatureId));
    const speeds = Phaser.Utils.Array.Shuffle([...RIVAL_SPEEDS]);
    return [0, 2, 3].map((lane, i) => {
      const who = pool[i];
      const def = creatures[who.creature].sprites.baby;
      const s = this.scene.add.sprite(this.petX, this.laneY(lane), def.key, 0).setOrigin(0.5, 1).setDepth(this.depth(lane));
      s.setFlipX(def.facing === 'left');
      const key = animKey(def.key, 'walk');
      if (this.scene.anims.exists(key)) s.play({ key, timeScale: 1.6 });
      s.anims?.pause();
      const tag = new PixelText(this.scene, 0, 0, who.name, { color: COLORS.cream, origin: [0.5, 1] }).setDepth(50);
      // on hard they are a little quicker compared to the player as well
      return { name: who.name, lane, s, tag, dist: 0, v: speeds[i] * (this.pace > 1 ? 1.06 : this.pace < 1 ? 0.91 : 1), wave: Math.random() * 6 };
    });
  }

  start() {
    this.running = true;
    this.pet.anim('walk');
    this.pet.anims.timeScale = 1.7;
    for (const r of this.rivals) r.s.anims?.resume();
  }

  stop() {
    this.running = false;
    this.pet.anims.timeScale = 1;
    this.pet.anim('idle');
    for (const r of this.rivals) r.s.anims?.pause();
  }

  // ------------------------------------------------------------------ steering
  changeLane(lane) {
    if (!this.running) return;
    const to = Phaser.Math.Clamp(lane, 0, LANES - 1);
    if (to === this.lane) return;
    this.lane = to;
    this.ctx.sfx('jump', { volume: 0.35, rate: 1.5 });
  }

  onDown(p) {
    this.finger = { y: p.worldY };
    if (!p.wasTouch) this.toLaneAt(p.worldY);
  }

  /** A finger: a swipe up or down goes one lane that way, a tap goes to the lane tapped. */
  onUp(p) {
    const f = this.finger;
    this.finger = null;
    if (!f || !p.wasTouch) return;
    const dy = p.worldY - f.y;
    if (Math.abs(dy) > SWIPE) this.changeLane(this.lane + Math.sign(dy));
    else this.toLaneAt(p.worldY);
  }

  toLaneAt(y) {
    if (y > this.top - 10) this.changeLane(Math.floor((y - this.top) / this.laneH));
  }

  // ------------------------------------------------------------------ the race
  place() {
    const p = racePlace(this.dist, this.rivals.map((r) => r.dist));
    if (p === this.rank) return;
    this.rank = p;
    this.rankText ??= new PixelText(this.scene, view.w - 10, this.tall ? 44 : 30, '', { color: COLORS.gold, origin: [1, 0], scale: 2 }).setDepth(60);
    this.rankText.setText(PLACES[p]);
  }

  update(dt) {
    if (!this.running) return;
    const s = dt / 1000;
    this.left -= dt;
    this.boost = Math.max(0, this.boost - dt);
    this.slow = Math.max(0, this.slow - dt);
    const want = BASE * this.pace * (this.slow ? this.slowTo : 1) * (this.boost ? 1.75 : 1);
    this.speed += (want - this.speed) * Math.min(1, s * 7);
    const step = this.speed * s;
    this.dist += step;
    for (const r of this.rivals) {
      r.wave += s;
      if (r.dist < this.length + 60) r.dist += BASE * this.pace * r.v * (1 + Math.sin(r.wave * 1.3) * 0.08) * s;
    }
    // the ground goes by
    for (const c of this.clouds) { c.x -= step * 0.05; if (c.x < -40) c.x = view.w + 40; }
    this.hedge.x = -((this.dist * 0.5) % 30);
    const wrap = view.w + 40;
    for (const d of this.dashes) { d.x -= step; if (d.x < -20) d.x += Math.ceil(wrap / 40) * 40; }
    // the pet changes lanes smoothly
    this.pet.y += Phaser.Math.Clamp(this.laneY(this.lane) - this.pet.y, -this.laneH * 7 * s, this.laneH * 7 * s);
    const laneNow = Math.round((this.pet.y - this.top - this.laneH * 0.8) / this.laneH);
    this.pet.setDepth(this.depth(laneNow) + 1);
    for (const r of this.rivals) {
      r.s.x = Math.round(this.petX + (r.dist - this.dist) * 0.8);
      r.tag.setPosition(r.s.x, r.s.y - r.s.height + 2).setVisible(r.s.x > 10 && r.s.x < view.w - 10);
    }
    for (const t of this.things) {
      const x = this.petX + (t.at - this.dist);
      if (t.done || x > view.w + 20) continue;
      if (x < -20) { t.done = true; t.o.destroy(); continue; }
      t.o.setVisible(true).setX(Math.round(x));
      if (!t.hit && laneNow === t.lane && Math.abs(x - this.petX) < 13) this.touch(t);
    }
    this.flag.x = Math.round(this.petX + this.length - this.dist);
    this.place();
    this.drawMap();
    this.ctx.setStatus(`${Math.max(0, Math.round((this.length - this.dist) / 10))} m to go`);
    if (this.dist >= this.length || this.left <= 0) this.finishRace();
  }

  touch(t) {
    t.hit = true;
    if (t.kind === 'boost') {
      this.boosts += 1;
      this.boost = 1250;
      this.slow = 0;
      this.ctx.sfx('sparkle', { volume: 0.7, rate: 1 + Math.min(0.5, this.boosts * 0.05) });
      this.ctx.addPoints(1, this.pet.x, this.pet.y - this.pet.height);
      t.o.setVisible(false);
      t.done = true;
      return;
    }
    this.boost = 0;
    this.slow = t.kind === 'cone' ? 700 : 950;
    this.slowTo = t.kind === 'cone' ? 0.3 : 0.55;
    this.ctx.sfx(t.kind === 'cone' ? 'bonk' : 'splash', { volume: 0.7 });
    if (t.kind === 'cone') {
      this.scene.cameras.main.shake(110, 0.004);
      this.scene.tweens.add({ targets: t.o, y: t.o.y - 26, angle: 160, alpha: 0, duration: 450 });
    }
  }

  finishRace() {
    this.place();
    const points = this.ctx.def.places[this.rank - 1];
    this.ctx.addPoints(points, this.pet.x + 20, this.pet.y - this.pet.height);
    this.ctx.sfx(this.rank === 1 ? 'fanfare' : 'find');
    this.endText = `${PLACES[this.rank]} place!`;
    this.ctx.finish();
  }

  drawMap() {
    const g = this.map.clear();
    const w = view.w - 90, x0 = 14, y = this.tall ? 54 : 36;
    g.fillStyle(COLORS.night, 0.6).fillRect(x0 - 4, y - 5, w + 8, 10);
    g.fillStyle(0xfffaf2).fillRect(x0, y - 1, w, 2).fillRect(x0 + w - 1, y - 4, 2, 8);
    const at = (d) => x0 + Math.round(Math.min(1, d / this.length) * w);
    for (const r of this.rivals) g.fillStyle(0xb9a7d6).fillRect(at(r.dist) - 1, y - 3, 3, 6);
    g.fillStyle(0xffd23f).fillTriangle(at(this.dist) - 4, y - 5, at(this.dist) + 4, y - 5, at(this.dist), y + 4);
  }

  destroy() {
    for (const k of ['UP', 'W']) this.keys[k].off('down', this.up);
    for (const k of ['DOWN', 'S']) this.keys[k].off('down', this.down);
    this.scene.input.off('pointerdown', this.onDown, this);
    this.scene.input.off('pointerup', this.onUp, this);
  }
}
