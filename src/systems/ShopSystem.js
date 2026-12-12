// The shop (Phase 6, ADR-22). Pure functions over shop.json, the item definitions and the saved
// `player.shop` record ({ day, bought: { itemId: n } }, reset every local day).
import { itemDef, countOf, addItem } from './InventorySystem.js';
import { spend } from './CurrencySystem.js';
import { hashString } from './TimeSystem.js';

/** Start a new shop day: per-day limits reset. Returns true when the day changed. */
export function shopDay(player, day) {
  if (player.shop?.day === day) return false;
  player.shop = { day, bought: {} };
  return true;
}

/** Today's special (same for everyone on the same day): one item from the special tabs. */
export function dailySpecial(shop, day) {
  const ids = Object.keys(shop.stock).filter((id) => shop.dailySpecial?.tabs?.includes(shop.stock[id].tab)).sort();
  return ids.length ? ids[hashString(`special:${day}`) % ids.length] : null;
}

export function priceOf(shop, id, day) {
  const entry = shop.stock[id];
  if (!entry) return null;
  const special = dailySpecial(shop, day) === id;
  const price = special ? Math.max(1, Math.round(entry.price * (1 - shop.dailySpecial.discount))) : entry.price;
  return { price, base: entry.price, special };
}

/** Why an item cannot be bought right now (null = it can). */
export function blocked(shop, content, player, id, day) {
  const entry = shop.stock[id];
  const def = itemDef(content, id);
  if (!entry || !def) return 'unknown';
  if (def.maxOwned && countOf(player.inventory, content, id) >= def.maxOwned) return 'owned';
  const boughtToday = player.shop?.day === day ? player.shop.bought[id] ?? 0 : 0;
  if (entry.perDay && boughtToday >= entry.perDay) return 'soldOut';
  if ((player.coins ?? 0) < priceOf(shop, id, day).price) return 'coins';
  return null;
}

/** Everything on one shop tab, in data order, special first. */
export function listing(shop, content, player, day, tab) {
  const special = dailySpecial(shop, day);
  return Object.entries(shop.stock)
    .filter(([, e]) => e.tab === tab)
    .map(([id]) => ({ id, def: itemDef(content, id), ...priceOf(shop, id, day), owned: countOf(player.inventory, content, id), blocked: blocked(shop, content, player, id, day) }))
    .sort((a, b) => (b.id === special) - (a.id === special));
}

/** Buy one. Returns { ok, reason?, price }. */
export function buy(shop, content, player, id, day, now = Date.now()) {
  shopDay(player, day);
  const reason = blocked(shop, content, player, id, day);
  if (reason) return { ok: false, reason };
  const { price } = priceOf(shop, id, day);
  if (!spend(player, price, `buy:${id}`, now)) return { ok: false, reason: 'coins' };
  addItem(player.inventory, content, id, 1);
  player.shop.bought[id] = (player.shop.bought[id] ?? 0) + 1;
  return { ok: true, price };
}
