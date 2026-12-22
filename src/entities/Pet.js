import Phaser from 'phaser';
import { DEPTH } from '../config/constants.js';
import { animKey } from '../systems/AnimationSystem.js';
import { AnimationStateMachine, ANIM_STATES } from '../systems/AnimationStateMachine.js';
import { Data, frameIndex } from '../data/index.js';
import { sfx } from '../systems/sfx.js';
import { voiceRate } from '../systems/soundscape.js';
import { gameState } from '../core/GameState.js';
import { Outfit } from './Outfit.js';
import { mudSheet } from '../systems/MudSheets.js';
import { LookCover } from './LookCover.js';

/**
 * The on-screen VIEW of a pet. It owns sprites and movement only; identity, needs and
 * personality live in GameState. The HomeScene has exactly one for the player's pet, which is
 * carried between rooms rather than recreated per room; the other pets in a room each have one
 * inside their Companion.
 */
export class Pet {
  constructor(scene, { creature, spriteDef = null, stage = 'baby', speed, x, y, facing = 1, record = null }) {
    this.scene = scene;
    this.record = record; // (null = the player's pet)
    this.creature = creature;
    this.spriteDef = spriteDef ?? creature.sprites[stage] ?? creature.sprites.baby;
    this.speed = speed;
    this.x = x;
    this.y = y;
    this.facing = facing;
    this.motion = null;
    this.manual = null; // {vx, vy} while driven by keyboard
    this.depthOverride = null;
    this.alpha = 1;

    this.shadow = scene.add.image(x, y, 'shadow_small').setOrigin(0.5, 0.5);
    this.sprite = scene.add.sprite(x, y, this.spriteDef.key, 0).setOrigin(0.5, 1);
    this.sprite.setInteractive(this.hitArea(), Phaser.Geom.Rectangle.Contains);
    this.sprite.input.cursor = 'pointer';
    this.sprite.setData('kind', 'pet');
    // Phaser destroys scene objects on shutdown before our own cleanup runs; after that,
    // late callbacks (e.g. a cancelled walk) must not touch the sprite.
    this.destroyed = false;
    this.sprite.once(Phaser.GameObjects.Events.DESTROY, () => { this.destroyed = true; });
    this.emote = scene.add.image(x, y, 'emotes', 0).setOrigin(0.5, 1).setDepth(DEPTH.EMOTE).setVisible(false);
    // icon drawn inside a "thought" emote (need requests, food cravings)
    this.thoughtIcon = scene.add.image(x, y, 'icons', 0).setOrigin(0.5, 0.5).setDepth(DEPTH.EMOTE + 1).setVisible(false);
    // Care visuals (Phase 4): dirt overlay, sick tint, ambient fx. See setCareState().
    this.dirt = scene.add.sprite(x, y, '__DEFAULT').setOrigin(0.5, 1).setVisible(false); // mud, made from the sheet (MudSheets)
    // its own coat pattern, eye colour and trait (ADR-51), made from the sheet too (PetLooks)
    this.cover = new LookCover(scene, this.sprite);
    // Phase 7: wearables, and a pose for tricks (lifted off the floor, turned, squashed)
    this.outfit = new Outfit(scene, this.sprite, { oneEyed: creature.oneEyed });
    this.pose = { lift: 0, angle: 0, sx: 1, sy: 1 };
    this.care = { dirt: 0, sick: false, tired: false };
    this.baseSpeed = speed;
    this.careSpeed = 1;
    this.speedBoost = 1;
    this.careTimer = scene.time.addEvent({ delay: 2600, loop: true, callback: () => this.careFx() });

    this.clips = creature.animations;
    this.sleepStyle = null;
    // All animation changes go through the state machine; nothing else calls sprite.play().
    this.anim = new AnimationStateMachine(
      { play: (name, loop) => !this.destroyed && this.sprite.play(animKey(this.spriteDef.key, this.clipFor(name)), loop) },
      Object.keys(creature.animations),
    );
    this.sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, (a) => {
      const prefix = `${this.spriteDef.key}:`;
      if (a.key.startsWith(prefix)) this.anim.handleComplete(a.key.slice(prefix.length));
    });
    // footsteps: the walk clip says on which of its frames a foot lands ("steps")
    this.onStep = null;
    const steps = new Set(creature.animations.walk?.steps ?? []);
    this.sprite.on(Phaser.Animations.Events.ANIMATION_UPDATE, (a, frame) => {
      if (this.onStep && this.isMoving && a.key === animKey(this.spriteDef.key, 'walk') && steps.has(frame.index - 1)) this.onStep();
    });
    this.face(facing);
    this.anim.set('idle');
    this.sync();
  }

  get isMoving() { return !!this.motion || !!this.manual; }
  /** Frame height: older stages use bigger frames, so emotes etc. sit higher. */
  get height() { return this.spriteDef.frameHeight; }

  /** Generous hit box (frame-local coords) so the pet is easy to tap on phones. */
  hitArea() {
    const w = this.spriteDef.frameWidth, h = this.spriteDef.frameHeight;
    return new Phaser.Geom.Rectangle(Math.round(w * 0.1), Math.round(h * 0.125), Math.round(w * 0.8), Math.round(h * 0.875));
  }

  /** Swap to another sheet (grew up / evolved), keeping the current animation state. */
  setLook(spriteDef, speed = null) {
    if (this.destroyed || spriteDef === this.spriteDef) return;
    this.spriteDef = spriteDef;
    this.sprite.setTexture(spriteDef.key, 0);
    this.sprite.input.hitArea = this.hitArea();
    this.setCareState({ ...this.care, speedMultiplier: this.careSpeed });
    if (speed) {
      this.baseSpeed = speed;
      this.speed = this.baseSpeed * this.careSpeed * this.speedBoost;
    }
    this.anim.refresh();
    this.face(this.facing);
    this.sync();
  }
  /**
   * The clip that shows a state. Sleep has three ways (ADR-50): the plain one, curled up and sprawled
   * out; `sleepStyle` picks one and the state stays 'sleep' for everything else.
   */
  clipFor(name) {
    if (name === 'sleep' && this.sleepStyle && this.clips[this.sleepStyle]) return this.sleepStyle;
    return name;
  }

  /** 'sleep_curl' | 'sleep_sprawl' | null (plain). Changes the clip at once if it is asleep. */
  setSleepStyle(style) {
    if (this.sleepStyle === style) return;
    this.sleepStyle = style;
    if (this.anim.base === 'sleep' && !this.anim.oneShot) this.anim.refresh();
  }

  get currentAnim() { return this.anim.state; }
  get animName() { return this.anim.state; }

  /** Looping states become the new base; one-shots play over it (fire-and-forget). */
  play(name) {
    if (this.destroyed) return this;
    if (ANIM_STATES[name]?.loop) this.anim.set(name);
    else this.anim.trigger(name);
    return this;
  }

  /** Play a one-shot; resolves true when done, false if refused, interrupted or cancelled. */
  playOnce(name, token) {
    if (this.destroyed) return Promise.resolve(false);
    const p = this.anim.trigger(name);
    if (!token) return p;
    const off = token.onCancel(() => this.anim.interrupt());
    return p.finally(off);
  }

  face(dir) {
    if (!dir) return;
    this.facing = dir > 0 ? 1 : -1;
    const nativeRight = this.spriteDef.facing !== 'left';
    this.sprite.setFlipX(nativeRight ? this.facing < 0 : this.facing > 0);
  }

  faceTowards(x) {
    if (Math.abs(x - this.x) > 1) this.face(Math.sign(x - this.x));
  }

  /** Walk along waypoints. Resolves true on arrival, false if interrupted. */
  walkTo(points, token) {
    const path = (Array.isArray(points) ? points : [points]).map((p) => ({ x: p.x, y: p.y }));
    this.stopMotion(false);
    return new Promise((resolve) => {
      if (!path.length) return resolve(true);
      this.motion = { path, resolve };
      this.anim.set('walk');
      if (token) {
        const off = token.onCancel(() => this.stopMotion(false));
        this.motion.off = off;
      }
    });
  }

  stopMotion(arrived) {
    const m = this.motion;
    if (!m) return;
    this.motion = null;
    m.off?.();
    if (this.anim.base === 'walk') this.anim.set('idle');
    m.resolve(arrived);
  }

  /** Teleport (used for hopping onto furniture and restoring saves). */
  setPosition(x, y) {
    this.x = x;
    this.y = y;
    this.sync();
  }

  update(delta) {
    const dt = delta / 1000;
    if (this.manual) {
      const { vx, vy, bounds, blocked } = this.manual;
      if (vx || vy) {
        const len = Math.hypot(vx, vy);
        const nx = Phaser.Math.Clamp(this.x + (vx / len) * this.speed * 1.25 * dt, bounds.x1, bounds.x2);
        const ny = Phaser.Math.Clamp(this.y + (vy / len) * this.speed * 1.25 * dt, bounds.y1, bounds.y2);
        // slide along furniture instead of walking through it
        if (!blocked?.(nx, ny)) { this.x = nx; this.y = ny; }
        else if (!blocked?.(nx, this.y)) this.x = nx;
        else if (!blocked?.(this.x, ny)) this.y = ny;
        if (vx) this.face(vx);
        this.anim.set('walk');
      } else if (this.anim.base === 'walk') {
        this.anim.set('idle');
      }
    } else if (this.motion) {
      const target = this.motion.path[0];
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.hypot(dx, dy);
      const step = this.speed * dt;
      if (Math.abs(dx) > 0.5) this.face(dx);
      if (dist <= step) {
        this.x = target.x;
        this.y = target.y;
        this.motion.path.shift();
        if (!this.motion.path.length) this.stopMotion(true);
      } else {
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
      }
    }

    this.anim.update(delta);
    this.sync();
  }

  sync() {
    if (this.destroyed) return;
    const x = Math.round(this.x);
    const y = Math.round(this.y);
    const depth = this.depthOverride ?? DEPTH.WORLD + y;
    const { lift, angle, sx, sy } = this.pose;
    const turn = Phaser.Math.DegToRad(angle);
    // turning happens around the middle of the body, not around the feet
    const mid = angle ? this.height * 0.34 : 0;
    this.sprite.setPosition(x - Math.sin(turn) * mid, y - lift - mid + Math.cos(turn) * mid).setDepth(depth + 0.5)
      .setRotation(turn).setScale(sx, sy);
    this.shadow.setPosition(x, y - 1).setDepth(depth + 0.4);
    this.emote.setPosition(x + this.facing * 6, y - this.height + 5);
    this.thoughtIcon.setPosition(this.emote.x, this.emote.y - 11);
    if (this.dirt.visible && String(this.dirt.frame.name) !== String(this.sprite.frame.name)) this.dirt.setFrame(this.sprite.frame.name);
    this.cover.sync(depth + 0.55);
    this.dirt.setPosition(this.sprite.x, this.sprite.y).setDepth(depth + 0.6).setFlipX(this.sprite.flipX).setRotation(turn).setScale(sx, sy);
    this.outfit.sync();
  }

  /** Its own look (ADR-51): { pattern, eyes, habit, trait } or null for none. */
  setPetLook(look) {
    if (this.destroyed) return;
    this.cover.set(look);
    this.sync();
  }

  /** Dress the pet: { head, face, neck } item ids. */
  setOutfit(outfit) {
    if (this.destroyed) return;
    this.bell = outfit?.neck === 'bell_collar';
    this.outfit.set(outfit);
  }

  resetPose() {
    Object.assign(this.pose, { lift: 0, angle: 0, sx: 1, sy: 1 });
    this.sync();
  }

  /**
   * Swimming (ADR-50): everything below the water line is hidden, and the shadow with it. y in world
   * pixels, or null to show the whole pet again.
   */
  setWaterline(y) {
    if (this.destroyed) return this;
    this.waterMask?.destroy();
    this.waterMask = null;
    const parts = [this.sprite, this.dirt, this.cover.img, ...Object.values(this.outfit.pieces ?? {})];
    if (y === null) {
      for (const p of parts) p.clearMask();
      this.shadow.setVisible(true);
      return this;
    }
    const shape = this.scene.make.graphics({ add: false }).fillStyle(0xffffff).fillRect(-2000, y - 4000, 6000, 4000);
    this.waterMask = shape;
    const mask = shape.createGeometryMask();
    for (const p of parts) p.setMask(mask);
    this.shadow.setVisible(false);
    return this;
  }

  /** Fade the whole pet (sprite + shadow), e.g. when stepping through a doorway. */
  setAlpha(a) {
    if (this.destroyed) return this;
    this.alpha = a;
    this.sprite.setAlpha(a);
    this.shadow.setAlpha(a);
    this.dirt.setAlpha(a);
    this.cover.sync();
    this.outfit.sync();
    return this;
  }

  /**
   * Show how the pet is doing: dirt level 0-2 (overlay + stink/flies), sick (pale-green tint,
   * sneezes, slower), tired (slower, yawns). State comes from GameState via HomeScene.
   */
  setCareState({ dirt = 0, sick = false, tired = false, speedMultiplier = 1 }) {
    if (this.destroyed) return;
    this.care = { dirt, sick, tired };
    this.dirt.setVisible(dirt > 0);
    if (dirt > 0) {
      const key = mudSheet(this.scene.textures, this.spriteDef.key, dirt);
      if (this.dirt.texture.key !== key) this.dirt.setTexture(key, this.sprite.frame.name);
    }
    if (sick) this.sprite.setTint(0xdcf0cc);
    else this.sprite.clearTint();
    this.careSpeed = speedMultiplier;
    this.speed = this.baseSpeed * this.careSpeed * this.speedBoost;
  }

  /** Temporary speed-up (e.g. running after the feather wand). */
  setSpeedBoost(boost = 1) {
    this.speedBoost = boost;
    this.speed = this.baseSpeed * this.careSpeed * this.speedBoost;
  }

  /** Occasional ambient particles for the current care state. */
  careFx() {
    if (this.destroyed || this.alpha < 1 || !this.sprite.visible) return;
    const { dirt, sick, tired } = this.care;
    if (this.bell && this.isMoving) sfx('coin', { volume: 0.35, rate: 1.7 });
    if (dirt >= 2 && Math.random() < 0.7) this.burst(Math.random() < 0.5 ? 'stink' : 'fly', 1, { spread: 7, rise: 10 });
    else if (dirt === 1 && Math.random() < 0.25) this.burst('dust', 1, { spread: 6, rise: 6 });
    if (sick && Math.random() < 0.35) {
      this.burst('drop', 2, { spread: 4, rise: 6, delayStep: 60 });
      if (Math.random() < 0.4 && !this.emote.visible) this.showEmote('sick', 1400);
    } else if (tired && !this.motion && Math.random() < 0.2 && !this.emote.visible) {
      this.showEmote('sleep', 1200);
    }
  }

  /** Thought bubble with an icon inside: a need icon (icons sheet) or a food (food sheet). */
  showThought(sheet, frame, duration = 2600) {
    if (this.destroyed) return;
    this.showEmote('thought', duration);
    const icon = this.thoughtIcon;
    this.scene.tweens.killTweensOf(icon);
    icon.setTexture(sheet, frame).setScale(sheet === 'food' ? 0.625 : 1).setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: icon, alpha: 1, duration: 160 });
    this.scene.tweens.add({ targets: icon, alpha: 0, delay: duration, duration: 220, onComplete: () => icon.setVisible(false) });
  }

  showEmote(name, duration = 1600) {
    if (this.destroyed) return;
    if (name !== 'thought') this.thoughtIcon?.setVisible(false);
    const e = this.emote;
    this.scene.tweens.killTweensOf(e);
    e.setFrame(frameIndex('emotes', name)).setVisible(true).setAlpha(0);
    const sound = Data.sounds.emotes[name];
    if (sound) sfx(sound);
    const baseY = Math.round(this.y) - this.height + 5;
    e.y = baseY + 4;
    this.scene.tweens.add({ targets: e, alpha: 1, y: baseY, duration: 160, ease: 'Back.Out' });
    this.scene.tweens.add({ targets: e, alpha: 0, delay: duration, duration: 220, onComplete: () => e.setVisible(false) });
  }

  /** The creature's own little sound. mood: happy | asking | sad | sleepy | neutral. */
  speak(mood = 'neutral', volume = 1) {
    if (this.creature.voice) sfx(this.creature.voice, { rate: voiceRate((this.record ?? gameState.pet)?.stage, mood), volume });
  }

  /** Floating particles (hearts, sparkles, notes, z's) that drift up and fade. */
  burst(fx, count = 3, { spread = 10, rise = 18, delayStep = 120 } = {}) {
    if (this.destroyed) return;
    for (let i = 0; i < count; i++) {
      const px = Math.round(this.x + (Math.random() - 0.5) * spread * 2);
      const py = Math.round(this.y - 20 - Math.random() * 4);
      const img = this.scene.add.image(px, py, 'fx', frameIndex('fx', fx)).setDepth(DEPTH.FX).setAlpha(0);
      this.scene.tweens.add({
        targets: img,
        alpha: { from: 1, to: 0 },
        y: py - rise,
        x: px + (Math.random() - 0.5) * 8,
        delay: i * delayStep,
        duration: 900 + Math.random() * 300,
        ease: 'Sine.Out',
        onComplete: () => img.destroy(),
      });
    }
  }

  destroy() {
    this.destroyed = true;
    this.stopMotion(false);
    this.careTimer?.remove(false);
    this.sprite.destroy();
    this.shadow.destroy();
    this.emote.destroy();
    this.thoughtIcon.destroy();
    this.dirt.destroy();
    this.cover.destroy();
    this.outfit.destroy();
  }
}
