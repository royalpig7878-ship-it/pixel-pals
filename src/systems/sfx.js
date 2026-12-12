import { gameState } from '../core/GameState.js';
import { EVENTS } from '../config/constants.js';

/** Play a sound effect from sounds.json (handled by AudioSystem). Safe to call anywhere. */
export const sfx = (key, opts) => gameState.events.emit(EVENTS.SFX, key, opts);

/** Switch the background music ('home', 'games' or null for silence). */
export const music = (key) => gameState.events.emit(EVENTS.MUSIC, key);
