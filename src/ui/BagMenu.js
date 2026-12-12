import { gameState } from '../core/GameState.js';
import { ItemBrowser } from './ItemBrowser.js';

const TABS = [{ id: 'food', label: 'Food' }, { id: 'care', label: 'Care' }, { id: 'toys', label: 'Toys' }];

/** The bag (Phase 6): everything you own. Feed a food, use a care item, play with a toy. */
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
      const cat = tab === 'toys' ? 'toy' : 'care';
      ids = owned(Object.keys(c.items.items).filter((id) => c.items.items[id].category === cat));
    }
    const pet = gameState.pet;
    return ids.map((id) => {
      const def = gameState.itemDef(id);
      const n = gameState.itemCount(id);
      const fav = pet.preferences?.discoveredFoods?.includes(id);
      const yuck = pet.preferences?.dislikedFoods?.includes(id);
      const count = Number.isFinite(n) ? `x${n}` : 'always stocked';
      const note = fav ? `  ${pet.name}'s favourite!` : yuck ? `  ${pet.name} dislikes this` : '';
      const action = tab === 'food' ? 'Feed' : tab === 'toys' ? 'Play' : 'Use';
      return { id, def, badge: Number.isFinite(n) && !def.durable ? n : null, lines: [`${count}${note}`], action };
    });
  }

  act(e) {
    this.onUse?.(e.id, e.def);
    this.close();
  }
}
