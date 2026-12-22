import Phaser from 'phaser';
import { EVENTS } from '../config/constants.js';
import { gameState } from '../core/GameState.js';
import { sfx } from './sfx.js';

const BAD_TINT = 0xff8a8a;
const WHY = {
  door: 'Keep the doorway clear.',
  overlap: 'Something is already there.',
  blocks: 'That would block the way.',
  zone: "It doesn't fit there.",
  outside: 'That belongs in the garden.',
  inside: "That can't hang on a garden fence.",
};
const NUDGE = 4; // pixels per arrow key press

/**
 * Decorate mode (Phase 7, ADR-26): drag furniture around the current room with mouse, touch or
 * keyboard. Owns only the interaction (selection, the piece being dragged); every change goes
 * through GameState, which checks the rules and saves the layout. The DecorPanel in the UIScene
 * draws the controls and calls the public methods here.
 */
export class DecorMode {
  constructor(scene, rooms, { behavior, pet }) {
    this.scene = scene;
    this.rooms = rooms;
    this.behavior = behavior;
    this.pet = pet;
    this.selected = null; // uid
    this.drag = null; // { dx, dy, moved } while the pointer holds a piece
    this.keyboardBusy = false; // the drawer is open: arrow keys belong to it
    this.placed = []; // [{uid, isNew}] put out during this session: the pet inspects one afterwards
    this.outline = scene.add.graphics().setDepth(5000);

    const input = scene.input;
    const { roomView } = scene; // upright: a finger on an empty spot looks around the room
    this.onDown = (p) => {
      if (scene.modal) return;
      const { x, y } = roomView.toRoom(p);
      this.pointerDown(x, y, p.wasTouch);
      if (!this.drag) roomView.grab(p);
    };
    this.onMove = (p) => {
      if (!this.drag) return roomView.pull(p);
      const { x, y } = roomView.toRoom(p);
      if (p.isDown) this.pointerMove(x, y);
      else this.pointerUp(); // the release happened outside the game
    };
    this.onUp = (p) => (this.drag ? this.pointerUp() : roomView.letGo(p));
    input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown);
    input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove);
    input.on(Phaser.Input.Events.POINTER_UP, this.onUp);
    input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp);
    this.onKey = (e) => this.keyDown(e);
    input.keyboard.on('keydown', this.onKey);
  }

  get roomId() { return this.rooms.current.id; }
  get piece() { return this.selected ? this.rooms.byUid(this.selected) : null; }
  get dragging() { return !!this.drag?.moved; }
  changed() { gameState.events.emit(EVENTS.DECOR_CHANGED); }

  // ------------------------------------------------------------------ picking
  /** The movable piece under a point. The selected one wins, then whatever is drawn on top. */
  pieceAt(x, y) {
    const hits = this.rooms.furniture.filter((f) => !f.door && this.hits(f, x, y));
    return hits.find((f) => f.uid === this.selected) ?? hits.sort((a, b) => b.sprite.depth - a.sprite.depth)[0] ?? null;
  }

  hits(f, x, y) {
    const s = f.sprite;
    const pad = s.width < 24 ? 5 : 0; // small things get a bigger target for fingers
    const lx = Math.floor(x - (f.x - s.width / 2)), ly = Math.floor(y - (f.y - s.height));
    if (lx < -pad || ly < -pad || lx >= s.width + pad || ly >= s.height + pad) return false;
    if (pad) return true;
    return (this.scene.textures.getPixelAlpha(lx, ly, s.texture.key, s.frame.name) ?? 0) > 0;
  }

  select(uid) {
    if (this.selected === uid) return;
    this.settle();
    this.selected = uid;
    this.showOutline();
    this.changed();
  }

  /** Tab / Shift+Tab: walk through the pieces from left to right. */
  cycle(dir) {
    const list = this.rooms.furniture.filter((f) => !f.door).sort((a, b) => a.x - b.x);
    if (!list.length) return;
    const i = list.findIndex((f) => f.uid === this.selected);
    this.select(list[(i + dir + list.length) % list.length].uid);
    this.scene.roomView.show(this.piece.x);
    sfx('click');
  }

  // ------------------------------------------------------------------ dragging
  /**
   * A finger hides small pieces, so on a touch screen the selected piece can also be dragged from any
   * free spot. (A tap there lets go of it, like a click does.)
   */
  pointerDown(x, y, touch = false) {
    const hit = this.pieceAt(x, y);
    this.settle();
    const apart = touch && !hit && !!this.piece;
    if (!apart) this.select(hit?.uid ?? null);
    const f = this.piece; // (settling may have rebuilt the room)
    if (!f) return;
    this.drag = { dx: f.x - x, dy: f.y - y, startX: x, startY: y, moved: false, apart };
  }

  pointerMove(x, y) {
    const f = this.piece;
    if (!f) return;
    if (!this.drag.moved) {
      if (Math.hypot(x - this.drag.startX, y - this.drag.startY) < 3) return; // a tap, not a drag
      this.drag.moved = true;
      this.changed();
    }
    this.moveTo(f, x + this.drag.dx, y + this.drag.dy);
  }

  pointerUp() {
    const { moved, apart } = this.drag;
    this.drag = null;
    if (moved) this.settle();
    else if (apart) this.select(null);
    this.changed();
  }

  /** Show the piece at a new position (kept inside its zone); red when it can't stand there. */
  moveTo(f, x, y) {
    const p = gameState.clampPlacement(this.roomId, f.id, x, y);
    if (p.x === f.x && p.y === f.y) return;
    f.moveTo(p.x, p.y);
    this.rooms.syncGlow(f);
    if (f.def.plots) this.rooms.garden?.refresh(); // the vegetables move with their bed
    this.carryPet(f);
    this.problem = gameState.placementProblem(this.roomId, f.id, p.x, p.y, f.uid);
    this.unsettled = true;
    if (this.problem) f.sprite.setTint(BAD_TINT);
    else f.sprite.clearTint();
    this.showOutline();
  }

  /** A pet asleep on a bed comes along for the ride. */
  carryPet(f) {
    const bed = this.behavior.onBed;
    if (!bed || bed.uid !== f.uid) return;
    const [sx, sy] = f.action('nap').spot;
    this.pet.setPosition(f.x + sx, f.y + sy);
    this.pet.depthOverride = f.sprite.depth + 1;
    this.pet.sync();
  }

  /** Let go: keep the new position if it is allowed, otherwise the piece hops back. */
  settle() {
    if (!this.unsettled) return;
    this.unsettled = false;
    const f = this.piece;
    if (!f) return;
    const problem = this.problem;
    this.problem = null;
    const res = problem ? { ok: false, reason: problem } : gameState.moveFurniture(this.roomId, f.uid, f.x, f.y);
    if (res.ok) sfx('bonk', { volume: 0.5 });
    else {
      sfx('deny');
      gameState.events.emit(EVENTS.TOAST, WHY[res.reason] ?? WHY.zone, 1400);
    }
    this.refresh();
  }

  // ------------------------------------------------------------------ actions (called by the DecorPanel)
  /** Take a piece out of storage: it appears at the nearest free spot, selected and ready to drag. */
  place(id) {
    this.settle();
    const def = gameState.itemDef(id);
    if (!gameState.fitsRoom(this.roomId, id)) {
      sfx('deny');
      gameState.events.emit(EVENTS.TOAST, def.outdoor ? WHY.outside : WHY.inside, 2000);
      return false;
    }
    const x = Math.round(this.scene.roomView.middle); // where the player is looking
    // tall pieces (a fireplace, a wardrobe) stand back against the wall rather than mid-floor
    const wish = { wall: { x, y: 90 }, decal: { x, y: 225 } }[def.layer] ?? { x, y: def.size[1] >= 56 ? 170 : 200 };
    const spot = gameState.findSpot(this.roomId, id, wish);
    const res = spot ? gameState.placeFurniture(this.roomId, id, spot.x, spot.y) : { ok: false };
    if (!res.ok) {
      sfx('deny');
      gameState.events.emit(EVENTS.TOAST, `There's no room for the ${def.name.toLowerCase()}. Put something away first.`, 2400);
      return false;
    }
    sfx('pop');
    this.placed.push({ uid: res.uid, isNew: res.isNew });
    this.selected = res.uid;
    this.refresh();
    const f = this.piece;
    this.scene.roomView.show(f.x);
    this.scene.tweens.add({ targets: f.sprite, scaleY: { from: 0.7, to: 1 }, scaleX: { from: 1.15, to: 1 }, duration: 220, ease: 'Back.Out' });
    return true;
  }

  /** Put the selected piece away into storage. */
  store() {
    const f = this.piece;
    if (!f) return;
    if (this.behavior.onBed?.uid === f.uid) {
      sfx('deny');
      gameState.events.emit(EVENTS.TOAST, `Shh! ${gameState.pet.name} is sleeping there.`, 2000);
      return;
    }
    this.unsettled = false;
    gameState.storeFurniture(this.roomId, f.uid);
    this.placed = this.placed.filter((p) => p.uid !== f.uid);
    this.selected = null;
    sfx('tidy');
    gameState.events.emit(EVENTS.TOAST, `${f.def.name} is in storage.`, 1400);
    this.refresh();
  }

  /** Try on an owned wallpaper, wall panel or floor. */
  setSurface(id) {
    this.settle();
    const res = gameState.setSurface(this.roomId, id);
    if (res.ok && res.changed) {
      sfx('brush');
      this.refresh();
    }
  }

  resetRoom() {
    if (this.behavior.onBed) {
      gameState.events.emit(EVENTS.TOAST, `Wait until ${gameState.pet.name} wakes up.`, 2000);
      return;
    }
    this.unsettled = false;
    this.selected = null;
    this.placed = [];
    const { missing } = gameState.resetRoom(this.roomId);
    sfx('tidy');
    gameState.events.emit(EVENTS.TOAST, missing
      ? `Back to the original look. ${missing} of its pieces ${missing === 1 ? 'is' : 'are'} in other rooms.`
      : 'Back to the original look. Extra pieces went to storage.', 3000);
    this.refresh();
  }

  /** Redraw the room from the saved layout, keeping the selection and a sleeping pet in place. */
  refresh() {
    const bedUid = this.behavior.onBed?.uid;
    this.rooms.rebuild();
    this.scene.applyTimeOfDay();
    this.scene.refreshTrophies();
    if (bedUid) {
      this.behavior.onBed = this.rooms.byUid(bedUid);
      if (this.behavior.onBed) this.carryPet(this.behavior.onBed);
    }
    if (!this.piece) this.selected = null;
    this.showOutline();
    this.changed();
  }

  showOutline() {
    const g = this.outline.clear();
    const f = this.piece;
    if (!f) return;
    const w = f.sprite.width + 6, h = f.sprite.height + 6;
    const x = Math.round(f.x - w / 2), y = Math.round(f.y - h + 3);
    const c = 7;
    // corner brackets: ink underneath, gold (or red) on top
    for (const [o, col] of [[1, 0x2b1d2e], [0, this.problem ? 0xef4f64 : 0xffd23f]]) {
      g.fillStyle(col, 1);
      for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
        g.fillRect((sx > 0 ? cx : cx - c) + o, (sy > 0 ? cy : cy - 1) + o, c, 1);
        g.fillRect((sx > 0 ? cx : cx - 1) + o, (sy > 0 ? cy : cy - c) + o, 1, c);
      }
    }
  }

  // ------------------------------------------------------------------ keyboard
  keyDown(e) {
    if (this.scene.modal || this.scene.scene.isPaused()) return;
    if (e.key === 'Tab') {
      e.preventDefault?.();
      return this.cycle(e.shiftKey ? -1 : 1);
    }
    if (this.keyboardBusy) return;
    const f = this.piece;
    if (!f) return;
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step) this.moveTo(f, f.x + step[0] * NUDGE, f.y + step[1] * NUDGE);
    else if (e.key === 'Enter' || e.key === ' ') this.settle();
    else if (e.key === 'Delete' || e.key === 'Backspace') this.store();
  }

  destroy() {
    this.settle();
    const input = this.scene.input;
    input?.off(Phaser.Input.Events.POINTER_DOWN, this.onDown);
    input?.off(Phaser.Input.Events.POINTER_MOVE, this.onMove);
    input?.off(Phaser.Input.Events.POINTER_UP, this.onUp);
    input?.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp);
    input?.keyboard?.off('keydown', this.onKey);
    this.outline.destroy();
  }
}
