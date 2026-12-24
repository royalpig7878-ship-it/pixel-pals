import Phaser from 'phaser';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { SideDrag } from './SideDrag.js';

const TOP = 30;

/**
 * The field: GROUND = the pet's feet, SPEED in px/s. Upright it is half as wide and twice as high: the
 * fruit falls faster (FALL), so it is under way about as long, and the pet needs less speed.
 */
function field() {
  const { w, h, tall } = view;
  const GROUND = tall ? h - 84 : 238;
  return { GROUND, SPEED: tall ? 135 : 170, MIN_X: 24, MAX_X: w - 24, FALL: (GROUND - TOP) / 208 };
}

/**
 * Berry Catch (Phase 6): move the pet left/right under falling fruit. Berry +1, golden +3,
 * pebble -2 and a short daze. Gets busier as time runs out.
 */
export class BerryCatch {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    const { GROUND, MIN_X, MAX_X } = (this.field = field());
    this.seconds = ctx.def.seconds;
    this.left = this.seconds * 1000;
    if (view.tall) scene.add.image(0, view.h, 'minigame_meadow_tall').setOrigin(0, 1).setDepth(0);
    else scene.add.image(0, 0, 'minigame_meadow').setOrigin(0).setDepth(0);
    this.pet = ctx.makePet(view.w / 2, GROUND);
    this.shadow = scene.add.ellipse(this.pet.x, GROUND - 1, 22, 5, 0x000000, 0.18).setDepth(1);
    this.items = [];
    this.dazed = 0;
    this.spawnIn = 600;
    this.keys = scene.input.keyboard.addKeys('LEFT,RIGHT,A,D');
    this.drag = new SideDrag(scene, { getX: () => this.pet.x, min: MIN_X, max: MAX_X });
    ctx.setStatus(`${this.seconds}s`);
  }

  start() {
    this.running = true;
  }

  stop() {
    this.running = false;
    this.pet.anim('idle');
  }

  spawn() {
    const t = 1 - this.left / (this.seconds * 1000); // 0 -> 1 over the game
    const { MIN_X, MAX_X, FALL } = this.field;
    const r = Math.random();
    const kind = r < 0.07 ? 'golden' : r < 0.07 + 0.16 + t * 0.14 ? 'pebble' : 'berry';
    const x = Phaser.Math.Between(MIN_X, MAX_X);
    const s = this.scene.add.image(x, TOP, 'game_props', frameIndex('game_props', kind)).setDepth(10);
    s.kind = kind;
    s.vy = (Phaser.Math.Between(55, 75) + t * 70) * FALL * this.ctx.def.pace;
    s.spin = kind === 'pebble' ? Phaser.Math.FloatBetween(-4, 4) : 0;
    this.items.push(s);
  }

  update(dt) {
    if (!this.running) return;
    const { GROUND, SPEED, MIN_X, MAX_X } = this.field;
    this.left -= dt;
    this.ctx.setStatus(`${Math.ceil(Math.max(0, this.left) / 1000)}s`);
    if (this.left <= 0) return this.ctx.finish();

    // move the pet
    const k = this.keys;
    let dir = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
    const { target } = this.drag;
    if (dir) this.drag.target = null;
    else if (target !== null && Math.abs(target - this.pet.x) > 2) dir = Math.sign(target - this.pet.x);
    if (this.dazed > 0) {
      this.dazed -= dt;
      dir = 0;
      if (this.dazed <= 0) this.pet.anim('idle');
    }
    if (dir) {
      this.pet.x = Phaser.Math.Clamp(this.pet.x + dir * SPEED * (dt / 1000), MIN_X, MAX_X);
      this.pet.face(dir);
      this.pet.anim('walk');
    } else if (this.dazed <= 0 && !this.chomping) this.pet.anim('idle');
    this.shadow.x = this.pet.x;

    // spawn and fall
    const t = 1 - this.left / (this.seconds * 1000);
    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      this.spawn();
      this.spawnIn = (Phaser.Math.Between(650, 950) - t * 380) / this.ctx.def.pace;
    }
    const mouthY = GROUND - this.pet.height * 0.55;
    for (const s of [...this.items]) {
      s.y += s.vy * (dt / 1000);
      s.angle += s.spin;
      const close = Math.abs(s.x - this.pet.x) < 15 && s.y > mouthY - 8 && s.y < GROUND - 4;
      if (close) {
        this.catch(s);
      } else if (s.y > GROUND + 4) {
        this.remove(s);
      }
    }
  }

  catch(s) {
    this.remove(s);
    if (s.kind === 'pebble') {
      this.ctx.sfx('bonk');
      this.ctx.addPoints(-2, this.pet.x, this.pet.y - this.pet.height);
      this.dazed = 700;
      this.pet.anim('sad', false);
      this.scene.cameras.main.shake(120, 0.004);
      return;
    }
    const n = s.kind === 'golden' ? 3 : 1;
    this.ctx.sfx(s.kind === 'golden' ? 'golden' : 'catch');
    this.ctx.addPoints(n, this.pet.x, this.pet.y - this.pet.height);
    this.chomping = true;
    this.pet.anim(s.kind === 'golden' ? 'happy' : 'eat', false);
    this.scene.time.delayedCall(260, () => { this.chomping = false; });
  }

  remove(s) {
    Phaser.Utils.Array.Remove(this.items, s);
    s.destroy();
  }

  destroy() {
    this.drag.destroy();
  }
}
