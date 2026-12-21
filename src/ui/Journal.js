import Phaser from 'phaser';
import { COLORS, EVENTS } from '../config/constants.js';
import { view } from '../config/view.js';
import { TOUCH } from '../config/device.js';
import { gameState } from '../core/GameState.js';
import { formatAge, formatDuration } from '../systems/TimeSystem.js';
import { nextStageInfo, formScores } from '../systems/EvolutionSystem.js';
import { personalityLabel } from '../systems/PersonalitySystem.js';
import { dailyProgress, achievementProgress, fillName } from '../systems/ProgressionSystem.js';
import { Data, frameIndex } from '../data/index.js';
import { memoryStyle, milestones, PHOTO_W, PHOTO_H } from '../systems/PhotoSystem.js';
import { sfx } from '../systems/sfx.js';
import { addPhoto } from './PhotoView.js';
import { NineSlice } from './NineSlice.js';
import { PixelText } from './PixelText.js';
import { PixelButton } from './PixelButton.js';
import { addPortrait } from './WardrobeMenu.js';
import { FamilyPages } from './FamilyPages.js';

const TABS = [['profile', 'Profile'], ['family', 'Family'], ['memories', 'Memories'], ['album', 'Album'], ['likes', 'Likes'], ['finds', 'Finds'], ['awards', 'Awards']];
const STAMPS_W = 112; // the milestone stamps left of the memory list (upright: above it)
// Where the pages are. Laid out every time the journal opens: upright it is a tall, narrow book.
let X, Y, W, H, TOP, LIST_TOP, LIST_BOTTOM, CHARS, AWARDS_PER_PAGE, AWARD_H, PHOTO_COLS, PHOTOS_PER_PAGE;
function place() {
  const { tall } = view;
  [X, Y, W, H] = tall ? [4, 4, view.w - 8, view.h - 8] : [24, 14, view.w - 48, view.h - 28];
  TOP = Y + (tall ? 56 : 32); // under the tabs
  LIST_TOP = TOP + (tall ? 98 : 0);
  LIST_BOTTOM = Y + H - (tall ? 32 : 26);
  CHARS = tall ? 29 : 40; // letters on a line of the memory list
  AWARD_H = tall ? 16 : 11;
  AWARDS_PER_PAGE = tall ? Math.floor((Y + H - 32 - (TOP + 108)) / AWARD_H) : 22;
  PHOTO_COLS = tall ? 2 : 4;
  PHOTOS_PER_PAGE = PHOTO_COLS * (tall ? Math.floor((LIST_BOTTOM - TOP) / (PHOTO_H + 24)) : 2);
}
const lineH = (text) => 4 + 9 * Math.max(1, Math.ceil(text.length / CHARS)); // (an estimate)

/** Split the memory list into pages that fit the panel (long entries wrap to two lines). */
function paginate(memories) {
  const pages = [[]];
  let y = LIST_TOP;
  for (const m of memories) {
    if (y + lineH(m.text) > LIST_BOTTOM && pages.at(-1).length) {
      pages.push([]);
      y = LIST_TOP;
    }
    pages.at(-1).push(m);
    y += lineH(m.text);
  }
  return pages;
}
const shortDate = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/**
 * The pet journal (Phase 5, brief: "Display these memories in a pet journal"): profile with age,
 * personality (as far as discovered) and evolution progress; the family and the collection book
 * (FamilyPages); the memory book; likes and dislikes.
 * Read-only view of GameState.
 */
export class Journal {
  constructor(scene) {
    this.scene = scene;
    place();
    this.tab = 'profile';
    this.page = 0;
    this.pagesOfFamily = new FamilyPages(this, { x: X, y: Y, w: W, h: H, top: TOP });
    gameState.events.emit(EVENTS.UI_MODAL, true);
    this.layer = scene.add.container(0, 0).setDepth(96);
    const dim = scene.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0.55).setOrigin(0).setInteractive();
    dim.on('pointerdown', () => this.close());
    const bg = new NineSlice(scene, X, Y, W, H, 'panels', 0);
    bg.setInteractive(new Phaser.Geom.Rectangle(0, 0, W, H), Phaser.Geom.Rectangle.Contains);
    this.layer.add([dim, bg]);
    this.tabButtons = TABS.map(([id, label], i) => {
      const b = view.tall
        ? new PixelButton(scene, X + 38 + (i % 4) * 62, Y + 16 + Math.floor(i / 4) * 23, 60, 21, label, () => this.open(id))
        : new PixelButton(scene, X + 35 + i * 56, Y + 15, 55, 18, label, () => this.open(id));
      this.layer.add(b);
      return { id, b };
    });
    const close = view.tall
      ? new PixelButton(scene, X + 38 + 3 * 62, Y + 39, 60, 21, 'Close', () => this.close())
      : new PixelButton(scene, X + W - 16, Y + 15, 22, 18, 'x', () => this.close());
    this.layer.add(close);
    this.content = scene.add.container(0, 0);
    this.layer.add(this.content);

    this.onKey = (e) => {
      const i = TABS.findIndex(([id]) => id === this.tab);
      if (this.viewer) return this.closeViewer();
      if (e.key === 'ArrowLeft') this.open(TABS[(i + TABS.length - 1) % TABS.length][0]);
      else if (e.key === 'ArrowRight') this.open(TABS[(i + 1) % TABS.length][0]);
      else if (this.tab === 'family') this.pagesOfFamily.key(e.key);
      else if (e.key === 'ArrowUp') this.turnPage(-1);
      else if (e.key === 'ArrowDown') this.turnPage(1);
    };
    scene.input.keyboard.on('keydown', this.onKey);
    this.show('profile');
  }

  /** What is open, to open it again after the phone was turned. */
  get bookmark() {
    const { view: part, page, selected, creature, form } = this.pagesOfFamily;
    return { tab: this.tab, page: this.page, photo: this.viewing ?? null, family: { view: part, page, selected, creature, form } };
  }

  turnTo({ tab, page, photo, family }) {
    Object.assign(this.pagesOfFamily, family);
    this.tab = tab;
    this.page = Math.min(page, this.pages - 1);
    this.show(tab);
    const memory = photo && this.photos.find((m) => m.id === photo);
    if (memory) this.view(memory);
  }

  /** Leaf through to another tab. */
  open(tab) {
    if (tab === this.tab) return;
    const order = (id) => TABS.findIndex(([t]) => t === id);
    const dir = order(tab) > order(this.tab) ? 1 : -1;
    this.show(tab);
    this.turnLeaf(dir);
  }

  /** A sheet of paper swings over the new page (dir 1 = forward). */
  turnLeaf(dir) {
    sfx('page');
    this.leaf?.destroy();
    const s = this.scene;
    const top = TOP - 5, h = Y + H - 5 - top, w = W - 10;
    const leaf = (this.leaf = s.add.container(dir > 0 ? X + 5 : X + 5 + w, top));
    const paper = s.add.rectangle(0, 0, w, h, 0xfff3e0).setOrigin(dir > 0 ? 0 : 1, 0);
    const shade = s.add.rectangle(dir > 0 ? w : -w, 0, 10, h, 0xd8bfa4, 0.8).setOrigin(dir > 0 ? 1 : 0, 0);
    const edge = s.add.rectangle(dir > 0 ? w : -w, 0, 1, h, 0xb8987a).setOrigin(dir > 0 ? 1 : 0, 0);
    leaf.add([paper, shade, edge]);
    this.layer.add(leaf);
    s.tweens.add({ targets: leaf, scaleX: 0, duration: 230, ease: 'Quad.In', onComplete: () => leaf.destroy() });
  }

  show(tab) {
    if (tab !== this.tab) this.page = 0;
    this.pagesOfFamily.live = null;
    this.tab = tab;
    for (const { id, b } of this.tabButtons) b.setAlpha(id === tab ? 1 : 0.7);
    this.content.removeAll(true);
    this[tab]();
  }

  text(x, y, str, opts = {}) {
    const t = new PixelText(this.scene, x, y, str, { ink: true, ...opts });
    this.content.add(t);
    return t;
  }

  bar(x, y, w, fraction, color) {
    const s = this.scene;
    this.content.add(s.add.rectangle(x, y, w + 2, 6, COLORS.ink).setOrigin(0));
    this.content.add(s.add.rectangle(x + 1, y + 1, w, 4, 0xe8d8c8).setOrigin(0));
    const fw = Math.round(Math.max(0, Math.min(1, fraction)) * w);
    if (fw > 0) this.content.add(s.add.rectangle(x + 1, y + 1, fw, 4, color).setOrigin(0));
  }

  // ------------------------------------------------------------------ profile
  profile() {
    const s = this.scene;
    const pet = gameState.pet;
    const creature = gameState.creature;
    const now = Date.now();

    // portrait
    const { tall } = view;
    this.portraitFrame(X + (tall ? 10 : 14), TOP, 96, 82);
    addPortrait(s, this.content, X + (tall ? 58 : 62), TOP + 74);
    const [nx, ny, o] = tall ? [X + 120, TOP + 1, 0] : [X + 62, Y + 122, 0.5]; // name and numbers: beside or below it
    this.text(nx, ny, pet.name, { origin: [o, 0] });
    this.text(nx, ny + 11, gameState.formName, { origin: [o, 0] });
    this.content.add(new PixelButton(s, tall ? X + 160 : X + 62, tall ? TOP + 36 : Y + 208, tall ? 80 : 72, tall ? 22 : 18, 'Rename', () => s.openRename()));
    const ix = tall ? X + 125 : X + 20, iy = tall ? TOP + 56 : Y + 156, step = tall ? 12 : 14;
    const all = milestones(Data.memories, gameState.data.memories);
    this.content.add(s.add.image(ix, iy, 'icons', frameIndex('icons', 'star')));
    this.text(ix + 10, iy - 3, `Milestones ${all.filter((m) => m.memory).length}/${all.length}`);
    this.content.add(s.add.image(ix, iy + step, 'icons', frameIndex('icons', 'camera')));
    this.text(ix + 10, iy + step - 3, `Photos ${this.photos.length}`);
    this.content.add(s.add.image(ix, iy + step * 2, 'icons', frameIndex('icons', 'book')));
    this.text(ix + 10, iy + step * 2 - 3, `Memories ${gameState.data.memories.length}`);

    // facts
    const cx = X + (tall ? 12 : 128);
    const vx = cx + 72; // value column
    const row = !tall ? 12 : H > 440 ? 18 : 14;
    let y = tall ? TOP + 96 : Y + 32;
    const line = (label, value) => {
      this.text(cx, y, label);
      this.text(vx, y, value);
      y += row;
    };
    const stageLabel = gameState.stageDef?.label ?? pet.stage;
    line('Stage', `${stageLabel}, ${formatAge(now - pet.bornAt)} old`);
    line('Born', new Date(pet.bornAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }));
    const next = nextStageInfo(creature, pet, now);
    if (next) {
      const label = gameState.evo.stages[next.stage]?.label ?? next.stage;
      this.text(cx, y, 'Next');
      this.text(vx, y, `${label} in ${formatDuration(next.inHours * 3_600_000)}`);
      this.bar(vx + 112, y + 1, 60, next.progress, COLORS.gold);
      y += row;
    } else {
      line('Next', 'Fully grown');
    }
    const rec = pet.personality;
    const cfg = gameState.personalityConfig;
    const clues = rec.revealed ? '' : `  (clues ${rec.clues.primary}/${cfg.revealAt})`;
    this.text(cx, y, 'Personality');
    const who = this.text(vx, y, personalityLabel(rec, gameState.content.personalities) + clues, { maxWidth: X + W - vx - 10 });
    y += tall ? who.textHeight + 6 : rec.hinted && !rec.revealed ? 22 : 12;
    const rel = pet.relationship ?? { streak: 0, best: 0 };
    line('Together', `${rel.streak} day${rel.streak === 1 ? '' : 's'} in a row (best ${rel.best})`);
    // bond (ADR-47): the long-term relationship, and what the next level brings
    const bond = gameState.bond;
    if (bond) {
      this.text(cx, y, 'Bond');
      this.text(vx, y, bond.name);
      this.bar(vx + 112, y + 1, 60, bond.progress, COLORS.rose);
      y += row;
      const nextText = this.text(cx, y, bond.next ? `Next: ${bond.next.name}. ${bond.next.unlock}` : `${bond.unlock}.`, { color: COLORS.mutedInk, shadow: false, maxWidth: X + W - cx - 10 });
      y += Math.max(row, nextText.textHeight + (tall ? 6 : 2));
    }

    // evolution progress
    y += 6;
    const evolved = pet.evolution?.form;
    this.text(cx, y, evolved ? `Evolved into: ${gameState.formName}` : 'Growing up to be... (evolves as an adult)');
    y += 13;
    const scores = formScores(pet, creature, gameState.evo, now);
    const top = Math.max(0.01, ...scores.map((f) => f.score));
    const lead = evolved ?? scores[0].form;
    // forms side by side in two columns so the hint for the leading one fits underneath
    scores.forEach(({ form, score }, i) => {
      const f = gameState.evo.forms[form];
      const hi = form === lead;
      const fx = cx + (i % 2) * (tall ? 122 : 150);
      const fy = y + Math.floor(i / 2) * row;
      this.text(fx, fy, `${hi ? '>' : ' '} ${f.name}`);
      this.bar(fx + 56, fy + 1, tall ? 54 : 80, evolved ? (hi ? 1 : 0.15) : score / top, hi ? COLORS.gold : COLORS.peach);
    });
    y += Math.ceil(scores.length / 2) * row + 4;
    const lf = gameState.evo.forms[lead];
    this.text(cx, y, evolved ? lf.description : `Leaning ${lf.name}: ${lf.hint}`, { maxWidth: X + W - cx - 10 });
  }

  /** A wooden picture frame with the bedroom wallpaper behind the pet. */
  portraitFrame(x, y, w, h) {
    const s = this.scene;
    const c = this.content;
    const wall = gameState.rooms.bedroom?.surfaces.wallpaper?.texture ?? 'wallpaper_rose_stripes';
    c.add(s.add.rectangle(x - 1, y - 1, w + 2, h + 2, COLORS.ink).setOrigin(0));
    c.add(s.add.rectangle(x, y, w, h, 0xb9784a).setOrigin(0));
    c.add(s.add.rectangle(x, y, w, 2, 0xd89a66).setOrigin(0));
    c.add(s.add.rectangle(x, y + h - 2, w, 2, 0x8e5530).setOrigin(0));
    c.add(s.add.rectangle(x + 5, y + 5, w - 10, h - 10, COLORS.ink).setOrigin(0));
    c.add(s.add.tileSprite(x + 6, y + 6, w - 12, h - 12, wall).setOrigin(0));
    c.add(s.add.rectangle(x + 6, y + h - 18, w - 12, 12, 0xd9a878).setOrigin(0));
    c.add(s.add.rectangle(x + 6, y + h - 18, w - 12, 1, 0xa87448).setOrigin(0));
    for (const [cx, cy] of [[x + 2, y + 2], [x + w - 3, y + 2], [x + 2, y + h - 3], [x + w - 3, y + h - 3]]) c.add(s.add.rectangle(cx, cy, 2, 2, COLORS.gold));
  }

  family() { this.pagesOfFamily.draw(); }

  // ------------------------------------------------------------------ memories
  memories() {
    this.stamps();
    const s = this.scene;
    const book = paginate([...gameState.data.memories].reverse());
    const pages = book.length;
    this.page = Math.min(this.page, pages - 1);
    const list = book[this.page];
    const side = view.tall ? -4 : STAMPS_W; // what the stamps take away on the left
    const x = X + side + 14;
    let y = LIST_TOP;
    for (const m of list) {
      const h = lineH(m.text);
      if (m.id === this.marked) this.content.add(s.add.rectangle(x - 4, y - 2, W - side - 18, h, 0xffe6a8).setOrigin(0));
      this.content.add(s.add.image(x + 4, y + 3, 'icons', frameIndex('icons', memoryStyle(Data.memories, m.type).icon)));
      this.text(x + 14, y, shortDate(m.at));
      this.text(x + 50, y, m.text, { maxWidth: W - side - (view.tall ? 88 : 96) });
      if (m.photo) {
        const cam = s.add.image(X + W - 16, y + 3, 'icons', frameIndex('icons', 'camera'));
        const hit = s.add.zone(x - 4, y - 2, W - side - 18, h).setOrigin(0).setInteractive({ useHandCursor: true });
        hit.on('pointerup', () => this.view(m));
        this.content.add([cam, hit]);
      }
      y += h;
    }
    if (!list.length) this.text(x, y, 'No memories yet.');
    this.pager(view.tall ? X + W / 2 : X + STAMPS_W + (W - STAMPS_W) / 2, Y + H - 16, pages);
  }

  /** Milestones as stamps: collected ones in colour; tap one to find it in the book. */
  stamps() {
    const s = this.scene;
    const all = milestones(Data.memories, gameState.data.memories);
    const cols = view.tall ? 6 : 3, gap = view.tall ? 9 : 2;
    this.text(X + 12, TOP, `Milestones ${all.filter((m) => m.memory).length}/${all.length}`);
    const size = 32;
    all.forEach((m, i) => {
      const x = X + 12 + (i % cols) * (size + gap), y = TOP + 14 + Math.floor(i / cols) * (size + 2);
      const got = !!m.memory;
      const box = s.add.rectangle(x, y, size, size, got ? 0xfff6c2 : 0xf3e3d0).setOrigin(0).setStrokeStyle(1, got ? 0xe8a52e : 0xdcc4a8).setInteractive({ useHandCursor: got });
      const icon = s.add.image(x + size / 2, y + size / 2, 'icons', frameIndex('icons', m.icon)).setScale(2);
      if (!got) icon.setTintFill(0xdcc9b2);
      const about = () => this.stampHint?.setText(got ? `${m.label}: ${shortDate(m.memory.at)}` : `${m.label}: not yet`);
      box.on('pointerover', about);
      box.on('pointerup', () => {
        if (got) this.find(m.memory);
        about();
      });
      this.content.add([box, icon]);
    });
    this.stampHint = this.text(X + 12, TOP + 14 + Math.ceil(all.length / cols) * (size + 2) + 2, 'Tap a stamp to look it up.', { maxWidth: view.tall ? W - 24 : STAMPS_W - 4 });
  }

  /** Turn to the page with this memory and mark it. */
  find(memory) {
    const page = paginate([...gameState.data.memories].reverse()).findIndex((p) => p.some((m) => m.id === memory.id));
    const dir = Math.sign(page - this.page);
    this.marked = memory.id;
    this.page = Math.max(0, page);
    this.show('memories');
    if (dir) this.turnLeaf(dir);
  }

  // ------------------------------------------------------------------ photo album
  get photos() {
    return gameState.data.memories.filter((m) => m.photo).reverse();
  }

  album() {
    const photos = this.photos;
    const pages = Math.max(1, Math.ceil(photos.length / PHOTOS_PER_PAGE));
    this.page = Math.min(this.page, pages - 1);
    const w = PHOTO_W + 6, h = PHOTO_H + 19;
    photos.slice(this.page * PHOTOS_PER_PAGE, (this.page + 1) * PHOTOS_PER_PAGE).forEach((m, i) => {
      const x = view.tall ? X + W / 2 - w - 6 + (i % 2) * (w + 12) : X + 8 + (i % 4) * (w + 3);
      const y = TOP - 1 + Math.floor(i / PHOTO_COLS) * (h + 5);
      this.polaroid(this.content, x, y, m, shortDate(m.at), () => this.view(m));
    });
    if (!photos.length) this.text(X + W / 2, Y + 100, `No photos yet. Special moments with ${gameState.pet.name} are photographed by themselves.`, { origin: [0.5, 0], maxWidth: Math.min(260, W - 30), align: 'center' });
    this.content.add(new PixelButton(this.scene, X + 62, Y + H - 15, 104, 20, 'Take a photo', () => {
      this.close();
      gameState.events.emit(EVENTS.TAKE_PHOTO);
    }, { icon: frameIndex('icons', 'camera') }));
    this.pager(X + W / 2 + 60, Y + H - 16, pages);
  }

  /** A print with a white border and a caption; scale 1 in the album, 2 in the viewer. */
  polaroid(container, x, y, memory, caption, onTap = null, scale = 1) {
    const s = this.scene;
    const w = PHOTO_W * scale + 6, h = PHOTO_H * scale + 19;
    container.add(s.add.rectangle(x + 2, y + 2, w, h, 0xcbb196).setOrigin(0));
    const card = s.add.rectangle(x, y, w, h, 0xffffff).setOrigin(0).setStrokeStyle(1, 0xc9ab8c);
    container.add(card);
    addPhoto(s, container, x + 3, y + 3, memory.photo, scale);
    container.add(s.add.image(x + 9, y + h - 8, 'icons', frameIndex('icons', memoryStyle(Data.memories, memory.type).icon)));
    container.add(new PixelText(s, x + 18, y + h - 11, caption, { ink: true }));
    if (onTap) {
      card.setInteractive({ useHandCursor: true });
      card.on('pointerup', onTap);
    }
    return card;
  }

  /** One photo, large, with its story. */
  view(memory) {
    this.closeViewer();
    this.viewing = memory.id;
    sfx('page');
    const s = this.scene;
    const { tall } = view;
    const v = (this.viewer = s.add.container(0, 0));
    this.layer.add(v);
    const dim = s.add.rectangle(0, 0, view.w, view.h, COLORS.night, 0.85).setOrigin(0).setInteractive();
    dim.on('pointerup', () => this.closeViewer());
    v.add(dim);
    const w = PHOTO_W * 2 + 6;
    const x = Math.round(view.w / 2 - w / 2), y = tall ? Math.round(view.h * 0.16) : 22;
    const by = view.h - (tall ? 40 : 28); // the buttons
    const date = new Date(memory.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    this.polaroid(v, x, y, memory, date, null, 2);
    const story = new PixelText(s, view.w / 2, y + 156, memory.text, { color: COLORS.cream, origin: [0.5, 0], maxWidth: Math.min(300, view.w - 30), align: 'center' });
    v.add(story);
    const list = this.photos;
    const i = list.findIndex((m) => m.id === memory.id);
    if (i > 0) v.add(new PixelButton(s, tall ? 20 : x - 26, tall ? by : y + 70, tall ? 30 : 24, 28, '<', () => this.view(list[i - 1])));
    if (i < list.length - 1) v.add(new PixelButton(s, tall ? view.w - 20 : x + w + 26, tall ? by : y + 70, tall ? 30 : 24, 28, '>', () => this.view(list[i + 1])));
    v.add(new PixelButton(s, view.w / 2 - (tall ? 47 : 48), by, 88, tall ? 28 : 20, 'Back', () => this.closeViewer()));
    const bin = new PixelButton(s, view.w / 2 + (tall ? 47 : 48), by, 88, tall ? 28 : 20, 'Throw away', () => {
      if (!bin.sure) {
        bin.sure = true;
        bin.setLabel('Really?');
        return;
      }
      gameState.removePhoto(memory.id);
      gameState.save();
      this.closeViewer();
      this.show(this.tab);
    });
    v.add(bin);
  }

  closeViewer() {
    this.viewer?.destroy();
    this.viewer = null;
    this.viewing = null;
  }

  /** "< Page 1 / 3 >" centred at (cx, cy). */
  pager(cx, cy, pages) {
    this.text(cx, cy - 4, `Page ${this.page + 1} / ${pages}`, { origin: [0.5, 0] });
    if (this.page > 0) this.content.add(new PixelButton(this.scene, cx - 52, cy, 24, 18, '<', () => this.turnPage(-1)));
    if (this.page < pages - 1) this.content.add(new PixelButton(this.scene, cx + 52, cy, 24, 18, '>', () => this.turnPage(1)));
  }

  get pages() {
    if (this.tab === 'memories') return paginate([...gameState.data.memories].reverse()).length;
    if (this.tab === 'album') return Math.max(1, Math.ceil(this.photos.length / PHOTOS_PER_PAGE));
    if (this.tab === 'awards') return Math.ceil(gameState.content.progression.achievements.length / AWARDS_PER_PAGE);
    return 1;
  }

  turnPage(d) {
    const pages = this.pages;
    const next = Phaser.Math.Clamp(this.page + d, 0, pages - 1);
    if (next === this.page) return;
    this.page = next;
    this.show(this.tab);
    this.turnLeaf(d);
  }

  // ------------------------------------------------------------------ likes
  likes() {
    const s = this.scene;
    const pet = gameState.pet;
    const creature = gameState.creature;
    const prefs = pet.preferences ?? {};
    // upright the answers go below the question
    const { tall } = view;
    const vx = X + (tall ? 20 : 120), drop = tall ? 14 : 0, colW = tall ? 118 : 110;
    let y = TOP + 2;
    const foodRow = (title, ids, known) => {
      this.text(X + 12, y, title);
      y += tall ? 16 : 0;
      let x = vx;
      for (const id of ids) {
        const found = known.includes(id);
        const def = gameState.itemDef(id);
        this.content.add(s.add.rectangle(x, y - 3, 16, 16, 0xfff1dc).setOrigin(0).setStrokeStyle(1, 0xdcae84));
        if (found) {
          this.content.add(s.add.image(x + 8, y + 5, 'food', def.icon).setScale(0.75));
          this.text(x + 20, y, def.name);
        } else {
          this.text(x + 6, y, '?');
          this.text(x + 20, y, '???');
        }
        x += colW;
      }
      y += tall ? 26 : 22;
    };
    foodRow('Favourite foods', creature.favoriteFoods ?? [], prefs.discoveredFoods ?? []);
    foodRow('Dislikes', creature.dislikedFoods ?? [], prefs.dislikedFoods ?? []);

    this.text(X + 12, y, 'Favourite pastimes');
    y += drop;
    let x = vx;
    for (const kind of creature.favoriteActivities ?? []) {
      const found = prefs.discoveredActivities?.includes(kind);
      this.text(x, y, found ? gameState.content.preferences.kinds[kind]?.label ?? kind : '???');
      x += colW;
    }
    y += tall ? 22 : 20;

    this.text(X + 12, y, 'Favourite toy');
    this.text(X + 120, y, prefs.favoriteToy ? gameState.toyName(prefs.favoriteToy) : '???');
    y += 20;

    this.text(X + 12, y, 'Does most often');
    const counts = Object.entries(prefs.pastimes ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
    y += drop;
    this.text(vx, y, counts.length
      ? counts.map(([k, n]) => `${gameState.content.preferences.kinds[k]?.label ?? k} (${n})`).join(', ')
      : 'Not much yet', { maxWidth: X + W - vx - 12 });
    y += tall ? 36 : 24;
    const tip = ['Tip: favourites are discovered by trying things. Watch what makes', `${pet.name} happiest, and what it does when left alone.`];
    if (tall) this.text(X + 12, y, tip.join(' '), { maxWidth: W - 24 });
    else tip.forEach((t, i) => this.text(X + 12, y + i * 11, t, { maxWidth: W - 24 }));
  }

  // ------------------------------------------------------------------ treasures & tricks
  finds() {
    const s = this.scene;
    const { treasures, rarities } = gameState.gardenCfg;
    const found = gameState.collection;
    const ids = Object.keys(treasures);
    const { tall } = view;
    this.text(X + 12, TOP, `Treasures ${ids.filter((id) => found[id]).length}/${ids.length}`);
    const cw = 50, ch = 40, cols = tall ? 5 : 8, x0 = X + (W - cw * cols) / 2;
    const about = (id) => {
      const t = treasures[id], r = rarities[t.rarity];
      this.hint.setText(found[id] ? `${t.name} (${r.label.toLowerCase()}, found ${found[id]}x): ${t.description}` : `Something ${r.label.toLowerCase()} is still buried in the garden.`);
    };
    ids.forEach((id, i) => {
      const cx = x0 + (i % cols) * cw, cy = TOP + 14 + Math.floor(i / cols) * ch;
      const has = found[id] > 0;
      const slot = s.add.rectangle(cx + 2, cy, cw - 4, ch - 4, has ? 0xfff6c2 : 0xf3e3d0).setOrigin(0).setStrokeStyle(1, has ? 0xe8a52e : 0xdcc4a8).setInteractive();
      slot.on('pointerover', () => about(id));
      slot.on('pointerdown', () => about(id));
      const icon = s.add.image(cx + cw / 2, cy + 15, 'food', treasures[id].icon);
      if (!has) icon.setTintFill(0xd2bda6);
      this.content.add([slot, icon]);
      this.text(cx + cw / 2, cy + 26, has ? `x${found[id]}` : '?', { origin: [0.5, 0] });
    });
    const under = TOP + 18 + Math.ceil(ids.length / cols) * ch;
    this.hint = this.text(X + 12, under, `${TOUCH ? 'Tap' : 'Point at'} a treasure to read about it. Dig in the garden to find more.`, { maxWidth: W - 24 });

    let y = under + (tall ? 36 : 30);
    const tricks = gameState.tricks;
    this.text(X + 12, y, `Tricks ${tricks.filter((t) => t.learned).length}/${tricks.length}`);
    y += 14;
    tricks.forEach((t, i) => {
      const per = tall ? 2 : 3, tx = X + 12 + (i % per) * (tall ? 124 : 140), ty = y + Math.floor(i / per) * 14;
      this.text(tx, ty, t.def.name);
      this.bar(tx + 66, ty + 1, 50, t.progress, t.learned ? COLORS.gold : COLORS.peach);
    });
    this.text(X + 12, tall ? y + Math.ceil(tricks.length / 2) * 14 + 8 : Y + H - 16, tricks.every((t) => t.learned) ? `${gameState.pet.name} knows every trick there is!` : 'Practise on the show stage in the playroom.');
  }

  // ------------------------------------------------------------------ awards (Phase 6)
  awards() {
    const s = this.scene;
    const prog = gameState.content.progression;
    const name = gameState.pet.name;
    const { tall } = view;
    let y = TOP;
    const daily = dailyProgress(gameState.data, prog);
    const allDone = gameState.data.player.daily?.allDone;
    this.text(X + 12, y, allDone ? `Today's tasks: all done! (+${prog.daily.allDoneBonus} bonus)` : `Today's tasks (all done: +${prog.daily.allDoneBonus} bonus)`);
    y += 12;
    for (const t of daily) {
      this.content.add(s.add.image(X + 18, y + 3, 'icons', frameIndex('icons', t.done ? 'star' : 'scroll')).setAlpha(t.done ? 1 : 0.8));
      this.text(X + 28, y, fillName(t.def.text, name));
      if (tall) y += 11; // the bar goes below the text
      this.bar(X + (tall ? 28 : 230), y + 1, tall ? 130 : 70, t.value / t.goal, t.done ? COLORS.gold : COLORS.peach);
      this.text(X + (tall ? 170 : 306), y, `${t.value}/${t.goal}`);
      this.text(X + (tall ? 206 : 340), y, `+${t.def.reward}`);
      y += tall ? 14 : 11;
    }
    y += 6;
    const list = prog.achievements;
    const got = list.filter((a) => gameState.data.player.achievements?.[a.id]).length;
    this.text(X + 12, y + 1, `Achievements ${got}/${list.length}`);
    this.pager(X + W - (tall ? 68 : 84), y + 4, this.pages);
    y += tall ? 20 : 15;
    list.slice(this.page * AWARDS_PER_PAGE, (this.page + 1) * AWARDS_PER_PAGE).forEach((a, i) => {
      const p = achievementProgress(gameState.data, a);
      const ax = X + 12 + (tall ? 0 : (i % 2) * 206), ay = y + (tall ? i : Math.floor(i / 2)) * AWARD_H;
      this.content.add(s.add.image(ax + 5, ay + 3, 'icons', frameIndex('icons', 'trophy')).setAlpha(p.done ? 1 : 0.25));
      const label = this.text(ax + 13, ay, a.name);
      label.setAlpha(p.done ? 1 : 0.75);
      this.bar(ax + (tall ? 122 : 108), ay + 1, tall ? 70 : 48, p.done ? 1 : p.value / p.goal, p.done ? COLORS.gold : COLORS.peach);
      if (!p.done) this.text(ax + (tall ? 200 : 160), ay, `${p.value}/${p.goal}`);
      // hover shows what it is for
      const hit = s.add.zone(ax, ay - (tall ? 4 : 1), tall ? W - 24 : 200, AWARD_H - (tall ? 0 : 1)).setOrigin(0).setInteractive();
      hit.on('pointerover', () => this.hint?.setText(`${a.name}: ${a.text}  Reward ${a.reward} coins${p.done ? '  (done)' : ''}`));
      this.content.add(hit);
    });
    this.hint = this.text(X + 12, Y + H - (tall ? 28 : 14), `${TOUCH ? 'Tap' : 'Point at'} an achievement to see what it is for.`, { maxWidth: tall ? W - 24 : 0 });
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.pagesOfFamily.destroy();
    this.scene.input.keyboard.off('keydown', this.onKey);
    this.layer.destroy();
    gameState.events.emit(EVENTS.UI_MODAL, false);
    this.onClose?.();
  }

  destroy() {
    this.close();
  }
}
