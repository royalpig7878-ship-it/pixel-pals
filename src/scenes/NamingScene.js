import Phaser from 'phaser';
import { SCENES, GAME_WIDTH, GAME_HEIGHT, COLORS } from '../config/constants.js';
import { Data } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { animKey } from '../systems/AnimationSystem.js';
import { orBaby } from '../systems/CreatureSheets.js';
import { sanitizeName, NAME_MAX } from '../systems/EggSystem.js';
import { PixelText } from '../ui/PixelText.js';
import { PixelButton } from '../ui/PixelButton.js';
import { NineSlice } from '../ui/NineSlice.js';

const ROWS = ['ABCDEFGHIJ', 'KLMNOPQRST', "UVWXYZ-'.", '1234567890'];
const KEY_W = 20;
const KEY_H = 18;
const GRID_X = 196; // centre of the first key
const GRID_Y = 90;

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
  }

  create() {
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.night, 0.8).setOrigin(0, 0).setInteractive();
    const px = 36, py = 18, pw = GAME_WIDTH - 72, ph = GAME_HEIGHT - 36;
    new NineSlice(this, px, py, pw, ph, 'panels', 0);
    new PixelText(this, GAME_WIDTH / 2, py + 9, this.rename ? 'A new name?' : `Name your ${this.creature.name}`, { ink: true, origin: [0.5, 0] });

    // creature preview on its cushion
    const key = (this.look = this.rename ? orBaby(this, gameState.spriteDef, this.creature) : this.creature.sprites.baby).key;
    this.add.image(104, 160, 'cushion').setScale(2);
    this.preview = this.add.sprite(104, 160, key, 0).setOrigin(0.5, 1).setScale(this.look.frameWidth > 36 ? 2 : 3);
    this.preview.play(animKey(key, 'idle'));
    this.preview.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.cheer());

    // name field
    this.field = new NineSlice(this, 172, 44, 232, 22, 'panels', 2);
    this.nameText = new PixelText(this, 180, 51, '', { color: COLORS.white });
    this.caret = this.add.rectangle(0, 50, 5, 9, COLORS.gold).setOrigin(0, 0);
    this.tweens.add({ targets: this.caret, alpha: 0, duration: 450, yoyo: true, repeat: -1, hold: 200 });
    this.counter = new PixelText(this, 398, 70, '', { ink: true, origin: [1, 0] });
    this.placeholder = new PixelText(this, 188, 51, 'Type a name...', { color: 0x8a7a99 });

    this.createKeyboard();
    this.setupPhysicalKeyboard();
    this.refresh();
    this.cameras.main.fadeIn(250, 26, 20, 35);
  }

  createKeyboard() {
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
    this.shiftBtn = new PixelButton(this, x0 + 21, y4, 42, KEY_H, 'ABC', () => this.toggleCase());
    const spaceBtn = new PixelButton(this, x0 + 44 + 33, y4, 66, KEY_H, 'Space', () => this.typeChar(' '));
    const delBtn = new PixelButton(this, x0 + 112 + 21, y4, 42, KEY_H, 'Del', () => this.backspace());
    const randBtn = new PixelButton(this, x0 + 156 + 31, y4, 62, KEY_H, 'Random', () => this.suggest());
    this.grid.push([this.shiftBtn, spaceBtn, delBtn, randBtn]);

    const y5 = y4 + 27;
    const mid = GRID_X + 4.5 * (KEY_W + 2);
    this.doneBtn = new PixelButton(this, mid + (this.rename ? 48 : 0), y5, this.rename ? 88 : 110, 22, 'Done', () => this.confirm());
    this.grid.push(this.rename ? [new PixelButton(this, mid - 48, y5, 88, 22, 'Cancel', () => this.backHome()), this.doneBtn] : [this.doneBtn]);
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
    this.caret.x = 180 + (this.name ? this.nameText.textWidth + 1 : 0);
    this.caret.setVisible(this.name.length < NAME_MAX);
    this.counter.setText(`${this.name.length}/${NAME_MAX}`);
    this.doneBtn.setEnabled(sanitizeName(this.name).length > 0);
  }

  bump() {
    this.tweens.killTweensOf(this.field);
    this.field.x = 172;
    this.tweens.add({ targets: this.field, x: 174, duration: 40, yoyo: true, repeat: 2, onComplete: () => { this.field.x = 172; } });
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
