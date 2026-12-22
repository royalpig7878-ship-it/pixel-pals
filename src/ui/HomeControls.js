import Phaser from 'phaser';
import { COLORS } from '../config/constants.js';
import { view, tallHome } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { dailyProgress, fillName } from '../systems/ProgressionSystem.js';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { PixelButton } from './PixelButton.js';

const X = 4, GAP = 3;

/**
 * The lower part of the screen when the phone is held upright (ADR-41): a panel under the room with
 * eight big buttons, and a line about today's tasks when there is room for it. The UIScene owns it
 * and decides what the buttons do; the needs are drawn by NeedsHud on top of the same panel.
 */
export class HomeControls {
  /** buttons: up to 8 x [icon, label, onClick], four to a row. */
  constructor(scene, buttons, { onDay = null } = {}) {
    this.scene = scene;
    const t = (this.place = tallHome());
    const s = scene;
    this.back = s.add.container(0, 0).setDepth(-2);
    // the bar behind the name and the coins, where the room does not reach up to the top
    if (t.roomY) this.back.add([s.add.rectangle(0, 0, view.w, t.roomY, COLORS.night).setOrigin(0), s.add.rectangle(0, t.roomY - 1, view.w, 1, COLORS.ink).setOrigin(0)]);
    this.ground = s.add.rectangle(0, t.bottom, view.w, view.h - t.bottom, 0x4a3350).setOrigin(0).setInteractive(); // (swallows taps)
    this.back.add([this.ground, s.add.rectangle(0, t.bottom, view.w, 2, COLORS.ink).setOrigin(0), s.add.rectangle(0, t.bottom + 2, view.w, 1, 0x8a6a90).setOrigin(0)]);

    const w = Math.floor((view.w - X * 2 - GAP * 3) / 4);
    this.buttons = buttons.map(([icon, label, fn], i) => {
      const cx = X + (i % 4) * (w + GAP) + w / 2;
      const cy = t.rowsY + Math.floor(i / 4) * (t.rowH + t.gap) + t.rowH / 2;
      return new PixelButton(s, cx, cy, w, t.rowH, label, fn, { icon: frameIndex('icons', icon), stack: true });
    });
    this.day = [];
    if (t.dayH && onDay) {
      const bg = new NineSlice(s, X, t.dayY, view.w - X * 2, t.dayH, 'panels', 1);
      bg.setInteractive({ hitArea: new Phaser.Geom.Rectangle(0, 0, view.w - X * 2, t.dayH), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true });
      bg.on('pointerup', onDay);
      this.feeling = new PixelText(s, X + 8, t.dayY + 6, '', { color: COLORS.cream });
      this.task = new PixelText(s, X + 8, t.dayY + 18, '', { color: COLORS.muted });
      this.day = [bg, this.feeling, this.task];
      this.refreshDay('');
    }
  }

  /** "Pip feels happy", and the next thing to do today. */
  refreshDay(feeling) {
    if (!this.feeling) return;
    if (feeling) this.feeling.setText(feeling);
    if (gameState.pet && gameState.quests.ready) return this.task.setText('A quest reward is waiting in the journal!');
    const next = dailyProgress(gameState.data, gameState.content.progression).find((d) => !d.done);
    if (!next) return this.task.setText('Today: all tasks are done!');
    const text = `${fillName(next.def.text, gameState.pet.name)}${next.goal > 1 ? ` (${next.value}/${next.goal})` : ''}`;
    this.task.setText(`Today: ${text}`);
    if (this.task.textWidth > view.w - X * 2 - 14) this.task.setText(text);
  }

  /** Decorating and the feather put their own controls here. solid: taps beside them go nowhere. */
  setVisible(on, { solid = true } = {}) {
    for (const o of [...this.buttons, ...this.day]) o.setVisible(on);
    if (solid || on) this.ground.setInteractive();
    else this.ground.disableInteractive(); // (the finger that holds the feather may be down here)
  }

  destroy() {
    for (const o of [...this.buttons, ...this.day, this.back]) o.destroy();
  }
}
