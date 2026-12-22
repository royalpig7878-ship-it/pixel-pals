import Phaser from 'phaser';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { COLORS } from '../config/constants.js';
import { PixelButton } from '../ui/PixelButton.js';
import { PixelText } from '../ui/PixelText.js';
import { clawGrabs, plushIds } from '../systems/RoomActivities.js';
import { SideDrag } from './SideDrag.js';
import { cabinet } from './backdrops.js';

const PER_PRIZE = 10;

/**
 * Claw Catch (ADR-50), played at the claw machine: steer the claw over a plushie and drop it; the
 * closer it is to the middle of the claw, the surer the grab. Three tries, 10 points a prize. The
 * first plushie caught each day is yours: a new one goes on the plush shelf, one you already have
 * pays a few coins (GameState.clawPrize). Missing plushies are always in the heap.
 */
export class ClawCatch {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.tries = ctx.def.tries;
    this.left = ctx.def.seconds * 1000;
    const { w, h, tall } = view;
    cabinet(scene, { glow: 0xff8fa3 });
    this.k = tall ? 1.6 : 1.2; // how big things are drawn
    this.floorY = tall ? h - 110 : 222;
    this.topY = tall ? 56 : 40;
    this.minX = tall ? 50 : 70;
    this.maxX = w - 24;
    // the chute on the left, where prizes go
    const g = scene.add.graphics().setDepth(1);
    g.fillStyle(0x151830).fillRect(4, this.floorY - 30, this.minX - 14, 34);
    g.lineStyle(2, 0xff8fa3).strokeRect(4, this.floorY - 30, this.minX - 14, 34);
    g.fillStyle(0x3a2f4a).fillRect(0, this.floorY + 4, w, h - this.floorY - 4);
    new PixelText(scene, (this.minX - 6) / 2, this.floorY - 42, 'PRIZE', { color: COLORS.gold, origin: [0.5, 0] }).setDepth(2);
    // a heap of plushies
    // (the ones still missing from the shelf first, so a small heap always has them)
    const all = plushIds(gameState.acts.plush ?? { byCreature: {} });
    const have = gameState.plushies;
    const ids = [...all.filter((id) => !have.includes(id)), ...all.filter((id) => have.includes(id))];
    this.prizes = Array.from({ length: tall ? 7 : 9 }, (_, i) => {
      const id = ids[i % ids.length];
      const x = Phaser.Math.Between(this.minX + 26, this.maxX - 10);
      const img = scene.add.image(x, this.floorY - Phaser.Math.Between(0, 6), 'food', gameState.itemDef(id).icon).setOrigin(0.5, 1).setScale(this.k).setDepth(3 + i * 0.01);
      img.setAngle(Phaser.Math.Between(-20, 20));
      return { id, img };
    });
    // the claw on its cable
    this.cable = scene.add.rectangle(0, this.topY - 20, 2, 20, 0xc9b6cf).setOrigin(0.5, 0).setDepth(9);
    this.claw = scene.add.image((this.minX + this.maxX) / 2, this.topY, 'activity_props', frameIndex('activity_props', 'claw')).setOrigin(0.5, 0).setScale(this.k * 1.2).setDepth(10);
    this.cable.x = this.claw.x;
    this.pet = ctx.makePet(tall ? w - 30 : 30, tall ? h - 50 : this.floorY - 60);
    this.pet.setVisible(!tall); // (upright there is no room beside the machine)
    // controls
    this.drop = new PixelButton(scene, w / 2, tall ? h - 40 : 252, tall ? 120 : 90, tall ? 30 : 20, 'DROP', () => this.dropClaw()).setDepth(30);
    this.keys = scene.input.keyboard.addKeys('LEFT,RIGHT,A,D,SPACE,DOWN');
    this.keys.SPACE.on('down', () => this.dropClaw());
    this.keys.DOWN.on('down', () => this.dropClaw());
    this.drag = new SideDrag(scene, { getX: () => this.claw.x, min: this.minX, max: this.maxX });
    this.prize = null;
    this.won = 0;
    this.status();
  }

  status() {
    this.ctx.setStatus(`${this.tries} ${this.tries === 1 ? 'try' : 'tries'}`);
  }

  start() {
    this.running = true;
  }

  stop() {
    this.running = false;
  }

  dropClaw() {
    if (!this.running || this.busy || this.tries <= 0) return;
    this.busy = true;
    this.tries -= 1;
    this.status();
    this.drag.target = null;
    const s = this.scene;
    const x = this.claw.x;
    const reach = 14 * this.k;
    const target = this.prizes.filter((p) => p.img.active).sort((a, b) => Math.abs(a.img.x - x) - Math.abs(b.img.x - x))[0];
    const bottom = this.floorY - 16 * this.k * 1.2;
    this.ctx.sfx('whoosh', { volume: 0.5 });
    s.tweens.add({
      targets: this.claw, y: bottom, duration: 900, ease: 'Sine.In',
      onUpdate: () => this.cable.setSize(2, this.claw.y - this.cable.y),
      onComplete: () => {
        this.claw.setFrame(frameIndex('activity_props', 'claw_shut'));
        this.ctx.sfx('click');
        const got = target && clawGrabs(x, target.img.x, reach) ? target : null;
        s.time.delayedCall(300, () => this.lift(got));
      },
    });
  }

  lift(got) {
    const s = this.scene;
    if (got) {
      s.tweens.killTweensOf(got.img);
      got.img.setAngle(0);
    }
    const carry = () => {
      this.cable.setSize(2, this.claw.y - this.cable.y);
      if (got) got.img.setPosition(this.claw.x, this.claw.y + 20 * this.k);
    };
    s.tweens.add({
      targets: this.claw, y: this.topY, duration: 900, ease: 'Sine.Out', onUpdate: carry,
      onComplete: () => {
        if (!got) return this.missed();
        // a wobbly grip may lose it on the way up
        s.tweens.add({
          targets: this.claw, x: (this.minX - 6) / 2 + 2, duration: 700, onUpdate: carry,
          onComplete: () => this.dropPrize(got),
        });
      },
    });
  }

  missed() {
    this.ctx.sfx('miss');
    this.claw.setFrame(frameIndex('activity_props', 'claw'));
    this.pet.anim('sad', false);
    this.next();
  }

  dropPrize(got) {
    const s = this.scene;
    this.claw.setFrame(frameIndex('activity_props', 'claw'));
    s.tweens.add({ targets: got.img, y: this.floorY, duration: 300, ease: 'Quad.In', onComplete: () => got.img.destroy() });
    this.won += 1;
    this.ctx.addPoints(PER_PRIZE, this.claw.x + 10, this.floorY - 40);
    this.ctx.sfx('golden');
    this.pet.anim('happy', false);
    if (!this.prize) {
      this.prize = gameState.clawPrize(got.id);
      const text = this.prize.plush ? `You won the ${gameState.itemDef(this.prize.plush).name}!`
        : this.prize.coins ? `${gameState.itemDef(got.id).name} is already on the shelf: +${this.prize.coins} coins`
          : 'One plushie a day! It goes back in.';
      this.banner(text);
    }
    this.next();
  }

  banner(text) {
    const t = new PixelText(this.scene, view.w / 2, view.tall ? 84 : 60, text, { color: COLORS.gold, origin: [0.5, 0.5], maxWidth: view.w - 20, align: 'center' }).setDepth(40);
    this.scene.tweens.add({ targets: t, alpha: 0, delay: 2200, duration: 400, onComplete: () => t.destroy() });
  }

  next() {
    this.scene.time.delayedCall(700, () => {
      this.busy = false;
      this.cable.setSize(2, this.claw.y - this.cable.y);
      if (this.tries <= 0) {
        this.endText = this.won ? `${this.won} prize${this.won === 1 ? '' : 's'}!` : 'No luck this time';
        this.ctx.finish();
      }
    });
  }

  update(dt) {
    if (!this.running) return;
    this.left -= dt;
    if (this.left <= 0 && !this.busy) return this.ctx.finish();
    if (this.busy) return;
    const k = this.keys;
    let dir = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
    const { target } = this.drag;
    if (dir) this.drag.target = null;
    else if (target !== null && Math.abs(target - this.claw.x) > 2) dir = Math.sign(target - this.claw.x);
    if (dir) this.claw.x = Phaser.Math.Clamp(this.claw.x + dir * 110 * (dt / 1000), this.minX, this.maxX);
    this.cable.x = this.claw.x;
  }

  destroy() {
    this.drag.destroy();
    this.keys.SPACE.removeAllListeners();
    this.keys.DOWN.removeAllListeners();
  }
}
