import Phaser from 'phaser';
import { makeGameConfig } from './config/gameConfig.js';
import { installScaling, startView } from './config/scaling.js';
import { installBackdrop } from './config/backdrop.js';
import { gameState, MIGRATIONS } from './core/GameState.js';
import { SaveSystem } from './systems/SaveSystem.js';
import { Data } from './data/index.js';
import { SAVE_KEY, SAVE_VERSION, EVENTS } from './config/constants.js';
import { setFrameLimit, installServiceWorker } from './config/device.js';
import { playLikeMedia } from './systems/soundWake.js';
import { DEBUG } from './config/debug.js';

gameState.init({
  saveSystem: new SaveSystem({ key: SAVE_KEY, version: SAVE_VERSION, migrations: MIGRATIONS }),
  content: { needs: Data.needs, creatures: Data.creatures, personalities: Data.personalities, eggs: Data.eggs, food: Data.food, items: Data.items, evolution: Data.evolution, preferences: Data.preferences, shop: Data.shop, progression: Data.progression, minigames: Data.minigames, rooms: Data.rooms, furniture: Data.furniture, surfaces: Data.surfaces, garden: Data.garden, recipes: Data.recipes, tricks: Data.tricks, memories: Data.memories, family: Data.family, behaviors: Data.behaviors, bond: Data.bond, weather: Data.weather, routines: Data.routines, quests: Data.quests, activities: Data.activities, looks: Data.looks, fishing: Data.fishing, contests: Data.contests, festivals: Data.festivals, away: Data.away },
});

playLikeMedia(); // before the engine opens its sound output
const container = document.getElementById('game-container');
startView(container);
const game = new Phaser.Game(makeGameConfig());
installScaling(game, container);
installBackdrop(game, document.getElementById('backdrop'), container);

const applyFrameLimit = () => setFrameLimit(game, gameState.settings.batterySaver);
game.events.once(Phaser.Core.Events.READY, applyFrameLimit);
gameState.events.on(EVENTS.SETTINGS_CHANGED, applyFrameLimit);

installServiceWorker((apply) => {
  gameState.applyUpdate = () => { flush(); apply(); };
  gameState.events.emit(EVENTS.UPDATE_READY);
});

// Persist on tab hide / close so offline progression starts from an accurate timestamp.
const flush = () => gameState.isLoaded && gameState.save();
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
window.addEventListener('pagehide', flush);

if (DEBUG) Object.assign(window, { game, gameState });
