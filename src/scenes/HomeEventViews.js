import Phaser from 'phaser';
import { DEPTH, EVENTS } from '../config/constants.js';
import { gameState } from '../core/GameState.js';
import { sfx } from '../systems/sfx.js';

/**
 * What contests and festivals look like at home (ADR-52): the cups on the shelf, the festival stall in
 * the garden, and the little things to find around the house. Mixed into HomeScene; `wireEvents()` runs
 * in createPetMode(). The decorations over the doors and by the fence are drawn by WeatherView.
 */
export const HomeEventViews = {
  wireEvents() {
    const ev = gameState.events;
    this.festivalViews = [];
    this.seenReport = gameState.lastOfflineReport; // (greet() shows that one)
    const refresh = () => { this.refreshFestival(); this.refreshCups(); };
    ev.on(EVENTS.ROOM_CHANGED, refresh, this);
    ev.on(EVENTS.LAYOUT_CHANGED, () => this.refreshCups(), this);
    ev.on(EVENTS.DECOR_MODE, (mode) => (mode ? this.clearFestival() : refresh()), this);
    ev.on(EVENTS.FESTIVAL_CHANGED, () => this.markStall(), this);
    // a festival may begin or end, or a new day bring new things, while the game is open
    this.festivalKey = this.keyOfFestival();
    const timer = this.time.addEvent({ delay: 20_000, loop: true, callback: () => {
      // (back after hours in the background: the page was never closed, but the time was away all the same)
      if (gameState.lastOfflineReport !== this.seenReport) {
        this.seenReport = gameState.lastOfflineReport;
        this.showAway(this.seenReport);
      }
      if (this.keyOfFestival() === this.festivalKey || this.decor) return;
      this.festivalKey = this.keyOfFestival();
      this.refreshFestival();
      this.applyTimeOfDay();
      this.announceFestival();
    } });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => timer.remove(false));
    refresh();
  },

  keyOfFestival() {
    const f = gameState.festivalNow();
    return f ? `${f.id}:${f.rec.day}` : '';
  },

  /** Hooks for the pet's behaviours (EventBehaviors). */
  eventHooks() {
    return { takeFind: (i) => this.takeFind(i) };
  },

  /**
   * After a longer time away: the list of what happened (once; the journal keeps it). False when there
   * is nothing to tell, or it was short: then the usual greeting says it.
   */
  showAway(report) {
    const cfg = gameState.content.away;
    if (!report?.life || report.shown || report.awaySeconds < cfg.showMinutes * 60 || this.blocked) return false;
    report.shown = true;
    gameState.events.emit(EVENTS.AWAY_REPORT, { report: report.life, resolve: () => this.announceFestival() });
    return true;
  },

  // ------------------------------------------------------------------ the cup shelf
  refreshCups() {
    for (const f of this.rooms?.furniture ?? []) if (f.def.showcase === 'cups') f.setState(`c${gameState.cupFrame}`);
  },

  // ------------------------------------------------------------------ the festival
  clearFestival() {
    for (const o of this.festivalViews) o.destroy();
    this.festivalViews = [];
    this.stallMark = null;
  },

  refreshFestival() {
    this.clearFestival();
    const f = gameState.festivalNow();
    if (!f || !this.rooms?.current || this.decor) return;
    if (this.rooms.garden) {
      const [x, y] = gameState.festivalCfg.stall;
      const stall = this.add.image(x, y, 'festival_stall', f.index).setOrigin(0.5, 1).setDepth(DEPTH.WORLD + y).setInteractive({ useHandCursor: true }).setData('kind', 'stall');
      const shadow = this.add.ellipse(x, y - 1, 54, 6, 0x000000, 0.16).setDepth(DEPTH.FLOOR_DECAL + 1);
      this.stallMark = this.add.image(x, y - 66, 'festival_finds', f.index).setDepth(DEPTH.WORLD + y + 1);
      this.tweens.add({ targets: this.stallMark, y: y - 70, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.festivalViews.push(shadow, stall, this.stallMark);
      this.markStall();
    }
    for (const find of gameState.festivalFinds(this.rooms.current.id)) {
      const p = this.findSpot(find);
      const img = this.add.image(p.x, p.y + 2, 'festival_finds', f.index).setOrigin(0.5, 1).setDepth(DEPTH.WORLD + p.y);
      img.setInteractive(new Phaser.Geom.Rectangle(-6, -6, 28, 28), Phaser.Geom.Rectangle.Contains).setData('kind', 'festfind').setData('find', { i: find.i, x: p.x, y: p.y });
      this.tweens.add({ targets: img, scaleY: { from: 1, to: 0.9 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.festivalViews.push(img);
    }
  },

  /** Where a find lies: its own spot on the floor, or the next one along that no furniture hides. */
  findSpot({ u, v }) {
    const w = this.rooms.walkable;
    const inFront = this.rooms.furniture.filter((f) => f.layer === 'floor' && !f.def.movable);
    const hidden = (p) => inFront.some((f) => f.y > p.y && Math.abs(f.x - p.x) < f.sprite.width / 2 + 5 && f.y - f.sprite.height < p.y - 3);
    let first = null;
    for (let i = 0; i < 24; i++) { // (golden steps: spread evenly, and the same every time)
      const p = this.rooms.clampToWalkable(w.x1 + 14 + ((u + i * 0.618) % 1) * (w.x2 - w.x1 - 28), w.y1 + 10 + ((v + i * 0.382) % 1) * (w.y2 - w.y1 - 34));
      if (!hidden(p)) return p;
      first ??= p;
    }
    return first;
  },

  /** The little sign over the stall shows while a prize can be taken. */
  markStall() {
    this.stallMark?.setVisible((gameState.festivalBoard()?.ready ?? 0) > 0);
  },

  takeFind(i) {
    const img = this.festivalViews.find((o) => o.scene && o.getData('find')?.i === i);
    if (!img) return;
    img.disableInteractive();
    this.tweens.killTweensOf(img);
    this.tweens.add({ targets: img, y: img.y - 26, alpha: 0, duration: 500, onComplete: () => img.destroy() });
    this.festivalViews = this.festivalViews.filter((o) => o !== img);
  },

  /** The first visit during a festival: what is going on, and where. */
  announceFestival() {
    const f = gameState.greetFestival();
    if (!f) return;
    sfx('fanfare', { volume: 0.6 });
    gameState.events.emit(EVENTS.TOAST, `The ${f.def.name.replace(/^The /, '')} is here! ${f.def.text} Visit the stall in the garden.`, 5600);
  },
};
