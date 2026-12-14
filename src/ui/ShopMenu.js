import { gameState } from '../core/GameState.js';
import { decorIcon } from '../data/index.js';
import { listing } from '../systems/ShopSystem.js';
import { dayKey } from '../systems/TimeSystem.js';
import { ItemBrowser, ITEM_GRID, HOME_GRID } from './ItemBrowser.js';
import { view } from '../config/view.js';
import { PixelButton } from './PixelButton.js';

const WHY = { coins: 'Not enough coins', soldOut: 'Sold out today', owned: 'Already owned' };
const SECTIONS = {
  pet: { title: 'Pet shop', grid: ITEM_GRID, other: 'home', otherLabel: 'Home shop' },
  home: { title: 'Home shop', grid: HOME_GRID, other: 'pet', otherLabel: 'Pet shop' },
};
const THEMES = { ocean: 'Ocean set', forest: 'Forest set', candy: 'Candy set', space: 'Space set', garden: 'for the garden' };

/**
 * The shop: food, treats, care items and toys (Phase 6), and a second section with furniture,
 * decorations, wallpapers and floors (Phase 7). `onSwitch(section)` opens the other section.
 */
export class ShopMenu extends ItemBrowser {
  constructor(scene, section = 'pet', onSwitch = null) {
    const cfg = SECTIONS[section];
    super(scene, { title: cfg.title, tabs: gameState.content.shop.tabs.filter((t) => t.section === section), grid: cfg.grid });
    this.section = section;
    this.emptyText = 'Nothing for sale here.';
    if (onSwitch) {
      const x = this.titleText.x + this.titleText.textWidth + 10;
      this.layer.add(new PixelButton(scene, x + 38, this.y + (view.tall ? 14 : 12), 76, view.tall ? 20 : 15, cfg.otherLabel, () => onSwitch(cfg.other)));
    }
    this.start();
  }

  entries(tab) {
    const day = dayKey();
    return listing(gameState.content.shop, gameState.content, gameState.player, day, tab).map((e) => {
      const price = e.special ? `${e.price} coins (special, was ${e.base})` : `${e.price} coins`;
      return {
        ...e,
        frame: this.section === 'home' ? decorIcon(e.id) : undefined,
        badge: e.price,
        highlight: e.special,
        dim: !!e.blocked && e.blocked !== 'coins',
        lines: [e.blocked ? `${price}  ${WHY[e.blocked] ?? ''}` : `${price}${this.have(e)}`, this.about(e)],
        action: e.blocked === 'owned' ? 'Owned' : e.blocked === 'soldOut' ? 'Sold out' : 'Buy',
        enabled: !e.blocked,
      };
    });
  }

  have(e) {
    if (e.def.kind === 'furniture') {
      const placed = gameState.placedCount(e.id);
      const parts = [placed && `${placed} in use`, e.owned && `${e.owned} in storage`].filter(Boolean);
      return parts.length ? `  (${parts.join(', ')})` : '';
    }
    return Number.isFinite(e.owned) && e.owned > 0 ? `  You have ${e.owned}` : '';
  }

  about(e) {
    if (this.section === 'pet') return undefined;
    const text = e.def.description ?? 'Use it in as many rooms as you like.';
    return THEMES[e.def.theme] ? `${text} (${THEMES[e.def.theme]})` : text;
  }

  /** Where the new thing went, for things whose use is not obvious. */
  tipFor(def) {
    if (def.category === 'accessory') return 'Put it on at the wardrobe, or from the bag.';
    if (def.category === 'seed') return 'Plant them in the vegetable bed in the garden.';
    if (def.category === 'special') return 'Use it from the bag (the Special tab).';
    if (this.section !== 'home' || this.scene.decorPanel) return null;
    return def.outdoor === 'only' || def.theme === 'garden' ? 'Delivered! Go to the garden and use Decorate (the brush).' : 'Delivered! Use Decorate (the brush) to put it in a room.';
  }

  act(e) {
    const res = gameState.buyItem(e.id);
    if (!res.ok) return;
    this.scene.floatCoins?.(-res.price);
    const tip = this.tipFor(e.def);
    if (tip && !this.told?.has(tip)) {
      (this.told ??= new Set()).add(tip); // once per visit is enough
      this.scene.toast?.(tip, 3000);
    }
    this.refresh();
  }
}
