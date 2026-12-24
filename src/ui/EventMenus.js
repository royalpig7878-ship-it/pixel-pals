import { COLORS, EVENTS } from '../config/constants.js';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { formatDuration } from '../systems/TimeSystem.js';
import { sfx } from '../systems/sfx.js';
import { ChoicePanel } from './ActivityMenus.js';

const clock = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** The show stage: pick a contest and a cup. Resolves with { contest, cup } or null (ADR-52). */
export class ContestMenu extends ChoicePanel {
  constructor(scene, onDone) {
    const list = gameState.contestList();
    const { tall } = view;
    super(scene, onDone, tall ? { width: 258, height: 62 + list.length * 144, title: 'Contests' } : { width: 404, height: 190, title: 'Contests' });
    const { x, y, W, H } = this;
    this.page(() => {
      const buttons = [];
      list.forEach((c, i) => {
        const cw = tall ? W - 16 : (W - 24) / 2;
        const cx = tall ? x + 8 : x + 8 + i * (cw + 8), cy = tall ? y + 24 + i * 144 : y + 24;
        this.content.add(scene.add.rectangle(cx, cy, cw, tall ? 138 : 132, 0xfff1dc).setOrigin(0).setStrokeStyle(1, 0xdcae84));
        this.content.add(scene.add.image(cx + 13, cy + 11, 'food', c.def.icon));
        this.text(cx + 25, cy + 7, c.def.name);
        c.cups.forEach((cup, k) => {
          const ry = cy + 38 + k * 38;
          const pic = scene.add.image(cx + 16, ry, 'cups', cup.def.order);
          if (!cup.won) pic.setTintFill(0xdcc4a8); // (its outline until it is won)
          this.content.add(pic);
          buttons.push(this.button(cx + 62, ry, 66, tall ? 28 : 22, cup.def.label, () => this.finish({ contest: c.id, cup: cup.id }), !cup.blocked));
          const info = cup.blocked === 'locked' ? `Win the ${c.cups[k - 1].def.label.toLowerCase()} cup first`
            : cup.blocked === 'tricks' ? `Teach ${gameState.pet.name} ${cup.needTricks} trick${cup.needTricks > 1 ? 's' : ''} first`
              : cup.won ? `Won! Best score ${cup.best}` : `To win: ${gameState.questReward({ coins: cup.first.coins ?? 0, items: cup.first.items ?? {} })}`;
          const words = this.text(cx + 100, 0, info, { maxWidth: cw - 106 });
          words.y = Math.round(ry - words.textHeight / 2);
        });
      });
      const bh = tall ? 24 : 18;
      buttons.push(this.button(x + W / 2, y + H - bh / 2 - 7, 90, bh, 'Not now', () => this.finish(null)));
      return buttons;
    });
  }
}

/** The festival stall: tokens, the prizes, and the festival's game. Resolves 'play' or null. */
export class FestivalMenu extends ChoicePanel {
  constructor(scene, onDone) {
    const b = gameState.festivalBoard();
    const { tall } = view;
    super(scene, onDone, tall ? { width: 258, height: 366, title: b?.def.name ?? '' } : { width: 420, height: 206, title: b?.def.name ?? '' });
    if (!b) return void scene.time.delayedCall(0, () => this.finish(null));
    this.draw();
  }

  draw() {
    const { scene, x, y, W, H } = this;
    const { tall } = view;
    const b = gameState.festivalBoard();
    if (!b) return this.finish(null);
    this.page(() => {
      const s = scene, buttons = [];
      const lw = tall ? W - 20 : 152; // the left (upper) part: what is going on
      let ty = y + 24;
      this.content.add(s.add.image(x + 20, ty + 10, 'festival_finds', b.index).setScale(tall ? 1.5 : 1.25));
      this.text(x + 36, ty, `You have ${gameState.tokenText(b, b.rec.tokens)}`);
      this.text(x + 36, ty + 12, b.daysLeft <= 1 ? 'Last day today!' : `${b.daysLeft} days left`, { color: COLORS.mutedInk, shadow: false });
      ty += 30;
      const lines = [
        `Today: ${b.finds.total - b.finds.left}/${b.finds.total} found around the house.`,
        b.def.bonus.text,
        b.playsLeft ? `${b.playsLeft} more game${b.playsLeft === 1 ? '' : 's'} today with full prizes.` : `Games give ${gameState.tokenText(b, gameState.festivalCfg.extraPlay)} each now, more tomorrow.`,
      ];
      for (const line of lines) ty += this.text(x + 12, ty, line, { maxWidth: lw }).textHeight + 6;

      // the prizes, cheapest first; what is not won yet waits for next year
      const px = tall ? x + 8 : x + 170, pw = tall ? W - 16 : W - 178;
      let py = tall ? y + 138 : y + 22;
      const rh = tall ? 36 : 28;
      const rows = [...b.prizes.map((p) => ({ ...p, at: p.def.at, reward: p.def, which: p.i })), { ...b.yearly, reward: { coins: b.yearly.coins }, which: 'yearly', yearly: true }];
      for (const p of rows) {
        this.content.add(s.add.rectangle(px, py, pw, rh - 3, p.ready ? 0xffe7a8 : 0xfff1dc).setOrigin(0).setStrokeStyle(1, p.ready ? 0xe8a52e : 0xdcae84));
        const [id] = Object.keys(p.reward.items ?? {});
        const def = id && gameState.itemDef(id);
        const icon = def?.icon !== undefined && def.icon !== null && def.kind !== 'furniture' ? s.add.image(px + 13, py + rh / 2 - 2, 'food', def.icon) : s.add.image(px + 13, py + rh / 2 - 2, 'icons', frameIndex('icons', def ? 'box' : 'coin'));
        this.content.add(icon);
        const name = gameState.questReward({ coins: p.reward.coins ?? 0, items: p.reward.items ?? {} });
        const words = this.text(px + 26, 0, p.yearly ? `A gift for this year: ${name}` : name, { maxWidth: pw - 94 });
        words.y = Math.round(py + (rh - 3 - words.textHeight) / 2);
        const have = p.yearly ? b.rec.earned : b.rec.tokens;
        const label = p.won ? (p.yearly ? 'Taken' : 'Won!') : p.ready ? 'Take it!' : `${Math.min(have, p.at)}/${p.at}`;
        const btn = this.button(px + pw - 33, py + rh / 2 - 2, 60, tall ? 26 : 20, label, () => this.take(p.which), p.ready);
        if (p.ready) buttons.push(btn);
        py += rh;
      }
      const bh = tall ? 28 : 20;
      const by = y + H - bh / 2 - 8;
      const play = this.button(tall ? x + 72 : x + 66, by, tall ? 124 : 112, bh, `Play: ${gameState.content.minigames.games[b.def.game].name}`.replace(/^Play: (.{13}).+$/, 'Play a game'), () => this.finish('play'));
      const done = this.button(x + W - (tall ? 60 : 56), by, tall ? 96 : 92, bh, 'Done', () => this.finish(null));
      return [...buttons, play, done];
    });
  }

  take(which) {
    const text = gameState.claimFestival(which);
    if (!text) return;
    sfx('fanfare');
    gameState.events.emit(EVENTS.TOAST, `You won ${text}!${/Arch|Parasol|Ghost|Tree|Bunch/.test(text) ? ' It is waiting in Decorate.' : ''}`, 3600);
    this.draw();
  }
}

/** The list of what really happened while the game was closed. Any button or a tap outside closes it. */
export class AwayPanel extends ChoicePanel {
  constructor(scene, onDone, { report }) {
    const { tall } = view;
    const width = tall ? 258 : 330;
    super(scene, onDone, { width, height: 120, title: 'While you were away' });
    const { x, W } = this;
    // first the lines, to know how high the panel has to be
    const rows = [];
    let h = 38;
    for (const l of report.lines) {
      const t = this.text(x + 66, 0, l.text, { maxWidth: W - 78 });
      rows.push([l, t, h]);
      h += t.textHeight + 6;
    }
    const bh = tall ? 28 : 20;
    const H = h + bh + 14;
    const y = Math.max(4, Math.round((view.h - H) / 2));
    this.y = y;
    this.frame(x, y, W, H);
    this.text(x + W / 2, y + 21, `${formatDuration(report.to - report.from)}, ${clock(report.from)} to ${clock(report.to)}`, { origin: [0.5, 0], color: COLORS.mutedInk, shadow: false });
    for (const [l, t, dy] of rows) {
      t.y = y + dy;
      this.text(x + 12, y + dy, clock(l.at), { color: COLORS.mutedInk, shadow: false });
      this.content.add(scene.add.image(x + 54, y + dy + 4, 'icons', frameIndex('icons', l.icon)));
    }
    this.setButtons([this.button(x + W / 2, y + H - bh / 2 - 7, 100, bh, 'OK', () => this.finish(null))]);
  }
}
