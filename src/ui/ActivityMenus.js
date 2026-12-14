import Phaser from 'phaser';
import { COLORS, EVENTS } from '../config/constants.js';
import { view } from '../config/view.js';
import { gameState } from '../core/GameState.js';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { PixelButton, MenuList } from './PixelButton.js';
import { ItemBrowser, RECIPE_GRID } from './ItemBrowser.js';
import { sfx } from '../systems/sfx.js';

// Menus the pet waits for (EVENTS.GARDEN_MENU, COOK_MENU, TRAIN_MENU). All of them resolve once
// through finish(choice); choice is null when the player closes them.

/** A titled panel in the middle of the screen with keyboard-friendly buttons. */
class ChoicePanel {
  constructor(scene, onDone, { width, height, title }) {
    this.scene = scene;
    this.onDone = onDone;
    gameState.events.emit(EVENTS.UI_MODAL, true);
    this.W = width;
    this.x = Math.round((view.w - width) / 2);
    this.y = Math.max(4, Math.round((view.h - height) / 2) - 8);
    this.H = height;
    this.layer = scene.add.container(0, 0).setDepth(95);
    const dim = scene.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0.35).setOrigin(0).setInteractive();
    dim.on('pointerdown', () => this.finish(null));
    const bg = new NineSlice(scene, this.x, this.y, width, height, 'panels', 0);
    bg.setInteractive(new Phaser.Geom.Rectangle(0, 0, width, height), Phaser.Geom.Rectangle.Contains);
    this.title = new PixelText(scene, this.x + width / 2, this.y + 8, title, { ink: true, origin: [0.5, 0] });
    this.content = scene.add.container(0, 0);
    this.layer.add([dim, bg, this.title, this.content]);
  }

  /** Clear the panel and draw a new page; `draw` returns the buttons for keyboard navigation. */
  page(draw) {
    this.menu?.destroy();
    this.content.removeAll(true);
    this.menu = new MenuList(this.scene, draw(), { pointer: !view.tall });
  }

  text(x, y, str, opts = {}) {
    const t = new PixelText(this.scene, x, y, str, { ink: true, ...opts });
    this.content.add(t);
    return t;
  }

  button(cx, cy, w, h, label, fn, enabled = true) {
    const b = new PixelButton(this.scene, cx, cy, w, h, label, fn);
    if (!enabled) b.setEnabled(false);
    this.content.add(b);
    return b;
  }

  bar(x, y, w, fraction, color) {
    const s = this.scene;
    this.content.add(s.add.rectangle(x, y, w + 2, 6, COLORS.ink).setOrigin(0));
    this.content.add(s.add.rectangle(x + 1, y + 1, w, 4, 0xe8d8c8).setOrigin(0));
    const fw = Math.round(Phaser.Math.Clamp(fraction, 0, 1) * w);
    if (fw > 0) this.content.add(s.add.rectangle(x + 1, y + 1, fw, 4, color).setOrigin(0));
  }

  finish(choice) {
    if (this.done) return;
    this.done = true;
    this.destroy();
    this.onDone?.(choice);
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.menu?.destroy();
    this.layer.destroy();
    gameState.events.emit(EVENTS.UI_MODAL, false);
  }
}

const timeLeft = (min) => (min >= 60 ? `${Math.floor(min / 60)}h ${min % 60}m` : `${min}m`);

/** The vegetable bed: what grows in each plot, and what can be done about it. */
export class GardenMenu extends ChoicePanel {
  constructor(scene, onDone) {
    super(scene, onDone, view.tall ? { width: 258, height: 212, title: 'Vegetable bed' } : { width: 318, height: 148, title: 'Vegetable bed' });
    this.showPlots();
  }

  showPlots() {
    const { x, y, W, H } = this;
    this.title.setText('Vegetable bed');
    this.page(() => {
      const plots = gameState.plots();
      const seeds = gameState.seeds;
      const buttons = [];
      if (view.tall) this.plotRows(plots, seeds, buttons);
      else plots.forEach((v, i) => {
        const cx = x + 56 + i * 103;
        const card = this.scene.add.rectangle(cx - 47, y + 22, 94, 78, 0xfff1dc).setOrigin(0).setStrokeStyle(1, 0xdcae84);
        this.content.add(card);
        const soil = this.scene.add.ellipse(cx, y + 56, 34, 9, v?.wet ? 0x5b3a30 : 0x8a5a44);
        this.content.add(soil);
        if (v) this.content.add(this.scene.add.image(cx, y + 60, 'garden_crops', v.def.row * 4 + v.stage).setOrigin(0.5, 1));
        this.text(cx, y + 64, v ? v.def.name : 'Empty', { origin: [0.5, 0] });
        if (v) this.bar(cx - 31, y + 76, 60, v.progress, v.ripe ? COLORS.gold : 0x7cc48b);
        this.text(cx, y + 86, !v ? 'Room for seeds' : v.ripe ? 'Ready to pick!' : `${timeLeft(v.minutesLeft)}${v.wet ? '' : ' (dry)'}`, { origin: [0.5, 0] });
        const by = y + 111;
        if (!v) buttons.push(this.button(cx, by, 90, 17, seeds.length ? 'Plant...' : 'No seeds', () => this.showSeeds(i), seeds.length > 0));
        else if (v.ripe) buttons.push(this.button(cx, by, 90, 17, 'Pick', () => this.finish({ action: 'harvest', plot: i })));
        else buttons.push(this.button(cx, by, 90, 17, v.wet ? 'Watered' : 'Water', () => this.finish({ action: 'water', plot: i }), !v.wet));
      });
      const dry = plots.filter((v) => v && !v.ripe && !v.wet).length;
      const ripe = plots.filter((v) => v?.ripe).length;
      const by = y + H - 14;
      if (view.tall) {
        buttons.push(this.button(x + 45, by, 76, 20, 'Water all', () => this.finish({ action: 'water', plot: null }), dry > 1));
        buttons.push(this.button(x + W / 2, by, 76, 20, 'Pick all', () => this.finish({ action: 'harvest', plot: null }), ripe > 1));
        buttons.push(this.button(x + W - 45, by, 76, 20, 'Done', () => this.finish(null)));
      } else {
        buttons.push(this.button(x + 56, by, 90, 17, 'Water all', () => this.finish({ action: 'water', plot: null }), dry > 1));
        buttons.push(this.button(x + 159, by, 90, 17, 'Pick all', () => this.finish({ action: 'harvest', plot: null }), ripe > 1));
        buttons.push(this.button(x + W - 56, by, 90, 17, 'Done', () => this.finish(null)));
      }
      if (!seeds.length && plots.some((v) => !v)) this.title.setText('Vegetable bed  (the shop sells seeds)');
      return buttons;
    });
  }

  /** Upright: the plots below each other, with the button on the right. */
  plotRows(plots, seeds, buttons) {
    const { x, y, W } = this;
    const s = this.scene;
    plots.forEach((v, i) => {
      const top = y + 22 + i * 55, cy = top + 26;
      this.content.add(s.add.rectangle(x + 8, top, W - 16, 51, 0xfff1dc).setOrigin(0).setStrokeStyle(1, 0xdcae84));
      this.content.add(s.add.ellipse(x + 34, cy + 12, 34, 9, v?.wet ? 0x5b3a30 : 0x8a5a44));
      if (v) this.content.add(s.add.image(x + 34, cy + 16, 'garden_crops', v.def.row * 4 + v.stage).setOrigin(0.5, 1));
      this.text(x + 62, top + 8, v ? v.def.name : 'Empty');
      if (v) this.bar(x + 62, top + 21, 80, v.progress, v.ripe ? COLORS.gold : 0x7cc48b);
      this.text(x + 62, top + (v ? 34 : 21), !v ? 'Room for seeds' : v.ripe ? 'Ready to pick!' : `${timeLeft(v.minutesLeft)}${v.wet ? '' : ' (dry)'}`);
      const button = (label, fn, on = true) => buttons.push(this.button(x + W - 50, cy, 74, 24, label, fn, on));
      if (!v) button(seeds.length ? 'Plant...' : 'No seeds', () => this.showSeeds(i), seeds.length > 0);
      else if (v.ripe) button('Pick', () => this.finish({ action: 'harvest', plot: i }));
      else button(v.wet ? 'Watered' : 'Water', () => this.finish({ action: 'water', plot: i }), !v.wet);
    });
  }

  showSeeds(plot) {
    const { x, y, W, H } = this;
    this.title.setText('Plant what?');
    this.page(() => {
      const cfg = gameState.gardenCfg;
      const buttons = gameState.seeds.slice(0, 5).map((s, i) => {
        const crop = Object.values(cfg.crops).find((c) => c.seed === s.id);
        const tall = view.tall, gy = y + (tall ? 38 : 31) + i * (tall ? 30 : 20);
        this.content.add(this.scene.add.image(x + 18, gy, 'food', s.def.icon));
        if (tall) this.text(x + 148, gy - 9, `You have ${s.count}\nGrows in ${timeLeft(crop.growMinutes)}`);
        else this.text(x + 144, gy - 4, `x${s.count}  grows in ${timeLeft(crop.growMinutes)} if watered`);
        return this.button(x + 84, gy, 108, tall ? 24 : 17, crop.name, () => this.finish({ action: 'plant', plot, seed: s.id }));
      });
      buttons.push(this.button(x + W - 46, y + H - 14, 70, 17, 'Back', () => this.showPlots()));
      return buttons;
    });
  }
}

/** Tricks on the show stage: how far each one is, and one more lesson. */
export class TrainMenu extends ChoicePanel {
  constructor(scene, onDone, { last = null } = {}) {
    const tricks = gameState.tricks;
    const tall = view.tall, row = tall ? 45 : 22;
    super(scene, onDone, { width: tall ? 258 : 380, height: 50 + tricks.length * row, title: `Teach ${gameState.pet.name} a trick` });
    const { x, y, W, H } = this;
    const left = gameState.lessonsLeft;
    this.page(() => {
      const buttons = tricks.map((t, i) => {
        const gy = y + 33 + i * row;
        const note = t.learned ? 'Learned! Choose it to see it.' : t.locked
          ? `Needs ${t.missing.map((m) => tricks.find((o) => o.id === m).def.name).join(' and ')} first` : t.def.description;
        this.bar(x + (tall ? 122 : 108), gy - 4, tall ? 118 : 60, t.progress, t.learned ? COLORS.gold : COLORS.peach);
        if (tall) this.text(x + 12, gy + 15, note, { maxWidth: W - 24 });
        else this.text(x + 178, gy - 5, note);
        return this.button(x + (tall ? 60 : 56), gy, tall ? 100 : 92, tall ? 23 : 19, t.def.name, () => this.finish(t.id), t.learned || (!t.locked && left > 0));
      });
      this.text(x + 12, y + H - 18, left > 0 ? `${left} lesson${left === 1 ? '' : 's'} left today` : 'No more lessons today');
      buttons.push(this.button(x + W - 46, y + H - 14, 70, 17, 'Done', () => this.finish(null)));
      return buttons;
    });
    const i = tricks.findIndex((t) => t.id === last);
    this.menu.focus(i >= 0 && this.menu.buttons[i].enabled ? i : Math.max(0, this.menu.buttons.findIndex((b) => b.enabled)));
  }
}

/** Recipes for the stove. A grid like the bag, with the ingredients of the selected dish below. */
export class CookMenu extends ItemBrowser {
  constructor(scene, onDone) {
    super(scene, { title: 'What shall we cook?', tabs: [{ id: 'recipes', label: 'Recipes' }], grid: RECIPE_GRID });
    this.onDone = onDone;
    this.needs = scene.add.container(0, 0);
    this.layer.add(this.needs);
    this.start();
    this.select(Math.max(0, this.list.findIndex((e) => e.enabled)));
  }

  entries() {
    return gameState.recipes.map((r) => ({
      id: r.id,
      def: r.def,
      recipe: r,
      dim: !r.ready,
      highlight: r.ready,
      lines: [r.def.description, r.ready ? `Makes ${r.makes}. Everything is here!` : 'Some ingredients are missing.'],
      action: r.ready ? 'Cook!' : 'Missing items',
      enabled: r.ready,
    }));
  }

  select(i) {
    super.select(i);
    const e = this.list[i];
    this.needs?.removeAll(true);
    if (!e || !this.needs) return;
    const s = this.scene;
    const n = e.recipe.ingredients.length;
    const y = this.gridY + (view.tall ? this.gridRows : 1) * this.grid.cellH + 4;
    const x0 = this.x + this.grid.width / 2 - (n * 76) / 2;
    e.recipe.ingredients.forEach((ing, k) => {
      const cx = x0 + k * 76 + 38;
      this.needs.add(s.add.image(cx - 12, y + 10, 'food', ing.def.icon).setAlpha(ing.enough ? 1 : 0.5));
      const have = Number.isFinite(ing.have) ? `${ing.have}/${ing.need}` : 'ok';
      this.needs.add(new PixelText(s, cx + 1, y + 6, have, ing.enough ? { ink: true } : { color: COLORS.dangerInk, shadow: false }));
      this.needs.add(new PixelText(s, cx, y + 22, ing.def.name, { ink: true, origin: [0.5, 0], maxWidth: 74, align: 'center' }));
    });
  }

  act(e) {
    this.finish(e.id);
  }

  finish(id) {
    if (this.done) return;
    this.done = true;
    this.close();
    if (!id) sfx('close', { volume: 0.5 });
    this.onDone?.(id);
  }

  close() {
    if (this.closed) return;
    super.close();
    if (!this.done) this.finish(null);
  }
}
