import { CancelToken, wait, randRange, randInt, pick, weightedPick } from '../core/Cancel.js';
import { gameState } from '../core/GameState.js';
import { findRoute, canPerform } from './HomeNavigation.js';

/**
 * Autonomous pet AI. Each behaviour is an async function that receives a CancelToken; the
 * player can interrupt anything at any moment with command(). Behaviour choice is weighted
 * by personality (src/data/personalities.json), current needs and time of day.
 *
 * Behaviour names match the keys of personality.behaviorWeights.
 */
export class BehaviorSystem {
  constructor(scene, { pet, rooms, getPhase, hooks = {} }) {
    this.scene = scene;
    this.pet = pet;
    this.rooms = rooms;
    this.getPhase = getPhase;
    this.hooks = hooks; // { toggleLight(furniture), passThroughDoor(door, hop), toast(text) }
    this.running = false;
    this.token = null;
    this.pending = null;
    this.last = null;
    this.current = null;
    this.onBed = null;
    this.onFurniture = null; // {furniture, spot} while sitting in the bath, on the sofa...
    this.uninterruptible = false; // true while walking through a doorway (room is being swapped)
    this.manualActive = false;
    this.lastManualInput = 0;
  }

  get personality() { return gameState.personality; }
  get needs() { return gameState.pet.needs; }
  get petName() { return gameState.pet.name; }

  start() {
    if (this.running) return;
    this.running = true;
    this.loop();
  }

  stop() {
    this.stopping = true; // scene is shutting down: keep persistent state (e.g. asleep) as is
    this.running = false;
    this.pending = null;
    this.token?.cancel();
  }

  /** Interrupt whatever the pet is doing and run fn(token) next. */
  command(fn) {
    this.pending = fn;
    // A door transition finishes first; the travel routine then yields to the new command.
    if (!this.uninterruptible) this.token?.cancel();
  }

  async loop() {
    while (this.running) {
      const token = (this.token = new CancelToken());
      try {
        if (this.pending) {
          const cmd = this.pending;
          this.pending = null;
          this.current = 'command';
          await cmd(token);
        } else {
          const name = this.choose();
          this.current = name;
          this.last = name;
          await this[name](token);
        }
      } catch (err) {
        console.error('[BehaviorSystem]', err);
      }
      this.current = null;
      token.cancel(); // release listeners left by the finished behaviour
      if (this.running && !this.pending) await wait(this.scene, 60);
    }
  }

  choose() {
    const w = { ...this.personality.behaviorWeights };
    const n = this.needs;
    const phase = this.getPhase();
    if (n.energy < 30) w.nap *= 6;
    else if (n.energy > 85) w.nap *= 0.15;
    if (phase === 'night') w.nap *= 2.5;
    if (n.energy < 25) { w.play *= 0.2; w.wander *= 0.4; }
    if (n.happiness < 30) w.sad = 4;
    if (!this.rooms.furnitureWith('nap').length) w.nap = 0;
    if (!this.rooms.furnitureWith('play').length) w.play = 0;
    if (!this.rooms.byCategory('window')) w.window = 0;
    if (!this.rooms.furnitureWith('nudge').length) w.mischief = 0;
    if (this.last && w[this.last]) w[this.last] *= 0.35;
    const name = weightedPick(w);
    return name && typeof this[name] === 'function' ? name : 'idle';
  }

  // ------------------------------------------------------------------ helpers
  idleFor(t, ms) {
    this.pet.play('idle');
    return wait(this.scene, ms, t);
  }

  goTo(point, t) {
    return this.pet.walkTo(this.rooms.findPath(this.pet, point), t);
  }

  async hop(t) {
    const ok = await this.pet.playOnce('happy', t);
    if (ok) this.pet.play('idle');
    return ok;
  }

  remember(type, text) {
    if (!gameState.hasMemory(type)) gameState.addMemory(type, text);
  }

  saveObjectPosition(f) {
    const state = gameState.roomState(this.rooms.current.id);
    state.objects[f.uid] = { x: Math.round(f.x), y: Math.round(f.y) };
  }

  // ------------------------------------------------------------------ autonomous behaviours
  async idle(t) {
    const [a, b] = this.personality.idleDuration;
    await this.idleFor(t, randRange(a, b));
  }

  async wander(t) {
    const p = Math.random() < 0.6
      ? this.rooms.randomWalkablePoint({ near: this.pet, radius: 90 })
      : this.rooms.randomWalkablePoint();
    if (!(await this.goTo(p, t))) return;
    await this.idleFor(t, randRange(600, 1800));
  }

  async look(t) {
    if (Math.random() < 0.5) this.pet.face(-this.pet.facing);
    if (!(await this.pet.playOnce('look', t))) return;
    if (Math.random() < 0.35) this.pet.showEmote('question');
    await this.idleFor(t, randRange(700, 1500));
  }

  async investigate(t) {
    const options = this.rooms.furnitureWith('inspect');
    if (!options.length) return this.idle(t);
    await this.useFurniture(pick(options), t, 'inspect');
  }

  async play(t) {
    const toy = this.rooms.furnitureWith('play')[0];
    if (toy) await this.useFurniture(toy, t, 'play');
  }

  async nap(t) {
    const bed = this.rooms.furnitureWith('nap')[0];
    if (bed) await this.useFurniture(bed, t, 'nap');
  }

  async window(t) {
    const win = this.rooms.byCategory('window');
    if (win) await this.useFurniture(win, t, 'gaze');
  }

  async mischief(t) {
    const target = this.rooms.furnitureWith('nudge')[0];
    if (target) await this.useFurniture(target, t, 'nudge');
  }

  async seekAttention(t) {
    const w = this.rooms.walkable;
    const p = this.rooms.clampToWalkable(240 + randRange(-60, 60), w.y2 - randRange(0, 8));
    if (!(await this.goTo(p, t))) return;
    this.pet.face(pick([-1, 1]));
    this.pet.showEmote('heart');
    if (!(await this.hop(t))) return;
    await this.idleFor(t, randRange(1500, 3000));
  }

  async sad(t) {
    this.pet.play('sad');
    this.pet.showEmote(pick(['dots', 'sad']), 2000);
    if (!(await wait(this.scene, randRange(2500, 4000), t))) return;
    this.pet.play('idle');
  }

  // ------------------------------------------------------------------ furniture interactions
  async useFurniture(f, t, action = f.primaryAction, { byPlayer = false } = {}) {
    if (!action) return;
    if (action === 'enter') return f.door && this.travelTo(f.door.to, t);
    if (action === 'toggleLight') return this.toggleLight(f, t);
    if (action === 'nap') return this.napOn(f, t);
    if (action === 'play') return this.playWith(f, t);

    const cfg = f.action(action);
    if (cfg.duration) return this.performActivity(f, action, t);
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);

    if (action === 'nudge') {
      this.pet.showEmote('exclaim', 700);
      await f.wobble();
      if (t.cancelled) return;
      this.pet.showEmote(pick(cfg.emotes ?? ['note']));
      gameState.adjustNeeds({ happiness: 2 }, 'mischief');
      this.remember('first_mischief', `${this.petName} knocked into the ${f.def.name.toLowerCase()}... on purpose?`);
      await this.hop(t);
      return;
    }

    if (!(await this.pet.playOnce('look', t))) return;
    this.pet.showEmote(pick(cfg.emotes ?? ['question']));
    if (action === 'gaze') {
      gameState.adjustNeeds({ happiness: 2 }, 'gaze');
      if (Math.random() < 0.5) this.pet.burst('sparkle', 2);
    } else if (byPlayer) {
      gameState.adjustNeeds({ happiness: 1 }, 'inspect');
    }
    await this.idleFor(t, randRange(1000, 2000));
  }

  /**
   * Generic timed activity driven entirely by the furniture.json action config (ADR-15):
   * bathe, brush, eat, watch, rest, scratch, peek... Fields (all optional except duration):
   *   spot [dx,dy] + inside   hop onto / into the furniture (inside = drawn behind it, e.g. bath)
   *   anim / settle            creature loop during the activity / later in it (e.g. sleep)
   *   state / after            furniture frame or animation while active / afterwards
   *   fx, fxEvery, hopEvery    particles and little hops while it runs
   *   wobbleFurniture          shake the furniture (scratching post)
   *   needs                    need deltas, scaled down if the activity is interrupted
   *   requires.categories      only these creature categories can do it
   *   emoteStart, emoteEnd, memory {type, text with {name}}
   */
  async performActivity(f, action, t) {
    const cfg = f.action(action);
    if (!(await this.goTo(f.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(f.x);

    if (!canPerform(cfg, gameState.creature)) {
      if (!(await this.pet.playOnce('look', t))) return;
      this.pet.showEmote(pick(cfg.requires.refuseEmotes ?? ['question']));
      this.hooks.toast?.(`${this.petName} sniffs the ${f.def.name.toLowerCase()} but doesn't get it.`);
      await this.idleFor(t, 1400);
      return;
    }
    if (cfg.lookFirst && !(await this.pet.playOnce('look', t))) return;
    if (cfg.emoteStart) this.pet.showEmote(cfg.emoteStart, 1100);

    if (cfg.spot) {
      const spot = { x: f.x + cfg.spot[0], y: f.y + cfg.spot[1] };
      this.onFurniture = { furniture: f, spot };
      this.pet.depthOverride = cfg.inside ? f.sprite.depth - 1 : f.sprite.depth + 1;
      this.pet.play('idle');
      await new Promise((resolve) => {
        this.scene.tweens.add({ targets: this.pet, x: spot.x, y: spot.y, duration: 300, ease: 'Quad.Out', onComplete: resolve });
      });
      if (t.cancelled) return this.leaveFurniture();
      this.pet.face(cfg.spotFacing ?? this.pet.facing);
    }

    this.rooms.setActive(f, true, cfg.state);
    this.pet.play(cfg.anim ?? 'idle');
    const duration = randRange(cfg.duration[0], cfg.duration[1] ?? cfg.duration[0]);
    const started = this.scene.time.now;
    const timers = [];
    const every = (ms, fn) => ms && timers.push(this.scene.time.addEvent({ delay: ms, loop: true, callback: fn }));
    every(cfg.fxEvery, () => this.pet.burst(cfg.fx, 1, { spread: 8, rise: 16 }));
    every(cfg.hopEvery, () => { if (this.pet.currentAnim === 'idle') this.pet.playOnce('happy'); });
    every(cfg.wobbleFurniture ? 650 : 0, () => f.wobble());
    if (cfg.settle) timers.push(this.scene.time.delayedCall(duration * 0.35, () => this.pet.play(cfg.settle)));

    let finished = false;
    try {
      finished = await wait(this.scene, duration, t);
    } finally {
      for (const tm of timers) tm.remove(false);
      if (!this.stopping) {
        const share = finished ? 1 : Math.min(1, (this.scene.time.now - started) / duration);
        if (share > 0.15 && cfg.needs) {
          const deltas = Object.fromEntries(Object.entries(cfg.needs).map(([k, v]) => [k, Math.round(v * share * 10) / 10]));
          gameState.adjustNeeds(deltas, action);
        }
        this.rooms.setActive(f, false, cfg.after);
        if (this.onFurniture) this.leaveFurniture();
        this.pet.play('idle');
      }
    }
    if (!finished) return;
    if (cfg.emoteEnd) this.pet.showEmote(cfg.emoteEnd);
    this.pet.burst('sparkle', 2);
    if (cfg.memory) this.remember(cfg.memory.type, cfg.memory.text.replace('{name}', this.petName));
    gameState.pet.stats.interactions += 1;
    if (!(await this.hop(t))) return;
    await this.idleFor(t, 900);
  }

  leaveFurniture() {
    const on = this.onFurniture;
    if (!on) return;
    this.onFurniture = null;
    this.scene.tweens.killTweensOf(this.pet);
    this.pet.depthOverride = null;
    const ap = on.furniture.approachPoint(this.pet.x);
    const p = this.rooms.clampToWalkable(ap.x, ap.y);
    this.pet.setPosition(p.x, p.y);
  }

  // ------------------------------------------------------------------ moving between rooms
  /**
   * Walk to the next door, through it, and on until the pet is in roomId (ADR-14).
   * Resolves true when it arrives, false if interrupted or there is no way there.
   */
  async travelTo(roomId, t) {
    const route = findRoute(this.rooms.rooms, this.rooms.current.id, roomId);
    if (!route) return false;
    for (const hop of route) {
      const door = this.rooms.byUid(hop.exit);
      if (!door) return false;
      if (!(await this.goTo(door.approachPoint(), t))) return false;
      this.uninterruptible = true;
      try {
        await this.hooks.passThroughDoor(door, hop);
      } finally {
        this.uninterruptible = false;
      }
      if (this.pending || t.cancelled || this.stopping) return false; // the player asked for something else meanwhile
    }
    return true;
  }

  goToRoomCommand(roomId) {
    this.command(async (t) => {
      if (!(await this.travelTo(roomId, t))) return;
      const w = this.rooms.walkable;
      const p = this.rooms.randomWalkablePoint({ near: { x: this.pet.x, y: (w.y1 + w.y2) / 2 }, radius: 40 });
      if (!(await this.goTo(p, t))) return;
      this.pet.showEmote(pick(['sparkle', 'note', 'heart']), 1200);
      await this.idleFor(t, 1800);
    });
  }

  /** Contextual menu activity: go to its room if needed, then use the furniture. */
  activityCommand(activity) {
    this.command(async (t) => {
      if (this.rooms.current.id !== activity.room && !(await this.travelTo(activity.room, t))) return;
      const f = this.rooms.byUid(activity.furniture);
      if (!f) return;
      await this.useFurniture(f, t, activity.action, { byPlayer: true });
    });
  }

  async toggleLight(f, t) {
    this.hooks.toggleLight?.(f);
    this.pet.faceTowards(f.x);
    this.pet.showEmote('exclaim', 800);
    await this.idleFor(t, 1200);
  }

  async playWith(toy, t) {
    const cfg = toy.action('play');
    const p = gameState.pet.personality.primary;
    const rounds = randInt(1, p === 'playful' || p === 'energetic' ? 3 : 2);
    for (let i = 0; i < rounds; i++) {
      if (!(await this.goTo(toy.approachPoint(this.pet.x), t))) return;
      this.pet.faceTowards(toy.x);
      const dir = Math.sign(toy.x - this.pet.x) || this.pet.facing;
      const kick = this.pet.playOnce('happy', t);
      if (!(await wait(this.scene, 170, t))) return;
      const target = this.rooms.clampToWalkable(toy.x + dir * randRange(50, 110), toy.y + randRange(-14, 14));
      const rolled = toy.rollTo(target.x, target.y);
      this.pet.showEmote(pick(cfg.emotes ?? ['note']), 1000);
      gameState.adjustNeeds({ happiness: cfg.happiness ?? 3, energy: -1 }, 'play');
      if (!(await kick)) return;
      this.pet.play('idle');
      await rolled;
      this.saveObjectPosition(toy);
      if (t.cancelled) return;
    }
    this.remember('first_play', `${this.petName} played with the ${toy.def.name.toLowerCase()} for the first time.`);
    this.pet.burst('note', 2);
    await this.idleFor(t, 1000);
  }

  async napOn(bed, t) {
    if (!(await this.goTo(bed.approachPoint(), t))) return;
    this.pet.faceTowards(bed.x);
    await this.lieDown(bed, t);
  }

  /** Lie on a bed until rested (deep sleep) or for a short catnap. */
  async lieDown(bed, t, { resume = false } = {}) {
    const [sx, sy] = bed.action('nap').spot;
    const spot = { x: bed.x + sx, y: bed.y + sy };
    this.onBed = bed;
    this.pet.depthOverride = bed.sprite.depth + 1;
    if (resume) {
      this.pet.setPosition(spot.x, spot.y);
    } else {
      this.pet.play('idle');
      await new Promise((resolve) => {
        this.scene.tweens.add({ targets: this.pet, x: spot.x, y: spot.y, duration: 280, ease: 'Quad.Out', onComplete: resolve });
      });
      if (t.cancelled) return this.getOffBed();
    }
    this.pet.face(-1); // head towards the pillow
    this.pet.play('sleep');
    gameState.setSleeping(true);
    const zzz = this.scene.time.addEvent({ delay: 1800, loop: true, callback: () => this.pet.burst('zed', 1, { spread: 3, rise: 14 }) });
    const deep = resume || this.needs.energy < 30;
    let rested = false;
    try {
      if (deep) {
        const wakeAt = gameState.content.needs.sleep.wakeAbove;
        while (this.needs.energy < wakeAt) {
          if (!(await wait(this.scene, 2000, t))) return;
        }
      } else {
        if (!(await wait(this.scene, randRange(12000, 25000), t))) return;
        gameState.adjustNeeds({ energy: 3 }, 'catnap');
      }
      rested = true;
    } finally {
      zzz.remove(false);
      if (!this.stopping) {
        gameState.setSleeping(false);
        this.getOffBed();
      }
      if (rested) this.pet.showEmote('sparkle');
    }
    await this.idleFor(t, 800);
  }

  getOffBed() {
    const bed = this.onBed;
    if (!bed) return;
    this.onBed = null;
    this.scene.tweens.killTweensOf(this.pet);
    this.pet.depthOverride = null;
    const ap = this.rooms.clampToWalkable(bed.approachPoint().x, bed.approachPoint().y);
    this.pet.setPosition(ap.x, ap.y);
    this.pet.play('idle');
  }

  // ------------------------------------------------------------------ player-driven reactions
  walkCommand(x, y) {
    this.command(async (t) => {
      if (!(await this.goTo({ x, y }, t))) return;
      await this.idleFor(t, 2500);
    });
  }

  petCommand() {
    this.command(async (t) => {
      const reaction = this.personality.petReaction;
      const pet = gameState.pet;
      pet.stats.timesPetted += 1;
      gameState.adjustNeeds({ affection: 2, happiness: 1 }, 'petted');
      this.remember('first_pet', `${this.petName} was petted for the first time.`);
      if (reaction === 'shy' && pet.needs.affection < 40) {
        this.pet.showEmote('exclaim', 700);
        this.pet.face(-this.pet.facing);
        if (!(await wait(this.scene, 700, t))) return;
        this.pet.face(-this.pet.facing);
        this.pet.burst('heart', 1);
      } else if (reaction === 'content') {
        this.pet.showEmote('heart');
        this.pet.burst('heart', 2);
      } else {
        this.pet.burst('heart', reaction === 'love' ? 4 : 3);
        if (reaction === 'love') this.pet.showEmote('heart');
        if (!(await this.hop(t))) return;
      }
      await this.idleFor(t, 1800);
    });
  }

  wakeCommand() {
    this.command(async (t) => {
      this.pet.play('sad');
      this.pet.showEmote('dots', 1200);
      gameState.adjustNeeds({ happiness: -1 }, 'woken');
      if (!(await wait(this.scene, 1300, t))) return;
      await this.idleFor(t, 1500);
    });
  }

  furnitureCommand(f) {
    this.command((t) => this.useFurniture(f, t, f.primaryAction, { byPlayer: true }));
  }

  resumeSleep() {
    const bed = this.rooms.furnitureWith('nap')[0];
    if (!bed) {
      gameState.setSleeping(false);
      return;
    }
    this.command((t) => this.lieDown(bed, t, { resume: true }));
  }

  /** Keyboard driving. HomeScene feeds input through setManualInput each frame. */
  setManualInput(vx, vy, now) {
    if (vx || vy) {
      this.lastManualInput = now;
      if (!this.manualActive) this.command((t) => this.manualDrive(t));
    }
    if (this.pet.manual) {
      this.pet.manual.vx = vx;
      this.pet.manual.vy = vy;
    }
  }

  async manualDrive(t) {
    this.manualActive = true;
    this.pet.manual = { vx: 0, vy: 0, bounds: this.rooms.walkable, blocked: (x, y) => this.rooms.isBlocked(x, y) };
    try {
      while (this.scene.time.now - this.lastManualInput < 3000) {
        if (!(await wait(this.scene, 100, t))) return;
      }
    } finally {
      this.pet.manual = null;
      this.manualActive = false;
      if (this.pet.currentAnim === 'walk') this.pet.play('idle');
    }
  }
}
