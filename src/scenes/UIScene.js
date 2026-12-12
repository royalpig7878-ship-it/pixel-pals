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
import { personalityLabel } from '../systems/PersonalitySystem.js';
import { moodOf } from '../systems/NeedsSystem.js';

const MOOD_LABEL = { unwell: 'unwell', exhausted: 'exhausted', starving: 'starving', sad: 'sad', happy: 'happy', content: 'content' };

const STAGE_LABEL = { egg: 'Egg', baby: 'Baby', child: 'Child', teen: 'Teen', adult: 'Adult', elder: 'Elder' };

/** HUD overlay that runs on top of HomeScene. Reads GameState; never owns game data. */
const VOLUME_STEPS = [[0, 'Off'], [0.35, 'Low'], [0.7, 'Mid'], [1, 'High']];
const volumeLabel = (v) => VOLUME_STEPS.reduce((best, step) => (Math.abs(step[0] - v) < Math.abs(best[0] - v) ? step : best))[1];
const nextVolume = (v) => {
  const i = VOLUME_STEPS.findIndex(([, l]) => l === volumeLabel(v));
  return VOLUME_STEPS[(i + 1) % VOLUME_STEPS.length][0];
};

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
    this.navButtons = null;
    this.banner = null;
    this.toastQueue = [];
    this.toastActive = false;
    this.paused = false;

    this.createNamePanel();
    this.createTooltip();
    if (gameState.hasEgg) this.createIncubationHud();
    else {
      this.needsHud = new NeedsHud(this, GAME_WIDTH - 4, 4, Data.needs, (m, hud, tap) => this.showNeedTooltip(m, hud, tap));
      this.needsHud.update(gameState.pet.needs);
    }

    this.menuButton = new PixelButton(this, GAME_WIDTH - 15, GAME_HEIGHT - 15, 22, 20, null, () => this.togglePause(), {
      icon: frameIndex('icons', 'menu'),
    });

    if (!gameState.hasEgg) {
      this.createNavButtons();
      this.createCoinCounter();
    }
    this.showRoomBanner(Data.rooms[gameState.data.home.currentRoom].name);

    const ev = gameState.events;
    ev.on(EVENTS.NEEDS_CHANGED, (needs) => this.needsHud?.update(needs), this);
    ev.on(EVENTS.EGG_CHANGED, () => this.incubationHud?.update(gameState.eggStatus()), this);
    ev.on(EVENTS.TOAST, (text, ms) => this.toast(text, ms), this);
    ev.on(EVENTS.PAUSE_TOGGLE, () => this.togglePause(), this);
    ev.on(EVENTS.PET_SLEEP_CHANGED, () => this.refreshNamePanel(), this);
    ev.on(EVENTS.PET_CONDITION_CHANGED, (_, change) => {
      this.refreshNamePanel();
      const name = gameState.pet.name;
      if (change.event === 'sick') this.toast(`${name} is sick (${gameState.sickness.label.toLowerCase()}). Medicine is in the bathroom.`, 4200);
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
    // arcade: the pet is at the cabinet, pick a game (null = close)
    ev.on(EVENTS.GAMES_MENU, (req) => {
      this.closePopup();
      if (!req) return;
      this.homeMenus?.close();
      this.hideTooltip();
      this.popup = new GameMenu(this, (id) => {
        this.popup = null;
        req.resolve(id);
      });
    }, this);
    ev.on(EVENTS.COINS_CHANGED, (coins, delta) => this.updateCoins(coins, delta), this);
    ev.on(EVENTS.ACHIEVEMENT_UNLOCKED, (def) => this.toast(`Achievement: ${def.name}! +${def.reward} coins`, 3600), this);
    ev.on(EVENTS.DAILY_TASK_DONE, (def, info) => {
      if (def) this.toast(`Daily task done: ${def.text.replaceAll('{name}', gameState.pet.name)} +${def.reward} coins`, 3200);
      if (info?.allDone) this.toast(`All daily tasks done! Bonus +${info.bonus} coins`, 3400);
    }, this);
    ev.on(EVENTS.NEW_DAY, ({ bonus }) => this.toast(`A new day! Daily bonus +${bonus} coins. Today's tasks are in the journal (J).`, 4400), this);
    ev.on(EVENTS.WAND_MODE, (on) => on && this.toast('Move the feather (drag / arrow keys)! Space to stop.', 3600), this);
    ev.on(EVENTS.ROOM_CHANGED, (roomId) => {
      this.showRoomBanner(Data.rooms[roomId].name);
      this.homeMenus?.onRoomChanged(roomId);
    }, this);
    // (illness has its own toast with advice, see PET_CONDITION_CHANGED)
    ev.on(EVENTS.MEMORY_ADDED, (mem) => !['adopted', 'illness', 'achievement'].includes(mem.type) && this.toast(`${'♥'} ${mem.text}`, 3200), this);

    const keys = this.input.keyboard.addKeys('ESC,P,Q,M');
    keys.ESC.on('down', () => {
      if (this.popup) this.closePopup();
      else if (this.journal) this.toggleJournal();
      else if (this.foodMenu) this.foodMenu.finish(null);
      else if (this.homeMenus?.isOpen) this.homeMenus.close();
      else this.togglePause();
    });
    const free = () => !this.paused && !this.foodMenu && !this.journal && !this.popup;
    keys.Q.on('down', () => free() && this.homeMenus?.toggle('actions'));
    keys.M.on('down', () => free() && this.homeMenus?.toggle('rooms'));
    this.input.keyboard.addKey('J').on('down', () => !this.paused && !this.foodMenu && !this.popup && this.homeMenus && this.toggleJournal());
    this.input.keyboard.addKey('B').on('down', () => !this.paused && !this.foodMenu && !this.journal && this.homeMenus && this.toggleBag());
    this.input.keyboard.addKey('C').on('down', () => !this.paused && !this.foodMenu && !this.journal && this.homeMenus && this.toggleShop());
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
      this.pauseMenu?.destroy();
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
    const y = GAME_HEIGHT - 15;
    const nav = [
      ['home', 15, 'Rooms (M, 1-5)', () => this.homeMenus.toggle('rooms')],
      ['paw', 40, 'Activities (Q)', () => this.homeMenus.toggle('actions')],
      ['book', 65, 'Pet journal (J)', () => this.toggleJournal()],
      ['bag', 90, 'Bag (B)', () => this.toggleBag()],
      ['shop', 115, 'Shop (C)', () => this.toggleShop()],
    ];
    this.navButtons = nav.map(([icon, x, tip, fn]) => {
      const b = new PixelButton(this, x, y, 22, 20, null, fn, { icon: frameIndex('icons', icon) });
      b.hit.on('pointerover', () => !this.homeMenus.isOpen && this.showTooltip(tip, 4, y - 26, { align: 'left' }));
      b.hit.on('pointerout', () => this.hideTooltip());
      b.hit.on('pointerdown', () => this.hideTooltip());
      return b;
    });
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
    if (!this.coinPanel) return;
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

  toggleShop() {
    if (this.popup instanceof ShopMenu) return this.closePopup();
    this.closePopup();
    if (!gameState.pet) return;
    this.homeMenus?.close();
    this.hideTooltip();
    if (this.journal) this.toggleJournal();
    this.popup = new ShopMenu(this);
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
    if (gameState.hasEgg) {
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
    if (gameState.hasEgg) {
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
    const maxW = 300;
    const t = new PixelText(this, 0, 0, item.text, { ink: true, maxWidth: maxW, align: 'center', origin: [0.5, 0] });
    const w = Math.min(maxW, t.textWidth) + 16;
    const h = t.textHeight + 10;
    const bg = new NineSlice(this, -Math.round(w / 2), -5, w, h, 'panels', 0);
    const c = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT + 4, [bg, t]).setDepth(40);
    const restY = GAME_HEIGHT - h - 4;
    this.tweens.add({ targets: c, y: restY, duration: 260, ease: 'Back.Out' });
    this.tweens.add({
      targets: c, y: GAME_HEIGHT + 4, delay: item.duration, duration: 240, ease: 'Quad.In',
      onComplete: () => { c.destroy(); this.nextToast(); },
    });
  }

  // ------------------------------------------------------------------ pause menu
  togglePause() {
    if (this.paused) this.resumeGame();
    else this.pauseGame();
  }

  pauseGame() {
    if (this.paused) return;
    this.homeMenus?.close();
    if (this.journal) this.toggleJournal();
    if (this.popup && !(this.popup instanceof GameMenu)) this.closePopup();
    this.paused = true;
    this.scene.pause(SCENES.HOME);
    this.hideTooltip();
    const cx = GAME_WIDTH / 2;
    const layer = this.add.container(0, 0).setDepth(100);
    const dim = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.night, 0.55).setOrigin(0).setInteractive();
    const panel = new NineSlice(this, cx - 70, 46, 140, 178, 'panels', 0);
    const title = new PixelText(this, cx, 56, 'Paused', { ink: true, origin: [0.5, 0] });
    const resume = new PixelButton(this, cx, 84, 112, 20, 'Resume', () => this.resumeGame());
    // sound settings: each press steps Off -> Low -> Mid -> High
    const volumeButton = (y, label, key) => {
      const text = () => `${label}: ${volumeLabel(gameState.settings[key])}`;
      const b = new PixelButton(this, cx, y, 112, 20, text(), () => {
        gameState.setSetting(key, nextVolume(gameState.settings[key]));
        b.setLabel(text());
      });
      return b;
    };
    const sound = volumeButton(110, 'Sound', 'sfxVolume');
    const tunes = volumeButton(136, 'Music', 'musicVolume');
    const full = new PixelButton(this, cx, 162, 112, 20, 'Fullscreen', () => {
      if (this.scale.isFullscreen) this.scale.stopFullscreen();
      else this.scale.startFullscreen();
    });
    const quit = new PixelButton(this, cx, 188, 112, 20, 'Save & Quit', () => this.quitToMenu());
    layer.add([dim, panel, title, resume, sound, tunes, full, quit]);
    const menu = new MenuList(this, [resume, sound, tunes, full, quit]);
    this.pauseMenu = { destroy: () => { menu.destroy(); layer.destroy(); } };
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
        if (gameState.hasEgg) {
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
