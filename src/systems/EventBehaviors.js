import { wait } from '../core/Cancel.js';
import { gameState } from '../core/GameState.js';
import { EVENTS } from '../config/constants.js';
import { sfx } from './sfx.js';

/** Room activities without furniture that are handled here (rooms.json `behavior`). */
export const EVENT_BEHAVIORS = new Set(['visitStall', 'whackBug']);

/**
 * The pet's part in contests, festivals and the garden games (version 1.11.0, ADR-52). Mixed into
 * BehaviorSystem.prototype like ActivityBehaviors. The records and rewards are in core/EventState.js.
 */
export const EventBehaviors = {
  /** Can the pet play now? Says why not when it cannot. */
  async readyToPlay(t) {
    const why = gameState.cannotPlay;
    if (why === 'tired' || why === 'sick') await this.refusePlay(t);
    return !why;
  },

  /** After a game or a contest: happy with a good result, polite about the rest. */
  async reactTo(good, t) {
    this.pet.burst(good ? 'star' : 'note', good ? 5 : 2, { delayStep: 60 });
    this.pet.showEmote(good ? 'heart' : 'note', 1300);
    return this.hop(t);
  },

  // ------------------------------------------------------------------ contests (on the show stage)
  async enterContest(stage, t) {
    if (!(await this.goTo(stage.approachPoint(this.pet.x), t))) return;
    this.pet.faceTowards(stage.x);
    if (!(await this.readyToPlay(t))) return;
    this.pet.showEmote('exclaim', 900);
    const choice = await this.hooks.ask?.(EVENTS.CONTEST_MENU, t);
    if (t.cancelled) return;
    if (!choice) return this.idleFor(t, 700);
    const r = await this.hooks.playMiniGame?.(null, choice);
    if (!r || t.cancelled) return;
    if (r.items.includes(gameState.contestCfg.shelf)) this.hooks.toast?.('A shelf for your cups is waiting in Decorate. It fills up as you win!', 5200);
    await this.reactTo(r.place === 1, t);
  },

  // ------------------------------------------------------------------ the garden games
  /** Whack-a-Bug at the vegetable bed. */
  async whackBug(t) {
    const bed = this.rooms.furniture.find((f) => f.hasAction('garden'));
    const at = bed ? bed.approachPoint(this.pet.x) : { x: 246, y: 214 };
    if (!(await this.goTo(at, t))) return;
    if (bed) this.pet.faceTowards(bed.x);
    if (!(await this.readyToPlay(t))) return;
    this.pet.showEmote('exclaim', 900);
    if (!(await wait(this.scene, 500, t))) return;
    const r = await this.hooks.playMiniGame?.('whack_bug');
    if (!r || t.cancelled) return;
    this.remember('first_whack', `${this.petName} chased the greedy bugs out of the vegetable garden.`);
    await this.reactTo(r.stars >= 2, t);
  },

  // ------------------------------------------------------------------ festivals
  /** The stall in the garden: the board opens, and again after every game, until it is closed. */
  async visitStall(t) {
    const f = gameState.festivalNow();
    if (!f) return this.idleFor(t, 400);
    const [x, y] = gameState.festivalCfg.stall;
    if (!(await this.goTo(this.rooms.clampToWalkable(x - 34, y + 14), t))) return;
    this.pet.faceTowards(x);
    this.pet.showEmote('sparkle', 900);
    while (!t.cancelled) {
      const choice = await this.hooks.ask?.(EVENTS.FESTIVAL_MENU, t);
      if (t.cancelled || choice !== 'play') break;
      if (!(await this.readyToPlay(t))) return;
      const r = await this.hooks.playMiniGame?.(f.def.game);
      if (t.cancelled) return;
      if (r && !(await this.reactTo(r.stars >= 2, t))) return;
    }
    if (!t.cancelled) await this.idleFor(t, 800);
  },

  stallCommand() {
    this.lastPlayerAt = this.scene.time.now;
    this.command((t) => this.visitStall(t));
  },

  /** The player tapped something of the festival that lies about: the pet fetches it. */
  findCommand(find) {
    if (gameState.pet.sleeping) return this.wakeCommand();
    this.lastPlayerAt = this.scene.time.now;
    this.command(async (t) => {
      const side = this.pet.x < find.x ? -1 : 1;
      if (!(await this.goTo({ x: find.x + side * 12, y: find.y + 1 }, t))) return;
      this.pet.faceTowards(find.x);
      if (!(await this.pet.playOnce('look', t))) return;
      const f = gameState.festivalNow();
      const got = gameState.takeFestivalFind(find.i);
      if (!got) return;
      this.hooks.takeFind?.(find.i);
      sfx(got.costume ? 'sparkle' : 'find');
      this.pet.burst('sparkle', 3);
      const more = got.left ? `${got.left} more to find today.` : 'That was the last one for today!';
      this.hooks.toast?.(`${f.def.findText.replace('{name}', this.petName)}${got.costume ? ' What a costume: twice as many!' : ''} ${more}`, 3000);
      await this.hop(t);
    });
  },
};
