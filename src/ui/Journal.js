import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, COLORS, EVENTS } from '../config/constants.js';
import { gameState } from '../core/GameState.js';
import { animKey } from '../systems/AnimationSystem.js';
import { formatAge, formatDuration } from '../systems/TimeSystem.js';
import { nextStageInfo, formScores } from '../systems/EvolutionSystem.js';
import { personalityLabel } from '../systems/PersonalitySystem.js';
import { dailyProgress, achievementProgress, fillName } from '../systems/ProgressionSystem.js';
import { frameIndex } from '../data/index.js';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { PixelButton } from './PixelButton.js';

const X = 24, Y = 14, W = GAME_WIDTH - 48, H = GAME_HEIGHT - 28;
const TABS = [['profile', 'Profile'], ['memories', 'Memories'], ['likes', 'Likes'], ['awards', 'Awards']];
const LIST_TOP = Y + 32, LIST_BOTTOM = Y + H - 26;
const lineH = (text) => (text.length > 62 ? 22 : 13);

/** Split the memory list into pages that fit the panel (long entries wrap to two lines). */
function paginate(memories) {
  const pages = [[]];
  let y = LIST_TOP;
  for (const m of memories) {
    if (y + lineH(m.text) > LIST_BOTTOM && pages.at(-1).length) {
      pages.push([]);
      y = LIST_TOP;
    }
    pages.at(-1).push(m);
    y += lineH(m.text);
  }
  return pages;
}
const shortDate = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/**
 * The pet journal (Phase 5, brief: "Display these memories in a pet journal"): profile with age,
 * personality (as far as discovered) and evolution progress; the memory book; likes and dislikes.
 * Read-only view of GameState.
 */
export class Journal {
  constructor(scene) {
    this.scene = scene;
    this.tab = 'profile';
    this.page = 0;
    gameState.events.emit(EVENTS.UI_MODAL, true);
    this.layer = scene.add.container(0, 0).setDepth(96);
    const dim = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.night, 0.55).setOrigin(0).setInteractive();
    dim.on('pointerdown', () => this.close());
    const bg = new NineSlice(scene, X, Y, W, H, 'panels', 0);
    bg.setInteractive(new Phaser.Geom.Rectangle(0, 0, W, H), Phaser.Geom.Rectangle.Contains);
    this.layer.add([dim, bg]);
    this.tabButtons = TABS.map(([id, label], i) => {
      const b = new PixelButton(scene, X + 46 + i * 74, Y + 14, 70, 16, label, () => this.show(id));
      this.layer.add(b);
      return { id, b };
    });
    const close = new PixelButton(scene, X + W - 14, Y + 14, 16, 16, 'x', () => this.close());
    this.layer.add(close);
    this.content = scene.add.container(0, 0);
    this.layer.add(this.content);

    this.onKey = (e) => {
      const i = TABS.findIndex(([id]) => id === this.tab);
      if (e.key === 'ArrowLeft') this.show(TABS[(i + TABS.length - 1) % TABS.length][0]);
      else if (e.key === 'ArrowRight') this.show(TABS[(i + 1) % TABS.length][0]);
      else if (e.key === 'ArrowUp' && this.tab === 'memories') this.turnPage(-1);
      else if (e.key === 'ArrowDown' && this.tab === 'memories') this.turnPage(1);
    };
    scene.input.keyboard.on('keydown', this.onKey);
    this.show('profile');
  }

  show(tab) {
    this.tab = tab;
    if (tab !== 'memories') this.page = 0;
    for (const { id, b } of this.tabButtons) b.setAlpha(id === tab ? 1 : 0.7);
    this.content.removeAll(true);
    this[tab]();
  }

  text(x, y, str, opts = {}) {
    const t = new PixelText(this.scene, x, y, str, { ink: true, ...opts });
    this.content.add(t);
    return t;
  }

  bar(x, y, w, fraction, color) {
    const s = this.scene;
    this.content.add(s.add.rectangle(x, y, w + 2, 6, COLORS.ink).setOrigin(0));
    this.content.add(s.add.rectangle(x + 1, y + 1, w, 4, 0xe8d8c8).setOrigin(0));
    const fw = Math.round(Math.max(0, Math.min(1, fraction)) * w);
    if (fw > 0) this.content.add(s.add.rectangle(x + 1, y + 1, fw, 4, color).setOrigin(0));
  }

  // ------------------------------------------------------------------ profile
  profile() {
    const s = this.scene;
    const pet = gameState.pet;
    const creature = gameState.creature;
    const def = gameState.spriteDef;
    const now = Date.now();

    // portrait
    this.content.add(s.add.ellipse(X + 62, Y + 100, 72, 16, 0xe8cdb0));
    const portrait = s.add.sprite(X + 62, Y + 102, def.key, 0).setOrigin(0.5, 1).setScale(2);
    if (s.anims.exists(animKey(def.key, 'idle'))) portrait.play(animKey(def.key, 'idle'));
    this.content.add(portrait);
    this.text(X + 62, Y + 110, pet.name, { origin: [0.5, 0] });
    this.text(X + 62, Y + 121, gameState.formName, { origin: [0.5, 0] });

    // facts
    const cx = X + 128;
    const vx = cx + 72; // value column
    let y = Y + 32;
    const line = (label, value) => {
      this.text(cx, y, label);
      this.text(vx, y, value);
      y += 12;
    };
    const stageLabel = gameState.stageDef?.label ?? pet.stage;
    line('Stage', `${stageLabel}, ${formatAge(now - pet.bornAt)} old`);
    line('Born', new Date(pet.bornAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }));
    const next = nextStageInfo(creature, pet, now);
    if (next) {
      const label = gameState.evo.stages[next.stage]?.label ?? next.stage;
      this.text(cx, y, 'Next');
      this.text(vx, y, `${label} in ${formatDuration(next.inHours * 3_600_000)}`);
      this.bar(vx + 112, y + 1, 60, next.progress, COLORS.gold);
      y += 12;
    } else {
      line('Next', 'Fully grown');
    }
    const rec = pet.personality;
    const cfg = gameState.personalityConfig;
    const clues = rec.revealed ? '' : `  (clues ${rec.clues.primary}/${cfg.revealAt})`;
    this.text(cx, y, 'Personality');
    this.text(vx, y, personalityLabel(rec, gameState.content.personalities) + clues, { maxWidth: X + W - vx - 10 });
    y += rec.hinted && !rec.revealed ? 22 : 12;
    const rel = pet.relationship ?? { streak: 0, best: 0 };
    line('Together', `${rel.streak} day${rel.streak === 1 ? '' : 's'} in a row (best ${rel.best})`);

    // evolution progress
    y += 6;
    const evolved = pet.evolution?.form;
    this.text(cx, y, evolved ? `Evolved into: ${gameState.formName}` : 'Growing up to be... (evolves as an adult)');
    y += 13;
    const scores = formScores(pet, creature, gameState.evo, now);
    const top = Math.max(0.01, ...scores.map((f) => f.score));
    const lead = evolved ?? scores[0].form;
    // forms side by side in two columns so the hint for the leading one fits underneath
    scores.forEach(({ form, score }, i) => {
      const f = gameState.evo.forms[form];
      const hi = form === lead;
      const fx = cx + (i % 2) * 150;
      const fy = y + Math.floor(i / 2) * 12;
      this.text(fx, fy, `${hi ? '>' : ' '} ${f.name}`);
      this.bar(fx + 56, fy + 1, 80, evolved ? (hi ? 1 : 0.15) : score / top, hi ? COLORS.gold : COLORS.peach);
    });
    y += Math.ceil(scores.length / 2) * 12 + 4;
    const lf = gameState.evo.forms[lead];
    this.text(cx, y, evolved ? lf.description : `Leaning ${lf.name}: ${lf.hint}`, { maxWidth: X + W - cx - 10 });
  }

  // ------------------------------------------------------------------ memories
  memories() {
    const book = paginate([...gameState.data.memories].reverse());
    const pages = book.length;
    this.page = Math.min(this.page, pages - 1);
    const list = book[this.page];
    let y = LIST_TOP;
    for (const m of list) {
      this.text(X + 12, y, shortDate(m.at));
      this.text(X + 52, y, m.text, { maxWidth: W - 64 });
      y += lineH(m.text);
    }
    if (!list.length) this.text(X + 12, y, 'No memories yet.');
    const by = Y + H - 16;
    this.text(X + W / 2, by - 4, `Page ${this.page + 1} / ${pages}`, { origin: [0.5, 0] });
    if (this.page > 0) this.content.add(new PixelButton(this.scene, X + W / 2 - 60, by, 18, 14, '<', () => this.turnPage(-1)));
    if (this.page < pages - 1) this.content.add(new PixelButton(this.scene, X + W / 2 + 60, by, 18, 14, '>', () => this.turnPage(1)));
  }

  turnPage(d) {
    const pages = paginate(gameState.data.memories).length;
    const next = Phaser.Math.Clamp(this.page + d, 0, pages - 1);
    if (next === this.page) return;
    this.page = next;
    this.show('memories');
  }

  // ------------------------------------------------------------------ likes
  likes() {
    const s = this.scene;
    const pet = gameState.pet;
    const creature = gameState.creature;
    const prefs = pet.preferences ?? {};
    let y = Y + 34;
    const foodRow = (title, ids, known) => {
      this.text(X + 12, y, title);
      let x = X + 120;
      for (const id of ids) {
        const found = known.includes(id);
        const def = gameState.itemDef(id);
        this.content.add(s.add.rectangle(x, y - 3, 16, 16, 0xfff1dc).setOrigin(0).setStrokeStyle(1, 0xdcae84));
        if (found) {
          this.content.add(s.add.image(x + 8, y + 5, 'food', def.icon).setScale(0.75));
          this.text(x + 20, y, def.name);
        } else {
          this.text(x + 6, y, '?');
          this.text(x + 20, y, '???');
        }
        x += 110;
      }
      y += 22;
    };
    foodRow('Favourite foods', creature.favoriteFoods ?? [], prefs.discoveredFoods ?? []);
    foodRow('Dislikes', creature.dislikedFoods ?? [], prefs.dislikedFoods ?? []);

    this.text(X + 12, y, 'Favourite pastimes');
    let x = X + 120;
    for (const kind of creature.favoriteActivities ?? []) {
      const found = prefs.discoveredActivities?.includes(kind);
      this.text(x, y, found ? gameState.content.preferences.kinds[kind]?.label ?? kind : '???');
      x += 110;
    }
    y += 20;

    this.text(X + 12, y, 'Does most often');
    const counts = Object.entries(prefs.pastimes ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
    this.text(X + 120, y, counts.length
      ? counts.map(([k, n]) => `${gameState.content.preferences.kinds[k]?.label ?? k} (${n})`).join(', ')
      : 'Not much yet', { maxWidth: W - 132 });
    y += 24;
    this.text(X + 12, y, 'Tip: favourites are discovered by trying things. Watch what makes', { maxWidth: W - 24 });
    this.text(X + 12, y + 11, `${pet.name} happiest, and what it does when left alone.`, { maxWidth: W - 24 });
  }

  // ------------------------------------------------------------------ awards (Phase 6)
  awards() {
    const s = this.scene;
    const prog = gameState.content.progression;
    const name = gameState.pet.name;
    let y = Y + 32;
    const daily = dailyProgress(gameState.data, prog);
    const allDone = gameState.data.player.daily?.allDone;
    this.text(X + 12, y, allDone ? `Today's tasks: all done! (+${prog.daily.allDoneBonus} bonus)` : `Today's tasks (all done: +${prog.daily.allDoneBonus} bonus)`);
    y += 12;
    for (const t of daily) {
      this.content.add(s.add.image(X + 18, y + 3, 'icons', frameIndex('icons', t.done ? 'star' : 'scroll')).setAlpha(t.done ? 1 : 0.8));
      this.text(X + 28, y, fillName(t.def.text, name));
      this.bar(X + 230, y + 1, 70, t.value / t.goal, t.done ? COLORS.gold : COLORS.peach);
      this.text(X + 306, y, `${t.value}/${t.goal}`);
      this.text(X + 340, y, `+${t.def.reward}`);
      y += 11;
    }
    y += 6;
    const list = prog.achievements;
    const got = list.filter((a) => gameState.data.player.achievements?.[a.id]).length;
    this.text(X + 12, y, `Achievements ${got}/${list.length}`);
    y += 12;
    list.forEach((a, i) => {
      const p = achievementProgress(gameState.data, a);
      const ax = X + 12 + (i % 2) * 206, ay = y + Math.floor(i / 2) * 11;
      this.content.add(s.add.image(ax + 5, ay + 3, 'icons', frameIndex('icons', 'trophy')).setAlpha(p.done ? 1 : 0.25));
      const label = this.text(ax + 13, ay, a.name);
      label.setAlpha(p.done ? 1 : 0.75);
      this.bar(ax + 102, ay + 1, 54, p.done ? 1 : p.value / p.goal, p.done ? COLORS.gold : COLORS.peach);
      if (!p.done) this.text(ax + 160, ay, `${p.value}/${p.goal}`);
      // hover shows what it is for
      const hit = s.add.zone(ax, ay - 1, 200, 10).setOrigin(0).setInteractive();
      hit.on('pointerover', () => this.hint?.setText(`${a.name}: ${a.text}  Reward ${a.reward} coins${p.done ? '  (done)' : ''}`));
      this.content.add(hit);
    });
    this.hint = this.text(X + 12, Y + H - 14, 'Point at an achievement to see what it is for.');
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.scene.input.keyboard.off('keydown', this.onKey);
    this.layer.destroy();
    gameState.events.emit(EVENTS.UI_MODAL, false);
    this.onClose?.();
  }

  destroy() {
    this.close();
  }
}
