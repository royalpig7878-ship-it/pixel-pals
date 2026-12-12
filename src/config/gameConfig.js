import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './constants.js';
import { BootScene } from '../scenes/BootScene.js';
import { PreloadScene } from '../scenes/PreloadScene.js';
import { MainMenuScene } from '../scenes/MainMenuScene.js';
import { HomeScene } from '../scenes/HomeScene.js';
import { UIScene } from '../scenes/UIScene.js';
import { EggSelectScene } from '../scenes/EggSelectScene.js';
import { HatchScene } from '../scenes/HatchScene.js';
import { NamingScene } from '../scenes/NamingScene.js';
import { MiniGameScene } from '../scenes/MiniGameScene.js';

export const gameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#1a1423',
  pixelArt: true, // nearest-neighbour sampling, no smoothing
  roundPixels: true, // snap rendering to whole pixels
  antialias: false,
  scale: {
    mode: Phaser.Scale.FIT, // fits the integer-sized container from scaling.js
    autoCenter: Phaser.Scale.NO_CENTER,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    fullscreenTarget: 'game-root',
  },
  input: { activePointers: 2 },
  render: { powerPreference: 'low-power' },
  fps: { target: 60 },
  disableContextMenu: true,
  banner: false,
  // Order = render order for scenes running together: Hatch/Naming draw over Home + UI.
  scene: [BootScene, PreloadScene, MainMenuScene, EggSelectScene, HomeScene, UIScene, HatchScene, NamingScene, MiniGameScene],
};
