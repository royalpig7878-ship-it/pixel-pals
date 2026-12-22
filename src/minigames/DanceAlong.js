import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { danceMoves } from '../systems/RoomActivities.js';
import { PixelButton } from '../ui/PixelButton.js';
import { PixelText } from '../ui/PixelText.js';
import { COLORS } from '../config/constants.js';
import { stage } from './backdrops.js';

const ARROWS = ['arrow_left', 'arrow_up', 'arrow_down', 'arrow_right'];
const KEYS = ['LEFT', 'UP', 'DOWN', 'RIGHT'];

/**
 * Dance Along (ADR-50), played at the record player: the pet dances a few moves, you copy them in the
 * same order with the arrows. Every round adds a move; a wrong step ends the game. Score = moves copied.
 */
export class DanceAlong {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.left = ctx.def.seconds * 1000;
    const { w, h, tall } = view;
    this.floorY = tall ? h - 150 : 196;
    stage(scene, { floorY: this.floorY, spotX: w / 2 });
    this.pet = ctx.makePet(w / 2, this.floorY + 10).setDepth(5);
    if (tall) this.pet.setScale(1.5);
    this.cue = scene.add.image(w / 2, this.floorY - (tall ? 66 : 48), 'activity_props', 0).setScale(tall ? 2 : 1.5).setDepth(20).setVisible(false);
    this.say = new PixelText(scene, w / 2, tall ? 46 : 32, '', { color: COLORS.cream, origin: [0.5, 0] }).setDepth(20);
    // four arrow pads
    const size = tall ? 52 : 34, gap = tall ? 6 : 8;
    const y = tall ? h - 52 : 246;
    this.pads = ARROWS.map((name, i) => {
      const x = w / 2 + (i - 1.5) * (size + gap);
      const b = new PixelButton(scene, x, y, size, tall ? 44 : 26, '', () => this.step(i)).setDepth(30);
      const icon = scene.add.image(x, y, 'activity_props', frameIndex('activity_props', name)).setDepth(31).setScale(tall ? 1.6 : 1);
      return { b, icon };
    });
    this.keys = scene.input.keyboard.addKeys(KEYS.join(','));
    KEYS.forEach((k, i) => this.keys[k].on('down', () => this.step(i)));
    this.seed = Date.now();
    this.round = 0;
    this.listening = false;
    ctx.setStatus('');
  }

  start() {
    this.running = true;
    this.nextRound();
  }

  stop() {
    this.running = false;
    this.listening = false;
  }

  /** The pet shows the moves, one more than last time. */
  nextRound() {
    if (!this.running) return;
    this.round += 1;
    this.moves = danceMoves(this.seed, this.round + 2);
    this.copied = 0;
    this.listening = false;
    this.say.setText(`Round ${this.round}: watch!`);
    const beat = Math.max(330, 620 - this.round * 25);
    this.moves.forEach((m, i) => this.scene.time.delayedCall(500 + i * beat, () => this.show(m, beat)));
    this.scene.time.delayedCall(500 + this.moves.length * beat + 150, () => {
      if (!this.running) return;
      this.cue.setVisible(false);
      this.pet.anim('idle');
      this.say.setText('Your turn!');
      this.listening = true;
    });
  }

  /** One move: the pet and the arrow above it. */
  show(m, beat) {
    if (!this.running) return;
    this.cue.setFrame(frameIndex('activity_props', ARROWS[m])).setVisible(true).setAlpha(1);
    this.scene.tweens.add({ targets: this.cue, alpha: 0.4, duration: beat * 0.8 });
    this.ctx.sfx('click', { volume: 0.6 });
    this.move(m);
  }

  move(m) {
    const p = this.pet;
    this.scene.tweens.killTweensOf(p);
    const base = this.floorY + 10;
    p.y = base;
    if (m === 0 || m === 3) {
      p.face(m === 0 ? -1 : 1);
      p.anim('dance', false);
      this.scene.tweens.add({ targets: p, x: view.w / 2 + (m === 0 ? -10 : 10), duration: 140, yoyo: true });
    } else if (m === 1) {
      p.anim('happy', false);
      this.scene.tweens.add({ targets: p, y: base - 12, duration: 150, yoyo: true, ease: 'Quad.Out' });
    } else {
      p.anim('sit', false);
    }
    this.pads[m].icon.setTint(0xffd23f);
    this.scene.time.delayedCall(180, () => this.pads[m].icon.clearTint());
  }

  step(i) {
    if (!this.running || !this.listening) return;
    this.move(i);
    if (i !== this.moves[this.copied]) {
      this.listening = false;
      this.ctx.sfx('bonk');
      this.pet.anim('sad', false);
      this.say.setText('Oops! Wrong step.');
      this.endText = this.round > 1 ? `${this.round - 1} round${this.round > 2 ? 's' : ''} danced!` : 'Nice try!';
      this.scene.time.delayedCall(700, () => this.ctx.finish());
      return;
    }
    this.copied += 1;
    this.ctx.addPoints(1, this.pet.x, this.pet.y - 40);
    if (this.copied === this.moves.length) {
      this.listening = false;
      this.ctx.sfx('golden');
      this.say.setText('Perfect!');
      this.scene.time.delayedCall(700, () => this.nextRound());
    }
  }

  update(dt) {
    if (!this.running) return;
    this.left -= dt;
    this.ctx.setStatus(`${Math.ceil(Math.max(0, this.left) / 1000)}s`);
    if (this.left <= 0) this.ctx.finish();
  }

  destroy() {
    for (const k of KEYS) this.keys[k].removeAllListeners();
  }
}
