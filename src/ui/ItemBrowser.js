import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, COLORS, EVENTS } from '../config/constants.js';
import { gameState } from '../core/GameState.js';
import { frameIndex } from '../data/index.js';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { PixelButton } from './PixelButton.js';

const COLS = 9;
const CELL = 24;
const W = 248;
const H = 196;

/**
 * Modal item grid with tabs, an info box and one action button: the base of the shop and the
 * bag (Phase 6). Subclasses supply `entries(tab)` -> [{ id, def, badge, dim, lines[], action, enabled }]
 * and `act(entry)`. Read-only over GameState; actions go through GameState / BehaviorSystem.
 */
export class ItemBrowser {
  constructor(scene, { title, tabs }) {
    this.scene = scene;
    this.tabs = tabs;
    this.tab = tabs[0].id;
    this.index = 0;
    gameState.events.emit(EVENTS.UI_MODAL, true);
    const x = (this.x = Math.round((GAME_WIDTH - W) / 2));
    const y = (this.y = Math.round((GAME_HEIGHT - H) / 2) - 8);
    this.layer = scene.add.container(0, 0).setDepth(95);
    const dim = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.night, 0.45).setOrigin(0).setInteractive();
    dim.on('pointerdown', () => this.close());
    const bg = new NineSlice(scene, x, y, W, H, 'panels', 0);
    bg.setInteractive(new Phaser.Geom.Rectangle(0, 0, W, H), Phaser.Geom.Rectangle.Contains);
    this.layer.add([dim, bg]);
    this.layer.add(new PixelText(scene, x + 9, y + 8, title, { ink: true }));
    // coins, top right
    this.layer.add(scene.add.image(x + W - 52, y + 12, 'icons', frameIndex('icons', 'coin')));
    this.coinText = new PixelText(scene, x + W - 44, y + 8, '', { ink: true });
    this.layer.add(this.coinText);
    this.layer.add(new PixelButton(scene, x + W - 12, y + 12, 14, 14, 'x', () => this.close()));
    const tw = Math.floor((W - 16) / tabs.length);
    this.tabButtons = tabs.map((tb, i) => {
      const b = new PixelButton(scene, x + 8 + tw * i + tw / 2, y + 30, tw - 4, 15, tb.label, () => this.showTab(tb.id));
      this.layer.add(b);
      return { id: tb.id, b };
    });
    this.gridX = x + Math.round((W - COLS * CELL) / 2);
    this.gridY = y + 42;
    this.content = scene.add.container(0, 0);
    this.layer.add(this.content);
    this.cursor = scene.add.rectangle(0, 0, CELL, CELL).setOrigin(0).setStrokeStyle(2, COLORS.gold).setVisible(false);
    this.layer.add(this.cursor);
    const infoY = y + 42 + 3 * CELL + 6;
    this.infoBg = scene.add.rectangle(x + 8, infoY, W - 16, 48, 0xfff6ea).setOrigin(0).setStrokeStyle(1, 0xdcae84);
    this.nameText = new PixelText(scene, x + 14, infoY + 5, '', { ink: true });
    this.line1 = new PixelText(scene, x + 14, infoY + 16, '', { ink: true });
    this.line2 = new PixelText(scene, x + 14, infoY + 27, '', { ink: true, maxWidth: W - 34 });
    this.actionButton = new PixelButton(scene, x + W / 2, y + H - 15, 90, 17, 'Buy', () => this.doAction());
    this.layer.add([this.infoBg, this.nameText, this.line1, this.line2, this.actionButton]);

    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS };
    this.onKey = (e) => {
      if (step[e.key] !== undefined) this.select(Phaser.Math.Clamp(this.index + step[e.key], 0, Math.max(0, this.list.length - 1)));
      else if (e.key === 'Tab' || e.key === 'q' || e.key === 'e') {
        e.preventDefault?.();
        const i = this.tabs.findIndex((tb) => tb.id === this.tab);
        const d = e.key === 'q' || e.shiftKey ? -1 : 1;
        this.showTab(this.tabs[(i + d + this.tabs.length) % this.tabs.length].id);
      } else if (e.key === 'Enter' || e.key === ' ') this.doAction();
    };
    scene.input.keyboard.on('keydown', this.onKey);
    this.onCoins = () => this.refresh();
    gameState.events.on(EVENTS.COINS_CHANGED, this.onCoins);
    gameState.events.on(EVENTS.INVENTORY_CHANGED, this.onCoins);
  }

  start() {
    this.showTab(this.tab);
    return this;
  }

  showTab(id) {
    this.tab = id;
    this.index = 0;
    this.refresh();
  }

  /** Rebuild the grid (after a purchase, a use, a coin change...). */
  refresh() {
    if (this.closed) return;
    for (const { id, b } of this.tabButtons) b.setAlpha(id === this.tab ? 1 : 0.65);
    this.coinText.setText(String(gameState.coins));
    this.content.removeAll(true);
    this.list = this.entries(this.tab);
    const s = this.scene;
    this.list.forEach((e, i) => {
      const cx = this.gridX + (i % COLS) * CELL, cy = this.gridY + Math.floor(i / COLS) * CELL;
      const slot = s.add.rectangle(cx + 1, cy + 1, CELL - 2, CELL - 2, e.highlight ? 0xfff6c2 : 0xfff1dc).setOrigin(0).setStrokeStyle(1, e.highlight ? 0xe8a52e : 0xdcae84);
      const icon = s.add.image(cx + CELL / 2, cy + CELL / 2 - 1, 'food', e.def.icon).setAlpha(e.dim ? 0.45 : 1);
      slot.setInteractive({ useHandCursor: true });
      slot.on('pointerover', () => this.select(i));
      slot.on('pointerup', () => {
        if (this.index === i) this.doAction();
        else this.select(i);
      });
      this.content.add([slot, icon]);
      if (e.badge !== undefined && e.badge !== null) this.content.add(new PixelText(s, cx + CELL - 2, cy + CELL - 9, String(e.badge), { origin: [1, 0], color: COLORS.white }));
    });
    if (!this.list.length) {
      this.content.add(new PixelText(s, this.x + W / 2, this.gridY + 30, this.emptyText ?? 'Nothing here yet.', { ink: true, origin: [0.5, 0] }));
    }
    this.select(Math.min(this.index, Math.max(0, this.list.length - 1)));
  }

  select(i) {
    this.index = i;
    const e = this.list[i];
    this.cursor.setVisible(!!e);
    if (!e) {
      this.nameText.setText('');
      this.line1.setText('');
      this.line2.setText('');
      this.actionButton.setVisible(false);
      return;
    }
    this.cursor.setPosition(this.gridX + (i % COLS) * CELL, this.gridY + Math.floor(i / COLS) * CELL);
    this.nameText.setText(e.def.name);
    this.line1.setText(e.lines?.[0] ?? '');
    this.line2.setText(e.lines?.[1] ?? e.def.description ?? '');
    this.actionButton.setVisible(!!e.action);
    this.actionButton.setLabel?.(e.action ?? '');
    this.actionButton.setEnabled?.(e.enabled !== false);
    this.actionButton.setAlpha(e.enabled === false ? 0.5 : 1);
  }

  doAction() {
    const e = this.list[this.index];
    if (!e || !e.action || e.enabled === false) return;
    this.act(e);
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.scene.input.keyboard.off('keydown', this.onKey);
    gameState.events.off(EVENTS.COINS_CHANGED, this.onCoins);
    gameState.events.off(EVENTS.INVENTORY_CHANGED, this.onCoins);
    this.layer.destroy();
    gameState.events.emit(EVENTS.UI_MODAL, false);
    this.onClose?.();
  }

  destroy() {
    this.close();
  }
}
