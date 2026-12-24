import Phaser from 'phaser';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';

// GROUND = top of the grass = the pet's feet. Upright the pet runs further left, to see what is coming.
let GROUND = 226, PET_X = 110, WIDTH = 480, TOP_SPEED = 230;
const GRAVITY = 980;
const JUMP_V = -330;
const LIVES = 3;

/**
 * Hop Hop (Phase 6): the pet runs on its own; jump over toy blocks (+1 each) and grab stars
 * (+1). Three bumps and the run is over; otherwise it lasts def.seconds and speeds up.
 */
export class HopHop {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    const { w, h, tall } = view;
    this.tall = tall; // (the field keeps its shape when the phone is turned)
    [GROUND, PET_X, WIDTH, TOP_SPEED] = tall ? [h - 96, 52, w, 195] : [226, 110, w, 230];
    this.left = ctx.def.seconds * 1000;
    this.speed = 120 * ctx.def.pace;
    this.lives = LIVES;
    this.vy = 0;
    this.y = GROUND;
    this.objects = [];
    this.nextIn = 900;
    this.hurt = 0;
    if (tall) scene.add.image(0, h, 'minigame_meadow_tall').setOrigin(0, 1).setDepth(0);
    else scene.add.image(0, 0, 'minigame_meadow').setOrigin(0).setDepth(0);
    this.clouds = [0, 1, 2].map((i) => scene.add.image(tall ? 40 + i * 95 : 80 + i * 170, tall ? 90 + i * 60 : 40 + i * 18, 'cloud').setDepth(1).setAlpha(0.9));
    this.ground = scene.add.tileSprite(0, GROUND - 4, w, 48, 'minigame_ground').setOrigin(0).setDepth(2);
    if (tall) scene.add.rectangle(0, GROUND + 44, w, h - GROUND - 44, 0xb98258).setOrigin(0).setDepth(2); // more soil below it
    this.shadow = scene.add.ellipse(PET_X, GROUND, 22, 5, 0x000000, 0.18).setDepth(3);
    this.pet = ctx.makePet(PET_X, GROUND + 1);
    this.pet.face(1);
    this.hearts = scene.add.container(0, 0).setDepth(80);
    this.drawHearts();
    this.keys = scene.input.keyboard.addKeys('SPACE,UP,W');
    for (const k of Object.values(this.keys)) k.on('down', () => this.jump());
    scene.input.on('pointerdown', this.onPointer, this);
  }

  onPointer(p) {
    // (on a phone that was turned the field may be shown smaller: where in the field?)
    if (this.scene.cameras.main.getWorldPoint(p.x, p.y).y > (this.tall ? 38 : 30)) this.jump();
  }

  drawHearts() {
    this.hearts.removeAll(true);
    for (let i = 0; i < LIVES; i++) {
      this.hearts.add(this.scene.add.image(12 + i * 12, this.tall ? 46 : 34, 'icons', frameIndex('icons', 'affection')).setAlpha(i < this.lives ? 1 : 0.25));
    }
  }

  start() {
    this.running = true;
    this.pet.anim('walk');
    this.pet.anims.timeScale = 1.6;
  }

  stop() {
    this.running = false;
    this.pet.anims.timeScale = 1;
    this.pet.anim('idle');
  }

  get onGround() { return this.y >= GROUND && this.vy >= 0; }

  jump() {
    if (!this.running || !this.onGround) return;
    this.vy = JUMP_V;
    this.ctx.sfx('jump');
    this.pet.anim('happy', false);
  }

  spawn() {
    const s = this.scene;
    const tall = this.speed > 150 && Math.random() < 0.3;
    const blocks = [s.add.image(0, 0, 'game_props', frameIndex('game_props', 'block')).setOrigin(0.5, 1)];
    if (tall) blocks.push(s.add.image(0, -15, 'game_props', frameIndex('game_props', 'block')).setOrigin(0.5, 1));
    const c = s.add.container(WIDTH + 12, GROUND + 1, blocks).setDepth(4);
    c.kind = 'block';
    c.h = tall ? 30 : 15;
    this.objects.push(c);
    if (Math.random() < 0.5) {
      const star = s.add.image(WIDTH + 12 + Phaser.Math.Between(40, 70), GROUND - Phaser.Math.Between(42, 58), 'game_props', frameIndex('game_props', 'star')).setDepth(4);
      star.kind = 'star';
      this.objects.push(star);
    }
  }

  update(dt) {
    if (!this.running) return;
    const sec = dt / 1000;
    this.left -= dt;
    this.ctx.setStatus(`${Math.ceil(Math.max(0, this.left) / 1000)}s`);
    if (this.left <= 0) return this.ctx.finish();
    this.speed = Math.min(TOP_SPEED * this.ctx.def.pace, this.speed + 2.2 * sec);

    // scroll the world
    this.ground.tilePositionX += this.speed * sec;
    for (const c of this.clouds) {
      c.x -= this.speed * 0.15 * sec;
      if (c.x < -40) c.x = WIDTH + 40;
    }

    // pet physics
    this.vy += GRAVITY * sec;
    this.y = Math.min(GROUND, this.y + this.vy * sec);
    if (this.y >= GROUND) {
      if (this.vy > 0 && this.wasAir) this.pet.anim('walk');
      this.vy = 0;
    }
    this.wasAir = this.y < GROUND;
    this.pet.y = Math.round(this.y) + 1;
    this.shadow.setScale(1 - (GROUND - this.y) / 120);
    if (this.hurt > 0) {
      this.hurt -= dt;
      this.pet.setAlpha(Math.floor(this.hurt / 100) % 2 ? 0.4 : 1);
      if (this.hurt <= 0) this.pet.setAlpha(1);
    }

    // obstacles and stars
    this.nextIn -= this.speed * sec;
    if (this.nextIn <= 0) {
      this.spawn();
      this.nextIn = Phaser.Math.Between(150, 260) + this.speed * 0.3;
    }
    for (const o of [...this.objects]) {
      o.x -= this.speed * sec;
      if (o.kind === 'star') {
        if (Math.abs(o.x - PET_X) < 12 && Math.abs(o.y - (this.y - 14)) < 16) {
          this.ctx.addPoints(1, o.x, o.y - 8);
          this.ctx.sfx('catch', { rate: 1.3 });
          this.remove(o);
          continue;
        }
      } else if (!o.passed && Math.abs(o.x - PET_X) < 12 && this.y > GROUND - o.h + 2) {
        o.passed = true;
        if (this.hurt <= 0) this.bump();
      } else if (!o.passed && o.x < PET_X - 12) {
        o.passed = true;
        this.ctx.addPoints(1, PET_X, this.y - 30);
      }
      if (o.x < -20) this.remove(o);
    }
  }

  bump() {
    this.lives -= 1;
    this.ctx.sfx('hurt');
    this.hurt = 900;
    this.drawHearts();
    this.scene.cameras.main.shake(140, 0.005);
    this.pet.anim('sad', false);
    this.scene.time.delayedCall(400, () => this.running && this.pet.anim('walk'));
    if (this.lives <= 0) {
      this.endText = 'Oof! Out of hearts.';
      this.ctx.finish();
    }
  }

  remove(o) {
    Phaser.Utils.Array.Remove(this.objects, o);
    o.destroy();
  }

  destroy() {
    this.scene.input.off('pointerdown', this.onPointer, this);
  }
}

