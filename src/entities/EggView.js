import Phaser from 'phaser';
import { DEPTH } from '../config/constants.js';
import { frameIndex } from '../data/index.js';
import { sfx } from '../systems/sfx.js';
import { animKey, EGG_FRAMES } from '../systems/AnimationSystem.js';
import { formatCountdown } from '../systems/TimeSystem.js';
import { PixelText } from '../ui/PixelText.js';

/**
 * The incubating egg in the home (view only; the egg record lives in GameState).
 * It shows progress through cracks and increasingly frequent wobbles, and reacts to warming.
 */
export class EggView {
  /** showTime: a small countdown over the egg (the very first egg has one in the HUD instead). */
  constructor(scene, { eggDef, x, y, showTime = false }) {
    this.scene = scene;
    this.def = eggDef;
    this.key = eggDef.sprite.key;
    this.x = Math.round(x);
    this.y = Math.round(y);
    this.crack = -1;
    this.ready = false;
    this.wobbleIn = 1500;
    this.destroyed = false;

    const depth = DEPTH.WORLD + this.y;
    this.nest = scene.add.image(this.x, this.y + 2, 'nest').setOrigin(0.5, 1).setDepth(depth);
    this.glow = scene.add.image(this.x, this.y - 12, 'glow_warm').setDepth(depth + 0.1)
      .setBlendMode(Phaser.BlendModes.ADD).setScale(0.45).setAlpha(0);
    this.sprite = scene.add.sprite(this.x, this.y - 3, this.key, 0).setOrigin(0.5, 1).setDepth(depth + 0.2);
    this.sprite.setInteractive(new Phaser.Geom.Rectangle(4, 2, 24, 30), Phaser.Geom.Rectangle.Contains);
    this.sprite.input.cursor = 'pointer';
    this.sprite.setData('kind', 'egg');
    this.sprite.once(Phaser.GameObjects.Events.DESTROY, () => { this.destroyed = true; });
    this.emote = scene.add.image(this.x, this.y - 36, 'emotes', frameIndex('emotes', 'exclaim'))
      .setOrigin(0.5, 1).setDepth(DEPTH.EMOTE).setVisible(false);
    this.time = showTime ? new PixelText(scene, this.x, this.y - 45, '', { origin: [0.5, 0] }).setDepth(DEPTH.EMOTE) : null;
  }

  /** Apply incubation progress from EggSystem.eggProgress(). */
  setProgress({ crack, ready, progress, remainingMs }) {
    this.progress = progress;
    this.time?.setText(ready ? '' : formatCountdown(remainingMs));
    if (crack !== this.crack) {
      if (this.crack >= 0 && crack > this.crack) sfx('crack');
      this.crack = crack;
      this.sprite.setFrame(EGG_FRAMES.crack[crack]);
      if (crack > 0) this.shellBits(2 + crack);
    }
    if (ready !== this.ready) {
      this.ready = ready;
      this.emote.setVisible(ready);
      this.scene.tweens.killTweensOf([this.emote, this.glow]);
      if (ready) {
        this.scene.tweens.add({ targets: this.emote, y: this.emote.y - 3, duration: 400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        this.scene.tweens.add({ targets: this.glow, alpha: { from: 0.35, to: 0.8 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      } else {
        this.glow.setAlpha(0);
      }
    }
  }

  /** Lean frames only exist for the uncracked egg; cracked eggs shake sideways instead. */
  wobble(strength = 1) {
    if (this.destroyed) return;
    if (this.crack <= 0 && strength <= 1) {
      this.sprite.play(animKey(this.key, 'wobble'));
      this.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => !this.destroyed && this.sprite.setFrame(EGG_FRAMES.crack[Math.max(0, this.crack)]));
      return;
    }
    this.scene.tweens.killTweensOf(this.sprite);
    this.sprite.x = this.x;
    this.scene.tweens.add({
      targets: this.sprite, x: { from: this.x - strength, to: this.x + strength }, duration: 50, yoyo: true, repeat: 2 + strength,
      onComplete: () => { this.sprite.x = this.x; },
    });
  }

  /** Feedback for the player warming the egg. */
  warmFx(gained) {
    this.wobble(1);
    sfx('warm');
    // rapid tapping should not stack dozens of particles into a blob
    const now = this.scene.time.now;
    if (now - (this.lastFx ?? -1e9) < 300) return;
    this.lastFx = now;
    this.scene.tweens.add({ targets: this.glow, alpha: { from: 0.7, to: this.ready ? 0.5 : 0 }, duration: 600 });
    this.float(gained > 0 ? 'heart' : 'sparkle', 2);
  }

  float(fx, count) {
    for (let i = 0; i < count; i++) {
      const px = this.x + Phaser.Math.Between(-8, 8);
      const py = this.y - 24;
      const img = this.scene.add.image(px, py, 'fx', frameIndex('fx', fx)).setDepth(DEPTH.FX);
      this.scene.tweens.add({ targets: img, y: py - 16, alpha: 0, delay: i * 120, duration: 900, ease: 'Sine.Out', onComplete: () => img.destroy() });
    }
  }

  shellBits(count) {
    for (let i = 0; i < count; i++) {
      const img = this.scene.add.image(this.x, this.y - 14, 'fx', frameIndex('fx', 'shell')).setDepth(DEPTH.FX)
        .setTint(Phaser.Display.Color.HexStringToColor(this.def.shellColor).color);
      const dx = Phaser.Math.Between(-16, 16);
      this.scene.tweens.add({ targets: img, x: this.x + dx, duration: 500, ease: 'Linear' });
      this.scene.tweens.add({ targets: img, y: this.y - 22, duration: 180, ease: 'Quad.Out', yoyo: false,
        onComplete: () => this.scene.tweens.add({ targets: img, y: this.y + 2, alpha: 0, duration: 420, ease: 'Quad.In', onComplete: () => img.destroy() }) });
    }
  }

  /** Called every frame: wobbles get more frequent as the egg gets closer to hatching. */
  update(delta) {
    if (this.destroyed) return;
    this.wobbleIn -= delta;
    if (this.wobbleIn > 0) return;
    const p = this.progress ?? 0;
    if (this.ready) {
      this.wobble(2);
      if (Math.random() < 0.5) this.float('sparkle', 1);
      this.wobbleIn = Phaser.Math.Between(700, 1300);
    } else {
      this.wobble(p > 0.66 ? 2 : 1);
      this.wobbleIn = Phaser.Math.Linear(7000, 1800, p) * Phaser.Math.FloatBetween(0.7, 1.3);
    }
  }

  /** Floor the nest covers. */
  get footprint() { return new Phaser.Geom.Rectangle(this.x - 17, this.y - 9, 34, 11); }

  get worldTop() { return { x: this.x, y: this.y - 30 }; }

  destroy() {
    this.destroyed = true;
    for (const o of [this.nest, this.glow, this.sprite, this.emote, this.time]) o?.destroy();
  }
}
