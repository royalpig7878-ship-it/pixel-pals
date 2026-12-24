import Phaser from 'phaser';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { grade } from '../systems/ContestSystem.js';
import { arena } from './backdrops.js';

const HOP = 620; // ms in the air
const LEAD = HOP / 2; // a jump is best this long before the fence reaches the pet
const HEIGHT = 46;
const JUMPS = ['hurdle', 'hurdle', 'wall', 'hoop', 'water'];

/**
 * The agility contest (ADR-52): the pet runs by itself, the player jumps it over the fences, through
 * the hoops and over the water. How close each jump is to the right moment decides its points; a chalk
 * mark on the grass shows where. The tunnels are run through: jumping there costs their points. A jump
 * at nothing halves the next fence, so jumping all the time does not help.
 */
export class AgilityContest {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    const { w, h, tall } = view;
    const c = (this.course = ctx.def.course[ctx.cup]);
    this.tall = tall;
    this.ground = tall ? h - 170 : h - 44;
    this.petX = tall ? 64 : 116;
    this.k = tall ? 1.15 : 1;
    this.speed = c.speed * (tall ? 0.85 : 1);
    arena(scene, { ground: this.ground });
    for (let i = 0; i < 3; i++) scene.add.image(w * (0.18 + i * 0.32), (tall ? 80 : 44) + (i % 2) * (tall ? 60 : 12), 'cloud').setDepth(0).setAlpha(0.9);
    this.turf = scene.add.graphics().setDepth(1);
    for (let x = 0; x < w + 60; x += 30) this.turf.fillStyle(0x6fbf7c).fillRect(x, this.ground + 6, 15, h);
    // the course: when each obstacle reaches the pet (ms from the start)
    let at = 2200;
    this.list = Array.from({ length: c.count }, (_, i) => {
      const kind = i > 1 && Math.random() < 0.22 ? 'tunnel' : Phaser.Utils.Array.GetRandom(JUMPS);
      const o = { kind, at, jump: kind !== 'tunnel' };
      at += Phaser.Math.FloatBetween(...c.gap) * 1000;
      o.img = scene.add.image(-100, this.ground + 3, 'contest_obstacles', frameIndex('contest_obstacles', kind)).setOrigin(0.5, 1).setScale(this.k).setDepth(o.jump ? 9 : 14);
      if (kind === 'water') o.img.setDepth(3);
      if (o.jump) o.mark = scene.add.rectangle(-100, this.ground + 5, 6, 3, 0xfffaf2).setDepth(4);
      return o;
    });
    this.end = at + 300;
    this.t = 0;
    this.air = 0;
    this.shadow = scene.add.ellipse(this.petX, this.ground, 22, 5, 0x000000, 0.18).setDepth(5);
    this.pet = ctx.makePet(this.petX, this.ground + 1).setDepth(10);
    this.pet.face(1);
    this.keys = scene.input.keyboard.addKeys('SPACE,UP,W');
    this.press = () => this.jump();
    for (const k of Object.values(this.keys)) k.on('down', this.press);
    scene.input.on('pointerdown', this.onPointer, this);
    this.status();
  }

  status() { this.ctx.setStatus(`${this.list.filter((o) => o.done).length}/${this.list.length}`); }

  start() {
    this.running = true;
    this.pet.anim('walk');
    this.pet.anims.timeScale = 1.7;
  }

  stop() {
    this.running = false;
    this.pet.anims.timeScale = 1;
    this.pet.anim('idle');
  }

  onPointer(p) { if (p.worldY > (this.tall ? 40 : 28)) this.jump(); }

  jump() {
    if (!this.running || this.air > 0) return;
    this.air = HOP;
    this.ctx.sfx('jump', { volume: 0.6 });
    this.pet.anim('happy', false);
    const next = this.list.find((o) => !o.done && !o.tried && this.t < o.at + 120);
    if (next && !next.jump && Math.abs(next.at - this.t) < 520) return this.bonk(next);
    const off = next ? this.t - (next.at - LEAD) : Infinity;
    const g = grade(this.ctx.def, off);
    if (!next?.jump || g.grade === 'miss') {
      if (next && !next.stray) { next.stray = true; this.ctx.say('Too early!', this.petX + 24, this.ground - 62); }
      return;
    }
    next.tried = true;
    next.worth = next.stray ? g.worth / 2 : g.worth;
    next.grade = g.grade;
  }

  bonk(tunnel) {
    tunnel.tried = true;
    tunnel.worth = 0;
    tunnel.grade = 'miss';
    this.ctx.sfx('bonk');
  }

  update(dt) {
    if (!this.running) return;
    this.t += dt;
    const wasAir = this.air > 0;
    this.air = Math.max(0, this.air - dt);
    const p = 1 - this.air / HOP;
    const lift = this.air > 0 ? Math.sin(p * Math.PI) * HEIGHT * this.k : 0;
    if (wasAir && this.air <= 0) this.pet.anim('walk');
    this.pet.y = Math.round(this.ground + 1 - lift);
    this.shadow.setScale(1 - lift / 110);
    this.turf.x = -(((this.t / 1000) * this.speed) % 30);
    for (const o of this.list) {
      const x = Math.round(this.petX + ((o.at - this.t) / 1000) * this.speed);
      o.img.x = x;
      if (o.mark) o.mark.setX(x - Math.round((LEAD / 1000) * this.speed)).setVisible(!o.done && !o.tried);
      if (!o.done && this.t >= o.at) this.pass(o);
      o.img.setVisible(x > -40 && x < view.w + 40);
    }
    if (this.t >= this.end) {
      this.endText = 'Finished!';
      this.ctx.finish();
    }
  }

  /** The obstacle is where the pet is: what was that worth? */
  pass(o) {
    o.done = true;
    if (!o.jump && !o.tried) { o.worth = 1; o.grade = 'perfect'; }
    o.worth ??= 0;
    o.grade ??= 'miss';
    this.ctx.judge(o.worth, o.grade, this.petX + 6, this.ground - 58 * this.k);
    this.status();
    if (o.grade !== 'miss') return;
    this.ctx.sfx('hurt', { volume: 0.7 });
    this.pet.anim('sad', false);
    this.scene.time.delayedCall(380, () => this.running && this.air <= 0 && this.pet.anim('walk'));
    this.scene.cameras.main.shake(110, 0.004);
    if (o.kind === 'hurdle' || o.kind === 'wall' || o.kind === 'hoop') this.scene.tweens.add({ targets: o.img, angle: 70, duration: 220 });
  }

  destroy() {
    for (const k of Object.values(this.keys)) k.off('down', this.press);
    this.scene.input.off('pointerdown', this.onPointer, this);
  }
}
