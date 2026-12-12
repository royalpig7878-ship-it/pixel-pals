// Global constants. Gameplay *content* lives in src/data; this file is for engine-level values.
export const GAME_WIDTH = 480;
export const GAME_HEIGHT = 270;
export const GAME_VERSION = '0.6.0';

export const SAVE_KEY = 'pixelpals.save';
export const SAVE_VERSION = 5; // bump together with a new entry in GameState MIGRATIONS
export const AUTOSAVE_INTERVAL_MS = 20_000;
export const NEEDS_TICK_MS = 1_000;

export const FONT = 'pixel';
export const FONT_INK = 'pixel_ink';

// Render layers. World objects that stand on the floor are y-sorted inside WORLD.
export const DEPTH = Object.freeze({
  WALL: 0,
  WALL_DECOR: 10,
  FLOOR_DECAL: 20,
  WORLD: 100, // + y position
  SHADING: 1000,
  LIGHT_BEAM: 1010,
  LIGHTING: 1100,
  GLOW: 1110,
  EMOTE: 1200,
  FX: 1210,
});

export const COLORS = Object.freeze({
  ink: 0x2b1d2e,
  night: 0x1a1423,
  white: 0xfffaf2,
  cream: 0xfff1dc,
  muted: 0xc9b6cf,
  peach: 0xffb38a,
  rose: 0xff8fa3,
  gold: 0xffd23f,
  danger: 0xef4f64,
});

export const SCENES = Object.freeze({
  BOOT: 'Boot',
  PRELOAD: 'Preload',
  MENU: 'MainMenu',
  EGG_SELECT: 'EggSelect',
  HOME: 'Home',
  UI: 'UI',
  HATCH: 'Hatch',
  NAMING: 'Naming',
  MINIGAME: 'MiniGame',
});

export const EVENTS = Object.freeze({
  NEEDS_CHANGED: 'needs:changed',
  PET_CHANGED: 'pet:changed',
  ROOM_CHANGED: 'room:changed',
  TOAST: 'ui:toast',
  PAUSE_TOGGLE: 'ui:pause',
  SAVED: 'game:saved',
  MEMORY_ADDED: 'memory:added',
  PET_SLEEP_CHANGED: 'pet:sleep',
  EGG_CHANGED: 'egg:changed',
  DEBUG_TIME_PHASE: 'debug:timephase',
  GO_TO_ROOM: 'home:goto', // (roomId) from the rooms menu
  DO_ACTIVITY: 'home:activity', // (activity) from the contextual activity menu
  PET_STAGE_CHANGED: 'pet:stage', // ({from, to, form}) grew up / evolved
  PERSONALITY_DISCOVERED: 'pet:personality', // ({event:'hint'|'reveal'|'secondary', trait})
  JOURNAL_TOGGLE: 'ui:journal',
  PET_CONDITION_CHANGED: 'pet:condition', // (condition, {event:'sick'|'recovered', type})
  INVENTORY_CHANGED: 'inventory:changed', // (itemId, count)
  COINS_CHANGED: 'player:coins', // (coins, delta, reason)
  ACHIEVEMENT_UNLOCKED: 'player:achievement', // (def)
  DAILY_TASK_DONE: 'player:daily', // (def | null, {allDone, bonus})
  NEW_DAY: 'player:newday', // ({bonus})
  USE_ITEM: 'ui:useitem', // (itemId) the player used an item from the bag
  SHOP_TOGGLE: 'ui:shop',
  BAG_TOGGLE: 'ui:bag',
  GAMES_MENU: 'ui:games', // ({resolve}) pick a mini-game at the arcade; resolve(gameId|null)
  MINIGAME_DONE: 'minigame:done', // (result) the mini-game scene finished
  FOOD_MENU: 'ui:foodmenu', // ({resolve}) open the food picker; resolve(foodId|null)
  WAND_MODE: 'ui:wand', // (active) play-together mode started/ended
  UI_MODAL: 'ui:modal', // (open) a popup menu is open: the home ignores world input
  SFX: 'audio:sfx', // (key, {volume, rate}) play a sound effect (sounds.json)
  MUSIC: 'audio:music', // (key | null) switch the background music
  SETTINGS_CHANGED: 'settings:changed', // (key, value)
});
