import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, COLORS, EVENTS } from '../config/constants.js';
import { gameState } from '../core/GameState.js';
import { frameIndex } from '../data/index.js';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { PixelButton } from './PixelButton.js';

const H = 196;
// Two grid sizes: small item icons, and bigger furniture thumbnails, both two rows of 36 px.
export const ITEM_GRID = { width: 340, cols: 9, cellW: 36, cellH: 36, sheet: 'food' };
/** One row of recipes; the ingredients go underneath. */
export const RECIPE_GRID = { width: 340, cols: 8, cellW: 38, cellH: 30, sheet: 'food' };
export const HOME_GRID = { width: 340, cols: 7, cellW: 46, cellH: 36, sheet: 'decor_icons' };

/**
 * Modal item grid with tabs, an info box and one action button: the base of the shop and the
 * bag (Phase 6). Subclasses supply `entries(tab)` -> [{ id, def, badge, dim, lines[], action, enabled }]
 * (plus `frame` when the thumbnail is not `def.icon`) and `act(entry)`. Read-only over GameState; actions go through GameState / BehaviorSystem.
 */
export class ItemBrowser {
  constructor(scene, { title, tabs, grid = ITEM_GRID, shift = 0 }) {
    this.scene = scene;
    this.grid = grid;
    const { width: W, cols: COLS, cellW } = grid;
    this.tabs = tabs;
    this.tab = tabs[0].id;
    this.index = 0;
    gameState.events.emit(EVENTS.UI_MODAL, true);
    this.perPage = COLS * Math.floor(72 / grid.cellH);
    const x = (this.x = Math.round((GAME_WIDTH - W) / 2) + shift);
    const y = (this.y = Math.round((GAME_HEIGHT - H) / 2) - 8);
    this.layer = scene.add.container(0, 0).setDepth(95);
    const dim = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.night, 0.45).setOrigin(0).setInteractive();
    dim.on('pointerdown', () => this.close());
    const bg = new NineSlice(scene, x, y, W, H, 'panels', 0);
    bg.setInteractive(new Phaser.Geom.Rectangle(0, 0, W, H), Phaser.Geom.Rectangle.Contains);
    this.layer.add([dim, bg]);
    this.titleText = new PixelText(scene, x + 9, y + 8, title, { ink: true });
    this.layer.add(this.titleText);
    // coins, top right
    this.layer.add(scene.add.image(x + W - 52, y + 12, 'icons', frameIndex('icons', 'coin')));
    this.coinText = new PixelText(scene, x + W - 44, y + 8, '', { ink: true });
    this.layer.add(this.coinText);
    this.layer.add(new PixelButton(scene, x + W - 12, y + 12, 16, 16, 'x', () => this.close()));
    // tabs share the width, longer labels get a bit more of it
    const letters = tabs.reduce((n, tb) => n + tb.label.length + 2, 0);
    let tx = x + 8;
    this.tabButtons = tabs.map((tb) => {
      const tw = Math.floor(((W - 16) * (tb.label.length + 2)) / letters);
      const cx = tx + Math.floor(tw / 2);
      tx += tw;
      const b = new PixelButton(scene, cx, y + 30, tw - 3, 15, tb.label, () => this.showTab(tb.id));
      b.setVisible(tabs.length > 1); // a single tab needs no button
      this.layer.add(b);
      return { id: tb.id, b };
    });
    this.gridX = x + Math.round((W - COLS * cellW) / 2);
    this.gridY = y + 42;
    this.content = scene.add.container(0, 0);
    this.layer.add(this.content);
    this.cursor = scene.add.rectangle(0, 0, cellW, grid.cellH).setOrigin(0).setStrokeStyle(2, COLORS.gold).setVisible(false);
    this.layer.add(this.cursor);
    const infoY = y + 42 + 72 + 6;
    this.infoBg = scene.add.rectangle(x + 8, infoY, W - 16, 48, 0xfff6ea).setOrigin(0).setStrokeStyle(1, 0xdcae84);
    this.nameText = new PixelText(scene, x + 14, infoY + 5, '', { ink: true });
    this.line1 = new PixelText(scene, x + 14, infoY + 16, '', { ink: true });
    this.line2 = new PixelText(scene, x + 14, infoY + 27, '', { ink: true, maxWidth: W - 34 });
    this.actionButton = new PixelButton(scene, x + W / 2, y + H - 15, 100, 20, 'Buy', () => this.doAction());
    this.layer.add([this.infoBg, this.nameText, this.line1, this.line2, this.actionButton]);
    // more than one screenful: page buttons beside the action button
    this.pageText = new PixelText(scene, x + W - 42, y + H - 19, '', { ink: true, origin: [0.5, 0] });
    this.pageButtons = [-1, 1].map((d) => new PixelButton(scene, x + W - 42 + d * 24, y + H - 15, 20, 18, d < 0 ? '<' : '>', () => this.turn(d)));
    this.layer.add([this.pageText, ...this.pageButtons]);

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
    this.tapped = null;
    this.refresh();
  }

  get page() { return Math.floor(this.index / this.perPage); }
  get pages() { return Math.max(1, Math.ceil(this.list.length / this.perPage)); }

  turn(d) {
    const page = (this.page + d + this.pages) % this.pages;
    this.index = page * this.perPage;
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
    const { width: W, cols: COLS, cellW, cellH, sheet } = this.grid;
    this.index = Math.min(this.index, Math.max(0, this.list.length - 1));
    const first = (this.shown = this.page) * this.perPage;
    this.pageText.setText(this.pages > 1 ? `${this.page + 1}/${this.pages}` : '');
    for (const b of this.pageButtons) b.setVisible(this.pages > 1);
    this.list.slice(first, first + this.perPage).forEach((e, k) => {
      const i = first + k;
      const cx = this.gridX + (k % COLS) * cellW, cy = this.gridY + Math.floor(k / COLS) * cellH;
      const slot = s.add.rectangle(cx + 1, cy + 1, cellW - 2, cellH - 2, e.highlight ? 0xfff6c2 : 0xfff1dc).setOrigin(0).setStrokeStyle(1, e.highlight ? 0xe8a52e : 0xdcae84);
      const icon = s.add.image(cx + cellW / 2, sheet === 'food' && e.badge != null ? cy + 13 : cy + cellH / 2, sheet, e.frame ?? e.def.icon).setAlpha(e.dim ? 0.45 : 1);
      slot.setInteractive({ useHandCursor: true });
      slot.on('pointerover', () => this.select(i));
      // the first tap only shows what it is, the second one on the same thing buys / uses it
      slot.on('pointerup', () => {
        if (this.tapped === e.id) this.doAction();
        else this.select(i);
        this.tapped = e.id;
      });
      this.content.add([slot, icon]);
      if (e.badge != null) this.content.add(this.badge(cx, cy, e));
    });
    if (!this.list.length) {
      this.content.add(new PixelText(s, this.x + W / 2, this.gridY + 30, this.emptyText ?? 'Nothing here yet.', { ink: true, origin: [0.5, 0] }));
    }
    this.select(Math.min(this.index, Math.max(0, this.list.length - 1)));
  }

  /** Price or amount: under small icons, on a dark label over the furniture pictures. */
  badge(cx, cy, e) {
    const { cellW, cellH, sheet } = this.grid;
    const s = this.scene;
    if (sheet === 'food') return new PixelText(s, cx + cellW / 2, cy + cellH - 11, this.badgeText(e), { ink: true, origin: [0.5, 0] });
    const text = new PixelText(s, cx + cellW - 4, cy + cellH - 10, this.badgeText(e), { origin: [1, 0], color: COLORS.white, shadow: false });
    const label = s.add.rectangle(cx + cellW - 2, cy + cellH - 2, text.textWidth + 4, 10, COLORS.ink, 0.8).setOrigin(1);
    return s.add.container(0, 0, [label, text]);
  }

  badgeText(e) { return String(e.badge); }

  select(i) {
    this.index = i;
    if (this.list.length && this.page !== this.shown) return this.refresh(); // moved on to another page
    const e = this.list[i];
    this.cursor.setVisible(!!e);
    if (!e) {
      this.nameText.setText('');
      this.line1.setText('');
      this.line2.setText('');
      this.actionButton.setVisible(false);
      return;
    }
    const { cols, cellW, cellH } = this.grid;
    const k = i % this.perPage;
    this.cursor.setPosition(this.gridX + (k % cols) * cellW, this.gridY + Math.floor(k / cols) * cellH);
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
