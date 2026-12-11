// Cooperative cancellation for async behaviours (pet AI, scripted sequences).
export class CancelToken {
  constructor() {
    this.cancelled = false;
    this.handlers = [];
  }

  cancel() {
    if (this.cancelled) return;
    this.cancelled = true;
    const hs = this.handlers;
    this.handlers = [];
    for (const h of hs) h();
  }

  /** Register a cancel handler; returns an unsubscribe function. */
  onCancel(fn) {
    if (this.cancelled) {
      fn();
      return () => {};
    }
    this.handlers.push(fn);
    return () => {
      this.handlers = this.handlers.filter((h) => h !== fn);
    };
  }
}

/** Scene-clock wait that resolves true when elapsed, false if cancelled first. */
export function wait(scene, ms, token) {
  return new Promise((resolve) => {
    let off = () => {};
    const ev = scene.time.delayedCall(ms, () => {
      off();
      resolve(true);
    });
    if (token) {
      off = token.onCancel(() => {
        ev.remove(false);
        resolve(false);
      });
    }
  });
}

export const randRange = (min, max) => min + Math.random() * (max - min);
export const randInt = (min, max) => Math.floor(randRange(min, max + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function weightedPick(weights) {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of entries) {
    r -= w;
    if (r <= 0) return k;
  }
  return entries.length ? entries[entries.length - 1][0] : null;
}
