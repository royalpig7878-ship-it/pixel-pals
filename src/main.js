import Phaser from 'phaser';
import { gameConfig } from './config/gameConfig.js';
import { installIntegerScaling } from './config/scaling.js';
import { gameState, MIGRATIONS } from './core/GameState.js';
import { SaveSystem } from './systems/SaveSystem.js';
import { Data } from './data/index.js';
import { SAVE_KEY, SAVE_VERSION } from './config/constants.js';
import { DEBUG } from './config/debug.js';

gameState.init({
  saveSystem: new SaveSystem({ key: SAVE_KEY, version: SAVE_VERSION, migrations: MIGRATIONS }),
  content: { needs: Data.needs, creatures: Data.creatures, personalities: Data.personalities, eggs: Data.eggs, food: Data.food, items: Data.items, evolution: Data.evolution, preferences: Data.preferences, shop: Data.shop, progression: Data.progression, minigames: Data.minigames },
});

const game = new Phaser.Game(gameConfig);
installIntegerScaling(game, document.getElementById('game-container'));

// Persist on tab hide / close so offline progression starts from an accurate timestamp.
const flush = () => gameState.isLoaded && gameState.save();
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
window.addEventListener('pagehide', flush);

if (DEBUG) Object.assign(window, { game, gameState });
