import Phaser from 'phaser';
import { SCENES, EVENTS, COLORS, GAME_VERSION } from '../config/constants.js';
import { view, followView } from '../config/view.js';
import { Data, frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { animKey } from '../systems/AnimationSystem.js';
import { PixelText } from '../ui/PixelText.js';
import { PixelButton, MenuList } from '../ui/PixelButton.js';
import { NineSlice } from '../ui/NineSlice.js';
import { music, ambience } from '../systems/sfx.js';
import { pickSaveFile } from '../ui/saveFile.js';
import { SettingsPanel } from '../ui/SettingsPanel.js';
import { deathMessage } from './UIScene.js';
import { TOUCH, enterFullscreen, wantsFullscreen } from '../config/device.js';

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super(SCENES.MENU);
  }

  create() {
    this.leaving = false;
    music('title');
    ambience(null);
    this.cameras.main.fadeIn(400, 26, 20, 35);
    const { tall } = view;
    this.ground = view.h - 270; // everything on the hill keeps its distance to the bottom
    if (tall) this.add.image(0, view.h, 'menu_dusk_tall').setOrigin(0, 1);
    else this.add.image(0, 0, 'menu_dusk').setOrigin(0, 0);
    const keep = this.keep; // what was open when the phone was turned: the settings or a question
    this.keep = this.dialog = null;
    followView(this, () => {
      if (this.leaving) return;
      this.keep = { settings: !!this.settings, dialog: this.dialog };
      this.scene.restart();
    });
    this.createClouds();
    this.createFireflies();

    const top = tall ? Math.round(view.h * 0.14) : 50;
    const logo = this.add.image(view.w / 2, top, 'logo');
    this.tweens.add({ targets: logo, y: top + 4, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    new PixelText(this, view.w / 2, top + 32, 'a cozy little creature lives here', { origin: [0.5, 0.5], color: 0xffd2b0 });

    this.createMascot();
    this.createMenu();
    this.updateButton = null;
    this.offerUpdate();
    if (keep?.settings) this.openSettings();
    if (keep?.dialog) this.confirm(...keep.dialog);
    gameState.events.on(EVENTS.UPDATE_READY, this.offerUpdate, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      gameState.events.offContext(this);
      this.settings?.destroy();
      this.settings = null;
    });

    new PixelText(this, 6, view.h - 12, `v${GAME_VERSION}`, { color: 0x9a86b0 });
    if (!TOUCH) new PixelText(this, view.w - 6, view.h - 12, 'Arrows + Enter, or click', { color: 0x9a86b0, origin: [1, 0] }).setAlpha(0.9);
  }

  createClouds() {
    this.clouds = [];
    // kept below the subtitle line (y ~82) so text stays readable
    const specs = view.tall
      ? [[40, 130, 0.6, 0.8], [200, 160, 0.45, 0.9], [110, 290, 0.8, 0.7], [230, 330, 1.0, 0.5]]
      : [[60, 112, 0.6, 0.8], [300, 104, 0.45, 0.9], [430, 132, 0.8, 0.7], [180, 150, 1.0, 0.5]];
    for (const [x, y, speed, alpha] of specs) {
      const c = this.add.image(x, y, 'cloud').setAlpha(alpha);
      c.speed = speed;
      this.clouds.push(c);
    }
  }

  createFireflies() {
    this.add.particles(0, 0, 'mote', {
      x: { min: 0, max: view.w },
      y: { min: this.ground + 200, max: this.ground + 262 },
      lifespan: { min: 3000, max: 6000 },
      speedX: { min: -6, max: 6 },
      speedY: { min: -8, max: -2 },
      alpha: { values: [0, 1, 0.6, 1, 0], interpolation: 'linear' },
      frequency: 260,
      blendMode: Phaser.BlendModes.ADD,
    });
  }

  /** Decorative creature that potters about on the hill: a different species each visit. Not the game's pet. */
  createMascot() {
    const creature = Phaser.Utils.Array.GetRandom(Object.values(Data.creatures));
    const key = creature.sprites.baby.key;
    const shadow = this.add.image(96, this.ground + 253, 'shadow_small');
    const pet = this.add.sprite(96, this.ground + 254, key).setOrigin(0.5, 1);
    pet.play(animKey(key, 'idle'));
    const wanderOnce = () => {
      const tx = Phaser.Math.Between(40, 160);
      pet.setFlipX(tx < pet.x);
      pet.play(animKey(key, 'walk'));
      this.tweens.add({
        targets: [pet, shadow],
        x: tx,
        duration: Math.abs(tx - pet.x) * 28 + 200,
        onComplete: () => {
          const next = Math.random() < 0.4 ? 'happy' : 'look';
          pet.play(animKey(key, next));
          pet.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => pet.play(animKey(key, 'idle')));
          this.time.delayedCall(Phaser.Math.Between(1800, 3500), wanderOnce);
        },
      });
    };
    this.time.delayedCall(1200, wanderOnce);
  }

  createMenu() {
    const hasSave = gameState.hasSave();
    const x = view.w / 2;
    const { tall } = view;
    const [w, h, step] = tall ? [150, 30, 38] : [104, 20, 26];
    let y = tall ? Math.round(view.h * 0.42) : hasSave ? 136 : 142;
    const buttons = [];
    const add = (label, fn) => {
      buttons.push(new PixelButton(this, x, y, w, h, label, fn));
      y += step;
    };
    if (hasSave) add('Continue', () => this.continueGame());
    add(hasSave ? 'New Egg' : 'Get an Egg', () => this.newGame(hasSave));
    add('Settings', () => this.openSettings());
    add('Load save file', () => this.loadSaveFile(hasSave));
    this.buttons = buttons;
    this.menu = new MenuList(this, buttons);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.menu?.destroy());
  }

  openSettings() {
    if (this.leaving) return;
    this.menu?.destroy();
    this.settings = new SettingsPanel(this, () => {
      this.settings = null;
      this.menu = new MenuList(this, this.buttons);
    }, { onStartOver: gameState.hasSave() ? () => this.startOver() : null });
  }

  /** A new version was downloaded: offer it here, where nothing can be interrupted. */
  offerUpdate() {
    if (!gameState.applyUpdate || this.updateButton) return;
    const { tall } = view; // (upright: under the subtitle, away from the menu)
    this.updateButton = new PixelButton(this, tall ? view.w / 2 : view.w - 68, tall ? Math.round(view.h * 0.14) + 56 : view.h - 32, 124, tall ? 24 : 20, 'Update the game', () => gameState.applyUpdate(), { icon: frameIndex('icons', 'star') });
  }

  continueGame() {
    if (this.leaving) return;
    this.fillScreen();
    const res = gameState.load();
    if (!res.ok) {
      this.showMessage(`Could not load your pet:\n${res.error}`);
      return;
    }
    // a pet that died while the player was away (ADR-43); with nobody left, a new egg is chosen
    const next = () => (gameState.pet || gameState.egg ? this.goHome() : this.goTo(SCENES.EGG_SELECT, { family: true, from: SCENES.MENU }));
    const grave = gameState.takeDeath();
    if (grave) this.confirm(deathMessage(grave, { away: true }), null, { okOnly: true, onOk: next });
    else next();
  }

  /** Bring a pet over from a backup or another device (the pause menu makes the file). */
  loadSaveFile(hasSave) {
    if (this.leaving) return;
    pickSaveFile((text) => {
      const use = () => {
        const res = gameState.importSave(text);
        if (res.ok) this.continueGame();
        else this.showMessage(`That file did not work:\n${res.error}`);
      };
      if (hasSave) this.confirm('Use the pet from this file?\nIt replaces the one you\nhave here now.', use);
      else use();
    });
  }

  newGame(hasSave) {
    if (this.leaving) return;
    this.fillScreen();
    if (!hasSave) return this.goTo(SCENES.EGG_SELECT);
    // another egg for the home that is already there
    const res = gameState.load();
    if (!res.ok) return this.showMessage(`Could not load your pet:\n${res.error}`);
    if (gameState.egg) return this.showMessage('Your egg is still in its nest.\nPress Continue to see it.');
    this.goTo(SCENES.EGG_SELECT, { family: true, from: SCENES.MENU });
  }

  /** Settings > Start over: a whole new home. Nothing is lost until an egg is chosen. */
  startOver() {
    this.confirm('Start all over? Your pets\nand things will be lost\nonce you choose an egg.', () => this.goTo(SCENES.EGG_SELECT));
  }

  /** Phones fill the screen when the game starts (browsers only allow that right after a tap). */
  fillScreen() {
    if (wantsFullscreen(gameState.settings)) enterFullscreen(this);
  }

  goHome() {
    this.goTo(SCENES.HOME);
  }

  goTo(sceneKey, data) {
    if (this.leaving) return;
    this.leaving = true; // ignore double-taps / repeated Enter during the fade
    this.menu?.destroy();
    this.menu = null;
    this.cameras.main.fadeOut(300, 26, 20, 35);
    // (always some data: the engine would hand a scene what it got the last time)
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(sceneKey, data ?? {}));
  }

  /** Small modal with Yes/No, or just OK when there is nothing to decide. */
  confirm(message, onYes, { okOnly = false, onOk = null } = {}) {
    this.menu?.destroy();
    const layer = this.add.container(0, 0).setDepth(100);
    const dim = this.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0.6).setOrigin(0).setInteractive();
    this.dialog = [message, onYes, { okOnly, onOk }];
    const { tall } = view; // (bigger buttons for a thumb)
    const long = message.length > 90; // (a longer message gets a wider, taller panel)
    const W = long ? Math.min(view.w - 24, tall ? 236 : 260) : tall ? 216 : 180;
    const [bw, bh] = tall ? [92, 30] : [64, 18];
    const text = new PixelText(this, view.w / 2, 0, message, { ink: true, origin: [0.5, 0], align: 'center', maxWidth: W - 16 });
    const H = Math.max(tall ? 98 : 78, text.textHeight + bh + 34);
    const y0 = Math.round((view.h - H) / 2), by = y0 + H - (tall ? 24 : 20), side = tall ? 51 : 40;
    text.y = y0 + 12;
    const panel = new NineSlice(this, (view.w - W) / 2, y0, W, H, 'panels', 0);
    const close = () => {
      this.dialog = null;
      dialogMenu.destroy();
      layer.destroy();
      this.menu = new MenuList(this, this.buttons);
    };
    const yes = !okOnly && new PixelButton(this, view.w / 2 - side, by, bw, bh, 'Yes', () => { close(); onYes(); });
    const no = new PixelButton(this, view.w / 2 + (okOnly ? 0 : side), by, bw, bh, okOnly ? 'OK' : 'No', () => { close(); onOk?.(); });
    const buttons = yes ? [no, yes] : [no];
    layer.add([dim, panel, text, ...buttons]);
    const dialogMenu = new MenuList(this, buttons, { pointer: false });
    dialogMenu.keys.LEFT = this.input.keyboard.addKey('LEFT');
    dialogMenu.keys.RIGHT = this.input.keyboard.addKey('RIGHT');
    dialogMenu.keys.LEFT.on('down', () => dialogMenu.focus(buttons.length - 1));
    dialogMenu.keys.RIGHT.on('down', () => dialogMenu.focus(0));
    layer.once(Phaser.GameObjects.Events.DESTROY, () => {
      dialogMenu.keys.LEFT.removeAllListeners();
      dialogMenu.keys.RIGHT.removeAllListeners();
    });
  }

  showMessage(message) {
    this.confirm(message, null, { okOnly: true });
  }

  update(_, delta) {
    for (const c of this.clouds) {
      c.x += (c.speed * delta) / 1000 * 6;
      if (c.x - c.width / 2 > view.w) c.x = -c.width / 2;
    }
  }
}
