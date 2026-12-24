import Phaser from 'phaser';
import { COLORS } from '../config/constants.js';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { PixelText } from '../ui/PixelText.js';
import { castDepth, reel } from '../systems/FishingSystem.js';

const DEPTHS = ['near', 'middle', 'deep'];
const SIZE = 1.5; // the fish are drawn this big

/**
 * Fishing at the garden pond (ADR-52), with one button (Space, mouse or finger): stop the bar to cast,
 * press when the float goes under, then hold to reel in and let go while the fish pulls. Fish are
 * chosen by FishingSystem and written in the fish book the moment they are landed.
 */
export class Fishing {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.pace = ctx.def.pace;
    this.left = ctx.def.seconds * 1000;
    const { w, h, tall } = view;
    this.tall = tall; // (the field keeps its shape when the phone is turned)
    this.water = tall ? Math.round(h * 0.4) : 128; // the surface
    this.bank = tall ? 74 : 120; // where the grass ends
    this.farX = w - 22;
    this.drawScene(w, h);
    this.pet = ctx.makePet(this.bank - (tall ? 28 : 36), this.water - 1);
    this.pet.face(1);
    this.rodTip = { x: this.bank + 8, y: this.water - (tall ? 46 : 42) };
    this.line = scene.add.graphics().setDepth(24);
    this.bobber = scene.add.image(0, 0, 'event_props', frameIndex('event_props', 'bobber')).setDepth(25).setVisible(false);
    this.fish = scene.add.image(0, 0, 'fish', 0).setDepth(9).setScale(SIZE).setVisible(false);
    this.shade = scene.add.ellipse(0, 0, 26, 9, 0x173a5c, 0.55).setDepth(8).setVisible(false);
    // the gauge: how far to cast, then how tight the line is
    const gw = (this.gaugeW = tall ? 200 : 190);
    this.gx = Math.round((w - gw) / 2);
    this.gy = tall ? h - 74 : h - 30;
    this.gauge = scene.add.graphics().setDepth(40);
    this.tip = new PixelText(scene, w / 2, this.gy - (tall ? 22 : 15), '', { color: COLORS.white, origin: [0.5, 0], align: 'center' }).setDepth(41);
    this.caught = 0;
    this.state = 'idle';
    this.t = 0;
    this.holding = false;
    this.keys = scene.input.keyboard.addKeys('SPACE');
    this.keys.SPACE.on('down', this.press, this);
    this.keys.SPACE.on('up', this.release, this);
    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointerup', this.release, this);
    scene.input.on('pointerupoutside', this.release, this);
    this.status();
    this.drawGauge();
  }

  /** The pond from the side: a grass bank on the left, the bed sloping down to the deep end. */
  drawScene(w, h) {
    const g = this.scene.add.graphics().setDepth(0);
    const y0 = this.water, b = this.bank;
    const night = gameState.fishWhen().phase === 'night';
    const evening = gameState.fishWhen().phase === 'evening';
    const sky = night ? [0x23264a, 0x2f3568, 0x3d4680] : evening ? [0xf7a98b, 0xf9c39a, 0xfcdcae] : [0x9cd7ff, 0xb8e4ff, 0xd6f1ff];
    sky.forEach((c, i) => g.fillStyle(c).fillRect(0, Math.round((y0 * i) / 3), w, Math.ceil(y0 / 3) + 1));
    // the far bank: a hedge
    const hedge = night ? 0x2e5a48 : 0x5fae6e, hedgeHi = night ? 0x3a6d55 : 0x7cc48b;
    for (let x = 0; x < w; x += 22) {
      g.fillStyle(hedge).fillEllipse(x + 8, y0 - 8, 34, 26 + (x % 3) * 5);
      g.fillStyle(hedgeHi).fillEllipse(x + 4, y0 - 14, 14, 8);
    }
    // water, darker with depth
    const shades = [0x4fa3dc, 0x3f8fca, 0x3179b4, 0x27659b, 0x1f5383];
    const bh = (h - y0) / shades.length;
    shades.forEach((c, i) => g.fillStyle(c).fillRect(0, Math.round(y0 + i * bh), w, Math.ceil(bh) + 1));
    g.fillStyle(0xd6f1ff).fillRect(b, y0, w - b, 2);
    // the bed: from the bank down to the deep end
    this.bed = (x) => Phaser.Math.Clamp(y0 + 22 + ((x - b) / (w - b)) * (h - y0 - 50), y0 + 22, h - 26);
    const pts = [{ x: 0, y: h }, { x: 0, y: y0 + 8 }, { x: b, y: y0 + 8 }];
    for (let x = b; x <= w; x += 12) pts.push({ x, y: this.bed(x) + 12 });
    pts.push({ x: w, y: h });
    g.fillStyle(0x8a6a44).fillPoints(pts, true);
    g.fillStyle(0xa5825a);
    for (let x = b + 10; x < w; x += 26) g.fillRect(x, this.bed(x) + 16, 6, 2);
    g.fillStyle(0x4f8f5c);
    for (let x = b + 34; x < w; x += 58) for (let k = 0; k < 3; k++) g.fillRect(x + k * 4, this.bed(x) - 2 - k * 4, 2, 16 + k * 4);
    // the bank with the pet on it
    g.fillStyle(0xb98258).fillRect(0, y0 + 2, b, 22);
    g.fillStyle(0x7cc48b).fillRect(0, y0 - 4, b, 8);
    g.fillStyle(0x5fae6e).fillRect(0, y0 + 3, b, 2);
    // the rod
    g.lineStyle(2, 0x8a5a44).lineBetween(b - 27, y0 - 12, b + 8, y0 - (this.tall ? 46 : 42));
  }

  start() {
    this.running = true;
    this.aim();
  }

  stop() {
    this.running = false;
    this.holding = false;
    this.pet.anim('idle');
  }

  status() {
    this.ctx.setStatus(`Fish ${this.caught}   ${Math.ceil(Math.max(0, this.left) / 1000)}s`);
  }

  say(text, color = COLORS.white) {
    if (this.tip.text === text) return;
    this.tip.setText(text);
    this.tip.setColor(color);
  }

  // ------------------------------------------------------------------ the one button
  onDown(p) {
    if (p.worldY > (this.tall ? 40 : 28)) this.press();
  }

  press() {
    if (!this.running) return;
    this.holding = true;
    if (this.state === 'aim') this.cast();
    else if (this.state === 'wait') this.strike();
  }

  release() { this.holding = false; }

  // ------------------------------------------------------------------ cast, wait, strike
  aim() {
    this.state = 'aim';
    this.t = 0;
    this.pulling = false;
    this.bobber.setVisible(false);
    this.fish.setVisible(false);
    this.shade.setVisible(false);
    this.line.clear();
    this.say('Cast: press when the bar is where you want it');
  }

  /** The bar runs up and down: 0 at the edge, 1 at the deep end. */
  get power() { return 1 - Math.abs(((this.t * 0.00085 * this.pace) % 2) - 1); }

  cast() {
    const p = this.power;
    this.depth = castDepth(p);
    this.castX = Math.round(this.bank + 26 + p * (this.farX - this.bank - 30));
    this.state = 'fly';
    this.t = 0;
    this.say(`A ${DEPTHS[this.depth] === 'near' ? 'short' : DEPTHS[this.depth] === 'middle' ? 'good' : 'long'} cast...`);
    this.ctx.sfx('jump', { volume: 0.5, rate: 1.4 });
    this.pet.anim('happy', false);
    this.bobber.setVisible(true).setPosition(this.rodTip.x, this.rodTip.y);
  }

  land() {
    this.state = 'wait';
    this.t = 0;
    this.pet.anim('idle');
    this.ctx.sfx('splash', { volume: 0.4, rate: 1.3 });
    this.bite = gameState.nextBite(this.depth);
    const quick = 1 / this.pace;
    this.nibbles = Array.from({ length: Phaser.Math.Between(0, 2) }, (_, i) => 900 + i * 800 + Phaser.Math.Between(0, 400));
    this.biteAt = (this.nibbles.at(-1) ?? 500) + Phaser.Math.Between(900, 1900);
    this.window = Phaser.Math.Linear(1050, 700, this.bite.def.fight) * quick;
    this.bitten = false;
    this.say('Wait for the float to go under...');
    const y = Math.min(this.bed(this.castX) - 6, this.water + 60);
    this.shade.setPosition(this.farX + 20, y).setVisible(true).setScale(this.bite.def.junk ? 0.6 : 0.7 + this.bite.def.fight * 0.7, 1);
  }

  strike() {
    if (this.bitten) return this.hook();
    // too early: the fish is off
    this.say('Too soon! It was only sniffing.', COLORS.gold);
    this.ctx.sfx('miss', { volume: 0.6 });
    this.pause(1000);
  }

  hook() {
    this.state = 'reel';
    this.t = 0;
    this.rope = { distance: 1, tension: 0.15 };
    this.pullIn = Phaser.Math.Between(900, 1500);
    this.pulling = false;
    this.ctx.sfx('catch');
    this.shade.setVisible(false);
    this.fish.setFrame(this.fishFrame(this.bite.id)).setVisible(true).setFlipX(true).setTint(0x9fc4e6); // (a shape in the water)
    this.fishY = Math.min(this.bed(this.castX) - 8, this.water + 34 + this.depth * 16);
    this.pet.anim('look', false);
  }

  /** The order of fishing.json is the order of the sheet. */
  fishFrame(id) { return Object.keys(gameState.content.fishing.fish).indexOf(id); }

  pause(ms) {
    this.state = 'pause';
    this.shade.setVisible(false);
    this.scene.time.delayedCall(ms, () => {
      this.card?.destroy();
      this.card = null;
      this.pet.anim('idle');
      if (this.running) this.aim();
    });
  }

  snapped() {
    this.ctx.sfx('aww', { volume: 0.6 });
    this.say('The line got too tight. It swam off!', COLORS.gold);
    this.pet.anim('sad', false);
    this.fish.setFlipX(false);
    this.scene.tweens.add({ targets: this.fish, x: this.farX + 40, duration: 600, onComplete: () => this.fish.setVisible(false) });
    this.bobber.setVisible(false);
    this.line.clear();
    this.pause(1300);
  }

  landed() {
    const { id, size } = this.bite;
    const r = gameState.catchFish(id, size);
    this.caught += r.def.junk ? 0 : 1;
    this.ctx.sfx(r.def.junk ? 'bonk' : r.isNew || r.def.points >= 7 ? 'fanfare' : 'find');
    this.pet.anim(r.def.junk ? 'look' : 'happy', false);
    this.fish.setVisible(false);
    this.bobber.setVisible(false);
    this.line.clear();
    this.ctx.addPoints(r.points, this.bank - 20, this.water - 58);
    const x = view.w / 2, y = this.water - (this.tall ? 104 : 74);
    const big = this.scene.add.image(0, 0, 'fish', this.fishFrame(id)).setScale(2);
    const text = new PixelText(this.scene, 0, 20, r.def.junk ? 'An old boot!' : `${r.def.label}, ${size} cm`, { color: COLORS.white, origin: [0.5, 0] });
    const extra = r.isNew ? `New in the fish book! +${r.coins} coins` : r.record ? 'Your biggest one yet!' : '';
    const more = new PixelText(this.scene, 0, 32, extra, { color: COLORS.gold, origin: [0.5, 0] });
    const w = Math.max(70, text.textWidth, more.textWidth) + 16;
    this.card = this.scene.add.container(x, Math.max(this.tall ? 66 : 50, y), [this.scene.add.rectangle(0, -20, w, extra ? 66 : 54, COLORS.night, 0.7).setOrigin(0.5, 0), big, text, more]).setDepth(45);
    this.say('');
    this.status();
    this.pause(r.isNew ? 1900 : 1300);
  }

  // ------------------------------------------------------------------ every frame
  update(dt) {
    if (!this.running) return;
    this.left -= dt;
    if (Math.floor(this.left / 1000) !== Math.floor((this.left + dt) / 1000)) this.status();
    // a fish on the hook may still be landed after the bell
    if (this.left <= 0 && (this.state !== 'reel' || this.left < -8000)) {
      this.endText = this.caught ? `${this.caught} fish!` : 'Time to go home!';
      return this.ctx.finish();
    }
    this.t += dt;
    this[`${this.state}Step`]?.(dt);
    this.drawGauge();
  }

  flyStep() {
    const p = Math.min(1, this.t / 520);
    this.bobber.x = Phaser.Math.Linear(this.rodTip.x, this.castX, p);
    this.bobber.y = Phaser.Math.Linear(this.rodTip.y, this.water + 1, p) - Math.sin(p * Math.PI) * 34;
    this.drawLine(this.bobber.x, this.bobber.y);
    if (p >= 1) this.land();
  }

  waitStep() {
    const { t } = this;
    // the shape comes closer
    const k = Math.min(1, t / this.biteAt);
    this.shade.x = Phaser.Math.Linear(this.farX + 20, this.castX, k * k);
    let dip = Math.sin(t / 260) * 1;
    const nib = this.nibbles.find((n) => t >= n && t < n + 220);
    if (nib !== undefined) {
      dip = 3;
      if (this.lastNibble !== nib) { this.lastNibble = nib; this.ctx.sfx('pop', { volume: 0.25, rate: 0.8 }); }
    }
    if (t >= this.biteAt) {
      dip = 9;
      if (!this.bitten) {
        this.bitten = true;
        this.ctx.sfx('splash', { volume: 0.8 });
        this.say('A bite! Press now!', COLORS.gold);
        this.mark = new PixelText(this.scene, this.castX, this.water - 22, '!', { color: COLORS.gold, origin: [0.5, 1], scale: 2 }).setDepth(45);
      }
      if (t > this.biteAt + this.window) {
        this.mark?.destroy();
        this.say('It let go again.', COLORS.gold);
        this.ctx.sfx('miss', { volume: 0.5 });
        return this.pause(900);
      }
    }
    this.bobber.setPosition(this.castX, this.water + 1 + dip);
    this.drawLine(this.castX, this.water + 1 + dip);
  }

  reelStep(dt) {
    this.mark?.destroy();
    const { fight } = this.bite.def;
    this.pullIn -= dt;
    if (this.pullIn <= 0) {
      this.pulling = !this.pulling && fight > 0.1;
      this.pullIn = this.pulling ? Phaser.Math.Between(550, 800) + fight * 700 : Phaser.Math.Between(1000, 1900) - fight * 400;
      if (this.pulling) this.ctx.sfx('splash', { volume: 0.35, rate: 0.8 });
    }
    const end = reel(this.rope, { holding: this.holding, pulling: this.pulling, fight, dt, pace: this.pace });
    const shake = this.pulling ? Math.sin(this.t / 22) * 3 : 0;
    const x = Phaser.Math.Linear(this.bank + 14, this.castX, this.rope.distance) + shake;
    const y = Math.max(this.water + 12, Phaser.Math.Linear(this.water + 12, this.fishY, this.rope.distance));
    this.fish.setPosition(x, y).setAngle(shake * 4);
    this.bobber.setPosition(x - 8, this.water + 4);
    this.drawLine(x - 12, y);
    this.say(this.pulling ? 'It pulls: let go!' : 'Hold to reel it in', this.pulling ? COLORS.danger : COLORS.white);
    if (end === 'snapped') this.snapped();
    else if (end === 'landed') this.landed();
  }

  drawLine(x, y) {
    this.line.clear();
    this.line.lineStyle(1, 0xfffaf2, 0.8).lineBetween(this.rodTip.x, this.rodTip.y, x, y);
  }

  drawGauge() {
    const g = this.gauge.clear();
    const { gx: x, gy: y, gaugeW: w } = this;
    const h = this.tall ? 16 : 12;
    const aiming = this.state === 'aim' || this.state === 'idle';
    if (!aiming && this.state !== 'reel') return;
    g.fillStyle(COLORS.night).fillRect(x - 2, y - 2, w + 4, h + 4);
    if (aiming) {
      [[0, 0.38, 0x8fd3ff], [0.38, 0.74, 0x4fa3dc], [0.74, 1, 0x27659b]].forEach(([a, b, c]) => g.fillStyle(c).fillRect(x + Math.round(a * w), y, Math.round((b - a) * w), h));
      const px = x + Math.round((this.state === 'aim' ? this.power : 0) * (w - 4));
      g.fillStyle(0xffd23f).fillRect(px, y - 4, 4, h + 8);
      g.fillStyle(COLORS.night).fillRect(px + 1, y - 3, 1, h + 6);
      return;
    }
    // the line: green is fine, the hatched end snaps
    const t = this.rope.tension;
    g.fillStyle(0x3a3350).fillRect(x, y, w, h);
    g.fillStyle(0x6b2f45).fillRect(x + Math.round(w * 0.8), y, Math.round(w * 0.2), h);
    g.fillStyle(0xa8475f);
    for (let i = Math.round(w * 0.8); i < w; i += 6) g.fillRect(x + i, y, 2, h);
    g.fillStyle(t > 0.8 ? 0xef4f64 : t > 0.55 ? 0xffd23f : 0x7cc48b).fillRect(x, y + 2, Math.round(Math.min(1, t) * w), h - 4);
  }

  destroy() {
    const { input } = this.scene;
    input.off('pointerdown', this.onDown, this);
    input.off('pointerup', this.release, this);
    input.off('pointerupoutside', this.release, this);
    this.keys.SPACE.off('down', this.press, this);
    this.keys.SPACE.off('up', this.release, this);
  }
}
