import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, COLORS, EVENTS } from '../config/constants.js';
import { TOUCH } from '../config/device.js';
import { gameState } from '../core/GameState.js';
import { decorIcon, frameIndex } from '../data/index.js';
import { sfx } from '../systems/sfx.js';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { PixelButton } from './PixelButton.js';

const CELL_W = 46;
const CELL_H = 38;
const PER_PAGE = 9;
const DRAWER_H = 62;

/**
 * Controls for decorate mode: a bar at the top, a drawer with everything you own at the bottom,
 * and a small bar for the selected piece. All changes go through the DecorMode controller.
 */
export class DecorPanel {
  constructor(scene, decor, { onDone, onShop }) {
    this.scene = scene;
    this.decor = decor;
    this.onShop = onShop;
    this.tab = null; // open drawer: 'items' | 'walls' | 'floors'
    this.page = 0;
    this.index = 0;
    this.layer = scene.add.container(0, 0).setDepth(30);

    const button = (x, w, label, fn, icon = null) => {
      const b = new PixelButton(scene, x + w / 2, 14, w, 20, label, fn, icon ? { icon: frameIndex('icons', icon) } : {});
      this.layer.add(b);
      return b;
    };
    this.tabButtons = {
      items: button(4, 74, 'Storage', () => this.toggle('items'), 'box'),
      walls: button(81, 60, gameState.rooms[decor.roomId].outdoor ? 'Fence' : 'Walls', () => this.toggle('walls'), 'brush'),
      floors: button(144, 60, gameState.rooms[decor.roomId].outdoor ? 'Lawn' : 'Floor', () => this.toggle('floors'), 'brush'),
    };
    button(207, 56, 'Shop', () => this.onShop(), 'coin');
    this.resetButton = button(GAME_WIDTH - 128, 60, 'Reset', () => this.reset());
    button(GAME_WIDTH - 64, 60, 'Done', onDone);

    this.bar = scene.add.container(0, 0); // selected piece
    this.drawer = scene.add.container(0, 0);
    this.layer.add([this.bar, this.drawer]);

    gameState.events.on(EVENTS.DECOR_CHANGED, () => this.refresh(), this);
    gameState.events.on(EVENTS.INVENTORY_CHANGED, () => this.drawDrawer(), this);
    this.onKey = (e) => this.keyDown(e);
    scene.input.keyboard.on('keydown', this.onKey);
    this.refresh();
  }

  // ------------------------------------------------------------------ drawer
  toggle(tab) {
    this.tab = this.tab === tab ? null : tab;
    this.page = 0;
    this.index = 0;
    if (this.tab) {
      this.decor.select(null);
      // start on the wallpaper or floor in use
      this.index = Math.max(0, this.entries().findIndex((e) => e.active));
      this.page = Math.floor(this.index / PER_PAGE);
    }
    this.disarm();
    this.refresh();
  }

  /** Close the drawer. Returns false when it was not open. */
  closeDrawer() {
    if (!this.tab) return false;
    this.toggle(this.tab);
    return true;
  }

  entries() {
    const c = gameState.content;
    const room = this.decor.roomId;
    // only what can be used in this room: fences and lawns outside, wallpaper and floors inside
    const owned = (ids) => ids.filter((id) => gameState.itemCount(id) > 0 && gameState.fitsRoom(room, id));
    if (this.tab === 'items') {
      const order = { floor: 0, wall: 1, decal: 2 };
      return owned(Object.keys(c.furniture).filter((id) => gameState.itemDef(id)?.kind === 'furniture'))
        .sort((a, b) => order[c.furniture[a].layer] - order[c.furniture[b].layer])
        .map((id) => ({ id, name: c.furniture[id].name, count: gameState.itemCount(id) }));
    }
    const kinds = this.tab === 'walls' ? ['wallpaper', 'panel'] : ['floor'];
    return kinds.flatMap((kind) => {
      const used = gameState.surfaceIn(room, kind);
      return owned(Object.keys(c.surfaces[kind])).map((id) => ({ id, name: c.surfaces[kind][id].name, active: id === used }));
    });
  }

  drawDrawer() {
    this.drawer.removeAll(true);
    this.decor.keyboardBusy = !!this.tab;
    if (!this.tab) return;
    const s = this.scene;
    const top = GAME_HEIGHT - DRAWER_H;
    const bg = new NineSlice(s, 2, top, GAME_WIDTH - 4, DRAWER_H - 2, 'panels', 0);
    bg.setInteractive(new Phaser.Geom.Rectangle(0, 0, GAME_WIDTH - 4, DRAWER_H - 2), Phaser.Geom.Rectangle.Contains);
    this.drawer.add(bg);
    this.list = this.entries();
    const pages = Math.max(1, Math.ceil(this.list.length / PER_PAGE));
    this.page = Phaser.Math.Clamp(this.page, 0, pages - 1);
    this.index = Phaser.Math.Clamp(this.index, 0, Math.max(0, this.list.length - 1));
    this.caption = new PixelText(s, 12, top + 5, '', { ink: true });
    this.drawer.add(this.caption);
    if (pages > 1) this.drawer.add(new PixelText(s, GAME_WIDTH - 12, top + 5, `${this.page + 1}/${pages}`, { ink: true, origin: [1, 0] }));
    if (!this.list.length) {
      this.caption.setText(gameState.rooms[this.decor.roomId].outdoor ? 'Nothing in storage for the garden' : 'Storage is empty');
      this.drawer.add(new PixelText(s, GAME_WIDTH / 2, top + 28, 'Tap a piece in the room to move it or put it away, or visit the shop.', { ink: true, origin: [0.5, 0] }));
      return;
    }
    const x0 = Math.round((GAME_WIDTH - PER_PAGE * CELL_W) / 2);
    this.cells = [];
    this.list.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE).forEach((e, k) => {
      const i = this.page * PER_PAGE + k;
      const x = x0 + k * CELL_W, y = top + 17;
      const slot = s.add.rectangle(x + 1, y, CELL_W - 3, CELL_H, e.active ? 0xfff6c2 : 0xfff1dc).setOrigin(0).setStrokeStyle(1, e.active ? 0xe8a52e : 0xdcae84);
      slot.setInteractive({ useHandCursor: true });
      slot.on('pointerover', () => this.focus(i));
      slot.on('pointerup', () => { this.focus(i); this.choose(); });
      const icon = s.add.image(x + CELL_W / 2, y + CELL_H / 2, 'decor_icons', decorIcon(e.id));
      this.drawer.add([slot, icon]);
      if (e.count > 1) this.drawer.add(new PixelText(s, x + CELL_W - 4, y + CELL_H - 10, `x${e.count}`, { origin: [1, 0], color: COLORS.white }));
      this.cells[i] = { x, y };
    });
    this.cursor = s.add.rectangle(0, 0, CELL_W - 3, CELL_H).setOrigin(0).setStrokeStyle(2, COLORS.gold);
    this.drawer.add(this.cursor);
    const arrow = (x, label, d) => this.drawer.add(new PixelButton(s, x, top + 17 + CELL_H / 2, 16, 26, label, () => this.turn(d)));
    if (this.page > 0) arrow(17, '<', -1);
    if (this.page < pages - 1) arrow(GAME_WIDTH - 17, '>', 1);
    this.focus(this.index);
  }

  turn(d) {
    this.page += d;
    this.index = this.page * PER_PAGE;
    this.drawDrawer();
  }

  focus(i) {
    if (!this.list?.[i]) return;
    this.index = i;
    const page = Math.floor(i / PER_PAGE);
    if (page !== this.page) {
      this.page = page;
      return this.drawDrawer();
    }
    const c = this.cells[i];
    this.cursor.setPosition(c.x + 1, c.y);
    const e = this.list[i];
    this.caption.setText(this.tab === 'items' ? `${e.name}${e.count > 1 ? ` x${e.count}` : ''} - tap to put it in the room` : `${e.name}${e.active ? ' (in use)' : ''}`);
  }

  choose() {
    const e = this.list?.[this.index];
    if (!e) return;
    if (this.tab === 'items') {
      if (!this.decor.place(e.id)) return;
      this.tab = null;
      this.refresh();
    } else {
      this.decor.setSurface(e.id);
    }
  }

  // ------------------------------------------------------------------ selected piece
  drawBar() {
    this.bar.removeAll(true);
    const f = this.decor.piece;
    if (this.tab || this.decor.dragging) return;
    const s = this.scene;
    const text = f ? `${f.def.name}${TOUCH ? ' - drag from anywhere' : ''}` : 'Tap something to move it. Open Storage to add more.';
    const t = new PixelText(s, 0, GAME_HEIGHT - 18, text, { ink: true });
    const w = t.textWidth + 16 + (f ? 72 : 0);
    const x = Math.round((GAME_WIDTH - w) / 2);
    const bg = new NineSlice(s, x, GAME_HEIGHT - 25, w, 22, 'panels', 0);
    if (f) bg.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, 22), Phaser.Geom.Rectangle.Contains);
    t.x = x + 8;
    this.bar.add([bg, t]);
    if (f) this.bar.add(new PixelButton(s, x + w - 39, GAME_HEIGHT - 14, 68, 17, 'Put away', () => this.decor.store()));
  }

  refresh() {
    if (this.closed) return;
    // touching a piece in the room closes the drawer
    if (this.decor.selected && this.tab) this.tab = null;
    for (const [id, b] of Object.entries(this.tabButtons)) b.setFocused(this.tab === id);
    this.layer.setVisible(!this.decor.dragging); // out of the way (and not catching the pointer) while dragging
    this.drawDrawer();
    this.drawBar();
  }

  // ------------------------------------------------------------------ reset (asks twice)
  reset() {
    if (!this.armed) {
      this.armed = this.scene.time.delayedCall(2500, () => this.disarm());
      this.resetButton.setLabel('Sure?');
      return;
    }
    this.disarm();
    this.decor.resetRoom();
  }

  disarm() {
    this.armed?.remove(false);
    this.armed = null;
    this.resetButton.setLabel('Reset');
  }

  keyDown(e) {
    if (this.scene.popup) return;
    if (!this.tab || !this.list?.length) return;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) {
      const i = Phaser.Math.Clamp(this.index + step, 0, this.list.length - 1);
      if (i !== this.index) sfx('click', { volume: 0.4 });
      this.focus(i);
    } else if (e.key === 'Enter' || e.key === ' ') this.choose();
  }

  destroy() {
    if (this.closed) return;
    this.closed = true;
    this.armed?.remove(false);
    gameState.events.offContext(this);
    this.scene.input.keyboard.off('keydown', this.onKey);
    this.layer.destroy();
  }
}
