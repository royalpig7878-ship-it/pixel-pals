import { gameState } from '../core/GameState.js';
import { ItemBrowser } from './ItemBrowser.js';

const TABS = [{ id: 'food', label: 'Food' }, { id: 'care', label: 'Care' }, { id: 'toys', label: 'Toys' }, { id: 'seeds', label: 'Seeds' }, { id: 'wear', label: 'Wear' }, { id: 'special', label: 'Special' }];
const CATEGORY = { care: 'care', toys: 'toy', seeds: 'seed', wear: 'accessory', special: 'special' };
const ACTION = { food: 'Feed', care: 'Use', toys: 'Play', seeds: 'Plant', special: 'Use' };

/** The bag (Phase 6): everything you own. Feed a food, use a care item, play with a toy, plant seeds, dress up. */
export class BagMenu extends ItemBrowser {
  constructor(scene, { onUse }) {
    super(scene, { title: 'Bag', tabs: TABS });
    this.onUse = onUse;
    this.emptyText = 'Empty. Visit the shop!';
    this.start();
  }

  entries(tab) {
    const c = gameState.content;
    const owned = (ids) => ids.filter((id) => gameState.itemCount(id) > 0);
    let ids;
    if (tab === 'food') {
      ids = owned(Object.keys(c.food.foods)).sort((a, b) =>
        (c.food.categories[c.food.foods[a].category]?.order ?? 9) - (c.food.categories[c.food.foods[b].category]?.order ?? 9));
    } else {
      const cat = CATEGORY[tab];
      ids = owned(Object.keys(c.items.items).filter((id) => c.items.items[id].category === cat));
    }
    const pet = gameState.pet;
    return ids.map((id) => {
      const def = gameState.itemDef(id);
      const n = gameState.itemCount(id);
      const fav = pet.preferences?.discoveredFoods?.includes(id);
      const yuck = pet.preferences?.dislikedFoods?.includes(id);
      const worn = tab === 'wear' && gameState.outfit[def.slot] === id;
      const count = worn ? `${pet.name} is wearing this` : !Number.isFinite(n) ? 'always stocked' : tab === 'wear' ? '' : `x${n}`;
      const note = fav ? `  ${pet.name}'s favourite!` : yuck ? `  ${pet.name} dislikes this` : '';
      const action = tab === 'wear' ? (worn ? 'Take off' : 'Put on') : ACTION[tab];
      return { id, def, badge: Number.isFinite(n) && !def.durable ? n : null, lines: [`${count}${note}`], action, highlight: worn };
    });
  }

  badgeText(e) { return `x${e.badge}`; }

  act(e) {
    this.onUse?.(e.id, e.def);
    this.close();
  }
}
