import { view, roomWindow, followView, ROOM_W } from '../config/view.js';

const SLACK = 34; // the pet may wander this far from the middle before the view follows
const EASE = 260; // ms
const SWIPE = 6; // game pixels a finger may wobble and still be tapping
const LOOK = 6000; // ms the view stays where the player swiped it
const EDGE = 30, EDGE_SPEED = 0.16; // dragging furniture to the edge moves the view (pixels per ms)

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * The window into the room (ADR-41). Sideways it shows the whole room and never moves. Upright it is
 * narrower than the room: it follows the pet, and the player can swipe to look around.
 */
export class RoomCamera {
  constructor(scene) {
    this.scene = scene;
    this.cam = scene.cameras.main;
    this.x = 0; // left edge of the window, in the room
    this.lookUntil = 0;
    this.grip = null; // { pointer, x, from, moved } while a finger is on the room
    this.goal = null; // where a selected piece of furniture wants to be seen
    this.layout();
    followView(scene, () => {
      const middle = this.x + this.win.w / 2;
      this.grip = null;
      this.layout();
      this.snap(middle);
    });
  }

  layout() {
    const r = (this.win = roomWindow());
    this.cam.setViewport(r.x, r.y, r.w, r.h);
    this.snap(this.x + r.w / 2);
  }

  get range() { return ROOM_W - this.win.w; }
  get middle() { return this.x + this.win.w / 2; }

  /** A point on the screen, in the room. (A pointer's own worldX may belong to the scene above.) */
  toRoom(p) { return { x: p.x - this.win.x + this.x, y: p.y - this.win.y }; }
  toScreen({ x, y }) { return { x: x - this.x + this.win.x, y: y + this.win.y }; }

  set(x) {
    this.x = clamp(x, 0, this.range);
    this.cam.setScroll(Math.round(this.x), 0);
  }

  /** Look at x at once (another room, a new start). */
  snap(x) {
    this.goal = null;
    this.lookUntil = 0;
    this.set(x - this.win.w / 2);
  }

  /** Bring x into view without a jump (a piece of furniture that was chosen from the list). */
  show(x) {
    if (view.tall && Math.abs(x - this.middle) > this.win.w / 2 - 50) this.goal = x;
  }

  // ------------------------------------------------------------------ swiping
  grab(pointer, tap = null) {
    if (this.grip && this.grip.pointer !== pointer && this.grip.pointer.isDown) return; // one finger at a time
    this.goal = null;
    this.grip = { pointer, tap, x: pointer.x, from: this.x, moved: false };
  }

  pull(pointer) {
    const g = this.grip;
    if (!g || g.pointer !== pointer) return;
    const dx = pointer.x - g.x;
    if (!g.moved && Math.abs(dx) < SWIPE) return;
    g.moved = true;
    this.set(g.from - dx * 1.2);
    this.lookUntil = this.scene.time.now + LOOK;
  }

  /** The finger is gone. Returns what was tapped when it did not swipe. (A second finger does not count.) */
  letGo(pointer) {
    const g = this.grip;
    if (g && pointer && g.pointer !== pointer) return null;
    this.grip = null;
    return g && !g.moved ? g.tap : null;
  }

  // ------------------------------------------------------------------ every picture
  /** x: where the pet is (null = stay). */
  update(delta, x) {
    if (!this.range) return;
    const now = this.scene.time.now;
    if (this.grip) {
      if (!this.grip.pointer.isDown) this.grip = null; // let go over a button
      return;
    }
    let to = null;
    if (this.goal !== null) to = this.goal;
    else if (x !== null && now > this.lookUntil) to = clamp(this.middle, x - SLACK, x + SLACK);
    if (to === null) return;
    const left = clamp(to - this.win.w / 2, 0, this.range);
    const next = this.x + (left - this.x) * (1 - Math.exp(-delta / EASE));
    this.set(Math.abs(left - next) < 0.5 ? left : next);
    if (this.x === left) this.goal = null;
  }

  /** Furniture is dragged along the edge: move on. Returns true when the view moved. */
  edge(pointer, delta) {
    if (!this.range) return false;
    const p = pointer.x - this.win.x;
    const dir = p < EDGE ? -1 : p > this.win.w - EDGE ? 1 : 0;
    const was = this.x;
    if (dir) this.set(this.x + dir * EDGE_SPEED * delta);
    return this.x !== was;
  }
}
