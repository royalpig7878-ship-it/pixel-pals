import Phaser from 'phaser';
import { orBaby } from '../systems/CreatureSheets.js';
import { SCENES, EVENTS, GAME_WIDTH, GAME_HEIGHT, COLORS } from '../config/constants.js';
import { frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { animKey } from '../systems/AnimationSystem.js';
import { fillName } from '../systems/ProgressionSystem.js';
import { sfx, music, ambience } from '../systems/sfx.js';
import { TOUCH } from '../config/device.js';
import { NineSlice } from '../ui/NineSlice.js';
import { PixelText } from '../ui/PixelText.js';
import { PixelButton, MenuList } from '../ui/PixelButton.js';
import { BerryCatch } from '../minigames/BerryCatch.js';
import { MemoryMatch } from '../minigames/MemoryMatch.js';
import { HopHop } from '../minigames/HopHop.js';
import { BallCatch } from '../minigames/BallCatch.js';
import { TreasureHunt } from '../minigames/TreasureHunt.js';
import { Outfit } from '../entities/Outfit.js';

const GAMES = { berry_catch: BerryCatch, memory_match: MemoryMatch, hop_hop: HopHop, ball_catch: BallCatch, treasure_hunt: TreasureHunt };
const SHORT = { hunger: 'Food', happiness: 'Joy', energy: 'Energy', hygiene: 'Clean', health: 'Health', affection: 'Love' };

/**
 * Hosts one mini-game over the paused home (Phase 6, ADR-24): intro card, 3-2-1, the game,
 * then the results (stars, coins, item, need changes). Games live in src/minigames/ and only
 * report points; all rewards go through GameState.finishMiniGame().
 */
export class MiniGameScene extends Phaser.Scene {
  constructor() {
    super(SCENES.MINIGAME);
  }

  init({ gameId }) {
    this.gameId = gameId;
    this.def = gameState.content.minigames.games[gameId];
    this.state = 'intro';
    this.points = 0;
    this.result = null;
    this.game_ = null;
    // the scene object is reused for every game: reset per-run flags
    this.closing = false;
  }

  create() {
    this.cameras.main.fadeIn(250, 26, 20, 35);
    music('games');
    ambience(null);
    const name = gameState.pet.name;
    const ctx = {
      def: this.def,
      petName: name,
      spriteDef: orBaby(this, gameState.spriteDef, gameState.creature),
      makePet: (x, y) => this.makePet(x, y),
      addPoints: (n, x, y) => this.addPoints(n, x, y),
      setStatus: (text) => this.statusText.setText(text),
      finish: () => this.endGame(),
      sfx,
    };

    // HUD
    this.hud = this.add.container(0, 0).setDepth(80);
    const bar = new NineSlice(this, 4, 4, GAME_WIDTH - 8, 20, 'panels', 1);
    this.titleText = new PixelText(this, 12, 10, this.def.name, { color: COLORS.white });
    this.scoreText = new PixelText(this, GAME_WIDTH / 2, 10, 'Score 0', { color: COLORS.gold, origin: [0.5, 0] });
    this.statusText = new PixelText(this, GAME_WIDTH - 32, 10, '', { color: COLORS.white, origin: [1, 0] });
    const quit = new PixelButton(this, GAME_WIDTH - 16, 14, 20, 18, 'x', () => this.quit());
    this.hud.add([bar, this.titleText, this.scoreText, this.statusText, quit]);

    try {
      this.game_ = new GAMES[this.gameId](this, ctx);
    } catch (err) {
      // never leave the home paused behind a broken game
      console.error('[MiniGame]', err);
      this.game_ = null;
      this.close();
      return;
    }

    this.showIntro(name);
    this.keys = this.input.keyboard.addKeys('ESC');
    this.keys.ESC.on('down', () => (this.state === 'results' ? this.close() : this.quit()));
  }

  // ------------------------------------------------------------------ shared helpers for games
  /** The player's pet as a plain sprite (with the same art and animations as at home). */
  makePet(x, y) {
    const def = orBaby(this, gameState.spriteDef, gameState.creature);
    const s = this.add.sprite(x, y, def.key, 0).setOrigin(0.5, 1).setDepth(20);
    const nativeRight = def.facing !== 'left';
    s.face = (dir) => s.setFlipX(nativeRight ? dir < 0 : dir > 0);
    s.anim = (name, ignoreIfPlaying = true) => {
      const key = animKey(def.key, name);
      if (this.anims.exists(key)) s.play(key, ignoreIfPlaying);
    };
    s.anim('idle');
    // it plays in whatever it is wearing at home
    const outfit = new Outfit(this, s, { oneEyed: gameState.creature.oneEyed }).set(gameState.outfit);
    const follow = () => outfit.sync();
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, follow);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.POST_UPDATE, follow));
    return s;
  }

  addPoints(n, x, y) {
    this.points = Math.max(0, this.points + n);
    this.scoreText.setText(`Score ${this.points}`);
    if (x === undefined) return;
    const t = new PixelText(this, x, y, `${n > 0 ? '+' : ''}${n}`, { color: n > 0 ? COLORS.gold : COLORS.danger, origin: [0.5, 1] }).setDepth(70);
    this.tweens.add({ targets: t, y: y - 16, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  // ------------------------------------------------------------------ flow
  showIntro(name) {
    const W = 270, H = 112;
    const x = (GAME_WIDTH - W) / 2, y = 70;
    const c = this.add.container(0, 0).setDepth(90);
    const dim = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.night, 0.35).setOrigin(0);
    const bg = new NineSlice(this, x, y, W, H, 'panels', 0);
    const title = new PixelText(this, GAME_WIDTH / 2, y + 9, this.def.name, { ink: true, origin: [0.5, 0] });
    const desc = new PixelText(this, GAME_WIDTH / 2, y + 26, fillName(this.def.description, name), { ink: true, origin: [0.5, 0], maxWidth: W - 24, align: 'center' });
    const ctrl = new PixelText(this, GAME_WIDTH / 2, y + 58, TOUCH ? this.def.controlsTouch : this.def.controls, { color: COLORS.mutedInk, shadow: false, origin: [0.5, 0] });
    const best = gameState.player.minigames?.[this.gameId]?.best ?? 0;
    const bestT = new PixelText(this, GAME_WIDTH / 2, y + 71, `Best: ${best}   Stars at ${this.def.stars.join(' / ')}`, { color: COLORS.mutedInk, shadow: false, origin: [0.5, 0] });
    const go = new PixelButton(this, GAME_WIDTH / 2, y + H - 16, 100, 20, 'Start!', () => this.countdown());
    c.add([dim, bg, title, desc, ctrl, bestT, go]);
    this.intro = c;
    this.introMenu = new MenuList(this, [go]);
  }

  countdown() {
    if (this.state !== 'intro') return;
    this.state = 'countdown';
    this.introMenu.destroy();
    this.intro.destroy();
    const steps = ['3', '2', '1', 'Go!'];
    const t = new PixelText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 20, '', { color: COLORS.gold, origin: [0.5, 0.5], scale: 2 }).setDepth(90);
    steps.forEach((label, i) => this.time.delayedCall(i * 550, () => {
      sfx(i < steps.length - 1 ? 'beep' : 'go');
      t.setText(label);
      t.setScale(3);
      this.tweens.add({ targets: t, scale: 2, duration: 200 });
    }));
    this.time.delayedCall(steps.length * 550 - 200, () => {
      t.destroy();
      this.state = 'play';
      this.game_.start();
    });
  }

  update(time, delta) {
    if (this.state === 'play' && this.game_) this.game_.update(Math.min(delta, 50), time);
  }

  endGame() {
    if (this.state !== 'play') return;
    this.state = 'over';
    this.game_.stop?.();
    const msg = new PixelText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 30, "Time's up!", { color: COLORS.gold, origin: [0.5, 0.5] }).setDepth(90);
    if (this.game_.endText) msg.setText(this.game_.endText);
    this.time.delayedCall(900, () => {
      msg.destroy();
      this.result = gameState.finishMiniGame(this.gameId, this.points);
      gameState.save();
      this.showResults();
    });
  }

  showResults() {
    this.state = 'results';
    const r = this.result;
    const W = 250, H = 132;
    const x = (GAME_WIDTH - W) / 2, y = 62;
    const c = this.add.container(0, 0).setDepth(90);
    const dim = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.night, 0.4).setOrigin(0);
    const bg = new NineSlice(this, x, y, W, H, 'panels', 0);
    c.add([dim, bg]);
    c.add(new PixelText(this, GAME_WIDTH / 2, y + 8, `Score ${r.score}${r.newBest ? '  New best!' : `  (best ${r.best})`}`, { ink: true, origin: [0.5, 0] }));
    // stars
    for (let i = 0; i < 3; i++) {
      const star = this.add.image(GAME_WIDTH / 2 - 24 + i * 24, y + 34, 'game_props', frameIndex('game_props', 'star')).setScale(1.5);
      star.setAlpha(i < r.stars ? 1 : 0.2);
      if (i < r.stars) {
        star.setScale(0);
        this.tweens.add({ targets: star, scale: 1.5, delay: 200 + i * 220, duration: 260, ease: 'Back.Out', onStart: () => sfx('star') });
      }
      c.add(star);
    }
    this.time.delayedCall(260 + r.stars * 220, () => sfx(r.stars >= 2 ? 'win' : 'aww'));
    const coinLine = `+${r.coins} coins${r.reduced ? ' (played a lot today)' : ''}`;
    c.add(this.add.image(x + 22, y + 58, 'icons', frameIndex('icons', 'coin')));
    c.add(new PixelText(this, x + 30, y + 54, coinLine, { ink: true }));
    let ly = y + 68;
    if (r.drop) {
      const item = gameState.itemDef(r.drop);
      c.add(this.add.image(x + 22, ly + 4, 'food', item.icon).setScale(0.75));
      c.add(new PixelText(this, x + 30, ly, `Found: ${item.name}!`, { ink: true }));
      ly += 12;
    }
    const needs = Object.entries(r.needs).filter(([, v]) => v).map(([k, v]) => `${SHORT[k] ?? k} ${v > 0 ? '+' : ''}${v}`).join('  ');
    c.add(new PixelText(this, x + 14, ly, needs, { color: COLORS.mutedInk, shadow: false }));
    const ok = new PixelButton(this, GAME_WIDTH / 2, y + H - 16, 100, 20, 'Continue', () => this.close());
    c.add(ok);
    this.resultMenu = new MenuList(this, [ok]);
  }

  quit() {
    if (this.state === 'results' || this.state === 'over') return;
    this.result = null; // quitting early gives no rewards
    this.close();
  }

  close() {
    if (this.closing) return;
    this.closing = true;
    this.introMenu?.destroy();
    this.resultMenu?.destroy();
    this.game_?.destroy?.();
    this.cameras.main.fadeOut(200, 26, 20, 35);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      gameState.events.emit(EVENTS.MINIGAME_DONE, this.result);
      this.scene.stop();
    });
  }
}
