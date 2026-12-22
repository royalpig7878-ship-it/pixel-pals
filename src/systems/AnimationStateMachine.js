// Creature animation state machine (ADR-11). Engine-agnostic: it talks to the sprite through a
// tiny driver, so the rules are unit-tested without Phaser (tests/animation.test.js).
//
// Two kinds of state:
//   BASE states loop (idle, walk, sit, sleep...). The pet always has exactly one.
//   ONE-SHOT states (happy, look, wave...) play once on top, then return to the current base.
// Rules:
//   - set(base) always wins: it interrupts any one-shot (movement must never wait for a hop).
//   - trigger(oneShot) interrupts a one-shot of lower or equal priority, otherwise is refused.
//   - Some one-shots are only allowed from certain bases (blink only while idle; nothing
//     plays over sleep except an explicit set()).
//   - Clips a creature does not have fall back (sad -> idle) or are skipped, so new
//     creatures can ship with fewer animations.

const AWAKE = ['idle', 'sad', 'walk', 'sit', 'groom', 'dance'];

export const ANIM_STATES = Object.freeze({
  idle: { loop: true },
  walk: { loop: true },
  sad: { loop: true, fallback: 'idle' },
  sleep: { loop: true, fallback: 'idle' },
  eat: { loop: true, fallback: 'idle' },
  sit: { loop: true, fallback: 'idle' },
  groom: { loop: true, fallback: 'sit' },
  dance: { loop: true, fallback: 'idle' },
  swim: { loop: true, fallback: 'idle' },
  blink: { loop: false, priority: 0, from: ['idle'] },
  look: { loop: false, priority: 1, from: AWAKE },
  sneeze: { loop: false, priority: 1, from: AWAKE },
  happy: { loop: false, priority: 2, from: AWAKE },
  stretch: { loop: false, priority: 2, from: AWAKE, fallback: 'look' },
  pounce: { loop: false, priority: 2, from: AWAKE, fallback: 'happy' },
  wave: { loop: false, priority: 2, from: AWAKE, fallback: 'happy' },
  shake: { loop: false, priority: 2, from: AWAKE, fallback: 'look' },
});

export class AnimationStateMachine {
  /**
   * @param {{play:(name:string, loop:boolean)=>void}} driver plays a clip on the sprite
   * @param {string[]} available clip names the creature actually has
   * @param {{blinkMin?:number, blinkMax?:number, random?:()=>number}} opts
   */
  constructor(driver, available, { blinkMin = 2500, blinkMax = 6500, random = Math.random } = {}) {
    this.driver = driver;
    this.available = new Set(available);
    this.blinkMin = blinkMin;
    this.blinkMax = blinkMax;
    this.random = random;
    this.base = null;
    this.oneShot = null; // {name, resolve}
    this.blinkIn = this.#nextBlink();
    this.history = []; // last transitions, for the debug overlay
  }

  /** What is on screen right now. */
  get state() { return this.oneShot?.name ?? this.base; }

  /** Resolve a requested clip to one this creature has (or null). */
  resolve(name) {
    let n = name;
    for (let guard = 0; n && guard < 4; guard++) {
      if (this.available.has(n)) return n;
      n = ANIM_STATES[n]?.fallback ?? null;
    }
    return null;
  }

  /** Re-play the current looping state (e.g. after the sprite sheet changed). */
  refresh() {
    this.#endOneShot(false);
    const name = this.base ?? 'idle';
    const clip = this.resolve(name) ?? this.resolve('idle');
    if (clip) this.driver.play(clip, true);
  }

  /** Switch the looping base state. Interrupts any one-shot. */
  set(name) {
    const def = ANIM_STATES[name];
    if (!def?.loop) throw new Error(`'${name}' is not a looping state`);
    const clip = this.resolve(name) ?? this.resolve('idle');
    const hadOneShot = !!this.oneShot;
    this.#endOneShot(false);
    if (this.base === name && !hadOneShot) return;
    this.#log(this.base, name);
    this.base = name;
    if (clip) this.driver.play(clip, true);
    if (name === 'idle') this.blinkIn = this.#nextBlink();
  }

  /** Play a one-shot over the base. Resolves true when it finishes, false if refused/interrupted. */
  trigger(name) {
    const def = ANIM_STATES[name];
    if (!def || def.loop) throw new Error(`'${name}' is not a one-shot state`);
    if (def.from && !def.from.includes(this.base)) return Promise.resolve(false);
    if (this.oneShot && ANIM_STATES[this.oneShot.name].priority > def.priority) return Promise.resolve(false);
    const clip = this.resolve(name);
    if (!clip) return Promise.resolve(true); // creature lacks it: treat as instantly done
    this.#endOneShot(false);
    return new Promise((resolve) => {
      this.#log(this.state, name);
      this.oneShot = { name, clip, resolve };
      this.driver.play(clip, false);
    });
  }

  /** Cancel the current one-shot (if any) and show the base again. */
  interrupt() {
    if (!this.oneShot) return;
    this.#endOneShot(false);
    this.#replayBase();
  }

  /** The driver calls this when a non-looping clip completes. */
  handleComplete(clip) {
    if (!this.oneShot || this.oneShot.clip !== clip) return;
    this.#endOneShot(true);
    this.#replayBase();
  }

  /** Per-frame tick: idle blinking. */
  update(deltaMs) {
    if (this.base !== 'idle' || this.oneShot) return;
    this.blinkIn -= deltaMs;
    if (this.blinkIn <= 0) {
      this.blinkIn = this.#nextBlink();
      this.trigger('blink');
    }
  }

  #replayBase() {
    const clip = this.resolve(this.base) ?? this.resolve('idle');
    if (clip) this.driver.play(clip, true);
  }

  #endOneShot(completed) {
    const os = this.oneShot;
    if (!os) return;
    this.oneShot = null;
    os.resolve(completed);
  }

  #nextBlink() {
    return this.blinkMin + this.random() * (this.blinkMax - this.blinkMin);
  }

  #log(from, to) {
    if (to === 'blink') return;
    this.history.push(`${from ?? '-'}>${to}`);
    if (this.history.length > 6) this.history.shift();
  }
}
