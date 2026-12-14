import Phaser from 'phaser';
import { COLORS, EVENTS } from '../config/constants.js';
import { view } from '../config/view.js';
import { gameState } from '../core/GameState.js';
import { availableFoods } from '../systems/InventorySystem.js';
import { TOUCH } from '../config/device.js';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { PixelButton } from './PixelButton.js';

/** Upright: fewer, bigger squares. */
const grid = () => (view.tall ? { COLS: 7, CELL: 35 } : { COLS: 9, CELL: 30 });
const SHORT = { hunger: 'Food', happiness: 'Joy', energy: 'Energy', hygiene: 'Clean', health: 'Health', affection: 'Love' };

/**
 * Food selection popup (Phase 4 feeding, step 3 of the brief's flow). Shows the pantry as an
 * icon grid; hover / arrow keys / a first tap show what a food does; click / Enter / a second tap serves it.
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

    const { COLS, CELL } = grid();
    const W = COLS * CELL + 14, lines = view.tall ? 26 : 0; // (long texts wrap on the narrow panel)
    const rows = Math.max(1, Math.ceil(this.foods.length / COLS));
    const H = 20 + rows * CELL + 34 + lines + 30;
    const x = Math.round((view.w - W) / 2);
    const y = Math.round((view.h - H) / 2) - 6;
    this.layer = scene.add.container(0, 0).setDepth(95);
    const catcher = scene.add.zone(0, 0, view.w, view.h).setOrigin(0).setInteractive();
    catcher.on('pointerdown', () => this.finish(null));
    const dim = scene.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0.35).setOrigin(0);
    const bg = new NineSlice(scene, x, y, W, H, 'panels', 0);
    bg.setInteractive(new Phaser.Geom.Rectangle(0, 0, W, H), Phaser.Geom.Rectangle.Contains);
    this.layer.add([dim, catcher, bg]);
    this.layer.add(new PixelText(scene, x + W / 2, y + 7, `What should ${gameState.pet.name} eat?`, { ink: true, origin: [0.5, 0] }));

    const gx = x + 7, gy = y + 20;
    this.cells = this.foods.map((f, i) => {
      const cx = gx + (i % COLS) * CELL, cy = gy + Math.floor(i / COLS) * CELL;
      const slot = scene.add.rectangle(cx + 1, cy + 1, CELL - 2, CELL - 2, 0xfff1dc).setOrigin(0).setStrokeStyle(1, 0xdcae84);
      const icon = scene.add.image(cx + CELL / 2, cy + CELL / 2 - 4, 'food', f.icon);
      const parts = [slot, icon];
      if (!f.staple) parts.push(new PixelText(scene, cx + CELL / 2, cy + CELL - 10, `x${f.count}`, { ink: true, origin: [0.5, 0] }));
      if (gameState.pet.preferences?.discoveredFoods?.includes(f.id)) {
        parts.push(scene.add.image(cx + 5, cy + 5, 'heart_small').setScale(0.75));
      } else if (gameState.pet.preferences?.dislikedFoods?.includes(f.id)) {
        parts.push(new PixelText(scene, cx + 3, cy + 1, 'x', { color: COLORS.dangerInk, shadow: false }));
      }
      slot.setInteractive({ useHandCursor: true });
      slot.on('pointerover', () => this.select(i));
      slot.on('pointerup', (pointer) => {
        // a finger cannot hover: the first tap shows what the food does, the second one serves it
        const serve = !(TOUCH || pointer.wasTouch) || this.tapped === i;
        this.tapped = i;
        this.select(i);
        if (serve) this.finish(f.id);
      });
      this.layer.add(parts);
      return { slot, x: cx, y: cy };
    });
    this.cursor = scene.add.rectangle(0, 0, CELL, CELL).setOrigin(0).setStrokeStyle(2, COLORS.gold);
    this.layer.add(this.cursor);

    const infoY = gy + rows * CELL + 3;
    const wrap = { ink: true, maxWidth: view.tall ? W - 16 : 0 };
    this.nameText = new PixelText(scene, x + 8, infoY, '', wrap);
    this.effectText = new PixelText(scene, x + 8, infoY + 11, '', wrap);
    this.descText = new PixelText(scene, x + 8, infoY + 22, '', wrap);
    this.stackText = () => {
      if (!view.tall) return;
      this.effectText.y = this.nameText.y + this.nameText.textHeight + 3;
      this.descText.y = this.effectText.y + this.effectText.textHeight + 3;
    };
    this.layer.add([this.nameText, this.effectText, this.descText]);
    if (!this.foods.length) this.nameText.setText('The pantry is empty!');

    const any = this.foods.length > 0, btnH = view.tall ? 22 : 18;
    this.layer.add(new PixelButton(scene, x + W / 2 + (any ? 44 : 0), y + H - 14, 80, btnH, 'Not now', () => this.finish(null)));
    if (any) this.layer.add(new PixelButton(scene, x + W / 2 - 44, y + H - 14, 80, btnH, 'Feed', () => this.finish(this.foods[this.index].id)));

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
      const tags = f.tags ?? [];
      const grow = Math.max(0, ...tags.map((t) => gameState.content.food.growth?.minutes[t] ?? 0));
      const eff = Object.entries(preview.deltas).filter(([, v]) => v).map(([k, v]) => `${SHORT[k] ?? k} ${v > 0 ? '+' : ''}${v}`);
      if (grow) eff.push('Growth');
      this.effectText.setText(eff.join('  ') + (preview.tooManyTreats ? '  (too many treats!)' : ''));
    }
    const disliked = gameState.pet.preferences?.dislikedFoods?.includes(f.id);
    this.descText.setText(disliked ? `${gameState.pet.name} doesn't like this one.` : f.description ?? '');
    this.stackText();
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
