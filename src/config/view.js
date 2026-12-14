// What the screen shows. Held sideways (and on computers) the game is 480x270, the size of a room.
// Held upright it is 270 wide and as tall as the screen allows: a window into the room at the top,
// the pet's needs and big buttons below (ADR-41). Everything that draws asks `view` for its size at
// the moment it draws, and scenes lay themselves out again when the phone is turned (onViewChange).

export const ROOM_W = 480;
export const ROOM_H = 270; // the room, and the window into it
export const TALL_W = 270;
export const TALL_MIN = 400;
export const TALL_MAX = 620;
const TALL_FROM = 1.2; // a screen this many times higher than wide is upright
const SAME = 8; // game pixels of height that are not worth a new layout (browser bars)

export const view = { w: ROOM_W, h: ROOM_H, tall: false };
const listeners = new Set();

/** The picture that suits a screen of this size (any unit). */
export function chooseView(screenW, screenH) {
  if (!(screenW > 0 && screenH >= screenW * TALL_FROM)) return { w: ROOM_W, h: ROOM_H, tall: false };
  const h = Math.round((TALL_W * screenH) / screenW);
  return { w: TALL_W, h: Math.max(TALL_MIN, Math.min(TALL_MAX, h)), tall: true };
}

/** Switch to another picture. Returns false when it is (nearly) the one that is showing. */
export function setView(next) {
  if (next.tall === view.tall && Math.abs(next.h - view.h) < SAME) return false;
  Object.assign(view, next);
  return true;
}

/** Tell the scenes that the view changed (after the engine was resized). */
export function announceView() {
  for (const fn of [...listeners]) fn(view);
}

/** Call fn(view) whenever the phone is turned. Returns a function that stops it. */
export function onViewChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** The same for a scene, until it shuts down. */
export function followView(scene, fn) {
  const off = onViewChange(fn);
  scene.events.once('shutdown', off);
  return off;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Where things go at home when the phone is upright (game pixels): the window into the room, the
 * needs, the line about the day (only when there is room for it) and two rows of four buttons.
 */
export function tallHome(h = view.h) {
  const roomY = h >= 440 ? 26 : 0; // short screens: name and coins lie over the wall, like sideways
  const bottom = roomY + ROOM_H;
  const needsH = 40;
  const space = h - bottom - needsH;
  const dayH = space >= 170 ? 32 : 0;
  const gaps = dayH ? 5 : 4;
  const rowH = clamp(Math.floor((space - dayH - gaps * 4) / 2), 30, 64);
  const gap = clamp(Math.floor((space - dayH - rowH * 2) / gaps), 3, 12);
  const needsY = bottom + gap;
  const dayY = needsY + needsH + gap;
  const rowsY = dayH ? dayY + dayH + gap : dayY;
  return { roomY, bottom, needsY, needsH, dayY, dayH, rowsY, rowH, gap };
}

/** The part of the screen that shows the room. */
export const roomWindow = () => (view.tall ? { x: 0, y: tallHome().roomY, w: TALL_W, h: ROOM_H } : { x: 0, y: 0, w: ROOM_W, h: ROOM_H });

/**
 * For scenes that cannot start over half-way (a mini-game, a hatching egg): keep the layout they
 * began with and fit the whole of it into the new view.
 */
export function keepLayout(scene) {
  const { w, h } = view;
  const fit = () => {
    const cam = scene.cameras.main;
    const zoom = Math.min(view.w / w, view.h / h);
    cam.setViewport(Math.round((view.w - w * zoom) / 2), Math.round((view.h - h * zoom) / 2), Math.ceil(w * zoom), Math.ceil(h * zoom));
    cam.setZoom(zoom).centerOn(w / 2, h / 2);
  };
  followView(scene, fit);
  return {
    get changed() { return view.w !== w || view.h !== h; },
    /** Start using the whole of the view as it is now. */
    release() {
      const cam = scene.cameras.main;
      cam.setViewport(0, 0, view.w, view.h).setZoom(1).setScroll(0, 0);
    },
  };
}
