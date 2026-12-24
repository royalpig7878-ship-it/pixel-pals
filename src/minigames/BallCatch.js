import Phaser from 'phaser';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { SideDrag } from './SideDrag.js';


/** The field: GROUND = the pet's feet, SPEED in px/s. Upright it is narrower, with more sky above the arcs. */
function field() {
  const { w, h, tall } = view;
  return { GROUND: tall ? h - 78 : 238, SPEED: tall ? 140 : 185, MIN_X: 24, MAX_X: w - 24, W: w };
}

const POINTS = [3, 2, 1]; // caught in the air, after one bounce, after two
const KINDS = {
  ball: { gravity: 330, bounce: 0.62, time: [1.45, 1.95] },
  ball_beach: { gravity: 170, bounce: 0.72, time: [1.9, 2.5] }, // big and floaty
  ball_gold: { gravity: 380, bounce: 0.5, time: [1.35, 1.7] }, // always 5 points
};
const STREAK = 5; // every fifth catch in a row is worth 2 extra

/**
 * Ball Catch: balls are thrown in from both sides in high arcs. A shadow shows where each one
 * lands; catching it before it touches the grass is worth most.
 */
export class BallCatch {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    const { GROUND, MIN_X, MAX_X } = (this.field = field());
    this.seconds = ctx.def.seconds;
    this.left = this.seconds * 1000;
    this.streak = 0;
    this.balls = [];
    this.spawnIn = 300;
    if (view.tall) scene.add.image(0, view.h, 'minigame_park_tall').setOrigin(0, 1).setDepth(0);
    else scene.add.image(0, 0, 'minigame_park').setOrigin(0).setDepth(0);
    this.shadow = scene.add.ellipse(view.w / 2, GROUND - 1, 22, 5, 0x000000, 0.18).setDepth(1);
    this.pet = ctx.makePet(view.w / 2, GROUND);
    this.keys = scene.input.keyboard.addKeys('LEFT,RIGHT,A,D');
    this.drag = new SideDrag(scene, { getX: () => this.pet.x, min: MIN_X, max: MAX_X });
    this.status();
  }

  start() { this.running = true; }

  stop() {
    this.running = false;
    this.pet.anim('idle');
  }

  status() {
    this.ctx.setStatus(`${this.streak > 1 ? `Streak ${this.streak}   ` : ''}${Math.ceil(Math.max(0, this.left) / 1000)}s`);
  }

  throwBall() {
    const { GROUND, MIN_X, MAX_X, W } = this.field;
    const r = Math.random();
    const kind = r < 0.09 ? 'ball_gold' : r < 0.33 ? 'ball_beach' : 'ball';
    const k = KINDS[kind];
    const fromLeft = Math.random() < 0.5;
    const b = this.scene.add.image(fromLeft ? -10 : W + 10, GROUND - 108, 'game_props', frameIndex('game_props', kind)).setDepth(25);
    const land = Phaser.Math.Between(MIN_X + 10, MAX_X - 10);
    const T = Phaser.Math.FloatBetween(...k.time);
    Object.assign(b, { kind, k, land, bounces: 0, vx: (land - b.x) / T, vy: (GROUND - 8 - b.y - 0.5 * k.gravity * T * T) / T });
    b.mark = this.scene.add.ellipse(land, GROUND - 1, 16, 4, 0x000000, 0.12).setDepth(1);
    this.ctx.sfx('boing', { volume: 0.35, rate: 1.4 });
    this.balls.push(b);
  }

  update(dt) {
    if (!this.running) return;
    const { GROUND, SPEED, MIN_X, MAX_X, W } = this.field;
    const s = dt / 1000;
    this.left -= dt;
    this.status();
    if (this.left <= 0) return this.ctx.finish();

    const k = this.keys;
    let dir = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
    const { target } = this.drag;
    if (dir) this.drag.target = null;
    else if (target !== null && Math.abs(target - this.pet.x) > 3) dir = Math.sign(target - this.pet.x);
    if (dir) {
      this.pet.x = Phaser.Math.Clamp(this.pet.x + dir * SPEED * s, MIN_X, MAX_X);
      this.pet.face(dir);
      if (!this.cheering) this.pet.anim('walk');
    } else if (!this.cheering) this.pet.anim('idle');
    this.shadow.x = this.pet.x;

    this.spawnIn -= dt;
    if (this.spawnIn <= 0 && this.left > 1800) {
      this.throwBall();
      const t = 1 - this.left / (this.seconds * 1000);
      this.spawnIn = (Phaser.Math.Between(1350, 1700) - t * 650) / this.ctx.def.pace;
    }

    const reach = GROUND - this.pet.height * 0.85;
    for (const b of [...this.balls]) {
      b.vy += b.k.gravity * s;
      b.x += b.vx * s;
      b.y += b.vy * s;
      b.angle += b.vx * s * 2;
      if (b.vy > 0 && b.y > reach && Math.abs(b.x - this.pet.x) < 16) {
        this.catch(b);
        continue;
      }
      if (b.y >= GROUND - 8 && b.vy > 0) {
        b.bounces += 1;
        if (b.bounces >= POINTS.length) {
          this.miss(b);
          continue;
        }
        this.ctx.sfx('bonk', { volume: 0.35, rate: 1.5 });
        b.y = GROUND - 8;
        b.vy *= -b.k.bounce;
        b.vx *= 0.8;
        // the shadow moves on to the next landing point
        b.land = b.x + (b.vx * -2 * b.vy) / b.k.gravity;
        b.mark.x = b.land;
      }
      if (b.x < -30 || b.x > W + 30) this.miss(b);
    }
  }

  catch(b) {
    this.streak += 1;
    const bonus = this.streak % STREAK === 0 ? 2 : 0;
    const n = (b.kind === 'ball_gold' ? 5 : POINTS[b.bounces]) + bonus;
    this.ctx.sfx(b.kind === 'ball_gold' ? 'golden' : bonus ? 'sparkle' : 'catch');
    this.ctx.addPoints(n, this.pet.x, this.pet.y - this.pet.height);
    this.cheering = true;
    this.pet.anim('happy', false);
    this.scene.time.delayedCall(300, () => { this.cheering = false; });
    this.remove(b);
  }

  miss(b) {
    this.streak = 0;
    this.ctx.sfx('miss', { volume: 0.5 });
    this.remove(b);
  }

  remove(b) {
    Phaser.Utils.Array.Remove(this.balls, b);
    b.mark.destroy();
    b.destroy();
  }

  destroy() {
    this.drag.destroy();
  }
}
