import Phaser from 'phaser';
import { SCENES, EVENTS, GAME_WIDTH, GAME_HEIGHT, COLORS } from '../config/constants.js';
import { DEBUG } from '../config/debug.js';
import { Data, frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { formatAge } from '../systems/TimeSystem.js';
import { NineSlice } from '../ui/NineSlice.js';
import { PixelText } from '../ui/PixelText.js';
import { PixelButton, MenuList } from '../ui/PixelButton.js';
import { NeedsHud } from '../ui/NeedsHud.js';
import { IncubationHud } from '../ui/IncubationHud.js';
import { HomeMenus } from '../ui/HomeMenus.js';
import { FoodMenu } from '../ui/FoodMenu.js';
import { Journal } from '../ui/Journal.js';
import { ShopMenu } from '../ui/ShopMenu.js';
import { BagMenu } from '../ui/BagMenu.js';
import { GameMenu } from '../ui/GameMenu.js';
import { GardenMenu, CookMenu, TrainMenu } from '../ui/ActivityMenus.js';
import { WardrobeMenu } from '../ui/WardrobeMenu.js';
import { backUpSave } from '../ui/saveFile.js';
import { SettingsPanel } from '../ui/SettingsPanel.js';
import { TOUCH } from '../config/device.js';
import { DecorPanel } from '../ui/DecorPanel.js';
import { personalityLabel } from '../systems/PersonalitySystem.js';
import { moodOf } from '../systems/NeedsSystem.js';

const MOOD_LABEL = { unwell: 'unwell', exhausted: 'exhausted', starving: 'starving', sad: 'sad', happy: 'happy', content: 'content' };

const STAGE_LABEL = { egg: 'Egg', baby: 'Baby', child: 'Child', teen: 'Teen', adult: 'Adult', elder: 'Elder' };

/** HUD overlay that runs on top of HomeScene. Reads GameState; never owns game data. */
const NAV_W = TOUCH ? 28 : 22, NAV_H = TOUCH ? 26 : 20;
const NAV_Y = GAME_HEIGHT - 5 - NAV_H / 2;

export class UIScene extends Phaser.Scene {
  constructor() {
    super(SCENES.UI);
  }

  create() {
    this.leaving = false;
    // Scene instances are reused by Phaser: clear references left by a previous run.
    this.homeMenus = null;
    this.foodMenu = null;
    this.journal = null;
    this.popup = null; // shop / bag / game picker
    this.decorPanel = null; // controls while decorating
    this.navButtons = null;
    this.wandButton = null;
    this.helloButton = null;
    this.settings = null;
    this.roomPanel = this.roomText = null;
    this.coinPanel = this.coinText = this.coinIcon = null;
    this.needsHud = this.incubationHud = null;
    this.banner = null;
    this.toastQueue = [];
    this.toastActive = false;
    this.paused = false;

    this.createNamePanel();
    this.createTooltip();
    if (gameState.eggOnly) this.createIncubationHud();
    else {
      this.needsHud = new NeedsHud(this, GAME_WIDTH - 4, 4, Data.needs, (m, hud, tap) => this.showNeedTooltip(m, hud, tap));
      this.needsHud.update(gameState.pet.needs);
    }

    this.menuButton = new PixelButton(this, GAME_WIDTH - 4 - NAV_W / 2, NAV_Y, NAV_W, NAV_H, null, () => this.togglePause(), {
      icon: frameIndex('icons', 'menu'),
    });

    if (!gameState.eggOnly) {
      this.createNavButtons();
      this.createCoinCounter();
      this.createRoomPanel();
    }
    if (gameState.eggOnly) this.showRoomBanner(Data.rooms[gameState.data.home.currentRoom].name);

    const ev = gameState.events;
    ev.on(EVENTS.NEEDS_CHANGED, (needs) => this.needsHud?.update(needs), this);
    ev.on(EVENTS.EGG_CHANGED, () => this.incubationHud?.update(gameState.eggStatus()), this);
    ev.on(EVENTS.TOAST, (text, ms) => this.toast(text, ms), this);
    ev.on(EVENTS.PAUSE_TOGGLE, () => this.togglePause(), this);
    ev.on(EVENTS.PET_SLEEP_CHANGED, () => this.refreshNamePanel(), this);
    ev.on(EVENTS.PET_CONDITION_CHANGED, (_, change) => {
      this.refreshNamePanel();
      const name = gameState.pet.name;
      if (change.event === 'sick') this.toast(`${name} is sick (${gameState.sickness.label.toLowerCase()}). Medicine is in the ${(gameState.whereIs('medicine') ?? 'bag').toLowerCase()}.`, 4200);
    }, this);
    // feeding: the pet is at the bowl, open the food picker (null = close it)
    ev.on(EVENTS.FOOD_MENU, (req) => {
      this.foodMenu?.finish(null);
      this.foodMenu = null;
      if (!req) return;
      this.homeMenus?.close();
      this.hideTooltip();
      this.foodMenu = new FoodMenu(this, (id) => {
        this.foodMenu = null;
        req.resolve(id);
      });
    }, this);
    // the pet is at the arcade, the vegetable bed, the stove...: pick something (null = close)
    const menus = {
      [EVENTS.GAMES_MENU]: GameMenu, [EVENTS.GARDEN_MENU]: GardenMenu, [EVENTS.COOK_MENU]: CookMenu,
      [EVENTS.TRAIN_MENU]: TrainMenu, [EVENTS.WARDROBE_MENU]: WardrobeMenu,
    };
    for (const [event, Menu] of Object.entries(menus)) {
      ev.on(event, (req) => {
        this.closePopup();
        if (!req) return;
        this.homeMenus?.close();
        this.hideTooltip();
        if (this.journal) this.toggleJournal();
        this.popup = new Menu(this, (choice) => {
          this.popup = null;
          req.resolve(choice);
        }, req);
      }, this);
    }
    ev.on(EVENTS.HELLO, (who) => this.offerSwitch(who), this);
    ev.on(EVENTS.BOOK_NEW, ({ what, reward }) => this.toast(`New in your collection book: ${what}! +${reward} coins`, 4000), this);
    ev.on(EVENTS.PET_RENAMED, () => this.refreshNamePanel(), this);
    ev.on(EVENTS.DECOR_MODE, (decor) => this.setDecorMode(decor), this);
    ev.on(EVENTS.COINS_CHANGED, (coins, delta) => this.updateCoins(coins, delta), this);
    ev.on(EVENTS.ACHIEVEMENT_UNLOCKED, (def) => this.toast(`Achievement: ${def.name}! +${def.reward} coins`, 3600), this);
    ev.on(EVENTS.DAILY_TASK_DONE, (def, info) => {
      if (def) this.toast(`Daily task done: ${def.text.replaceAll('{name}', gameState.pet.name)} +${def.reward} coins`, 3200);
      if (info?.allDone) this.toast(`All daily tasks done! Bonus +${info.bonus} coins`, 3400);
    }, this);
    ev.on(EVENTS.NEW_DAY, ({ bonus }) => this.toast(`A new day! Daily bonus +${bonus} coins. Today's tasks are in the journal${TOUCH ? '' : ' (J)'}.`, 4400), this);
    ev.on(EVENTS.WAND_MODE, (on) => this.setWandMode(on), this);
    ev.on(EVENTS.ROOM_CHANGED, (roomId) => {
      this.closeHello();
      this.refreshRoomPanel(roomId, true);
      this.homeMenus?.onRoomChanged(roomId);
    }, this);
    // (illness has its own toast with advice, see PET_CONDITION_CHANGED)
    ev.on(EVENTS.MEMORY_ADDED, (mem) => !['adopted', 'illness', 'achievement'].includes(mem.type) && this.toast(`${'♥'} ${mem.text}`, 3200), this);

    const keys = this.input.keyboard.addKeys('ESC,P,Q,M');
    keys.ESC.on('down', () => {
      if (this.settings) return; // (closes itself)
      if (this.journal?.viewer) this.journal.closeViewer();
      else if (this.popup) this.closePopup();
      else if (this.journal) this.toggleJournal();
      else if (this.decorPanel) this.decorPanel.closeDrawer() || this.leaveDecor();
      else if (this.foodMenu) this.foodMenu.finish(null);
      else if (this.homeMenus?.isOpen) this.homeMenus.close();
      else this.togglePause();
    });
    const free = () => !this.paused && !this.foodMenu && !this.journal && !this.popup && !this.decorPanel;
    keys.Q.on('down', () => free() && this.homeMenus?.toggle('actions'));
    keys.M.on('down', () => free() && this.homeMenus?.toggle('rooms'));
    this.input.keyboard.addKey('J').on('down', () => !this.paused && !this.foodMenu && !this.popup && !this.decorPanel && this.homeMenus && this.toggleJournal());
    this.input.keyboard.addKey('F').on('down', () => !DEBUG && free() && this.homeMenus && gameState.events.emit(EVENTS.TAKE_PHOTO));
    this.input.keyboard.addKey('B').on('down', () => !this.paused && !this.foodMenu && !this.journal && !this.decorPanel && this.homeMenus && this.toggleBag());
    this.input.keyboard.addKey('C').on('down', () => !this.paused && !this.foodMenu && !this.journal && this.homeMenus && this.toggleShop());
    this.input.keyboard.addKey('V').on('down', () => (this.decorPanel ? !this.popup && this.leaveDecor() : free() && this.homeMenus && this.openDecor()));
    gameState.events.on(EVENTS.PERSONALITY_DISCOVERED, (res) => {
      const p = gameState.content.personalities[res.trait];
      const name = gameState.pet.name;
      if (res.event === 'hint') this.toast(`A clue about ${name}'s personality: "${p.hint}" (see the journal)`, 4500);
      if (res.event === 'reveal' || res.event === 'secondary') this.refreshNamePanel();
    }, this);
    gameState.events.on(EVENTS.PET_STAGE_CHANGED, () => this.refreshNamePanel(), this);
    keys.P.on('down', () => this.togglePause());

    this.time.addEvent({ delay: 10_000, loop: true, callback: () => this.refreshNamePanel() });
    if (DEBUG) this.createDebugOverlay();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      gameState.events.offContext(this);
      this.settings?.destroy();
      this.settings = null;
      this.pauseMenu?.destroy();
      this.decorPanel?.destroy();
      this.decorPanel = null;
      this.homeMenus?.destroy();
      this.homeMenus = null;
      this.foodMenu?.destroy();
      this.foodMenu = null;
      this.journal?.destroy();
      this.journal = null;
      this.popup?.destroy();
      this.popup = null;
    });
  }

  // ------------------------------------------------------------------ room navigation & activities
  createNavButtons() {
    this.homeMenus = new HomeMenus(this);
    const nav = [
      ['home', 'Rooms (M, 1-6)', () => this.homeMenus.toggle('rooms')],
      ['paw', 'Activities (Q)', () => this.homeMenus.toggle('actions')],
      ['book', 'Pet journal (J)', () => this.toggleJournal()],
      ['bag', 'Bag (B)', () => this.toggleBag()],
      ['shop', 'Shop (C)', () => this.toggleShop()],
      ['brush', 'Decorate (V)', () => this.openDecor()],
    ];
    this.navButtons = nav.map(([icon, tip, fn], i) => {
      const b = new PixelButton(this, 4 + NAV_W / 2 + i * (NAV_W + 3), NAV_Y, NAV_W, NAV_H, null, fn, { icon: frameIndex('icons', icon) });
      b.hit.on('pointerover', () => !TOUCH && !this.homeMenus.isOpen && this.showTooltip(tip, 4, GAME_HEIGHT - 41, { align: 'left' }));
      b.hit.on('pointerout', () => this.hideTooltip());
      b.hit.on('pointerdown', () => this.hideTooltip());
      return b;
    });
  }

  /** Which room we are in, bottom right next to the menu. Tapping it opens the room list. */
  createRoomPanel() {
    this.roomPanel = new NineSlice(this, 0, GAME_HEIGHT - 23, 60, 16, 'panels', 1);
    this.roomText = new PixelText(this, 0, GAME_HEIGHT - 19, '', { color: COLORS.cream });
    this.roomPanel.setInteractive({ hitArea: new Phaser.Geom.Rectangle(0, -4, 60, 24), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true });
    this.roomPanel.on('pointerup', () => this.homeMenus?.toggle('rooms'));
    this.refreshRoomPanel();
  }

  refreshRoomPanel(roomId = gameState.data.home.currentRoom, arrived = false) {
    if (!this.roomPanel) return;
    this.roomText.setText(Data.rooms[roomId].name);
    const w = this.roomText.textWidth + 14;
    const x = GAME_WIDTH - 7 - NAV_W - w;
    this.roomPanel.x = x;
    this.roomPanel.resize(w, 16);
    this.roomPanel.input.hitArea.width = w;
    this.roomText.x = x + 7;
    if (arrived) {
      // a short golden flash when the pet walks into another room
      this.roomText.setColor(COLORS.gold);
      this.time.delayedCall(1400, () => this.roomText?.active && this.roomText.setColor(COLORS.cream));
    }
  }

  /** Journal > Rename: the naming screen over the paused game. */
  openRename() {
    if (this.journal) this.toggleJournal();
    this.scene.pause(SCENES.HOME);
    this.scene.launch(SCENES.NAMING, { creatureId: gameState.pet.creatureId, rename: true });
    this.scene.pause();
  }

  // ------------------------------------------------------------------ coins, shop, bag (Phase 6)
  createCoinCounter() {
    this.coinPanel = new NineSlice(this, 0, 4, 44, 20, 'panels', 1);
    this.coinIcon = this.add.image(0, 14, 'icons', frameIndex('icons', 'coin'));
    this.coinText = new PixelText(this, 0, 10, String(gameState.coins), { color: COLORS.gold });
    this.coinPanel.setInteractive(new Phaser.Geom.Rectangle(0, 0, 44, 20), Phaser.Geom.Rectangle.Contains);
    this.coinPanel.on('pointerover', () => this.showTooltip('Coins: earn them in mini-games, daily tasks and achievements', this.coinPanel.x, 28, { align: 'left' }));
    this.coinPanel.on('pointerout', () => this.hideTooltip());
    this.coinPanel.on('pointerdown', () => this.toggleShop());
    this.layoutCoins();
  }

  layoutCoins() {
    if (!this.coinPanel || !this.namePanel) return;
    const x = this.namePanel.x + this.namePanel.width + 3;
    const w = this.coinText.textWidth + 22;
    this.coinPanel.x = x;
    this.coinPanel.resize(w, 20);
    this.coinPanel.input && (this.coinPanel.input.hitArea.width = w);
    this.coinIcon.x = x + 9;
    this.coinText.x = x + 16;
  }

  updateCoins(coins, delta) {
    if (!this.coinText) return;
    this.coinText.setText(String(coins));
    this.layoutCoins();
    if (delta) this.floatCoins(delta);
  }

  /** "+15" rising from the coin counter. */
  floatCoins(delta) {
    if (!this.coinPanel?.visible) return;
    const t = new PixelText(this, this.coinPanel.x + this.coinPanel.width / 2, 22, `${delta > 0 ? '+' : ''}${delta}`, {
      color: delta > 0 ? COLORS.gold : COLORS.danger, origin: [0.5, 0],
    }).setDepth(60);
    this.tweens.add({ targets: t, y: 34, alpha: 0, duration: 1300, ease: 'Quad.Out', onComplete: () => t.destroy() });
  }

  closePopup() {
    const p = this.popup;
    this.popup = null;
    if (!p) return;
    if (p.finish) p.finish(null);
    else p.destroy();
  }

  // ------------------------------------------------------------------ decorating (Phase 7)
  openDecor() {
    if (!gameState.pet) return;
    this.homeMenus?.close();
    this.hideTooltip();
    gameState.events.emit(EVENTS.DECOR_OPEN);
  }

  /** Ask the HomeScene to finish decorating (it answers with DECOR_MODE null). */
  leaveDecor() {
    if (this.decorPanel) gameState.events.emit(EVENTS.DECOR_OPEN);
  }

  /** Swap the normal HUD for the decorating controls, and back. */
  setDecorMode(decor) {
    const hud = [this.namePanel, this.nameText, this.ageText, this.coinPanel, this.coinIcon, this.coinText, this.needsHud, this.menuButton, this.roomPanel, this.roomText, ...(this.navButtons ?? [])];
    for (const o of hud) o?.setVisible(!decor);
    this.hideTooltip();
    this.banner?.destroy();
    this.decorPanel?.destroy();
    this.decorPanel = decor ? new DecorPanel(this, decor, { onDone: () => this.leaveDecor(), onShop: () => this.toggleShop('home') }) : null;
  }

  /** Playing with the feather: one button to put it away takes the place of the others, which would be in the way. */
  setWandMode(on) {
    if (on) this.homeMenus?.close();
    for (const o of [this.roomPanel, this.roomText, ...(this.navButtons ?? [])]) o?.setVisible(!on && !this.decorPanel);
    this.hideTooltip();
    this.wandButton?.destroy();
    this.wandButton = null;
    if (!on) return;
    this.wandButton = new PixelButton(this, 4 + 42, NAV_Y, 84, NAV_H, 'Put away', () => gameState.events.emit(EVENTS.WAND_STOP));
    this.toast(TOUCH ? 'Drag your finger to wave the feather!' : 'Move the feather with the mouse or arrow keys! Space to stop.', 3000);
  }

  /** One of the other pets was tapped: for a moment a button over it lets the player be with it. */
  offerSwitch({ pet, x, y }) {
    this.closeHello();
    this.hideTooltip();
    const label = `Play with ${pet.name}`;
    const w = label.length * 6 + 18;
    const bx = Phaser.Math.Clamp(x, w / 2 + 4, GAME_WIDTH - w / 2 - 4);
    const button = (this.helloButton = new PixelButton(this, bx, Math.max(40, y - 22), w, TOUCH ? 24 : 20, label, () => {
      this.closeHello();
      gameState.events.emit(EVENTS.SWITCH_PET, pet.uid);
    }));
    button.setDepth(40);
    this.helloTimer = this.time.delayedCall(5000, () => this.closeHello());
  }

  closeHello() {
    this.helloTimer?.remove(false);
    this.helloButton?.destroy();
    this.helloButton = null;
  }

  /** Journal > Family: choose another egg. */
  openEggs() {
    if (this.leaving) return;
    this.leaving = true;
    if (this.journal) this.toggleJournal();
    this.scene.stop(SCENES.HOME); // (saves)
    this.scene.start(SCENES.EGG_SELECT, { family: true });
  }

  toggleShop(section = null) {
    if (!section && this.popup instanceof ShopMenu) return this.closePopup();
    this.closePopup();
    if (!gameState.pet) return;
    this.homeMenus?.close();
    this.hideTooltip();
    if (this.journal) this.toggleJournal();
    this.popup = new ShopMenu(this, section ?? (this.decorPanel ? 'home' : 'pet'), (other) => this.toggleShop(other));
    this.popup.onClose = () => { this.popup = null; };
  }

  toggleBag() {
    if (this.popup instanceof BagMenu) return this.closePopup();
    this.closePopup();
    if (!gameState.pet) return;
    this.homeMenus?.close();
    this.hideTooltip();
    if (this.journal) this.toggleJournal();
    this.popup = new BagMenu(this, { onUse: (id) => gameState.events.emit(EVENTS.USE_ITEM, id) });
    this.popup.onClose = () => { this.popup = null; };
  }

  toggleJournal() {
    if (this.journal) {
      this.journal.destroy();
      this.journal = null;
      return;
    }
    if (!gameState.pet) return;
    this.closePopup();
    this.closeHello();
    this.homeMenus?.close();
    this.hideTooltip();
    this.journal = new Journal(this);
    this.journal.onClose = () => { this.journal = null; };
  }

  // ------------------------------------------------------------------ name / age
  createNamePanel() {
    this.namePanel = new NineSlice(this, 4, 4, 80, 20, 'panels', 1);
    this.nameText = new PixelText(this, 11, 10, '', { color: COLORS.white });
    this.ageText = new PixelText(this, 0, 10, '', { color: COLORS.muted });
    this.namePanel.setInteractive(new Phaser.Geom.Rectangle(0, 0, 200, 20), Phaser.Geom.Rectangle.Contains);
    this.namePanel.on('pointerover', () => this.showNameTooltip());
    this.namePanel.on('pointerdown', () => this.showNameTooltip(true));
    this.namePanel.on('pointerout', () => this.hideTooltip());
    this.refreshNamePanel();
  }

  refreshNamePanel() {
    const pet = gameState.pet;
    if (gameState.eggOnly) {
      const def = gameState.eggDef;
      this.nameText.setText(def.name);
      this.ageText.setText(`${'•'} ${Data.eggs.rarities[def.rarity].label}`);
      this.ageText.x = this.nameText.x + this.nameText.textWidth + 5;
      this.namePanel.resize(this.ageText.x + this.ageText.textWidth - 4 + 8, 20);
      return;
    }
    if (!pet) return;
    this.nameText.setText(pet.name);
    const age = formatAge(Date.now() - pet.bornAt);
    const status = pet.sleeping ? ' zZ' : gameState.isSick ? ' (sick)' : '';
    this.ageText.setText(`${'•'} ${STAGE_LABEL[pet.stage]} ${age}${status}`);
    this.ageText.x = this.nameText.x + this.nameText.textWidth + 5;
    this.namePanel.resize(this.ageText.x + this.ageText.textWidth - 4 + 8, 20);
    this.layoutCoins();
  }

  // ------------------------------------------------------------------ tooltips
  createTooltip() {
    this.tooltip = this.add.container(0, 0).setDepth(50).setVisible(false);
    this.tooltipBg = new NineSlice(this, 0, 0, 60, 16, 'panels', 0);
    this.tooltipText = new PixelText(this, 5, 4, '', { ink: true });
    this.tooltip.add([this.tooltipBg, this.tooltipText]);
  }

  showTooltip(text, x, y, { align = 'center', autoHide = false } = {}) {
    this.tooltipText.setText(text);
    const w = this.tooltipText.textWidth + 10;
    const h = this.tooltipText.textHeight + 8;
    this.tooltipBg.resize(w, h);
    let tx = align === 'center' ? Math.round(x - w / 2) : Math.round(x);
    tx = Phaser.Math.Clamp(tx, 2, GAME_WIDTH - w - 2);
    this.tooltip.setPosition(tx, Math.round(y)).setVisible(true);
    this.tooltipTimer?.remove(false);
    if (autoHide) this.tooltipTimer = this.time.delayedCall(1800, () => this.hideTooltip());
  }

  hideTooltip() {
    this.tooltip.setVisible(false);
  }

  showNeedTooltip(meter, hud, tap = false) {
    if (!meter) return this.hideTooltip();
    const v = Math.round(gameState.pet.needs[meter.key]);
    const p = hud.anchorFor(meter);
    this.showTooltip(`${meter.def.label} ${v}%`, p.x, p.y, { autoHide: tap });
  }

  createIncubationHud() {
    this.incubationHud = new IncubationHud(this, GAME_WIDTH - 4, 4);
    const show = (tap) => {
      const s = gameState.eggStatus();
      const text = s.ready ? 'Ready! Tap the egg to hatch it.' : 'Incubating. Tap the egg to warm it.';
      this.showTooltip(text, this.incubationHud.x + 64, 28, { autoHide: tap });
    };
    this.incubationHud.zone.on('pointerover', () => show(false));
    this.incubationHud.zone.on('pointerdown', () => show(true));
    this.incubationHud.zone.on('pointerout', () => this.hideTooltip());
    this.incubationHud.update(gameState.eggStatus());
    this.time.addEvent({ delay: 250, loop: true, callback: () => this.incubationHud.update(gameState.eggStatus()) });
  }

  showNameTooltip(tap = false) {
    if (gameState.eggOnly) {
      this.showTooltip(gameState.eggDef.description, 4, 28, { align: 'left', autoHide: tap });
      return;
    }
    const pet = gameState.pet;
    const creature = gameState.creature;
    // Personality is deliberately hidden until discovered (Phase 5).
    const sick = gameState.sickness;
    const feeling = sick ? `Sick: ${sick.label}` : `Feeling ${MOOD_LABEL[moodOf(pet.needs)] ?? 'fine'}`;
    const who = personalityLabel(pet.personality, gameState.content.personalities).replace(/ ".*"$/, ' (hint in journal)');
    this.showTooltip(`${gameState.formName} ${'•'} ${who} ${'•'} ${feeling}`, 4, 28, { align: 'left', autoHide: tap });
  }

  // ------------------------------------------------------------------ banners & toasts
  showRoomBanner(name) {
    const t = new PixelText(this, GAME_WIDTH / 2, 34, name, { origin: [0.5, 0], color: COLORS.cream });
    const w = t.textWidth + 20;
    const bg = new NineSlice(this, GAME_WIDTH / 2 - w / 2, 29, w, 18, 'panels', 1);
    this.banner?.destroy();
    const banner = (this.banner = this.add.container(0, -8, [bg, t]).setAlpha(0));
    this.tweens.add({ targets: banner, alpha: 1, y: 0, duration: 300, ease: 'Back.Out' });
    this.tweens.add({ targets: banner, alpha: 0, y: -6, delay: 2200, duration: 400, onComplete: () => banner.destroy() });
  }

  toast(text, duration = 3000) {
    if (this.toastQueue.some((t) => t.text === text)) return;
    this.toastQueue.push({ text, duration });
    if (!this.toastActive) this.nextToast();
  }

  nextToast() {
    const item = this.toastQueue.shift();
    if (!item) {
      this.toastActive = false;
      return;
    }
    this.toastActive = true;
    const maxW = 330;
    const t = new PixelText(this, 0, 0, item.text, { ink: true, maxWidth: maxW, align: 'center', origin: [0.5, 0] });
    const w = Math.min(maxW, t.textWidth) + 16;
    const h = t.textHeight + 10;
    const bg = new NineSlice(this, -Math.round(w / 2), -5, w, h, 'panels', 0);
    // messages drop in under the top bar: the bottom of the screen has the buttons
    const hiddenY = -h;
    // hurry a little when more are waiting, but leave time to read
    const stay = this.toastQueue.length > 1 ? Math.min(item.duration, Math.max(1800, item.text.length * 45)) : item.duration;
    const restY = this.decorPanel ? 33 : 32;
    const c = this.add.container(GAME_WIDTH / 2, hiddenY, [bg, t]).setDepth(this.decorPanel ? 29 : 40);
    this.tweens.add({ targets: c, y: restY, duration: 260, ease: 'Back.Out' });
    this.tweens.add({
      targets: c, y: hiddenY, delay: stay, duration: 240, ease: 'Quad.In',
      onComplete: () => { c.destroy(); this.nextToast(); },
    });
  }

  // ------------------------------------------------------------------ pause menu
  togglePause() {
    if (this.settings) return;
    if (this.paused) this.resumeGame();
    else this.pauseGame();
  }

  pauseGame() {
    if (this.paused) return;
    this.leaveDecor();
    this.closeHello();
    this.homeMenus?.close();
    if (this.journal) this.toggleJournal();
    if (this.popup && !this.popup.finish) this.closePopup(); // (a menu the pet is waiting for stays open)
    this.paused = true;
    this.scene.pause(SCENES.HOME);
    this.hideTooltip();
    const cx = GAME_WIDTH / 2;
    const layer = this.add.container(0, 0).setDepth(100);
    const dim = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.night, 0.55).setOrigin(0).setInteractive();
    const panel = new NineSlice(this, cx - 70, 62, 140, 138, 'panels', 0);
    const title = new PixelText(this, cx, 71, 'Paused', { ink: true, origin: [0.5, 0] });
    const resume = new PixelButton(this, cx, 98, 112, 20, 'Resume', () => this.resumeGame());
    const settings = new PixelButton(this, cx, 124, 112, 20, 'Settings', () => this.openSettings());
    const backup = new PixelButton(this, cx, 150, 112, 20, 'Back up save', async () => {
      gameState.save();
      const how = await backUpSave();
      if (backup.active) backup.setLabel(how === 'cancelled' ? 'Back up save' : 'Save file made!');
    });
    const quit = new PixelButton(this, cx, 176, 112, 20, 'Save & Quit', () => this.quitToMenu());
    const buttons = [resume, settings, backup, quit];
    layer.add([dim, panel, title, ...buttons]);
    this.pauseMenu = {
      list: new MenuList(this, buttons),
      buttons,
      destroy() { this.list?.destroy(); layer.destroy(); },
    };
  }

  /** Settings on top of the pause menu; its keys rest until the panel closes. */
  openSettings() {
    const menu = this.pauseMenu;
    if (!menu || this.settings) return;
    menu.list.destroy();
    menu.list = null;
    this.settings = new SettingsPanel(this, () => {
      this.settings = null;
      if (this.pauseMenu === menu) menu.list = new MenuList(this, menu.buttons);
    });
  }

  resumeGame() {
    if (!this.paused) return;
    this.paused = false;
    this.pauseMenu?.destroy();
    this.pauseMenu = null;
    this.scene.resume(SCENES.HOME);
  }

  quitToMenu() {
    if (this.leaving) return;
    this.leaving = true;
    this.pauseMenu?.destroy();
    this.pauseMenu = null;
    this.paused = false;
    this.scene.stop(SCENES.HOME); // HomeScene saves on shutdown
    this.scene.start(SCENES.MENU);
  }

  // ------------------------------------------------------------------ debug
  createDebugOverlay() {
    const text = new PixelText(this, 6, 30, '', { color: 0x9cf0ff }).setDepth(60);
    this.time.addEvent({
      delay: 250, loop: true, callback: () => {
        const home = this.scene.get(SCENES.HOME);
        if (gameState.eggOnly) {
          const st = gameState.eggStatus();
          text.setText([
            `fps ${Math.round(this.game.loop.actualFps)}  phase ${home.phase}`,
            `egg ${gameState.egg.type}  ${(st.progress * 100).toFixed(1)}%  crack ${st.crack}  warmth ${gameState.egg.warmth}s`,
            'H hatch now  T time',
          ].join('\n'));
          return;
        }
        const n = gameState.pet.needs;
        text.setText([
          `fps ${Math.round(this.game.loop.actualFps)}  phase ${home.phase}  x${gameState.timeScale}`,
          `ai ${home.behavior?.current ?? '-'}  anim ${home.pet?.anim.history.slice(-3).join(' ') ?? '-'}`,
          `${gameState.pet.creatureId}  ${gameState.pet.personality.primary}`,
          `H${n.hunger.toFixed(0)} J${n.happiness.toFixed(0)} E${n.energy.toFixed(0)} C${n.hygiene.toFixed(0)} L${n.health.toFixed(0)} A${n.affection.toFixed(0)}`,
          'T time  L lower  R refill  F speed  G grow',
        ].join('\n'));
      },
    });
  }
}
