import { COLORS, EVENTS } from '../config/constants.js';
import { TOUCH } from '../config/device.js';
import { Data, frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { ensureSheets } from '../systems/CreatureSheets.js';
import { animKey } from '../systems/AnimationSystem.js';
import { formsOf, eggsWith } from '../systems/FamilySystem.js';
import { formatAge, formatCountdown } from '../systems/TimeSystem.js';
import { moodOf } from '../systems/NeedsSystem.js';
import { spriteName } from '../data/resolve.js';
import { sfx } from '../systems/sfx.js';
import { PixelButton } from './PixelButton.js';
import { RarityStars } from './RarityStars.js';
import { addPortrait } from './WardrobeMenu.js';

const CARD_W = 100, CARD_H = 78, GAP = 4, PER_PAGE = 8;
const FOUND = 0xfff6c2, EMPTY = 0xf3e3d0, SHADOW = 0xd2bda6;
const shortDate = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/**
 * The journal's Family tab (ADR-40): the pets of the home, where the player chooses who to be with
 * and gets new eggs, and the collection book with every creature and grown-up form there is.
 */
export class FamilyPages {
  /** area: { x, y, w, h } of the journal's panel. */
  constructor(journal, area) {
    this.journal = journal;
    this.scene = journal.scene;
    this.area = area;
    this.view = 'pets';
    this.page = 0;
    this.selected = gameState.pet.uid; // a pet's uid, or 'egg'
    this.creature = gameState.pet.creatureId;
    this.form = null;
    this.live = null; // keeps a countdown on the page running
    this.timer = this.scene.time.addEvent({ delay: 500, loop: true, callback: () => this.live?.() });
  }

  destroy() {
    this.timer.remove(false);
  }

  get content() { return this.journal.content; }
  text(...args) { return this.journal.text(...args); }
  redraw() { this.journal.show('family'); }

  draw() {
    this.live = null;
    const { x, y } = this.area;
    for (const [i, [id, label, w]] of [['pets', 'Pets', 64], ['book', 'Collection book', 112]].entries()) {
      const b = new PixelButton(this.scene, x + (i ? 134 : 42), y + 40, w, 18, label, () => {
        if (this.view === id) return;
        this.view = id;
        this.redraw();
        this.journal.turnLeaf(id === 'book' ? 1 : -1);
      });
      b.setAlpha(id === this.view ? 1 : 0.7);
      this.content.add(b);
    }
    this[this.view]();
  }

  /** Arrow keys up / down and Enter, for players without a pointer. */
  key(key) {
    const step = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0;
    if (key === 'Enter') return this.button?.activate();
    if (!step) return;
    const list = this.view === 'pets' ? this.cards.map((c) => c.id) : Object.keys(Data.creatures);
    const now = list.indexOf(this.view === 'pets' ? this.selected : this.creature);
    const next = list[(now + step + list.length) % list.length];
    if (this.view === 'pets') this.choose(next);
    else this.open(next);
  }

  box(x, y, w, h, { fill = 0xfff1dc, line = 0xdcae84, chosen = false, onTap = null } = {}) {
    const r = this.scene.add.rectangle(x, y, w, h, fill).setOrigin(0).setStrokeStyle(chosen ? 2 : 1, chosen ? 0xe8a52e : line);
    if (onTap) {
      r.setInteractive({ useHandCursor: true });
      r.on('pointerup', onTap);
    }
    this.content.add(r);
    return r;
  }

  // ------------------------------------------------------------------ the pets
  get cards() {
    return [...gameState.pets.map((pet) => ({ id: pet.uid, pet })), { id: 'egg' }];
  }

  choose(id) {
    this.selected = id;
    this.page = Math.floor(this.cards.findIndex((c) => c.id === id) / PER_PAGE);
    sfx('click');
    this.redraw();
  }

  pets() {
    const { x, y, w, h } = this.area;
    const { cards } = this;
    const pages = Math.ceil(cards.length / PER_PAGE);
    this.page = Math.min(this.page, pages - 1);
    cards.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE).forEach((card, i) => {
      const cx = x + 10 + (i % 4) * (CARD_W + GAP), cy = y + 54 + Math.floor(i / 4) * (CARD_H + GAP);
      const mine = card.pet === gameState.pet;
      this.box(cx, cy, CARD_W, CARD_H, { chosen: card.id === this.selected, fill: mine ? FOUND : 0xfff1dc, onTap: () => this.choose(card.id) });
      if (card.pet) addPortrait(this.scene, this.content, cx + CARD_W / 2, cy + CARD_H - 13, 2, card.pet);
      else this.nest(cx + CARD_W / 2, cy + CARD_H - 15);
      this.text(cx + CARD_W / 2, cy + CARD_H - 11, card.pet?.name ?? (gameState.egg ? 'Egg' : 'New egg'), { origin: [0.5, 0] });
      if (mine) this.content.add(this.scene.add.image(cx + 8, cy + 8, 'icons', frameIndex('icons', 'affection')));
    });
    if (pages > 1) {
      const turn = (d) => { this.page += d; this.redraw(); };
      const px = x + w - 66;
      this.text(px, y + 36, `${this.page + 1} / ${pages}`, { origin: [0.5, 0] });
      if (this.page > 0) this.content.add(new PixelButton(this.scene, px - 36, y + 40, 24, 18, '<', () => turn(-1)));
      if (this.page < pages - 1) this.content.add(new PixelButton(this.scene, px + 36, y + 40, 24, 18, '>', () => turn(1)));
    } else {
      this.text(x + w - 12, y + 36, `${gameState.pets.length} pet${gameState.pets.length === 1 ? '' : 's'} at home`, { origin: [1, 0] });
    }
    this.footer(x + 12, y + h - 22, w);
  }

  /** The egg in the nest, or the promise of one. */
  nest(x, y) {
    const s = this.scene;
    this.content.add(s.add.image(x, y + 2, 'nest').setOrigin(0.5, 1));
    const def = gameState.eggDef ?? Data.eggs.eggs.meadow_egg;
    const egg = s.add.image(x, y - 3, def.sprite.key, 0).setOrigin(0.5, 1);
    if (!gameState.egg) egg.setTintFill(SHADOW);
    this.content.add(egg);
    if (!gameState.egg) this.text(x, y - 24, '+', { origin: [0.5, 0] });
  }

  footer(x, y, w) {
    this.button = null;
    const act = (label, fn) => {
      const bw = label.length > 20 ? 150 : 124; // (long pet names)
      this.button = new PixelButton(this.scene, x + w - 26 - bw / 2, y + 8, bw, 20, label, fn);
      this.content.add(this.button);
    };
    const pet = gameState.petByUid(this.selected);
    if (pet) {
      const stage = gameState.evo.stages[pet.stage]?.label ?? pet.stage;
      const where = pet === gameState.pet ? 'with you now' : Data.rooms[pet.position.room] ? `in the ${Data.rooms[pet.position.room].name.toLowerCase()}` : 'out exploring';
      this.text(x, y, `${gameState.formNameOf(pet)}, ${stage.toLowerCase()}, ${formatAge(Date.now() - pet.bornAt)} old`);
      this.text(x, y + 11, `Feeling ${moodOf(pet.needs)}, ${where}`);
      if (pet !== gameState.pet) act(`Play with ${pet.name}`, () => this.leave(EVENTS.SWITCH_PET, pet.uid));
      return;
    }
    if (gameState.egg) {
      const room = gameState.eggRoom;
      const time = () => {
        const s = gameState.eggStatus();
        return s.ready ? 'Ready to hatch!' : `Hatches in ${formatCountdown(s.remainingMs)}. Tap it there to warm it.`;
      };
      this.text(x, y, `${gameState.eggDef.name} in the ${Data.rooms[room].name.toLowerCase()}`);
      const line = this.text(x, y + 11, time());
      this.live = () => line.setText(time());
      if (gameState.data.home.currentRoom !== room) act('Go to the egg', () => this.leave(EVENTS.GO_TO_ROOM, room));
      return;
    }
    const cheapest = Math.min(...Object.keys(Data.eggs.eggs).map((id) => gameState.eggPrice(id)));
    this.text(x, y, 'Room for a new friend! Your other pets stay.');
    this.text(x, y + 11, cheapest ? `Eggs cost ${cheapest} coins or more. You have ${gameState.coins}.` : 'The first one is a present.');
    act('Choose an egg', () => this.scene.openEggs());
  }

  leave(event, arg) {
    this.journal.close();
    gameState.events.emit(event, arg);
  }

  // ------------------------------------------------------------------ the collection book
  open(id) {
    this.creature = id;
    this.form = null;
    sfx('click');
    this.redraw();
  }

  book() {
    this.button = null;
    const s = this.scene;
    const { x, y, w } = this.area;
    const { book, bookProgress: p } = gameState;
    this.text(x + w - 12, y + 31, `Creatures ${p.creatures}/${p.allCreatures}`, { origin: [1, 0] });
    this.text(x + w - 12, y + 42, `Forms ${p.forms}/${p.allForms}`, { origin: [1, 0] });

    const ids = Object.keys(Data.creatures);
    const cw = Math.floor((w - 20) / ids.length);
    ids.forEach((id, i) => {
      const cx = x + 10 + i * cw, has = !!book[id];
      this.box(cx + 1, y + 54, cw - 3, 38, { chosen: id === this.creature, fill: has ? FOUND : EMPTY, line: has ? 0xe8a52e : 0xdcc4a8, onTap: () => this.open(id) });
      const img = s.add.image(cx + cw / 2, y + 91, Data.creatures[id].sprites.baby.key, 0).setOrigin(0.5, 1);
      if (!has) img.setTintFill(SHADOW);
      this.content.add(img);
    });

    const c = Data.creatures[this.creature];
    const page = book[this.creature];
    const rarity = Data.eggs.rarities[c.rarity];
    this.text(x + 12, y + 99, page ? c.name : '???');
    this.content.add(new RarityStars(s, x + 92, y + 98, rarity));
    const from = eggsWith(Data.eggs.eggs, this.creature).join(', ');
    this.text(x + w - 12, y + 99, page ? `Hatched ${page.pets} time${page.pets === 1 ? '' : 's'}` : `May hatch from: ${from}`, { origin: [1, 0] });

    const forms = formsOf(c, gameState.evo.formOrder);
    const fw = Math.floor((w - 20) / forms.length);
    forms.forEach((form, i) => {
      const fx = x + 10 + i * fw, got = page?.forms[form];
      this.box(fx + 1, y + 112, fw - 3, 86, { chosen: form === this.form, fill: got ? FOUND : EMPTY, line: got ? 0xe8a52e : 0xdcc4a8, onTap: () => { this.form = form; sfx('click'); this.redraw(); } });
      this.adult(c, form, fx + fw / 2 - 1, y + 185, !got);
      this.text(fx + fw / 2 - 1, y + 187, gameState.evo.forms[form].name, { origin: [0.5, 0] });
    });

    const def = this.form && gameState.evo.forms[this.form];
    const got = page?.forms[this.form];
    const about = !def ? `${TOUCH ? 'Tap' : 'Click'} a form to see how to raise it. Pets get their form when they grow up (7 days).`
      : got ? `${def.name} ${c.species}: ${got.name}, ${shortDate(got.at)}. ${def.description}`
      : `${def.name}, not found yet. ${def.hint}`;
    this.text(x + 12, y + 204, about, { maxWidth: w - 24 });
  }

  /** A grown-up form; only its shadow when the player never had one. */
  adult(creature, form, x, y, shadow) {
    const s = this.scene;
    const def = creature.sprites[spriteName('adult', form)] ?? creature.sprites.baby;
    const holder = s.add.container(0, 0);
    this.content.add(holder);
    ensureSheets(s, [def], creature).then((ok) => {
      if (!ok || !holder.active || !holder.scene) return; // another page by now
      const img = s.make.sprite({ x, y, key: def.key, frame: 0 }, false).setOrigin(0.5, 1).setScale(2);
      if (shadow) img.setTintFill(SHADOW);
      else img.play(animKey(def.key, 'idle'));
      holder.add(img);
      if (!shadow) img.addToUpdateList?.();
    });
  }
}
