import { gameState } from '../core/GameState.js';
import { listing } from '../systems/ShopSystem.js';
import { dayKey } from '../systems/TimeSystem.js';
import { ItemBrowser } from './ItemBrowser.js';

const WHY = { coins: 'Not enough coins', soldOut: 'Sold out today', owned: 'Already owned' };

/** The shop (Phase 6): buy food, treats, care items and toys with coins. */
export class ShopMenu extends ItemBrowser {
  constructor(scene) {
    super(scene, { title: 'Shop', tabs: gameState.content.shop.tabs });
    this.emptyText = 'Nothing for sale here.';
    this.start();
  }

  entries(tab) {
    const day = dayKey();
    return listing(gameState.content.shop, gameState.content, gameState.player, day, tab).map((e) => {
      const price = e.special ? `${e.price} coins (special, was ${e.base})` : `${e.price} coins`;
      const have = Number.isFinite(e.owned) && e.owned > 0 ? `  You have ${e.owned}` : '';
      return {
        ...e,
        badge: e.price,
        highlight: e.special,
        dim: !!e.blocked && e.blocked !== 'coins',
        lines: [e.blocked ? `${price}  ${WHY[e.blocked] ?? ''}` : `${price}${have}`],
        action: e.blocked === 'owned' ? 'Owned' : e.blocked === 'soldOut' ? 'Sold out' : 'Buy',
        enabled: !e.blocked,
      };
    });
  }

  act(e) {
    const res = gameState.buyItem(e.id);
    if (!res.ok) return;
    this.scene.floatCoins?.(-res.price);
    this.refresh();
  }
}
