import Phaser from 'phaser';
import { SCENES, EVENTS, COLORS } from '../config/constants.js';
import { view, onViewChange } from '../config/view.js';
import { DEBUG } from '../config/debug.js';
import { Data, frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { formatAge, formatDuration } from '../systems/TimeSystem.js';
import { NineSlice } from '../ui/NineSlice.js';
import { PixelText } from '../ui/PixelText.js';
import { PixelButton, MenuList } from '../ui/PixelButton.js';
import { NeedsHud } from '../ui/NeedsHud.js';
import { IncubationHud } from '../ui/IncubationHud.js';
import { HomeControls } from '../ui/HomeControls.js';
import { HomeMenus } from '../ui/HomeMenus.js';
import { FoodMenu } from '../ui/FoodMenu.js';
import { Journal } from '../ui/Journal.js';
import { ShopMenu } from '../ui/ShopMenu.js';
import { BagMenu } from '../ui/BagMenu.js';
import { GameMenu } from '../ui/GameMenu.js';
import { GardenMenu, CookMenu, TrainMenu, PickMenu, BakeMenu, RareMenu } from '../ui/ActivityMenus.js';
import { ContestMenu, FestivalMenu, AwayPanel } from '../ui/EventMenus.js';
import { WardrobeMenu } from '../ui/WardrobeMenu.js';
import { backUpSave } from '../ui/saveFile.js';
import { SettingsPanel } from '../ui/SettingsPanel.js';
import { TOUCH } from '../config/device.js';
import { DecorPanel } from '../ui/DecorPanel.js';
import { personalityLabel } from '../systems/PersonalitySystem.js';
import { moodOf } from '../systems/NeedsSystem.js';
import { findAction } from '../systems/LayoutSystem.js';

const deathDays = () => gameState.content.needs.sickness.death.afterHours / 24;

/** What the player reads when a pet died (here, or while they were away). */
export function deathMessage(grave, { away = false } = {}) {
  const next = gameState.pet;
  const after = next ? `${next.name} is still here, and needs you.` : gameState.egg ? 'The egg in the nest is waiting for you.' : 'Choose a new egg: your home is ready for it.';
  return `${away ? 'While you were away, ' : ''}${grave.name} died.\n${grave.name} was sick for ${deathDays()} days without medicine or care.\n\nA little stone in the garden remembers ${grave.name}.\n${after}`;
}

const MOOD_LABEL = { unwell: 'unwell', exhausted: 'exhausted', starving: 'starving', sad: 'sad', happy: 'happy', content: 'content' };

const STAGE_LABEL = { egg: 'Egg', baby: 'Baby', child: 'Child', teen: 'Teen', adult: 'Adult', elder: 'Elder' };

/** HUD overlay that runs on top of HomeScene. Reads GameState; never owns game data. */
const NAV_W = TOUCH ? 28 : 22, NAV_H = TOUCH ? 26 : 20;
const navY = () => view.h - 5 - NAV_H / 2;

/** What to do with the thing in the hand: with a finger, and with mouse or keys. */
const HAND_TIPS = {
  wand: ['Drag your finger to wave the feather!', 'Move the feather with the mouse or arrow keys! Space to stop.'],
  throw: ['Swipe to throw it!\nOr tap where it should land.', 'Drag and let go to throw it, or click where it should land. Keys: arrows to aim, Space to throw.'],
  mop: ['Rub over the paw prints with the mop!', 'Rub over the paw prints with the mop! (Mouse or arrow keys, Space to stop)'],
  shine: ['No mud anywhere! Mop the floor to a shine?', 'No mud anywhere! Mop the floor to a shine? (Mouse or arrow keys, Space to stop)'],
};

export class UIScene extends Phaser.Scene {
  constructor() {
    super(SCENES.UI);
  }

  create() {
    this.leaving = false;
    const keep = this.keep; // what was open when the phone was turned
    this.keep = null;
    this.drawnFor = `${view.w}x${view.h}`;
    // Scene instances are reused by Phaser: clear references left by a previous run.
    this.homeMenus = null;
    this.foodMenu = null;
    this.journal = null;
    this.popup = null; // shop / bag / game picker
    this.decorPanel = null; // controls while decorating
    this.navButtons = null;
    this.wandButton = null;
    this.handTip = null;
    this.handMode = null;
    this.toastNow = null;
    this.helloButton = null;
    this.settings = null;
    this.roomPanel = this.roomText = null;
    this.coinPanel = this.coinText = this.coinIcon = null;
    this.needsHud = this.incubationHud = null;
    this.controls = null; // the panel under the room (upright)
    this.request = null; // the menu the pet is waiting for: [event, req]
    this.banner = null;
    this.toastQueue = [];
    this.toastActive = false;
    this.paused = false;
    this.notice = null; // a message that waits for OK (a pet died)
    this.warned = null; // { level, at }: the last warning about a serious illness

    if (view.tall) this.createControls();
    this.createNamePanel();
    this.createTooltip();
    if (gameState.eggOnly) this.createIncubationHud();
    else {
      this.needsHud = new NeedsHud(this, view.w - 4, 4, Data.needs, (m, hud, tap) => this.showNeedTooltip(m, hud, tap), this.controls && this.underRoom());
      this.needsHud.update(gameState.pet.needs);
    }

    this.menuButton = this.controls ? null : new PixelButton(this, view.w - 4 - NAV_W / 2, navY(), NAV_W, NAV_H, null, () => this.togglePause(), {
      icon: frameIndex('icons', 'menu'),
    });

    if (!gameState.eggOnly) {
      this.createNavButtons();
      this.createCoinCounter();
      this.createRoomPanel();
    }
    if (gameState.eggOnly) this.showRoomBanner(Data.rooms[gameState.data.home.currentRoom].name);

    const ev = gameState.events;
    ev.on(EVENTS.NEEDS_CHANGED, (needs) => {
      this.needsHud?.update(needs);
      this.refreshDay();
    }, this);
    ev.on(EVENTS.EGG_CHANGED, () => this.incubationHud?.update(gameState.eggStatus()), this);
    ev.on(EVENTS.TOAST, (text, ms) => this.toast(text, ms), this);
    ev.on(EVENTS.PAUSE_TOGGLE, () => this.togglePause(), this);
    ev.on(EVENTS.PET_SLEEP_CHANGED, () => {
      this.refreshNamePanel();
      this.refreshDay();
    }, this);
    ev.on(EVENTS.PET_CONDITION_CHANGED, (_, change) => {
      this.refreshNamePanel();
      const name = gameState.pet.name;
      if (change.event === 'sick') {
        this.toast(`${name} is sick (${gameState.sickness.label.toLowerCase()}). Medicine is in the ${(gameState.whereIs('medicine') ?? 'bag').toLowerCase()}.`, 4200);
        this.toast(gameState.settings.petDeath === false
          ? `Medicine or good care makes ${name} better.`
          : `If ${name} stays sick for ${deathDays()} days, ${name} will die. Medicine or good care makes ${name} better.`, 5200);
      }
      this.refreshDay();
    }, this);
    ev.on(EVENTS.PET_DIED, (grave) => this.onPetDied(grave), this);
    ev.on(EVENTS.OPEN_JOURNAL, (tab) => {
      if (this.paused || this.settings || this.decorPanel) return;
      if (!this.journal) this.toggleJournal();
      this.journal?.show(tab);
    }, this);
    // feeding: the pet is at the bowl, open the food picker (null = close it)
    ev.on(EVENTS.FOOD_MENU, (req) => {
      this.request = req && [EVENTS.FOOD_MENU, req];
      this.foodMenu?.finish(null);
      this.foodMenu = null;
      if (!req) return;
      this.homeMenus?.close();
      this.hideTooltip();
      this.foodMenu = new FoodMenu(this, (id) => {
        this.foodMenu = null;
        this.request = null;
        req.resolve(id);
      });
    }, this);
    // the pet is at the arcade, the vegetable bed, the stove...: pick something (null = close)
    const menus = {
      [EVENTS.GAMES_MENU]: GameMenu, [EVENTS.GARDEN_MENU]: GardenMenu, [EVENTS.COOK_MENU]: CookMenu,
      [EVENTS.TRAIN_MENU]: TrainMenu, [EVENTS.WARDROBE_MENU]: WardrobeMenu,
      [EVENTS.PICK_MENU]: PickMenu, [EVENTS.BAKE_MENU]: BakeMenu, [EVENTS.RARE_MENU]: RareMenu,
      [EVENTS.CONTEST_MENU]: ContestMenu, [EVENTS.FESTIVAL_MENU]: FestivalMenu, [EVENTS.AWAY_REPORT]: AwayPanel,
    };
    for (const [event, Menu] of Object.entries(menus)) {
      ev.on(event, (req) => {
        this.closePopup();
        this.request = req && [event, req];
        if (!req) return;
        this.homeMenus?.close();
        this.hideTooltip();
        if (this.journal) this.toggleJournal();
        this.popup = new Menu(this, (choice) => {
          this.popup = null;
          this.request = null;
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
      this.refreshDay();
      if (def) this.toast(`Daily task done: ${def.text.replaceAll('{name}', gameState.pet.name)} +${def.reward} coins`, 3200);
      if (info?.allDone) this.toast(`All daily tasks done! Bonus +${info.bonus} coins`, 3400);
    }, this);
    ev.on(EVENTS.NEW_DAY, ({ bonus }) => this.toast(`A new day! Daily bonus +${bonus} coins. Today's quests are in the journal${TOUCH ? '' : ' (J)'}.`, 4400), this);
    ev.on(EVENTS.QUEST_READY, ({ title }) => {
      this.toast(`Quest complete: ${title}! Claim the reward in the journal${TOUCH ? '' : ' (J)'}.`, 4200);
      this.refreshQuests();
      this.refreshDay();
    }, this);
    ev.on(EVENTS.PET_CHANGED, () => this.refreshQuests(), this); // (each pet has its own quests)
    ev.on(EVENTS.QUEST_CLAIMED, ({ text }) => {
      this.toast(`Quest reward: ${text}!`, 3600);
      this.refreshQuests();
      this.refreshDay();
    }, this);
    ev.on(EVENTS.WAND_MODE, (on) => this.setWandMode(on), this);
    // hide and seek (ADR-50): where to look, and how many guesses are left
    ev.on(EVENTS.HIDE_SEEK, ({ state, guesses, wrong }) => {
      if (state !== 'seeking') return;
      const name = gameState.pet.name;
      const left = `${guesses} guess${guesses === 1 ? '' : 'es'} left`;
      this.toast(wrong ? `Not behind the ${wrong.toLowerCase()}. ${left}.` : `Where is ${name} hiding? ${TOUCH ? 'Tap' : 'Click'} what ${name} might be behind (${left}).`, 3600);
    }, this);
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
      else if (this.handMode && !this.paused) gameState.events.emit(EVENTS.WAND_STOP);
      else this.togglePause();
    });
    const free = () => !this.paused && !this.foodMenu && !this.journal && !this.popup && !this.decorPanel && !this.handMode;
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
    // a serious illness is said again and again: a pet that stays ill too long dies (ADR-43)
    this.time.addEvent({ delay: 60_000, loop: true, callback: () => this.warnIllness() });
    this.time.delayedCall(1800, () => this.warnIllness());
    if (DEBUG) this.createDebugOverlay();

    // the phone was turned: draw everything again in its new place, with the same things open
    const turned = () => {
      if (this.leaving) return;
      if (this.drawnFor !== `${view.w}x${view.h}`) this.turnScreen();
      else this.layoutCoins(); // (they may have changed during a mini-game while the phone was the other way)
    };
    const off = onViewChange(() => this.sys.isActive() && turned());
    this.events.on(Phaser.Scenes.Events.RESUME, turned);
    if (keep) this.reopen(keep);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      off();
      this.events.off(Phaser.Scenes.Events.RESUME, turned);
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

  // ------------------------------------------------------------------ turning the phone (ADR-41)
  turnScreen() {
    const { journal, popup, request } = this;
    this.keep = {
      journal: journal?.bookmark ?? null,
      shop: popup instanceof ShopMenu ? [popup.section, popup.tab, popup.index] : null,
      bag: popup instanceof BagMenu ? [popup.tab, popup.index] : null,
      request,
      decor: this.decorPanel?.decor ?? null,
      wand: this.handMode,
      paused: this.paused,
      settings: !!this.settings,
      toasts: this.toastQueue,
      notice: this.notice?.text ?? null,
    };
    // the pet keeps waiting for an answer: the menu only moves
    if (request && popup) popup.onDone = null;
    this.scene.restart();
  }

  reopen({ journal, shop, bag, request, decor, wand, paused, settings, toasts, notice }) {
    if (notice) return this.showNotice(notice, () => gameState.events.emit(EVENTS.DEATH_SEEN));
    if (decor) this.setDecorMode(decor);
    if (wand) this.setWandMode(wand, true);
    if (request) gameState.events.emit(...request);
    if (shop) {
      this.toggleShop(shop[0]);
      this.popup.showTab(shop[1]);
      this.popup.select(shop[2]);
    } else if (bag) {
      this.toggleBag();
      this.popup.showTab(bag[0]);
      this.popup.select(Math.min(bag[1], Math.max(0, this.popup.list.length - 1)));
    }
    if (journal) {
      this.toggleJournal();
      this.journal.turnTo(journal);
    }
    if (paused) this.pauseGame();
    if (settings) this.openSettings();
    for (const { text, duration } of toasts) this.toast(text, duration);
  }

  /** The panel under the room: what the small buttons do sideways, in reach of the thumb. */
  createControls() {
    const menu = ['menu', 'Menu', () => this.togglePause()];
    if (gameState.eggOnly) {
      this.controls = new HomeControls(this, [menu]);
      const { rowsY, rowH, gap } = this.controls.place;
      const [b] = this.controls.buttons;
      b.setPosition(Math.round((view.w - b.bg.panelWidth) / 2), rowsY + rowH + gap);
      const w = view.w - 8;
      this.warmButton = new PixelButton(this, view.w / 2, rowsY + rowH / 2, w, rowH, 'Warm the egg', () => gameState.events.emit(EVENTS.EGG_TAP), { icon: frameIndex('icons', 'egg'), stack: true });
      return;
    }
    this.controls = new HomeControls(this, [
      ['hunger', 'Feed', () => this.feed()],
      ['paw', 'Play', () => this.homeMenus.toggle('actions')],
      ['home', 'Rooms', () => this.homeMenus.toggle('rooms')],
      ['bag', 'Bag', () => this.toggleBag()],
      ['shop', 'Shop', () => this.toggleShop()],
      ['book', 'Journal', () => this.toggleJournal()],
      ['brush', 'Decorate', () => this.openDecor()],
      menu,
    ], { onDay: () => { this.toggleJournal(); this.journal?.show('quests'); } });
    this.journalButton = this.controls.buttons[5];
  }

  /** The strip of the lower panel where the needs (or the egg's progress) go. */
  underRoom() {
    const t = this.controls.place;
    return { x: 4, y: t.needsY, w: view.w - 8, h: t.needsH };
  }

  /** The Feed button: the pet walks to its bowl, wherever that is. */
  feed() {
    const bowl = findAction(gameState.rooms, Data.furniture, 'eat', gameState.data.home.currentRoom);
    if (!bowl) return this.toast('There is no food bowl in the house! Look in your storage (Decorate).', 3000);
    gameState.events.emit(EVENTS.DO_ACTIVITY, { room: bowl.room, furniture: bowl.uid, action: 'eat' });
  }

  refreshDay() {
    const pet = gameState.pet;
    if (!this.controls || !pet) return;
    const ill = gameState.illness();
    const line = ill?.safe && ill.level !== 'sick' ? `${pet.name} is very ill and needs medicine.` : ill?.level === 'critical' || ill?.level === 'serious'
      ? `${pet.name} is ${ill.level === 'critical' ? 'critically' : 'very'} ill: ${formatDuration(ill.left * 3_600_000)} left!`
      : pet.sleeping ? `${pet.name} is fast asleep.` : gameState.isSick ? `${pet.name} is sick (${gameState.sickness.label.toLowerCase()}).` : `${pet.name} feels ${MOOD_LABEL[moodOf(pet.needs)] ?? 'fine'}.`;
    this.controls.refreshDay(line);
  }

  // ------------------------------------------------------------------ illness and death (ADR-43)
  /** Very ill: say so when it gets worse, and every few minutes in the last day. */
  warnIllness() {
    const pet = gameState.pet;
    const ill = pet && gameState.illness();
    if (!ill || ill.level === 'sick' || ill.level === 'dead') return void (this.warned = null);
    const now = Date.now();
    const every = gameState.content.needs.sickness.death.remindMinutes * 60_000;
    if (this.warned?.level === ill.level && (ill.level !== 'critical' || now - this.warned.at < every)) return;
    this.warned = { level: ill.level, at: now };
    const where = (gameState.whereIs('medicine') ?? 'bag').toLowerCase();
    this.toast(ill.safe
      ? `${pet.name} is very ill and needs you. Medicine is in the ${where}.`
      : `${pet.name} is ${ill.level === 'critical' ? 'critically' : 'very'} ill and could die in ${formatDuration(ill.left * 3_600_000)}! Medicine is in the ${where}.`, 6000);
    this.refreshDay();
    this.refreshNamePanel();
  }

  /** The pet died: everything closes, and a message waits for OK. */
  onPetDied(grave) {
    gameState.takeDeath();
    this.leaveDecor();
    this.closeHello();
    this.homeMenus?.close();
    if (this.journal) this.toggleJournal();
    this.closePopup();
    this.setWandMode(false, true);
    this.toastQueue.length = 0;
    this.time.delayedCall(2800, () => this.showNotice(deathMessage(grave), () => gameState.events.emit(EVENTS.DEATH_SEEN)));
  }

  /** A message with only OK, over everything. */
  showNotice(text, onOk) {
    this.notice?.destroy();
    const { tall } = view;
    const W = Math.min(view.w - 24, tall ? 236 : 260);
    const layer = this.add.container(0, 0).setDepth(120);
    const dim = this.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0.65).setOrigin(0).setInteractive();
    const body = new PixelText(this, view.w / 2, 0, text, { ink: true, origin: [0.5, 0], align: 'center', maxWidth: W - 20 });
    const bh = tall ? 28 : 20;
    const H = body.textHeight + bh + 34;
    const y0 = Math.round((view.h - H) / 2);
    body.y = y0 + 12;
    const panel = new NineSlice(this, (view.w - W) / 2, y0, W, H, 'panels', 0);
    const ok = new PixelButton(this, view.w / 2, y0 + H - 10 - bh / 2, tall ? 100 : 72, bh, 'OK', () => {
      this.notice?.destroy();
      onOk?.();
    });
    layer.add([dim, panel, body, ok]);
    const list = new MenuList(this, [ok]);
    this.notice = { text, destroy: () => { this.notice = null; list.destroy(); layer.destroy(); } };
  }

  // ------------------------------------------------------------------ room navigation & activities
  createNavButtons() {
    this.homeMenus = new HomeMenus(this);
    if (this.controls) {
      this.refreshQuests();
      return this.refreshDay();
    }
    const nav = [
      ['home', 'Rooms (M, 1-6)', () => this.homeMenus.toggle('rooms')],
      ['paw', 'Activities (Q)', () => this.homeMenus.toggle('actions')],
      ['book', 'Pet journal (J)', () => this.toggleJournal()],
      ['bag', 'Bag (B)', () => this.toggleBag()],
      ['shop', 'Shop (C)', () => this.toggleShop()],
      ['brush', 'Decorate (V)', () => this.openDecor()],
    ];
    this.navButtons = nav.map(([icon, tip, fn], i) => {
      const b = new PixelButton(this, 4 + NAV_W / 2 + i * (NAV_W + 3), navY(), NAV_W, NAV_H, null, fn, { icon: frameIndex('icons', icon) });
      b.hit.on('pointerover', () => !TOUCH && !this.homeMenus.isOpen && this.showTooltip(tip, 4, view.h - 41, { align: 'left' }));
      b.hit.on('pointerout', () => this.hideTooltip());
      b.hit.on('pointerdown', () => this.hideTooltip());
      return b;
    });
    this.journalButton = this.navButtons[2];
    this.refreshQuests();
  }

  /** The dot on the journal button: a quest reward is waiting (ADR-49). */
  refreshQuests() {
    this.journalButton?.setBadge(!!gameState.pet && gameState.quests.ready > 0);
  }

  /** Which room we are in, bottom right next to the menu. Tapping it opens the room list. */
  createRoomPanel() {
    this.roomPanel = new NineSlice(this, 0, view.h - 23, 60, 16, 'panels', 1);
    this.roomText = new PixelText(this, 0, this.controls ? 32 : view.h - 19, '', { color: COLORS.cream });
    this.roomPanel.setInteractive({ hitArea: new Phaser.Geom.Rectangle(0, -4, 60, 24), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true });
    this.roomPanel.on('pointerup', () => this.homeMenus?.toggle('rooms'));
    this.refreshRoomPanel();
  }

  refreshRoomPanel(roomId = gameState.data.home.currentRoom, arrived = false) {
    if (!this.roomPanel) return;
    this.roomText.setText(Data.rooms[roomId].name);
    const w = this.roomText.textWidth + 14;
    const x = this.controls ? view.w - 4 - w : view.w - 7 - NAV_W - w;
    if (this.controls) this.roomPanel.y = this.roomText.y - 4; // (top right, under the coins)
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
    const w = this.coinText.textWidth + 22;
    const x = this.controls ? view.w - 4 - w : this.namePanel.x + this.namePanel.width + 3;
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
    this.controls?.setVisible(!decor);
    this.hideTooltip();
    this.banner?.destroy();
    this.decorPanel?.destroy();
    this.decorPanel = decor ? new DecorPanel(this, decor, { onDone: () => this.leaveDecor(), onShop: () => this.toggleShop('home') }) : null;
  }

  /** Something is in the player's hand: one button to put it away takes the place of the others, which would be in the way. */
  setWandMode(mode, quiet = false) {
    const on = !!mode;
    this.handMode = mode || null;
    if (on) this.homeMenus?.close();
    for (const o of [this.roomPanel, this.roomText, ...(this.navButtons ?? [])]) o?.setVisible(!on && !this.decorPanel);
    this.controls?.setVisible(!on && !this.decorPanel, { solid: !on });
    this.hideTooltip();
    this.wandButton?.destroy();
    this.handTip?.destroy();
    this.wandButton = this.handTip = null;
    if (!on) return;
    const stop = () => gameState.events.emit(EVENTS.WAND_STOP);
    const at = this.controls?.place;
    this.wandButton = at
      ? new PixelButton(this, view.w / 2, view.h - 8 - Math.min(48, at.rowH) / 2, 140, Math.min(48, at.rowH), 'Put away', stop)
      : new PixelButton(this, 4 + 42, navY(), 84, NAV_H, 'Put away', stop);
    const tip = HAND_TIPS[mode][TOUCH ? 0 : 1];
    // upright there is room to leave it standing over the button; sideways it comes before other messages
    if (at) this.handTip = new PixelText(this, view.w / 2, view.h - 8 - Math.min(48, at.rowH) - 48, tip, { color: COLORS.cream, origin: [0.5, 0], maxWidth: view.w - 40, align: 'center' });
    else if (!quiet) this.toast(tip, 3600, { first: true });
  }

  /** One of the other pets was tapped: for a moment a button over it lets the player be with it. */
  offerSwitch({ pet, x, y }) {
    this.closeHello();
    this.hideTooltip();
    const label = `Play with ${pet.name}`;
    const w = label.length * 6 + 18;
    const bx = Phaser.Math.Clamp(x, w / 2 + 4, view.w - w / 2 - 4);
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
      this.resizeNamePanel();
      return;
    }
    if (!pet) return;
    this.nameText.setText(pet.name);
    const age = formatAge(Date.now() - pet.bornAt);
    const level = gameState.illness()?.level;
    const status = pet.sleeping ? ' zZ' : level === 'serious' || level === 'critical' ? ' (very ill)' : gameState.isSick ? ' (sick)' : '';
    this.ageText.setText(`${'•'} ${STAGE_LABEL[pet.stage]} ${age}${status}`);
    this.ageText.x = this.nameText.x + this.nameText.textWidth + 5;
    this.resizeNamePanel();
    this.layoutCoins();
  }

  resizeNamePanel() {
    const w = this.ageText.x + this.ageText.textWidth - 4 + 8;
    this.namePanel.resize(w, 20);
    this.namePanel.input.hitArea.width = w;
  }

  // ------------------------------------------------------------------ tooltips
  createTooltip() {
    this.tooltip = this.add.container(0, 0).setDepth(50).setVisible(false);
    this.tooltipBg = new NineSlice(this, 0, 0, 60, 16, 'panels', 0);
    this.tooltipText = new PixelText(this, 5, 4, '', { ink: true, maxWidth: view.w - 20 });
    this.tooltip.add([this.tooltipBg, this.tooltipText]);
  }

  showTooltip(text, x, y, { align = 'center', autoHide = false } = {}) {
    this.tooltipText.setText(text);
    const w = this.tooltipText.textWidth + 10;
    const h = this.tooltipText.textHeight + 8;
    this.tooltipBg.resize(w, h);
    let tx = align === 'center' ? Math.round(x - w / 2) : Math.round(x);
    tx = Phaser.Math.Clamp(tx, 2, view.w - w - 2);
    this.tooltip.setPosition(tx, Math.round(Math.min(y, view.h - h - 2))).setVisible(true);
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
    this.incubationHud = new IncubationHud(this, view.w - 4, 4, this.controls && this.underRoom());
    const show = (tap) => {
      const s = gameState.eggStatus();
      const text = s.ready ? 'Ready! Tap the egg to hatch it.' : 'Incubating. Tap the egg to warm it.';
      this.showTooltip(text, this.incubationHud.x + this.incubationHud.panel.panelWidth / 2, this.incubationHud.y + this.incubationHud.panel.panelHeight + 4, { autoHide: tap });
    };
    this.incubationHud.zone.on('pointerover', () => show(false));
    this.incubationHud.zone.on('pointerdown', () => show(true));
    this.incubationHud.zone.on('pointerout', () => this.hideTooltip());
    this.incubationHud.update(gameState.eggStatus());
    this.time.addEvent({ delay: 250, loop: true, callback: () => {
      const status = gameState.eggStatus();
      this.incubationHud.update(status);
      if (status && this.controls) this.warmButton.setLabel(status.ready ? 'Hatch it!' : 'Warm the egg');
    } });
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
    const t = new PixelText(this, view.w / 2, 34, name, { origin: [0.5, 0], color: COLORS.cream });
    const w = t.textWidth + 20;
    const bg = new NineSlice(this, view.w / 2 - w / 2, 29, w, 18, 'panels', 1);
    this.banner?.destroy();
    const banner = (this.banner = this.add.container(0, -8, [bg, t]).setAlpha(0));
    this.tweens.add({ targets: banner, alpha: 1, y: 0, duration: 300, ease: 'Back.Out' });
    this.tweens.add({ targets: banner, alpha: 0, y: -6, delay: 2200, duration: 400, onComplete: () => banner.destroy() });
  }

  /** first: it is about what the player does right now, so it does not wait for the others. */
  toast(text, duration = 3000, { first = false } = {}) {
    if (this.toastQueue.some((t) => t.text === text)) return;
    if (first) {
      this.toastQueue.unshift({ text, duration });
      this.toastNow?.();
    } else {
      this.toastQueue.push({ text, duration });
    }
    if (!this.toastActive) this.nextToast();
  }

  nextToast() {
    const item = this.toastQueue.shift();
    if (!item) {
      this.toastActive = false;
      return;
    }
    this.toastActive = true;
    const maxW = Math.min(330, view.w - 24);
    const t = new PixelText(this, 0, 0, item.text, { ink: true, maxWidth: maxW, align: 'center', origin: [0.5, 0] });
    const w = Math.min(maxW, t.textWidth) + 16;
    const h = t.textHeight + 10;
    const bg = new NineSlice(this, -Math.round(w / 2), -5, w, h, 'panels', 0);
    // messages drop in under the top bar: the bottom of the screen has the buttons
    const hiddenY = -h;
    // hurry a little when more are waiting, but leave time to read
    const stay = this.toastQueue.length > 1 ? Math.min(item.duration, Math.max(1800, item.text.length * 45)) : item.duration;
    const restY = this.controls ? this.controls.place.roomY + (this.decorPanel ? 8 : this.controls.place.roomY ? 30 : 52) : this.decorPanel ? 33 : 32;
    const c = this.add.container(view.w / 2, hiddenY, [bg, t]).setDepth(this.decorPanel ? 29 : 40);
    this.tweens.add({ targets: c, y: restY, duration: 260, ease: 'Back.Out' });
    const away = (delay) => this.tweens.add({
      targets: c, y: hiddenY, delay, duration: 240, ease: 'Quad.In',
      onComplete: () => { c.destroy(); this.toastNow = null; this.nextToast(); },
    });
    away(stay);
    this.toastNow = () => { // make way for a more urgent one
      this.toastNow = null;
      this.tweens.killTweensOf(c);
      away(0);
    };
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
    // upright: bigger buttons, low enough for a thumb
    const { tall } = view;
    const [W, H, bw, bh, step] = tall ? [180, 176, 150, 28, 35] : [140, 138, 112, 20, 26];
    const cx = view.w / 2, y0 = Math.round((view.h - H) / 2) - 4, row = (i) => y0 + (tall ? 42 : 36) + i * step;
    const layer = this.add.container(0, 0).setDepth(100);
    const dim = this.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0.55).setOrigin(0).setInteractive();
    const panel = new NineSlice(this, cx - W / 2, y0, W, H, 'panels', 0);
    const title = new PixelText(this, cx, y0 + 9, 'Paused', { ink: true, origin: [0.5, 0] });
    const resume = new PixelButton(this, cx, row(0), bw, bh, 'Resume', () => this.resumeGame());
    const settings = new PixelButton(this, cx, row(1), bw, bh, 'Settings', () => this.openSettings());
    const backup = new PixelButton(this, cx, row(2), bw, bh, 'Back up save', async () => {
      gameState.save();
      const how = await backUpSave();
      if (backup.active) backup.setLabel(how === 'cancelled' ? 'Back up save' : 'Save file made!');
    });
    const quit = new PixelButton(this, cx, row(3), bw, bh, 'Save & Quit', () => this.quitToMenu());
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
          'T time  Y weather  L lower  R refill  F speed  G grow',
        ].join('\n'));
      },
    });
  }
}
