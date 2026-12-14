import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, COLORS, EVENTS } from '../config/constants.js';
import { Data } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { roomList, activityMenu } from '../systems/HomeNavigation.js';
import { TOUCH } from '../config/device.js';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { PixelButton, MenuList } from './PixelButton.js';

const PANEL_X = 4;
const PANEL_BOTTOM = GAME_HEIGHT - 28; // sits just above the bottom-left nav buttons
const BTN_W = 116;
const BTN_H = 18;
const GAP = 3;

/**
 * Bottom-left popups (ADR-15): a room picker and a contextual activity menu. They only send
 * requests (EVENTS.GO_TO_ROOM / DO_ACTIVITY); the HomeScene and BehaviorSystem decide how the
 * pet gets there. One popup at a time; while open the home ignores world input (UI_MODAL).
 */
export class HomeMenus {
  constructor(scene) {
    this.scene = scene;
    this.open = null; // 'rooms' | 'actions'
    this.layer = null;
    this.menu = null;
    this.viewRoom = null;
    this.keys = scene.input.keyboard.addKeys('LEFT,RIGHT,A,D');
    const cycle = (d) => this.open === 'actions' && this.cycleRoom(d);
    this.keys.LEFT.on('down', () => cycle(-1));
    this.keys.A.on('down', () => cycle(-1));
    this.keys.RIGHT.on('down', () => cycle(1));
    this.keys.D.on('down', () => cycle(1));
  }

  get isOpen() { return !!this.open; }

  toggle(kind) {
    if (this.open === kind) this.close();
    else if (kind === 'rooms') this.showRooms();
    else this.showActions(gameState.data.home.currentRoom);
  }

  /** The pet arrived somewhere else: keep an open activity menu about the room it is in. */
  onRoomChanged(roomId) {
    if (this.open === 'actions') this.showActions(roomId);
    else if (this.open === 'rooms') this.showRooms();
  }

  begin(kind) {
    this.clear();
    this.open = kind;
    gameState.events.emit(EVENTS.UI_MODAL, true);
    this.layer = this.scene.add.container(0, 0).setDepth(90);
    // tapping anywhere outside the panel closes it
    const catcher = this.scene.add.zone(0, 0, GAME_WIDTH, GAME_HEIGHT).setOrigin(0).setInteractive();
    catcher.on('pointerdown', () => this.close());
    this.layer.add(catcher);
  }

  panel(height) {
    const y = PANEL_BOTTOM - height;
    const bg = new NineSlice(this.scene, PANEL_X, y, BTN_W + 12, height, 'panels', 0);
    bg.setInteractive(new Phaser.Geom.Rectangle(0, 0, BTN_W + 12, height), Phaser.Geom.Rectangle.Contains); // swallow taps
    this.layer.add(bg);
    return y;
  }

  button(x, y, w, label, onClick, enabled = true) {
    const b = new PixelButton(this.scene, x + w / 2, y + BTN_H / 2, w, BTN_H, label, onClick);
    if (!enabled) b.setEnabled(false);
    this.layer.add(b);
    return b;
  }

  showRooms() {
    this.begin('rooms');
    const rooms = roomList(Data.rooms).filter((r) => r.unlocked !== false);
    const here = gameState.data.home.currentRoom;
    const height = 22 + rooms.length * (BTN_H + GAP) + 4;
    const top = this.panel(height);
    this.layer.add(new PixelText(this.scene, PANEL_X + 8, top + 7, 'Go to...', { ink: true }));
    const buttons = rooms.map((r, i) => {
      const label = r.id === here ? `${r.name} (here)` : TOUCH ? r.name : `${i + 1}  ${r.name}`;
      return this.button(PANEL_X + 6, top + 20 + i * (BTN_H + GAP), BTN_W, label, () => this.choose(EVENTS.GO_TO_ROOM, r.id), r.id !== here);
    });
    this.menu = new MenuList(this.scene, buttons, { pointer: false });
  }

  showActions(roomId) {
    this.begin('actions');
    this.viewRoom = roomId;
    const here = gameState.data.home.currentRoom;
    const menu = activityMenu(gameState.rooms, Data.furniture, here, gameState.creature);
    const list = roomId === here ? menu.here : menu.elsewhere.filter((a) => a.room === roomId);
    const footer = roomId === here ? 0 : 12;
    const height = 24 + list.length * (BTN_H + GAP) + footer + 4;
    const top = this.panel(height);

    // header: < Room name >  (browse the other rooms' activities)
    const cx = PANEL_X + 6 + BTN_W / 2;
    this.layer.add(new PixelText(this.scene, cx, top + 7, Data.rooms[roomId].name, { ink: true, origin: [0.5, 0] }));
    const arrow = (x, label, d) => {
      const b = new PixelButton(this.scene, x, top + 10, 14, 14, label, () => this.cycleRoom(d));
      this.layer.add(b);
    };
    arrow(PANEL_X + 14, '<', -1);
    arrow(PANEL_X + BTN_W - 2, '>', 1);

    const buttons = list.map((a, i) =>
      this.button(PANEL_X + 6, top + 22 + i * (BTN_H + GAP), BTN_W, a.label, () => this.choose(EVENTS.DO_ACTIVITY, a), a.available));
    if (footer) {
      const y = top + 22 + list.length * (BTN_H + GAP) + 1;
      this.layer.add(new PixelText(this.scene, cx, y, `(walks to the ${Data.rooms[roomId].name.toLowerCase()})`, { color: COLORS.muted, origin: [0.5, 0], shadow: false, ink: true }));
    }
    if (buttons.length) this.menu = new MenuList(this.scene, buttons, { pointer: false });
  }

  cycleRoom(d) {
    const rooms = roomList(Data.rooms).filter((r) => r.unlocked !== false);
    const i = rooms.findIndex((r) => r.id === this.viewRoom);
    this.showActions(rooms[(i + d + rooms.length) % rooms.length].id);
  }

  choose(event, payload) {
    this.close();
    gameState.events.emit(event, payload);
  }

  clear() {
    this.menu?.destroy();
    this.menu = null;
    this.layer?.destroy();
    this.layer = null;
  }

  close() {
    if (!this.open) return;
    this.clear();
    this.open = null;
    gameState.events.emit(EVENTS.UI_MODAL, false);
  }

  destroy() {
    this.clear();
    if (this.open) gameState.events.emit(EVENTS.UI_MODAL, false);
    this.open = null;
  }
}
