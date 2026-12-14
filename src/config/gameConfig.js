import Phaser from 'phaser';
import { view } from './view.js';
import { BootScene } from '../scenes/BootScene.js';
import { PreloadScene } from '../scenes/PreloadScene.js';
import { MainMenuScene } from '../scenes/MainMenuScene.js';
import { HomeScene } from '../scenes/HomeScene.js';
import { UIScene } from '../scenes/UIScene.js';
import { EggSelectScene } from '../scenes/EggSelectScene.js';
import { HatchScene } from '../scenes/HatchScene.js';
import { NamingScene } from '../scenes/NamingScene.js';
import { MiniGameScene } from '../scenes/MiniGameScene.js';

/** Made when the game starts: the size depends on how the phone is held. */
export const makeGameConfig = () => ({
  type: Phaser.AUTO,
  parent: 'game-container',
  width: view.w,
  height: view.h,
  backgroundColor: '#1a1423',
  pixelArt: true, // nearest-neighbour sampling, no smoothing
  roundPixels: true, // snap rendering to whole pixels
  antialias: false,
  scale: {
    mode: Phaser.Scale.FIT, // fits the container sized by scaling.js
    autoCenter: Phaser.Scale.NO_CENTER,
    width: view.w,
    height: view.h,
    fullscreenTarget: 'game-root',
  },
  input: { activePointers: 2 },
  render: { powerPreference: 'low-power' },
  fps: { target: 60 },
  disableContextMenu: true,
  banner: false,
  // Order = render order for scenes running together: Hatch/Naming draw over Home + UI.
  scene: [BootScene, PreloadScene, MainMenuScene, EggSelectScene, HomeScene, UIScene, HatchScene, NamingScene, MiniGameScene],
});
