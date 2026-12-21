import { COLORS } from '../config/constants.js';
import { view } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { fullscreenSupport, toggleFullscreen, TOUCH } from '../config/device.js';
import { sfx } from '../systems/sfx.js';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { PixelButton, MenuList } from './PixelButton.js';

const W = 236;
const STEPS = 10; // volume goes in tenths
const VOLUMES = [['sfxVolume', 'Sounds', 'click'], ['musicVolume', 'Music', null], ['ambienceVolume', 'Room sounds', null]];

/**
 * Settings, opened from the title screen and the pause menu: three volumes, battery saver, the
 * pet's daily routine and fullscreen. Changes apply (and are saved) at once; everything lives in GameState.settings.
 * onStartOver (title screen only) adds a button next to Back that begins a whole new game.
 * Keys: up/down to choose, left/right to change, Esc or Back to leave.
 */
export class SettingsPanel {
  constructor(scene, onClose, { onStartOver = null } = {}) {
    this.scene = scene;
    this.onClose = onClose;
    const full = fullscreenSupport(scene);
    // upright there is room for taller rows and buttons
    const { tall } = view;
    const ROW = tall ? 34 : 24;
    const btnH = (this.btnH = tall ? 28 : 20);
    const H = 24 + VOLUMES.length * ROW + (full === 'app' ? 2 : 3) * ROW + (tall ? 36 : 30) + (TOUCH ? 14 : 0);
    const x = Math.round((view.w - W) / 2), y0 = Math.round((view.h - H) / 2);
    this.layer = scene.add.container(0, 0).setDepth(110);
    const dim = scene.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0.6).setOrigin(0).setInteractive();
    const bg = new NineSlice(scene, x, y0, W, H, 'panels', 0);
    const icon = scene.add.image(x + 16, y0 + 14, 'icons', frameIndex('icons', 'gear'));
    const title = new PixelText(scene, x + 26, y0 + 10, 'Settings', { ink: true });
    this.layer.add([dim, bg, icon, title]);

    this.rows = [];
    let y = y0 + (tall ? 42 : 36);
    for (const [key, label, sample] of VOLUMES) {
      this.volumeRow(x, y, key, label, sample);
      y += ROW;
    }
    this.toggleRow(x, y, 'Battery saver', () => gameState.settings.batterySaver, () => gameState.setSetting('batterySaver', !gameState.settings.batterySaver));
    y += ROW;
    // the pet's daily routine (ADR-48): breakfast, an afternoon out, dinner, bedtime
    this.toggleRow(x, y, 'Daily routine', () => gameState.settings.routines !== false, () => gameState.setSetting('routines', gameState.settings.routines === false));
    y += ROW;
    if (full === 'ready') {
      this.toggleRow(x, y, 'Fullscreen', () => scene.scale.isFullscreen, () => {
        gameState.setSetting('fullscreen', !scene.scale.isFullscreen); // remembered for the next start
        toggleFullscreen(scene);
      });
      y += ROW;
    } else if (full === 'none') {
      // iPhones have no fullscreen button for web pages
      this.layer.add(new PixelText(scene, x + W / 2, y - 8, 'For fullscreen: tap Share, then\nAdd to Home Screen.', { ink: true, origin: [0.5, 0], align: 'center' }));
      y += ROW;
    }
    if (TOUCH) {
      // phones have many ways to be silent: say how it looks from here
      const text = () => `Sound check: ${scene.game.audio?.status() ?? 'not ready'}`;
      const line = new PixelText(scene, x + W / 2, y - 6, text(), { ink: true, origin: [0.5, 0] });
      this.layer.add(line);
      this.check = scene.time.addEvent({ delay: 500, loop: true, callback: () => line.setText(text()) });
      y += 14;
    }
    const back = new PixelButton(scene, x + W / 2 + (onStartOver ? 56 : 0), y + 5, onStartOver ? 100 : 112, btnH, 'Back', () => this.close());
    this.layer.add(back);
    if (onStartOver) {
      const over = new PixelButton(scene, x + W / 2 - 56, y + 5, 100, btnH, 'Start over', () => {
        this.close();
        onStartOver();
      });
      this.layer.add(over);
      this.rows.push({ button: over });
    }
    this.rows.push({ button: back });

    this.menu = new MenuList(scene, this.rows.map((r) => r.button), { pointer: false });
    this.onKey = (e) => {
      if (e.key === 'Escape') this.close();
      const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      if (step) this.rows[this.menu.index]?.change?.(step);
    };
    scene.input.keyboard.on('keydown', this.onKey);
    this.refresh = () => { for (const r of this.rows) r.draw?.(); };
    scene.scale.on('enterfullscreen', this.refresh);
    scene.scale.on('leavefullscreen', this.refresh);
  }

  /** "Music  [-] ######---- [+]"; the bar can be tapped or dragged as well. */
  volumeRow(x, y, key, label, sample) {
    const s = this.scene;
    const barX = x + 124, cell = 7;
    this.layer.add(new PixelText(s, x + 14, y - 4, label, { ink: true }));
    const cells = Array.from({ length: STEPS }, (_, i) => s.add.rectangle(barX + i * cell, y - 5, cell - 1, 10, COLORS.peach).setOrigin(0));
    const value = () => Math.round((gameState.settings[key] ?? 0) * STEPS);
    const draw = () => cells.forEach((c, i) => c.setFillStyle(i < value() ? COLORS.rose : 0xdcc4a8));
    const set = (v) => {
      const next = Math.max(0, Math.min(STEPS, v));
      if (next === value()) return;
      gameState.setSetting(key, next / STEPS);
      draw();
      if (sample) sfx(sample);
    };
    const change = (d) => set(value() + d);
    const less = new PixelButton(s, barX - 15, y, 22, this.btnH, '-', () => change(-1));
    const more = new PixelButton(s, barX + STEPS * cell + 14, y, 22, this.btnH, '+', () => change(1));
    const bar = s.add.zone(barX - 3, y - this.btnH / 2, STEPS * cell + 5, this.btnH).setOrigin(0).setInteractive({ useHandCursor: true });
    const point = (p) => set(Math.ceil((p.worldX - barX) / cell));
    bar.on('pointerdown', point);
    bar.on('pointermove', (p) => p.isDown && point(p));
    this.layer.add([...cells, less, more, bar]);
    draw();
    this.rows.push({ button: more, change, draw });
  }

  toggleRow(x, y, label, get, flip) {
    const b = new PixelButton(this.scene, x + W - 58, y, 88, this.btnH, 'Off', flip2);
    const draw = () => b.setLabel(get() ? 'On' : 'Off');
    function flip2() {
      flip();
      draw();
    }
    this.layer.add([new PixelText(this.scene, x + 14, y - 4, label, { ink: true }), b]);
    draw();
    this.rows.push({ button: b, change: () => b.activate(), draw });
  }

  close() {
    if (this.closed) return;
    this.destroy();
    this.onClose?.();
  }

  destroy() {
    if (this.closed) return;
    this.closed = true;
    this.check?.remove(false);
    this.scene.input.keyboard.off('keydown', this.onKey);
    this.scene.scale.off('enterfullscreen', this.refresh);
    this.scene.scale.off('leavefullscreen', this.refresh);
    this.menu.destroy();
    this.layer.destroy();
  }
}
