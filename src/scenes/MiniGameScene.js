import Phaser from 'phaser';
import { orBaby } from '../systems/CreatureSheets.js';
import { SCENES, EVENTS, COLORS } from '../config/constants.js';
import { view, keepLayout, followView } from '../config/view.js';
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
import { BubblePop } from '../minigames/BubblePop.js';
import { DanceAlong } from '../minigames/DanceAlong.js';
import { ThreeInARow } from '../minigames/ThreeInARow.js';
import { ClawCatch } from '../minigames/ClawCatch.js';
import { SnackStack } from '../minigames/SnackStack.js';
import { Fishing } from '../minigames/Fishing.js';
import { WhackBug } from '../minigames/WhackBug.js';
import { PetRacing } from '../minigames/PetRacing.js';
import { FestivalGame } from '../minigames/FestivalGame.js';
import { AgilityContest } from '../minigames/AgilityContest.js';
import { TricksContest } from '../minigames/TricksContest.js';
import { levelDef, levelsOf, bestAt } from '../systems/MiniGameSystem.js';
import { skillScore } from '../systems/ContestSystem.js';
import { Outfit } from '../entities/Outfit.js';
import { LookCover } from '../entities/LookCover.js';

const GAMES = {
  berry_catch: BerryCatch, memory_match: MemoryMatch, hop_hop: HopHop, ball_catch: BallCatch, treasure_hunt: TreasureHunt,
  // played at a piece of furniture (minigames.json `machine`, ADR-50)
  bubble_pop: BubblePop, dance_along: DanceAlong, three_row: ThreeInARow, claw_catch: ClawCatch, snack_stack: SnackStack,
  // new with version 1.11.0 (ADR-52); the festivals share one class
  pet_racing: PetRacing, fishing: Fishing, whack_bug: WhackBug,
  fest_spring: FestivalGame, fest_summer: FestivalGame, fest_halloween: FestivalGame, fest_winter: FestivalGame, fest_birthday: FestivalGame,
};
const CONTESTS = { agility: AgilityContest, tricks: TricksContest };
const GRADES = { perfect: ['Perfect!', COLORS.gold], good: ['Good!', COLORS.white], ok: ['OK', COLORS.cream], miss: ['Missed!', COLORS.danger] };
const PLACES = ['', '1st', '2nd', '3rd', '4th'];
const SHORT = { hunger: 'Food', happiness: 'Joy', energy: 'Energy', hygiene: 'Clean', health: 'Health', affection: 'Love' };

/**
 * Hosts one mini-game over the paused home (Phase 6, ADR-24): intro card, 3-2-1, the game,
 * then the results (stars, coins, item, need changes). Games live in src/minigames/ and only
 * report points; all rewards go through GameState.finishMiniGame(). A contest (ADR-52) runs the same way
 * with `contest` and `cup` instead of a game id: its game calls ctx.judge() for every move, and the card
 * at the end shows the standings.
 */
export class MiniGameScene extends Phaser.Scene {
  constructor() {
    super(SCENES.MINIGAME);
  }

  init({ gameId = null, level = null, contest = null, cup = null, again = false }) {
    this.gameId = gameId;
    this.contest = contest;
    this.cup = cup;
    this.again = again; // set up again (another level, a turned phone): no fade
    const cfg = gameState.content.minigames;
    if (contest) {
      const c = gameState.contestCfg;
      this.def = { ...c.contests[contest], name: `${c.contests[contest].short}: ${c.cups[cup].label} cup`, pace: 1 };
    } else {
      this.def = levelDef(cfg, cfg.games[gameId], level ?? gameState.player.minigames?.[gameId]?.level ?? 'normal');
    }
    this.worths = []; // a contest: what every move was worth (0..1)
    this.state = 'intro';
    this.points = 0;
    this.result = null;
    this.game_ = null;
    // the scene object is reused for every game: reset per-run flags
    this.closing = false;
  }

  create() {
    if (!this.again) this.cameras.main.fadeIn(250, 26, 20, 35);
    // turned before the start: set the game up again; during it: the field keeps its shape
    this.layout = keepLayout(this);
    followView(this, () => this.state === 'intro' && !this.closing && this.layout.changed && this.setUpAgain());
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
      cup: this.cup,
      judge: (worth, grade, x, y) => this.judge(worth, grade, x, y),
      say: (text, x, y, color = COLORS.cream) => this.floatText(text, x, y, color),
    };

    // HUD
    this.hud = this.add.container(0, 0).setDepth(80);
    // (upright the numbers go on a second line)
    const { tall } = view;
    const bar = new NineSlice(this, 4, 4, view.w - 8, tall ? 32 : 20, 'panels', 1);
    this.titleText = new PixelText(this, 12, 10, this.def.name, { color: COLORS.white });
    this.scoreText = new PixelText(this, tall ? view.w - 40 : view.w / 2, 10, 'Score 0', { color: COLORS.gold, origin: [tall ? 1 : 0.5, 0] });
    this.statusText = new PixelText(this, tall ? 12 : view.w - 32, tall ? 22 : 10, '', { color: COLORS.white, origin: [tall ? 0 : 1, 0] });
    const quit = new PixelButton(this, view.w - (tall ? 20 : 16), tall ? 20 : 14, tall ? 26 : 20, tall ? 24 : 18, 'x', () => this.quit());
    this.hud.add([bar, this.titleText, this.scoreText, this.statusText, quit]);

    try {
      this.game_ = new (this.contest ? CONTESTS[this.contest] : GAMES[this.gameId])(this, ctx);
    } catch (err) {
      // never leave the home paused behind a broken game
      console.error('[MiniGame]', err);
      this.game_ = null;
      this.close();
      return;
    }

    this.showIntro(name);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game_?.destroy?.()); // (key and pointer listeners)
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
    const cover = new LookCover(this, s).set(gameState.pet.look);
    const follow = () => { outfit.sync(); cover.sync(); };
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, follow);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.POST_UPDATE, follow));
    return s;
  }

  addPoints(n, x, y) {
    this.points = Math.max(0, this.points + n);
    this.scoreText.setText(`Score ${this.points}`);
    if (x !== undefined) this.floatText(`${n > 0 ? '+' : ''}${n}`, x, y, n > 0 ? COLORS.gold : COLORS.danger);
  }

  floatText(text, x, y, color) {
    const t = new PixelText(this, x, y, text, { color, origin: [0.5, 1] }).setDepth(70);
    this.tweens.add({ targets: t, y: y - 16, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  /** A contest: one obstacle or move is over. The score so far counts what is still to come as nothing. */
  judge(worth, grade, x, y) {
    this.worths.push(worth);
    const total = this.game_.list?.length ?? this.game_.rings.length;
    this.points = skillScore(gameState.contestCfg, [...this.worths, ...Array(Math.max(0, total - this.worths.length)).fill(0)]);
    this.scoreText.setText(`Score ${this.points}`);
    this.floatText(GRADES[grade][0], x, y, GRADES[grade][1]);
  }

  /** Start over with the intro card: another level, or the screen was turned. */
  setUpAgain(level = this.def.level) {
    this.introMenu?.destroy();
    this.introMenu = null;
    this.scene.restart({ gameId: this.gameId, level, contest: this.contest, cup: this.cup, again: true });
  }

  // ------------------------------------------------------------------ flow
  showIntro(name) {
    const { tall } = view; // (narrow: the texts take more lines)
    const levels = this.contest ? [] : levelsOf(gameState.content.minigames, this.def);
    const extra = levels.length ? (tall ? 32 : 24) : this.contest ? (tall ? 26 : 24) : 0;
    const W = tall ? 246 : 290, H = (tall ? 150 : 112) + extra;
    const x = (view.w - W) / 2, y = tall ? Math.round((view.h - H) * 0.42) : 64;
    const c = this.add.container(0, 0).setDepth(90);
    const dim = this.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0.35).setOrigin(0);
    const bg = new NineSlice(this, x, y, W, H, 'panels', 0);
    const title = new PixelText(this, view.w / 2, y + 9, this.def.name, { ink: true, origin: [0.5, 0] });
    const desc = new PixelText(this, view.w / 2, y + 26, fillName(this.def.description, name), { ink: true, origin: [0.5, 0], maxWidth: W - 24, align: 'center' });
    const ctrl = new PixelText(this, view.w / 2, y + (tall ? 72 : 58), TOUCH ? this.def.controlsTouch : this.def.controls, { color: COLORS.mutedInk, shadow: false, origin: [0.5, 0], maxWidth: W - 16, align: 'center' });
    const best = bestAt(gameState.player.minigames?.[this.gameId], this.def.level);
    const rivals = this.contest && gameState.contestRivals(this.contest, this.cup);
    const line = rivals ? `To beat: ${rivals.map((r) => `${r.name} ${r.score}`).join(', ')}\n${this.def.pet.text}` : `Best: ${best}   Stars at ${this.def.stars.join(' / ')}`;
    const bestT = new PixelText(this, view.w / 2, y + (tall ? 94 : 71), line, { color: COLORS.mutedInk, shadow: false, origin: [0.5, 0], maxWidth: W - 16, align: 'center' });
    const cfg = gameState.content.minigames;
    // the difficulty: the one chosen has a star
    const bw = tall ? 72 : 64, bh = tall ? 24 : 18;
    const picks = levels.map((id, i) => {
      const on = id === this.def.level;
      const b = new PixelButton(this, view.w / 2 + (i - 1) * (bw + 6), y + (tall ? 122 : 96), bw, bh, cfg.levels[id].label, () => id !== this.def.level && this.setUpAgain(id), on ? { icon: frameIndex('icons', 'star') } : {});
      return b;
    });
    const go = new PixelButton(this, view.w / 2, y + H - (tall ? 22 : 16), tall ? 130 : 100, tall ? 30 : 20, 'Start!', () => this.countdown());
    c.add([dim, bg, title, desc, ctrl, bestT, ...picks, go]);
    this.intro = c;
    this.introMenu = new MenuList(this, [go, ...picks], { pointer: !tall });
  }

  countdown() {
    if (this.state !== 'intro') return;
    this.state = 'countdown';
    this.introMenu.destroy();
    this.intro.destroy();
    const steps = ['3', '2', '1', 'Go!'];
    const { x, y } = this.middle;
    const t = new PixelText(this, x, y - 20, '', { color: COLORS.gold, origin: [0.5, 0.5], scale: 2 }).setDepth(90);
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
    const { x, y } = this.middle;
    const msg = new PixelText(this, x, y - 30, "Time's up!", { color: COLORS.gold, origin: [0.5, 0.5] }).setDepth(90);
    if (this.game_.endText) msg.setText(this.game_.endText);
    this.time.delayedCall(900, () => {
      msg.destroy();
      this.result = this.contest
        ? gameState.finishContest(this.contest, this.cup, this.worths)
        : gameState.finishMiniGame(this.gameId, this.points, Date.now(), Math.random, { level: this.def.level });
      if (this.game_.prize) this.result.prize = this.game_.prize; // (the claw machine's plushie)
      gameState.save();
      this.showResults();
    });
  }

  /** The middle of the field (which keeps its shape when the phone is turned). */
  get middle() {
    const cam = this.cameras.main;
    return { x: Math.round(cam.midPoint.x), y: Math.round(cam.midPoint.y) };
  }

  showResults() {
    this.state = 'results';
    if (this.layout.changed) {
      // turned during the game: the results get the whole screen
      this.layout.release();
      this.hud.setVisible(false);
      this.add.rectangle(-100, -100, 1200, 1200, COLORS.night).setOrigin(0).setDepth(89);
    }
    followView(this, () => {
      if (this.closing) return;
      this.resultMenu?.destroy();
      this.card.destroy();
      this.layout.release();
      this.add.rectangle(-100, -100, 1200, 1200, COLORS.night).setOrigin(0).setDepth(89);
      this.drawResults(true);
    });
    this.drawResults();
  }

  drawResults(again = false) {
    if (this.contest) return this.drawStandings(again);
    const r = this.result;
    const W = 250, H = r.tokens ? 146 : 132;
    const x = (view.w - W) / 2, y = view.tall ? Math.round((view.h - H) * 0.42) : 62;
    const c = (this.card = this.add.container(0, 0).setDepth(90));
    const dim = this.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0.4).setOrigin(0);
    const bg = new NineSlice(this, x, y, W, H, 'panels', 0);
    c.add([dim, bg]);
    c.add(new PixelText(this, view.w / 2, y + 8, `Score ${r.score}${r.newBest ? '  New best!' : `  (best ${r.best})`}`, { ink: true, origin: [0.5, 0] }));
    // stars
    for (let i = 0; i < 3; i++) {
      const star = this.add.image(view.w / 2 - 24 + i * 24, y + 34, 'game_props', frameIndex('game_props', 'star')).setScale(1.5);
      star.setAlpha(i < r.stars ? 1 : 0.2);
      if (i < r.stars && !again) {
        star.setScale(0);
        this.tweens.add({ targets: star, scale: 1.5, delay: 200 + i * 220, duration: 260, ease: 'Back.Out', onStart: () => sfx('star') });
      }
      c.add(star);
    }
    if (!again) this.time.delayedCall(260 + r.stars * 220, () => sfx(r.stars >= 2 ? 'win' : 'aww'));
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
    if (r.tokens) {
      const f = gameState.festivalNow();
      c.add(this.add.image(x + 22, ly + 4, 'festival_finds', f?.index ?? 0).setScale(0.75));
      c.add(new PixelText(this, x + 30, ly, `+${r.tokens.text} for the festival (${r.tokens.total})`, { ink: true }));
      ly += 14;
    }
    const needs = Object.entries(r.needs).filter(([, v]) => v).map(([k, v]) => `${SHORT[k] ?? k} ${v > 0 ? '+' : ''}${v}`).join('  ');
    c.add(new PixelText(this, x + 14, ly, needs, { color: COLORS.mutedInk, shadow: false, maxWidth: W - 24 }));
    const ok = new PixelButton(this, view.w / 2, y + H - (view.tall ? 14 : 16), view.tall ? 130 : 100, view.tall ? 30 : 20, 'Continue', () => this.close());
    c.add(ok);
    this.resultMenu = new MenuList(this, [ok]);
  }

  /** A contest is over: who came where, and what it earned. */
  drawStandings(again) {
    const r = this.result;
    const items = r.items.map((id) => gameState.itemDef(id));
    const { tall } = view;
    const W = 256, H = (tall ? 162 : 150) + items.length * 13;
    const x = (view.w - W) / 2, y = tall ? Math.round((view.h - H) * 0.42) : Math.round((view.h - H) / 2) + 8;
    const c = (this.card = this.add.container(0, 0).setDepth(90));
    c.add([this.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0.4).setOrigin(0), new NineSlice(this, x, y, W, H, 'panels', 0)]);
    const cupLabel = gameState.contestCfg.cups[r.cup].label;
    c.add(new PixelText(this, view.w / 2, y + 8, r.newCup ? `You won the ${cupLabel.toLowerCase()} cup!` : `${PLACES[r.place]} place in the ${cupLabel.toLowerCase()} cup`, { ink: true, origin: [0.5, 0] }));
    r.list.forEach((e, i) => {
      const ly = y + 24 + i * 15;
      if (e.you) c.add(this.add.rectangle(x + 10, ly - 3, W - 20, 14, 0xffe7a8).setOrigin(0));
      c.add(new PixelText(this, x + 18, ly, PLACES[i + 1], { ink: true }));
      c.add(new PixelText(this, x + 52, ly, e.you ? `${e.name} (you)` : e.name, { ink: true }));
      c.add(new PixelText(this, x + W - 18, ly, String(e.score), { ink: true, origin: [1, 0] }));
    });
    const cup = this.add.image(x + W - 60, y + 38, 'cups', r.newCup ? gameState.contestCfg.cups[r.cup].order : 0).setScale(2).setVisible(r.newCup);
    c.add(cup);
    if (r.newCup && !again) this.tweens.add({ targets: cup, scale: { from: 0, to: 2 }, duration: 500, ease: 'Back.Out' });
    if (!again) sfx(r.newCup ? 'fanfare' : r.place <= 2 ? 'win' : 'aww');
    let ly = y + 86;
    const row = (text, icon = null) => {
      if (icon) c.add(icon.setPosition(x + 22, ly + 4));
      c.add(new PixelText(this, x + (icon ? 32 : 16), ly, text, { ink: true, maxWidth: W - 40 }));
      ly += 13;
    };
    row(`Timing ${r.skill} + ${gameState.pet.name} ${r.bonus} = ${r.score}${r.newBest ? '  New best!' : ''}`);
    row(`+${r.coins} coins${r.reduced ? ' (a lot of contests today)' : ''}`, this.add.image(0, 0, 'icons', frameIndex('icons', 'coin')));
    for (const def of items) row(`Prize: ${def.name}!`, def.kind === 'furniture' || !def.icon ? this.add.image(0, 0, 'icons', frameIndex('icons', 'trophy')) : this.add.image(0, 0, 'food', def.icon).setScale(0.75));
    const needs = Object.entries(r.needs).filter(([, v]) => v).map(([k, v]) => `${SHORT[k] ?? k} ${v > 0 ? '+' : ''}${v}`).join('  ');
    c.add(new PixelText(this, x + 16, ly, needs, { color: COLORS.mutedInk, shadow: false, maxWidth: W - 24 }));
    const ok = new PixelButton(this, view.w / 2, y + H - (tall ? 18 : 15), tall ? 130 : 100, tall ? 28 : 20, 'Continue', () => this.close());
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
