import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, COLORS, EVENTS } from '../config/constants.js';
import { gameState } from '../core/GameState.js';
import { playsToday } from '../systems/MiniGameSystem.js';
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
    this.games = Object.entries(cfg.games).sort((a, b) => a[1].order - b[1].order);
    const W = 380, ROW = 36, H = 52 + this.games.length * ROW;
    const x = Math.round((GAME_WIDTH - W) / 2), y = Math.round((GAME_HEIGHT - H) / 2) - 8;
    this.layer = scene.add.container(0, 0).setDepth(95);
    const dim = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.night, 0.45).setOrigin(0).setInteractive();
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
      const b = new PixelButton(scene, x + 76, gy + 15, 84, 24, def.name, () => this.finish(id));
      const desc = new PixelText(scene, x + 126, gy + 1, fillName(def.description, name), { ink: true, maxWidth: W - 134 });
      const reduced = plays >= cfg.fullRewardPlays ? '  (fewer coins today)' : '';
      const best = new PixelText(scene, x + 126, gy + 23, `Best ${rec?.best ?? 0}${reduced}`, { color: COLORS.mutedInk, shadow: false });
      this.layer.add([b, icon, desc, best]);
      buttons.push(b);
    });
    const back = new PixelButton(scene, x + W / 2, y + H - 14, 70, 16, 'Not now', () => this.finish(null));
    this.layer.add(back);
    buttons.push(back);
    this.menu = new MenuList(scene, buttons);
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
