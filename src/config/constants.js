// Global constants. Gameplay *content* lives in src/data; this file is for engine-level values.
// (the size of the picture depends on how the phone is held: see view.js)
export const GAME_VERSION = '1.12.0';

export const SAVE_KEY = 'pixelpals.save';
export const SAVE_VERSION = 15; // bump together with a new entry in GameState MIGRATIONS
export const AUTOSAVE_INTERVAL_MS = 20_000;
export const NEEDS_TICK_MS = 1_000;

export const FONT = 'pixel';
export const FONT_INK = 'pixel_ink';

// Render layers. World objects that stand on the floor are y-sorted inside WORLD.
export const DEPTH = Object.freeze({
  WALL: 0,
  // the room's own shadows (ceiling, wall base, sides): on the walls and floor only, behind everything
  // that stands in the room, or the band along the wall base cuts across furniture standing against it
  SHADING: 3,
  WALL_DECOR: 10,
  FLOOR_DECAL: 20,
  WORLD: 100, // + y position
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
  mutedInk: 0x7a5f80, // side notes and warnings on the cream panels (use with shadow: false)
  dangerInk: 0xb8303f,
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
  PET_CHANGED: 'pet:changed', // the player is with another pet
  FAMILY_MOVED: 'family:moved', // ({pet, from, to}) one of the others went to another room
  HELLO: 'family:hello', // ({pet, x, y}) the player tapped one of the others (x, y on the screen)
  EGG_TAP: 'egg:tap', // the player warms or hatches the egg with the button below the room
  SWITCH_PET: 'family:switch', // (uid) the player wants to be with another pet
  BOOK_NEW: 'family:book', // ({what, creature, form, reward}) new in the collection book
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
  BOND_LEVEL: 'pet:bond', // ({pet, level, name, unlock, gift}) a pet's bond with the player grew (ADR-47)
  QUEST_READY: 'quest:ready', // ({kind, def, title}) a quest can be claimed in the journal (ADR-49)
  QUEST_CLAIMED: 'quest:claimed', // ({kind, def, title, text}) its reward was handed out
  // room activities (ADR-50)
  NIGHTLIGHT_CHANGED: 'home:nightlight', // ({on, color, label, tint})
  PET_WET: 'pet:wet', // (wet) after a bath, a swim, the rain; false when dried
  FEEDER_CHANGED: 'garden:feeder', // (full)
  GARDEN_THEME: 'garden:theme', // (themeId) the view over the fence changed
  // evolution and collectibles (ADR-51)
  RARE_MENU: 'ui:rare', // ({form, resolve}) offer a rare form; resolve('take' | 'keep' | null)
  SET_DONE: 'garden:set', // ({id, name, coins, item}) a treasure set was finished and paid out
  MYSTERY_EGG: 'garden:mystery-egg', // () a dig turned up a mystery egg
  PICK_MENU: 'ui:pick', // ({title, options:[{id, label, info?, enabled?}], resolve}) a list to pick from; resolve(id|null)
  CONTEST_MENU: 'ui:contest', // ({resolve}) pick a contest and a cup; resolve({contest, cup} | null) (ADR-52)
  FESTIVAL_MENU: 'ui:festival', // ({resolve}) the festival stall; resolve('play' | null)
  FESTIVAL_CHANGED: 'festival:changed', // tokens, finds or prizes of the festival changed
  AWAY_REPORT: 'ui:away', // (report) what the pet did while the game was closed
  BAKE_MENU: 'ui:bake', // ({recipe, resolve}) the oven timing; resolve(quality|null)
  HIDE_SEEK: 'home:hideseek', // ({state: 'counting'|'seeking'|'found'|'gave_up', guesses}) for the HUD
  PERSONALITY_DISCOVERED: 'pet:personality', // ({event:'hint'|'reveal'|'secondary', trait})
  JOURNAL_TOGGLE: 'ui:journal',
  OPEN_JOURNAL: 'ui:journal-open', // (tab) open the journal on a tab, e.g. the trophy shelf -> 'awards'
  PET_CONDITION_CHANGED: 'pet:condition', // (condition, {event:'sick'|'recovered', type})
  PET_DIED: 'pet:died', // (grave) the pet was ill too long without care (ADR-43)
  DEATH_SEEN: 'pet:death-seen', // the player closed the message: the home moves on
  INVENTORY_CHANGED: 'inventory:changed', // (itemId, count)
  COINS_CHANGED: 'player:coins', // (coins, delta, reason)
  ACHIEVEMENT_UNLOCKED: 'player:achievement', // (def)
  DAILY_TASK_DONE: 'player:daily', // (def | null, {allDone, bonus})
  NEW_DAY: 'player:newday', // ({bonus})
  USE_ITEM: 'ui:useitem', // (itemId) the player used an item from the bag
  SHOP_TOGGLE: 'ui:shop',
  BAG_TOGGLE: 'ui:bag',
  GAMES_MENU: 'ui:games', // ({resolve}) pick a mini-game at the arcade; resolve(gameId|null)
  GARDEN_MENU: 'ui:garden', // ({resolve}) tend the vegetable bed; resolve({action, plot, seed}|null)
  COOK_MENU: 'ui:cook', // ({resolve}) pick a recipe; resolve(recipeId|null)
  TRAIN_MENU: 'ui:train', // ({resolve}) pick a trick to practise; resolve(trickId|null)
  WARDROBE_MENU: 'ui:wardrobe', // ({resolve}) dress the pet; resolve(null) when done
  GARDEN_CHANGED: 'garden:changed', // crops, dig spots or finds changed
  PRINTS_CHANGED: 'home:prints', // (roomId) muddy paw prints were left or wiped away
  OUTFIT_CHANGED: 'pet:outfit', // (outfit) the pet put something on or took it off
  MINIGAME_DONE: 'minigame:done', // (result) the mini-game scene finished
  FOOD_MENU: 'ui:foodmenu', // ({resolve}) open the food picker; resolve(foodId|null)
  WAND_MODE: 'ui:wand', // ('wand' | 'throw' | 'mop' | 'shine' | false) what is in the player's hand (ADR-53)
  WAND_STOP: 'ui:wandstop', // the player puts it away
  UI_MODAL: 'ui:modal', // (open) a popup menu is open: the home ignores world input
  DECOR_OPEN: 'decor:open', // the player wants to decorate the current room
  DECOR_MODE: 'decor:mode', // (DecorMode | null) decorating started / ended
  DECOR_CHANGED: 'decor:changed', // the selection or the room changed while decorating
  LAYOUT_CHANGED: 'home:layout', // (roomId) furniture or surfaces of a room changed
  SFX: 'audio:sfx', // (key, {volume, rate}) play a sound effect (sounds.json)
  TAKE_PHOTO: 'photo:take', // the player wants a photo of the pet (HomeScene)
  PHOTO_ADDED: 'photo:added', // (memory) a photo was put in the album
  PET_RENAMED: 'pet:renamed', // (name)
  UPDATE_READY: 'app:update', // a newer version of the game was downloaded (gameState.applyUpdate)
  MUSIC: 'audio:music', // (key | null) switch the background music
  AMBIENCE: 'audio:ambience', // (key | null) switch the room's background sound
  SETTINGS_CHANGED: 'settings:changed', // (key, value)
});
