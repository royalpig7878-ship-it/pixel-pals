import Phaser from 'phaser';
import { COLORS, EVENTS, SCENES } from '../config/constants.js';
import { view } from '../config/view.js';
import { Data } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { roomList, activityMenu } from '../systems/HomeNavigation.js';
import { TOUCH } from '../config/device.js';
import { activityOnOffer } from '../systems/RoomActivities.js';
import { dayPhaseFor } from '../systems/TimeSystem.js';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { PixelButton, MenuList } from './PixelButton.js';

const GAP = 3;

/** Sideways: just above the small buttons, bottom left. Upright: over the big buttons, with more room for a thumb. */
const place = () => (view.tall
  ? { x: Math.round((view.w - 222) / 2), bottom: view.h - 6, w: 210, h: 24, head: 28 }
  : { x: 4, bottom: view.h - 28, w: 116, h: 18, head: 20 });

/**
 * Popups at the bottom (ADR-15): a room picker and a contextual activity menu. They only send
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
    const catcher = this.scene.add.zone(0, 0, view.w, view.h).setOrigin(0).setInteractive();
    catcher.on('pointerdown', () => this.close());
    this.layer.add(catcher);
  }

  panel(height) {
    const { x, bottom, w } = place();
    const y = bottom - height;
    const bg = new NineSlice(this.scene, x, y, w + 12, height, 'panels', 0);
    bg.setInteractive(new Phaser.Geom.Rectangle(0, 0, w + 12, height), Phaser.Geom.Rectangle.Contains); // swallow taps
    this.layer.add(bg);
    return y;
  }

  button(x, y, w, label, onClick, enabled = true) {
    const { h } = place();
    const b = new PixelButton(this.scene, x + w / 2, y + h / 2, w, h, label, onClick);
    if (!enabled) b.setEnabled(false);
    this.layer.add(b);
    return b;
  }

  showRooms() {
    this.begin('rooms');
    const rooms = roomList(Data.rooms).filter((r) => r.unlocked !== false);
    const here = gameState.data.home.currentRoom;
    const { x, w, h, head } = place();
    const height = head + 2 + rooms.length * (h + GAP) + 4;
    const top = this.panel(height);
    this.layer.add(new PixelText(this.scene, x + 8, top + head - 13, 'Go to...', { ink: true }));
    const buttons = rooms.map((r, i) => {
      const label = r.id === here ? `${r.name} (here)` : TOUCH ? r.name : `${i + 1}  ${r.name}`;
      return this.button(x + 6, top + head + i * (h + GAP), w, label, () => this.choose(EVENTS.GO_TO_ROOM, r.id), r.id !== here);
    });
    this.menu = new MenuList(this.scene, buttons, { pointer: false });
  }

  showActions(roomId, page = 0) {
    this.begin('actions');
    if (roomId !== this.viewRoom) page = 0;
    this.viewRoom = roomId;
    const here = gameState.data.home.currentRoom;
    const menu = activityMenu(gameState.rooms, Data.furniture, here, gameState.creature, gameState.bondActivities);
    const festival = gameState.festivalNow();
    // weather and time-of-day activities only when it fits (puddles in the rain...) (ADR-50)
    const now = { weather: gameState.weather?.kind ?? 'clear', phase: this.scene.scene.get(SCENES.HOME)?.phase ?? dayPhaseFor(), festival: !!festival };
    const all = (roomId === here ? menu.here : menu.elsewhere.filter((a) => a.room === roomId)).filter((a) => activityOnOffer(a, now));
    // a long list goes on pages, with a "More" button at the end of each
    const per = view.tall ? 10 : 9;
    const pages = all.length > per ? Math.ceil(all.length / (per - 1)) : 1;
    this.page = page % pages;
    const list = pages > 1 ? all.slice(this.page * (per - 1), (this.page + 1) * (per - 1)) : all;
    const more = pages > 1;
    const footer = roomId === here ? 0 : 12;
    const { x, w, h, head } = place();
    const rows = list.length + (more ? 1 : 0);
    const height = head + 4 + rows * (h + GAP) + footer + 4;
    const top = this.panel(height);

    // header: < Room name >  (browse the other rooms' activities)
    const cx = x + 6 + w / 2;
    const big = view.tall ? 22 : 14;
    this.layer.add(new PixelText(this.scene, cx, top + head / 2 - 3, Data.rooms[roomId].name, { ink: true, origin: [0.5, 0] }));
    const arrow = (ax, label, d) => {
      const b = new PixelButton(this.scene, ax, top + head / 2 + 1, big, big, label, () => this.cycleRoom(d));
      this.layer.add(b);
    };
    arrow(x + 6 + big / 2 + 1, '<', -1);
    arrow(x + w + 5 - big / 2, '>', 1);

    const buttons = list.map((a, i) =>
      this.button(x + 6, top + head + 2 + i * (h + GAP), w, a.festival ? `${festival.def.name}...` : a.label, () => this.choose(EVENTS.DO_ACTIVITY, a), a.available));
    if (more) buttons.push(this.button(x + 6, top + head + 2 + list.length * (h + GAP), w, `More... (${this.page + 1}/${pages})`, () => this.showActions(roomId, this.page + 1)));
    if (footer) {
      const y = top + head + 2 + rows * (h + GAP) + 1;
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
