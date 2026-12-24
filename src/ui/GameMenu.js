import Phaser from 'phaser';
import { COLORS, EVENTS } from '../config/constants.js';
import { view } from '../config/view.js';
import { gameState } from '../core/GameState.js';
import { playsToday, bestAt } from '../systems/MiniGameSystem.js';
import { fillName } from '../systems/ProgressionSystem.js';
import { dayKey } from '../systems/TimeSystem.js';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { PixelButton, MenuList } from './PixelButton.js';

/** Mini-game picker shown at the arcade (Phase 6). Resolves with a game id or null. */
export class GameMenu {
  constructor(scene, onDone) {
    this.scene = scene;
    this.onDone = onDone;
    gameState.events.emit(EVENTS.UI_MODAL, true);
    const cfg = gameState.content.minigames;
    this.games = Object.entries(cfg.games).filter(([, d]) => !d.machine && !d.place).sort((a, b) => a[1].order - b[1].order); // (the others are played at their furniture, in the garden or at a festival)
    const tall = view.tall; // upright: the text goes under the button
    const W = tall ? 260 : 380, ROW = tall ? 58 : Math.min(36, Math.floor((view.h - 54) / this.games.length)), H = (tall ? 52 : 46) + this.games.length * ROW;
    const x = Math.round((view.w - W) / 2), y = Math.max(4, Math.round((view.h - H) / 2) - 8);
    this.layer = scene.add.container(0, 0).setDepth(95);
    const dim = scene.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0.45).setOrigin(0).setInteractive();
    dim.on('pointerdown', () => this.finish(null));
    const bg = new NineSlice(scene, x, y, W, H, 'panels', 0);
    bg.setInteractive(new Phaser.Geom.Rectangle(0, 0, W, H), Phaser.Geom.Rectangle.Contains);
    this.layer.add([dim, bg, new PixelText(scene, x + W / 2, y + 8, 'Arcade', { ink: true, origin: [0.5, 0] })]);
    const name = gameState.pet.name;
    const day = dayKey();
    const buttons = [];
    this.games.forEach(([id, def], i) => {
      const gy = y + 22 + i * ROW;
      const rec = gameState.player.minigames?.[id];
      const plays = playsToday(gameState.player, id, day);
      const icon = scene.add.image(x + 18, gy + 15, 'food', def.icon);
      const b = new PixelButton(scene, x + (tall ? 84 : 76), gy + 15, tall ? 100 : 84, 24, def.name, () => this.finish(id));
      const desc = new PixelText(scene, x + (tall ? 12 : 126), gy + (tall ? 31 : 1), fillName(def.description, name), { ink: true, maxWidth: W - (tall ? 24 : 134) });
      const reduced = plays >= cfg.fullRewardPlays ? (tall ? '\n(fewer coins today)' : '  (fewer coins today)') : '';
      const best = new PixelText(scene, x + (tall ? 142 : 126), gy + (tall ? (reduced ? 6 : 11) : 23), `Best ${bestAt(rec, rec?.level)}${rec?.level && rec.level !== 'normal' ? ` (${cfg.levels[rec.level].label.toLowerCase()})` : ''}${reduced}`, { color: COLORS.mutedInk, shadow: false });
      this.layer.add([b, icon, desc, best]);
      buttons.push(b);
    });
    const back = new PixelButton(scene, x + W / 2, y + H - (tall ? 15 : 13), 80, tall ? 20 : 16, 'Not now', () => this.finish(null));
    this.layer.add(back);
    buttons.push(back);
    this.menu = new MenuList(scene, buttons, { pointer: !tall });
  }

  finish(id) {
    if (this.done) return;
    this.done = true;
    this.destroy();
    this.onDone?.(id);
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.menu.destroy();
    this.layer.destroy();
    gameState.events.emit(EVENTS.UI_MODAL, false);
  }
}
