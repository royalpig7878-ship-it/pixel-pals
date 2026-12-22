import Phaser from 'phaser';
import { view } from '../config/view.js';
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
import { LookCover } from '../entities/LookCover.js';
import { goalText } from '../systems/RareForms.js';

const CARD_H = 78, GAP = 4;
const FOUND = 0xfff6c2, EMPTY = 0xf3e3d0, SHADOW = 0xd2bda6;
const shortDate = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/**
 * The journal's Family tab (ADR-40): the pets of the home, where the player chooses who to be with
 * and gets new eggs, and the collection book with every creature and grown-up form there is.
 */
export class FamilyPages {
  /** area: { x, y, w, h } of the journal's panel, and top = where the page starts under the tabs. */
  constructor(journal, area) {
    this.journal = journal;
    this.scene = journal.scene;
    this.area = area;
    // the cards of the pets: 4 x 2 sideways, two to a row upright
    this.cols = view.tall ? 2 : 4;
    this.cardW = view.tall ? 119 : 100;
    this.perPage = this.cols * (view.tall ? Math.max(2, Math.floor((area.y + area.h - 66 - (area.top + 22)) / (CARD_H + GAP))) : 2);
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
    const { x, top } = this.area;
    const { tall } = view;
    for (const [i, [id, label, w]] of [['pets', 'Pets', tall ? 44 : 64], ['book', 'Collection book', tall ? 98 : 112]].entries()) {
      const b = new PixelButton(this.scene, tall ? x + (i ? 106 : 32) : x + (i ? 134 : 42), top + 8, w, tall ? 21 : 18, label, () => {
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
    this.page = Math.floor(this.cards.findIndex((c) => c.id === id) / this.perPage);
    sfx('click');
    this.redraw();
  }

  pets() {
    const { x, y, w, h, top } = this.area;
    const { cards, cols, perPage, cardW: CARD_W } = this;
    const x0 = x + Math.round((w - cols * (CARD_W + GAP) + GAP) / 2);
    const pages = Math.ceil(cards.length / perPage);
    this.page = Math.min(this.page, pages - 1);
    cards.slice(this.page * perPage, (this.page + 1) * perPage).forEach((card, i) => {
      const cx = x0 + (i % cols) * (CARD_W + GAP), cy = top + 22 + Math.floor(i / cols) * (CARD_H + GAP);
      const mine = card.pet === gameState.pet;
      this.box(cx, cy, CARD_W, CARD_H, { chosen: card.id === this.selected, fill: mine ? FOUND : 0xfff1dc, onTap: () => this.choose(card.id) });
      if (card.pet) addPortrait(this.scene, this.content, cx + CARD_W / 2, cy + CARD_H - 13, 2, card.pet);
      else this.nest(cx + CARD_W / 2, cy + CARD_H - 15);
      this.text(cx + CARD_W / 2, cy + CARD_H - 11, card.pet?.name ?? (gameState.egg ? 'Egg' : 'New egg'), { origin: [0.5, 0] });
      if (mine) this.content.add(this.scene.add.image(cx + 8, cy + 8, 'icons', frameIndex('icons', 'affection')));
    });
    if (pages > 1) {
      const turn = (d) => { this.page += d; this.redraw(); };
      const px = x + w - (view.tall ? 52 : 66);
      this.text(px, top + 4, `${this.page + 1} / ${pages}`, { origin: [0.5, 0] });
      if (this.page > 0) this.content.add(new PixelButton(this.scene, px - 34, top + 8, 24, 18, '<', () => turn(-1)));
      if (this.page < pages - 1) this.content.add(new PixelButton(this.scene, px + 34, top + 8, 24, 18, '>', () => turn(1)));
    } else {
      this.text(x + w - 12, top + 4, `${gameState.pets.length} pet${gameState.pets.length === 1 ? '' : 's'}${view.tall ? '' : ' at home'}`, { origin: [1, 0] });
    }
    this.footer(x + 12, y + h - (view.tall ? 62 : 22), w);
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
    const wrap = { maxWidth: view.tall ? w - 24 : 0 };
    const act = (label, fn) => {
      const bw = view.tall ? 170 : label.length > 20 ? 150 : 124; // (long pet names)
      this.button = view.tall
        ? new PixelButton(this.scene, x - 12 + w / 2, y + 46, bw, 24, label, fn)
        : new PixelButton(this.scene, x + w - 26 - bw / 2, y + 8, bw, 20, label, fn);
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
      const line = this.text(x, y + 11, time(), wrap);
      this.live = () => line.setText(time());
      if (gameState.data.home.currentRoom !== room) act('Go to the egg', () => this.leave(EVENTS.GO_TO_ROOM, room));
      return;
    }
    const cheapest = Math.min(...Object.keys(Data.eggs.eggs).map((id) => gameState.eggPrice(id)));
    this.text(x, y, 'Room for a new friend! Your other pets stay.');
    this.text(x, y + 11, cheapest ? `Eggs cost ${cheapest} coins or more. You have ${gameState.coins}.` : 'The first one is a present.', wrap);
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
    const { x, w, h, top } = this.area;
    const { tall } = view;
    const { book, bookProgress: p } = gameState;
    this.text(x + w - 12, top - 1, `Creatures ${p.creatures}/${p.allCreatures}`, { origin: [1, 0] });
    this.text(x + w - 12, top + 10, `Forms ${p.forms}/${p.allForms}${tall ? '' : `, rare ${p.rare}/${p.allRare}`}`, { origin: [1, 0] });

    const ids = Object.keys(Data.creatures);
    const perRow = tall ? Math.ceil(ids.length / 2) : ids.length;
    const cw = Math.floor((w - 20) / perRow);
    ids.forEach((id, i) => {
      const cx = x + 10 + (i % perRow) * cw, cy = top + 22 + Math.floor(i / perRow) * 41, has = !!book[id];
      this.box(cx + 1, cy, cw - 3, 38, { chosen: id === this.creature, fill: has ? FOUND : EMPTY, line: has ? 0xe8a52e : 0xdcc4a8, onTap: () => this.open(id) });
      const img = s.add.image(cx + cw / 2, cy + 37, Data.creatures[id].sprites.baby.key, 0).setOrigin(0.5, 1);
      if (!has) img.setTintFill(SHADOW);
      this.content.add(img);
    });

    // below: name, where it comes from, the grown-up forms, and a line about the chosen one
    const ny = top + (tall ? 108 : 67);
    const fy = tall ? ny + 36 : top + 80;
    const c = Data.creatures[this.creature];
    const page = book[this.creature];
    const rarity = Data.eggs.rarities[c.rarity];
    this.text(x + 12, ny, page ? c.name : '???');
    this.content.add(new RarityStars(s, tall ? x + w - 55 : x + 92, ny - 1, rarity));
    const from = eggsWith(Data.eggs.eggs, this.creature).join(', ');
    this.text(tall ? x + 12 : x + w - 12, tall ? ny + 12 : ny, page ? `Hatched ${page.pets} time${page.pets === 1 ? '' : 's'}` : `May hatch from: ${from}`, tall ? { maxWidth: w - 24 } : { origin: [1, 0] });

    // what the page below shows: the five forms, the rare forms, or the looks seen (ADR-51)
    const tabs = [['forms', 'Forms'], ['rare', 'Rare'], ['looks', 'Looks']];
    tabs.forEach(([id, label], i) => {
      const bx = tall ? x + 12 + 26 + i * 56 : x + 166 + i * 52;
      const b = new PixelButton(s, bx, tall ? ny + 30 : ny + 3, tall ? 52 : 48, tall ? 18 : 14, label, () => {
        if (this.bookView === id) return;
        this.bookView = id;
        this.form = null;
        sfx('click');
        this.redraw();
      });
      b.setAlpha(id === (this.bookView ?? 'forms') ? 1 : 0.65);
      this.content.add(b);
    });
    const gy0 = tall ? fy + 18 : fy;
    if (this.bookView === 'rare') return this.rarePage(c, page, gy0, p);
    if (this.bookView === 'looks') return this.looksPage(c, page, gy0, p);

    const forms = formsOf(c, gameState.evo.formOrder);
    const across = tall ? 3 : forms.length;
    const small = tall && h < 440; // short screens: the pictures at their own size
    const fw = Math.floor((w - 20) / across), fh = small ? 54 : 86;
    forms.forEach((form, i) => {
      const fx = x + 10 + (i % across) * fw, gy = gy0 + Math.floor(i / across) * (fh + 3), got = page?.forms[form];
      this.box(fx + 1, gy, fw - 3, fh, { chosen: form === this.form, fill: got ? FOUND : EMPTY, line: got ? 0xe8a52e : 0xdcc4a8, onTap: () => { this.form = form; sfx('click'); this.redraw(); } });
      this.adult(c, form, fx + fw / 2 - 1, gy + fh - 13, !got, small ? 1 : 2);
      this.text(fx + fw / 2 - 1, gy + fh - 11, gameState.evo.forms[form].name, { origin: [0.5, 0] });
    });

    const def = this.form && gameState.evo.forms[this.form];
    const got = page?.forms[this.form];
    const about = !def ? `${TOUCH ? 'Tap' : 'Click'} a form to see how to raise it. Pets get their form when they grow up (7 days).`
      : got ? `${def.name} ${c.species}: ${got.name}, ${shortDate(got.at)}. ${def.description}`
      : `${def.name}, not found yet. ${def.hint}`;
    this.text(x + 12, tall ? gy0 + Math.ceil(forms.length / across) * (fh + 3) + 4 : top + 172, about, { maxWidth: w - 24 });
  }

  /**
   * The rare forms (ADR-51): every creature can take each one. Each says plainly what it takes; on the
   * page of the creature the player is with, it also shows how far that pet is, and can change it.
   */
  rarePage(c, page, gy0, p) {
    const { x, w, h, top } = this.area;
    const { tall } = view;
    const evo = gameState.evo;
    const forms = evo.rareOrder;
    const across = tall ? 3 : forms.length;
    const small = tall && h < 440;
    const fw = Math.floor((w - 20) / across), fh = small ? 54 : 86;
    forms.forEach((form, i) => {
      const fx = x + 10 + (i % across) * fw, gy = gy0 + Math.floor(i / across) * (fh + 3), got = page?.forms[form];
      this.box(fx + 1, gy, fw - 3, fh, { chosen: form === this.form, fill: got ? FOUND : EMPTY, line: got ? 0xe8a52e : 0xdcc4a8, onTap: () => { this.form = form; sfx('click'); this.redraw(); } });
      const stage = (evo.forms[form].stages ?? ['adult']).includes('adult') ? 'adult' : 'elder';
      this.adult(c, form, fx + fw / 2 - 1, gy + fh - 13, !got, small ? 1 : 2, stage);
      this.text(fx + fw / 2 - 1, gy + fh - 11, evo.forms[form].name, { origin: [0.5, 0] });
    });
    const ty = tall ? gy0 + Math.ceil(forms.length / across) * (fh + 3) + 4 : top + 172;
    const def = this.form && evo.forms[this.form];
    if (!def) {
      this.text(x + 12, ty, `Rare forms ${p.rare}/${p.allRare}. ${TOUCH ? 'Tap' : 'Click'} one to see what it takes. A pet that gets there can choose to change.`, { maxWidth: w - 24 });
      return;
    }
    const got = page?.forms[this.form];
    const pet = gameState.pet;
    const mine = pet && pet.creatureId === this.creature;
    const status = mine ? gameState.rareStatus(pet).find((r) => r.form === this.form) : null;
    // found: who and what it is like; not yet: what it takes, and how far the pet here is
    let text = got ? `${def.name} ${c.species}: ${got.name}, ${shortDate(got.at)}. ${def.description}` : `${def.name}: ${def.hint}`;
    if (status?.current) text += ` ${pet.name} is one!`;
    else if (status) text += ` ${pet.name}: ${goalText(status.goal)}.`;
    const can = mine && gameState.canTakeRare(this.form);
    const t = this.text(x + 12, ty, text, { maxWidth: w - (can && !tall ? 150 : 24) });
    if (can) {
      const bx = tall ? x + w / 2 : x + w - 72, by = tall ? ty + t.textHeight + 14 : ty + 8;
      this.button = new PixelButton(this.scene, bx, by, tall ? 180 : 128, 20, `Make ${pet.name} ${def.name}`, () => {
        if (!gameState.takeRareForm(this.form)) return;
        sfx('sparkle');
        this.journal.close?.();
      });
      this.content.add(this.button);
    }
  }

  /** The looks seen of a creature (ADR-51): coat patterns as pictures, eye colours as dots. */
  looksPage(c, page, gy0, p) {
    const s = this.scene;
    const { x, w, top } = this.area;
    const { tall } = view;
    const cfg = Data.looks;
    const seen = page?.looks ?? { patterns: {}, eyes: {} };
    const ids = Object.keys(cfg.patterns);
    const across = tall ? 3 : ids.length;
    const fw = Math.floor((w - 20) / across), fh = 50;
    ids.forEach((id, i) => {
      const fx = x + 10 + (i % across) * fw, gy = gy0 + Math.floor(i / across) * (fh + 3), got = !!seen.patterns[id];
      this.box(fx + 1, gy, fw - 3, fh, { fill: got ? FOUND : EMPTY, line: got ? 0xe8a52e : 0xdcc4a8 });
      this.lookPicture(c, { pattern: id, eyes: 'ink' }, fx + fw / 2 - 1, gy + fh - 12, !got);
      this.text(fx + fw / 2 - 1, gy + fh - 11, got ? cfg.patterns[id].name : '???', { origin: [0.5, 0] });
    });
    let y = gy0 + Math.ceil(ids.length / across) * (fh + 3) + 4;
    this.text(x + 12, y, 'Eyes');
    Object.entries(cfg.eyes).forEach(([id, e], i) => {
      const ex = x + (tall ? 50 : 56) + i * (tall ? 34 : 60), got = !!seen.eyes[id];
      const col = e.color ? Phaser.Display.Color.HexStringToColor(e.color).color : 0x2b1d2e;
      this.content.add(s.add.rectangle(ex, y + 4, 8, 8, got ? col : SHADOW).setStrokeStyle(1, 0x2b1d2e));
      if (!tall) this.text(ex + 7, y, got ? e.name : '???');
    });
    y += tall ? 14 : 14;
    const total = Object.keys(cfg.patterns).length + Object.keys(cfg.eyes).length;
    const here = Object.keys(seen.patterns).length + Object.keys(seen.eyes).length;
    this.text(x + 12, Math.max(y, tall ? y : top + 172), `Looks of this creature ${here}/${total}, all creatures ${p.looks}/${p.allLooks}. Every pet hatches with its own coat and eyes, so hatch more to see them all.`, { maxWidth: w - 24 });
  }

  /** A creature as a child with a coat pattern; only its shadow when nobody had that coat yet. */
  lookPicture(creature, look, x, y, shadow) {
    const s = this.scene;
    const def = creature.sprites.child ?? creature.sprites.baby;
    const holder = s.add.container(0, 0);
    this.content.add(holder);
    ensureSheets(s, [def], creature).then((ok) => {
      if (!ok || !holder.active || !holder.scene) return;
      const img = s.make.sprite({ x, y, key: def.key, frame: 0 }, false).setOrigin(0.5, 1);
      holder.add(img);
      if (shadow) return img.setTintFill(SHADOW);
      new LookCover(s, img, { container: holder }).set(look);
    });
  }

  /** A grown-up form; only its shadow when the player never had one. */
  adult(creature, form, x, y, shadow, scale = 2, stage = 'adult') {
    const s = this.scene;
    const def = creature.sprites[spriteName(stage, form)] ?? creature.sprites.baby;
    const holder = s.add.container(0, 0);
    this.content.add(holder);
    ensureSheets(s, [def], creature).then((ok) => {
      if (!ok || !holder.active || !holder.scene) return; // another page by now
      const img = s.make.sprite({ x, y, key: def.key, frame: 0 }, false).setOrigin(0.5, 1).setScale(scale);
      if (shadow) img.setTintFill(SHADOW);
      else img.play(animKey(def.key, 'idle'));
      holder.add(img);
      if (!shadow) img.addToUpdateList?.();
    });
  }
}
