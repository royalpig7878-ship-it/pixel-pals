import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, COLORS, EVENTS } from '../config/constants.js';
import { gameState } from '../core/GameState.js';
import { availableFoods } from '../systems/InventorySystem.js';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { PixelButton } from './PixelButton.js';

const COLS = 8;
const CELL = 24;
const W = COLS * CELL + 14;
const SHORT = { hunger: 'Food', happiness: 'Joy', energy: 'Energy', hygiene: 'Clean', health: 'Health', affection: 'Love' };

/**
 * Food selection popup (Phase 4 feeding, step 3 of the brief's flow). Shows the pantry as an
 * icon grid; hover / arrow keys show what a food does, click / Enter serves it.
 * Resolves with a food id, or null when cancelled. Only presents choices: GameState.feed()
 * applies them.
 */
export class FoodMenu {
  constructor(scene, onDone) {
    this.scene = scene;
    this.onDone = onDone;
    this.index = 0;
    this.foods = availableFoods(gameState.inventory, gameState.content);
    gameState.events.emit(EVENTS.UI_MODAL, true);

    const rows = Math.max(1, Math.ceil(this.foods.length / COLS));
    const H = 20 + rows * CELL + 34 + 24;
    const x = Math.round((GAME_WIDTH - W) / 2);
    const y = Math.round((GAME_HEIGHT - H) / 2) - 6;
    this.layer = scene.add.container(0, 0).setDepth(95);
    const catcher = scene.add.zone(0, 0, GAME_WIDTH, GAME_HEIGHT).setOrigin(0).setInteractive();
    catcher.on('pointerdown', () => this.finish(null));
    const dim = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.night, 0.35).setOrigin(0);
    const bg = new NineSlice(scene, x, y, W, H, 'panels', 0);
    bg.setInteractive(new Phaser.Geom.Rectangle(0, 0, W, H), Phaser.Geom.Rectangle.Contains);
    this.layer.add([dim, catcher, bg]);
    this.layer.add(new PixelText(scene, x + W / 2, y + 7, `What should ${gameState.pet.name} eat?`, { ink: true, origin: [0.5, 0] }));

    const gx = x + 7, gy = y + 20;
    this.cells = this.foods.map((f, i) => {
      const cx = gx + (i % COLS) * CELL, cy = gy + Math.floor(i / COLS) * CELL;
      const slot = scene.add.rectangle(cx + 1, cy + 1, CELL - 2, CELL - 2, 0xfff1dc).setOrigin(0).setStrokeStyle(1, 0xdcae84);
      const icon = scene.add.image(cx + CELL / 2, cy + CELL / 2 - 1, 'food', f.icon);
      const parts = [slot, icon];
      if (!f.staple) parts.push(new PixelText(scene, cx + CELL - 2, cy + CELL - 9, String(f.count), { origin: [1, 0], color: COLORS.white }));
      if (gameState.pet.preferences?.discoveredFoods?.includes(f.id)) {
        parts.push(scene.add.image(cx + 5, cy + 5, 'heart_small').setScale(0.75));
      } else if (gameState.pet.preferences?.dislikedFoods?.includes(f.id)) {
        parts.push(new PixelText(scene, cx + 3, cy + 1, 'x', { color: COLORS.danger }));
      }
      slot.setInteractive({ useHandCursor: true });
      slot.on('pointerover', () => this.select(i));
      slot.on('pointerup', () => { this.select(i); this.finish(f.id); });
      this.layer.add(parts);
      return { slot, x: cx, y: cy };
    });
    this.cursor = scene.add.rectangle(0, 0, CELL, CELL).setOrigin(0).setStrokeStyle(2, COLORS.gold);
    this.layer.add(this.cursor);

    const infoY = gy + rows * CELL + 3;
    this.nameText = new PixelText(scene, x + 8, infoY, '', { ink: true });
    this.effectText = new PixelText(scene, x + 8, infoY + 11, '', { ink: true });
    this.descText = new PixelText(scene, x + 8, infoY + 22, '', { ink: true });
    this.layer.add([this.nameText, this.effectText, this.descText]);
    if (!this.foods.length) this.nameText.setText('The pantry is empty!');

    const cancel = new PixelButton(scene, x + W / 2, y + H - 13, 70, 16, 'Not now', () => this.finish(null));
    this.layer.add(cancel);

    // (raw keydown, not addKeys: Key objects are shared with other UI in this scene)
    const move = (d) => this.foods.length && this.select(Phaser.Math.Clamp(this.index + d, 0, this.foods.length - 1));
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS, a: -1, d: 1, w: -COLS, s: COLS };
    this.onKey = (e) => {
      if (step[e.key] !== undefined) move(step[e.key]);
      else if (['Enter', ' ', 'e'].includes(e.key) && this.foods.length) this.finish(this.foods[this.index].id);
    };
    scene.input.keyboard.on('keydown', this.onKey);
    if (this.foods.length) this.select(0);
  }

  select(i) {
    this.index = i;
    const c = this.cells[i];
    const f = this.foods[i];
    this.cursor.setPosition(c.x, c.y);
    const cat = gameState.content.food.categories[f.category]?.label ?? f.category;
    this.nameText.setText(`${f.name}  (${cat}${f.staple ? ', always stocked' : ` x${f.count}`})`);
    const preview = gameState.previewFood(f.id);
    if (preview.refused === 'full') {
      this.effectText.setText(`${gameState.pet.name} is too full for a meal.`);
    } else {
      const eff = Object.entries(preview.deltas).filter(([, v]) => v).map(([k, v]) => `${SHORT[k] ?? k} ${v > 0 ? '+' : ''}${v}`);
      this.effectText.setText(eff.join('  ') + (preview.tooManyTreats ? '  (too many treats!)' : ''));
    }
    const disliked = gameState.pet.preferences?.dislikedFoods?.includes(f.id);
    this.descText.setText(disliked ? `${gameState.pet.name} doesn't like this one.` : f.description ?? '');
  }

  finish(foodId) {
    if (this.done) return;
    this.done = true;
    this.destroy();
    this.onDone?.(foodId);
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.input.keyboard.off('keydown', this.onKey);
    this.layer.destroy();
    gameState.events.emit(EVENTS.UI_MODAL, false);
  }
}
