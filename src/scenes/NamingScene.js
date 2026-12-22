import Phaser from 'phaser';
import { SCENES, COLORS } from '../config/constants.js';
import { view, followView } from '../config/view.js';
import { Data } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { animKey } from '../systems/AnimationSystem.js';
import { orBaby } from '../systems/CreatureSheets.js';
import { sanitizeName, NAME_MAX } from '../systems/EggSystem.js';
import { PixelText } from '../ui/PixelText.js';
import { PixelButton } from '../ui/PixelButton.js';
import { NineSlice } from '../ui/NineSlice.js';
import { LookCover } from '../entities/LookCover.js';

const ROWS = ['ABCDEFGHIJ', 'KLMNOPQRST', "UVWXYZ-'.", '1234567890'];
/** Sideways the pet sits left of the keyboard; upright above it, and the keys are bigger. */
function place() {
  if (!view.tall) return { panel: [36, 18, view.w - 72, view.h - 36], pet: [104, 160], fieldX: 172, fieldY: 44, fieldW: 232, keyW: 20, keyH: 18, gridX: 196, gridY: 90 };
  const keyH = view.h > 460 ? 30 : 26;
  const gridY = view.h - 12 - 30 - 5 * (keyH + 2) - 8 + keyH / 2; // centre of the first row
  const fieldY = gridY - keyH / 2 - 42;
  return { panel: [3, 4, view.w - 6, view.h - 8], pet: [view.w / 2, fieldY - 14], fieldX: 12, fieldY, fieldW: view.w - 24, keyW: 23, keyH, gridX: 22.5, gridY };
}

/**
 * Name the newly hatched creature, or rename the pet (init { rename: true }, from the journal). Works with the on-screen keyboard (mouse / touch),
 * arrow keys + Enter over that keyboard, or by typing on a physical keyboard.
 * Confirming is the moment the egg actually becomes the pet (gameState.hatch).
 */
export class NamingScene extends Phaser.Scene {
  constructor() {
    super(SCENES.NAMING);
  }

  init(data) {
    this.creature = Data.creatures[data.creatureId];
    this.rename = !!data.rename;
    this.name = this.rename ? gameState.pet.name : '';
    this.upper = !this.name; // auto-capitalise the first letter
    this.leaving = false;
    this.lastSuggestion = null;
    if (data.typed !== undefined) { // the phone was turned half-way
      this.name = data.typed;
      this.upper = !this.name;
    }
  }

  create() {
    this.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0.8).setOrigin(0, 0).setInteractive();
    const at = (this.at = place());
    followView(this, () => !this.leaving && this.scene.restart({ creatureId: this.creature.id, rename: this.rename, typed: this.name }));
    const [px, py, pw, ph] = at.panel;
    const [petX, petY] = at.pet, { fieldX: fx, fieldY: fy, fieldW: fw } = at;
    new NineSlice(this, px, py, pw, ph, 'panels', 0);
    new PixelText(this, view.w / 2, py + 9, this.rename ? 'A new name?' : `Name your ${this.creature.name}`, { ink: true, origin: [0.5, 0] });

    // creature preview on its cushion
    const key = (this.look = this.rename ? orBaby(this, gameState.spriteDef, this.creature) : this.creature.sprites.baby).key;
    this.add.image(petX, petY, 'cushion').setScale(2);
    this.preview = this.add.sprite(petX, petY, key, 0).setOrigin(0.5, 1).setScale(this.look.frameWidth > 36 ? 2 : 3);
    this.preview.play(animKey(key, 'idle'));
    this.preview.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.cheer());
    // its own coat and eyes (ADR-51): a new pet's come from its egg, which is still in the nest
    const cover = new LookCover(this, this.preview).set(this.rename ? gameState.pet.look : gameState.eggLook());
    const follow = () => cover.sync();
    this.events.on('postupdate', follow);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.events.off('postupdate', follow); cover.destroy(); });

    // name field
    this.field = new NineSlice(this, fx, fy, fw, 22, 'panels', 2);
    this.nameText = new PixelText(this, fx + 8, fy + 7, '', { color: COLORS.white });
    this.caret = this.add.rectangle(0, fy + 6, 5, 9, COLORS.gold).setOrigin(0, 0);
    this.tweens.add({ targets: this.caret, alpha: 0, duration: 450, yoyo: true, repeat: -1, hold: 200 });
    this.counter = new PixelText(this, fx + fw - 6, fy + 26, '', { ink: true, origin: [1, 0] });
    this.placeholder = new PixelText(this, fx + 16, fy + 7, 'Type a name...', { color: 0x8a7a99 });

    this.createKeyboard();
    this.setupPhysicalKeyboard();
    this.refresh();
    this.cameras.main.fadeIn(250, 26, 20, 35);
  }

  createKeyboard() {
    const { keyW: KEY_W, keyH: KEY_H, gridX: GRID_X, gridY: GRID_Y } = this.at;
    this.grid = []; // rows of buttons, for arrow-key navigation
    ROWS.forEach((row, r) => {
      const line = [...row].map((ch, c) => {
        const b = new PixelButton(this, GRID_X + c * (KEY_W + 2), GRID_Y + r * (KEY_H + 2), KEY_W, KEY_H, ch, () => this.typeChar(ch));
        b.char = ch;
        return b;
      });
      this.grid.push(line);
    });
    const y4 = GRID_Y + ROWS.length * (KEY_H + 2);
    const x0 = GRID_X - KEY_W / 2; // left edge of the grid
    // (the keys above are 20 wide sideways and 23 upright: stretch the same row along)
    const wide = (from, w) => [x0 + ((from + w / 2) * (KEY_W + 2)) / 22, ((w + 2) * (KEY_W + 2)) / 22 - 2];
    const key = ([x, w], label, fn) => new PixelButton(this, x, y4, Math.floor(w), KEY_H, label, fn);
    this.shiftBtn = key(wide(0, 42), 'ABC', () => this.toggleCase());
    const spaceBtn = key(wide(44, 66), 'Space', () => this.typeChar(' '));
    const delBtn = key(wide(112, 42), 'Del', () => this.backspace());
    const randBtn = key(wide(156, 62), 'Random', () => this.suggest());
    this.grid.push([this.shiftBtn, spaceBtn, delBtn, randBtn]);

    const { tall } = view;
    const y5 = tall ? view.h - 28 : y4 + 27, doneH = tall ? 30 : 22;
    const mid = GRID_X + 4.5 * (KEY_W + 2);
    this.doneBtn = new PixelButton(this, mid + (this.rename ? 48 : 0), y5, this.rename ? 88 : 110, doneH, 'Done', () => this.confirm());
    this.grid.push(this.rename ? [new PixelButton(this, mid - 48, y5, 88, doneH, 'Cancel', () => this.backHome()), this.doneBtn] : [this.doneBtn]);
    this.focus = { r: this.grid.length - 1, c: this.grid.at(-1).length - 1 };
    this.applyFocus();
    this.setUpper(this.upper);
  }

  setupPhysicalKeyboard() {
    this.input.keyboard.on('keydown', (e) => {
      if (this.leaving) return;
      const k = e.key;
      if (k === 'Backspace') { e.preventDefault?.(); return this.backspace(); }
      if (k === 'Enter') return this.activeButton().activate();
      if (k === 'Escape') return this.rename ? this.backHome() : this.clear();
      if (k.startsWith('Arrow')) return this.moveFocus(k);
      if (k.length === 1 && sanitizeName(`x${k}`).length === 2) this.typeChar(k, true);
    });
  }

  // ------------------------------------------------------------------ editing
  typeChar(ch, literal = false) {
    if (this.name.length >= NAME_MAX) return this.bump();
    if (ch === ' ' && (!this.name || this.name.endsWith(' '))) return this.bump();
    let c = ch;
    const letter = /[A-Za-z]/.test(ch);
    if (letter && !literal) c = this.upper ? ch.toUpperCase() : ch.toLowerCase();
    // typed on a real keyboard: keep the player's case, but still capitalise the first letter
    else if (letter && !this.name) c = ch.toUpperCase();
    this.name += c;
    // after the first letter switch to lower case, like a phone keyboard
    if (/[A-Za-z]/.test(c) && this.upper) this.setUpper(false);
    this.refresh();
  }

  backspace() {
    this.name = this.name.slice(0, -1);
    if (!this.name) this.setUpper(true);
    this.refresh();
  }

  clear() {
    this.name = '';
    this.setUpper(true);
    this.refresh();
  }

  toggleCase() { this.setUpper(!this.upper); }

  setUpper(upper) {
    this.upper = upper;
    for (const row of this.grid.slice(0, ROWS.length)) {
      for (const b of row) if (/[A-Z]/.test(b.char)) b.setLabel(upper ? b.char : b.char.toLowerCase());
    }
    this.shiftBtn.setLabel(upper ? 'ABC' : 'abc');
  }

  suggest() {
    const pool = this.creature.nameSuggestions ?? ['Pip'];
    let pick = Phaser.Utils.Array.GetRandom(pool);
    if (pool.length > 1) while (pick === this.lastSuggestion) pick = Phaser.Utils.Array.GetRandom(pool);
    this.lastSuggestion = pick;
    this.name = pick;
    this.setUpper(false);
    this.refresh();
    this.cheer();
  }

  refresh() {
    this.nameText.setText(this.name);
    this.placeholder.setVisible(!this.name);
    this.caret.x = this.at.fieldX + 8 + (this.name ? this.nameText.textWidth + 1 : 0);
    this.caret.setVisible(this.name.length < NAME_MAX);
    this.counter.setText(`${this.name.length}/${NAME_MAX}`);
    this.doneBtn.setEnabled(sanitizeName(this.name).length > 0);
  }

  bump() {
    this.tweens.killTweensOf(this.field);
    const x = (this.field.x = this.at.fieldX);
    this.tweens.add({ targets: this.field, x: x + 2, duration: 40, yoyo: true, repeat: 2, onComplete: () => { this.field.x = x; } });
  }

  cheer() {
    const { key } = this.look;
    this.preview.play(animKey(key, 'happy'));
    this.preview.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => this.preview.play(animKey(key, 'idle')));
  }

  // ------------------------------------------------------------------ focus (arrow keys)
  activeButton() { return this.grid[this.focus.r][this.focus.c]; }

  moveFocus(arrow) {
    const { r, c } = this.focus;
    const rows = this.grid.length;
    if (arrow === 'ArrowLeft' || arrow === 'ArrowRight') {
      const len = this.grid[r].length;
      this.focus.c = (c + (arrow === 'ArrowLeft' ? -1 : 1) + len) % len;
    } else {
      const nr = (r + (arrow === 'ArrowUp' ? -1 : 1) + rows) % rows;
      // keep roughly the same horizontal position when changing rows
      const from = this.grid[r][c];
      const fx = from.x + from.bg.panelWidth / 2;
      let best = 0, bestD = Infinity;
      this.grid[nr].forEach((b, i) => {
        const d = Math.abs(b.x + b.bg.panelWidth / 2 - fx);
        if (d < bestD) { best = i; bestD = d; }
      });
      this.focus = { r: nr, c: best };
    }
    this.applyFocus();
  }

  applyFocus() {
    this.grid.flat().forEach((b) => b.setFocused(false));
    this.activeButton().setFocused(true);
  }

  // ------------------------------------------------------------------ finish
  /** Renaming: back to the game that waits underneath. */
  backHome() {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.resume(SCENES.HOME);
    this.scene.resume(SCENES.UI);
    this.scene.stop();
  }

  confirm() {
    const name = sanitizeName(this.name);
    if (!name || this.leaving) return this.bump();
    if (this.rename) {
      gameState.renamePet(name);
      this.backHome();
      return;
    }
    this.leaving = true;
    const room = Data.rooms[gameState.data.home.currentRoom];
    gameState.hatch({ name, spawn: room.eggSpot ?? room.spawn });
    gameState.data.flags.justHatched = true;
    gameState.save();
    this.cameras.main.fadeOut(300, 26, 20, 35);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      // Rebuild the home with the new pet; UIScene is relaunched by HomeScene.
      this.scene.stop(SCENES.UI);
      this.scene.start(SCENES.HOME);
    });
  }
}
