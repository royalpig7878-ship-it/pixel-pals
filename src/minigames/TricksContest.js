import Phaser from 'phaser';
import { COLORS } from '../config/constants.js';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { grade } from '../systems/ContestSystem.js';
import { PixelText } from '../ui/PixelText.js';
import { stage } from './backdrops.js';

const EARLY = 420; // ms: a press before this is not meant for the ring yet
const SECOND = 420; // a double's second ring closes this much later

/**
 * The tricks contest (ADR-52): the pet shows the tricks it knows. A ring closes on a star over its
 * head; pressing at the moment it touches makes the move perfect. Some moves have a second ring right
 * behind the first. One press per ring counts, so pressing all the time only spoils them.
 */
export class TricksContest {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    const { w, h, tall } = view;
    const c = (this.routine = ctx.def.routine[ctx.cup]);
    this.tall = tall;
    this.floorY = tall ? h - 150 : h - 62;
    this.x = Math.round(w / 2);
    stage(scene, { floorY: this.floorY, spotX: this.x });
    this.cy = this.floorY - (tall ? 190 : 104);
    this.r = tall ? 20 : 14;
    this.pet = ctx.makePet(this.x, this.floorY + 14).setScale(tall ? 2 : 1.6);
    this.home = { y: this.pet.y, scale: this.pet.scaleX };
    this.star = scene.add.image(this.x, this.cy, 'game_props', frameIndex('game_props', 'star')).setScale(tall ? 2 : 1.4).setDepth(30);
    this.target = scene.add.circle(this.x, this.cy, this.r).setStrokeStyle(2, 0xfffaf2).setDepth(29);
    this.label = new PixelText(scene, this.x, this.cy - this.r - (tall ? 64 : 34), '', { color: COLORS.gold, origin: [0.5, 1] }).setDepth(31);
    const known = gameState.learned;
    let at = 1400 + c.close;
    let last = null;
    this.moves = Array.from({ length: c.count }, (_, i) => {
      const pool = known.length > 1 ? known.filter((t) => t !== last) : known;
      const trick = (last = Phaser.Utils.Array.GetRandom(pool));
      const double = i > 1 && Math.random() < c.doubles;
      const rings = [at, ...(double ? [at + SECOND] : [])].map((when) => ({ at: when, c: scene.add.circle(this.x, this.cy, this.r).setStrokeStyle(3, double ? 0x8fd3ff : 0xffd23f).setDepth(32).setVisible(false) }));
      at += c.close + c.rest + (double ? SECOND : 0);
      return { trick, double, rings, name: gameState.content.tricks.tricks[trick]?.name ?? 'Trick' };
    });
    this.rings = this.moves.flatMap((m) => m.rings.map((r) => Object.assign(r, { move: m })));
    this.end = at - c.close + 500;
    this.t = 0;
    this.keys = scene.input.keyboard.addKeys('SPACE,ENTER');
    this.onKey = () => this.press();
    for (const k of Object.values(this.keys)) k.on('down', this.onKey);
    scene.input.on('pointerdown', this.onPointer, this);
    this.status();
  }

  status() { this.ctx.setStatus(`${this.moves.filter((m) => m.rings.every((r) => r.done)).length}/${this.moves.length}`); }

  start() { this.running = true; }

  stop() {
    this.running = false;
    this.pose?.stop();
    this.pet.setPosition(this.x, this.home.y).setAngle(0).setScale(this.home.scale);
    this.pet.anim('idle');
  }

  onPointer(p) { if (p.worldY > (this.tall ? 40 : 28)) this.press(); }

  press() {
    if (!this.running) return;
    const ring = this.rings.find((r) => !r.done);
    if (!ring || this.t < ring.at - EARLY) return;
    const g = grade(this.ctx.def, this.t - ring.at);
    this.close(ring, g);
  }

  close(ring, g) {
    ring.done = true;
    ring.c.setVisible(false);
    this.ctx.judge(g.worth, g.grade, this.x + (this.tall ? 0 : 64), this.cy + 8);
    this.status();
    if (g.grade === 'miss') {
      this.pet.anim('sad', false);
      this.ctx.sfx('miss');
      return;
    }
    this.ctx.sfx(g.grade === 'perfect' ? 'golden' : 'catch');
    this.scene.tweens.add({ targets: this.star, scale: this.star.scale * 1.35, duration: 90, yoyo: true });
    this.perform(ring.move.trick);
  }

  /** A quick version of the trick. */
  perform(id) {
    this.pose?.stop();
    this.pet.setPosition(this.x, this.home.y).setAngle(0).setScale(this.home.scale);
    const { scene, pet } = this;
    const back = () => { pet.setPosition(this.x, this.home.y).setAngle(0); if (this.running) pet.anim('idle'); };
    const go = (props, anim = 'happy') => {
      pet.anim(anim, false);
      this.pose = scene.tweens.add({ targets: pet, duration: 220, ease: 'Sine.Out', ...props, onComplete: back });
    };
    const up = this.home.y - (this.tall ? 60 : 36);
    if (id === 'spin') { let n = 0; go({ x: this.x, duration: 90, repeat: 5, onRepeat: () => pet.face(n++ % 2 ? 1 : -1) }); }
    else if (id === 'high_jump') go({ y: up, yoyo: true });
    else if (id === 'roll_over') go({ angle: 360, duration: 460 });
    else if (id === 'backflip') go({ y: up, angle: -180, yoyo: false, duration: 230, onComplete: () => { this.pose = scene.tweens.add({ targets: pet, y: this.home.y, angle: -360, duration: 230, onComplete: back }); } });
    else if (id === 'play_dead') go({ x: this.x, duration: 520 }, 'sleep');
    else if (id === 'dance') go({ x: this.x, duration: 520 }, 'dance');
    else go({ x: this.x, duration: 480 }, 'sit');
  }

  update(dt) {
    if (!this.running) return;
    this.t += dt;
    const { close } = this.routine;
    for (const r of this.rings) {
      if (r.done) continue;
      const left = r.at - this.t;
      if (left > close) break;
      if (left < -this.ctx.def.grades.ok.ms) { this.close(r, { grade: 'miss', worth: 0 }); continue; }
      r.c.setVisible(true).setRadius(this.r + Math.max(-4, (left / close) * (this.tall ? 74 : 62)));
      if (r === r.move.rings[0] || r.move.rings[0].done) this.label.setText(r.move.double ? `${r.move.name} - twice!` : r.move.name);
    }
    if (this.t >= this.end) {
      this.endText = 'What a show!';
      this.ctx.finish();
    }
  }

  destroy() {
    for (const k of Object.values(this.keys)) k.off('down', this.onKey);
    this.scene.input.off('pointerdown', this.onPointer, this);
  }
}
