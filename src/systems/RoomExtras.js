import Phaser from 'phaser';
import { gameState } from '../core/GameState.js';

/**
 * Pictures that belong to a piece of furniture and show what it holds (ADR-50): the plushies on the
 * plush shelf, the newest painting on the easel, the nightlight's colour, a full bird feeder, a fire
 * that is still burning. RoomSystem makes one for every room; it follows the pieces when they move
 * (decorate mode) and is rebuilt when what they show changes.
 */
export class RoomExtras {
  constructor(scene, rooms) {
    this.scene = scene;
    this.rooms = rooms;
    this.objects = [];
    this.refresh();
  }

  refresh() {
    this.clear();
    for (const f of this.rooms.furniture) {
      if (f.def.showcase === 'plush') this.plushShelf(f);
      if (f.def.canvas) this.easel(f);
      if (f.def.category === 'nightlight') this.nightlight(f);
      if (f.hasAction('feedbirds')) f.setState(gameState.feederFull() ? 'full' : 'empty');
      if (f.def.category === 'fireplace') this.fireplace(f);
    }
  }

  add(f, img) {
    img.setData('dx', img.x - f.x).setData('dy', img.y - f.y).setData('owner', f);
    this.objects.push(img);
    return img;
  }

  /** Move a piece's pictures along with it. */
  follow(f) {
    for (const o of this.objects) if (o.getData('owner') === f) o.setPosition(f.x + o.getData('dx'), f.y + o.getData('dy')).setDepth(f.sprite.depth + 0.1);
  }

  /** The plushies the player owns, sitting side by side on the shelf. */
  plushShelf(f) {
    const owned = gameState.plushies;
    const gap = 8.5;
    owned.forEach((id, i) => {
      const x = f.x + (i - (owned.length - 1) / 2) * gap;
      this.add(f, this.scene.add.image(Math.round(x), f.y - 8, 'food', gameState.itemDef(id).icon).setOrigin(0.5, 1).setScale(0.75).setDepth(f.sprite.depth + 0.1));
    });
  }

  /** The newest painting on the easel's canvas. */
  easel(f) {
    const p = gameState.latestPainting;
    if (!p) return;
    const key = paintingTexture(this.scene, p);
    const c = f.def.canvas;
    const scale = Math.min(c.w / p.w, c.h / p.h);
    this.add(f, this.scene.add.image(f.x + c.x + c.w / 2, f.y + c.y + c.h / 2, key).setScale(scale).setDepth(f.sprite.depth + 0.1));
  }

  /** The nightlight shows its colour (or is off); its glow takes the same tint. */
  nightlight(f) {
    const nl = gameState.nightlight;
    f.active = nl.on;
    f.setState(nl.on ? nl.color : 'off');
    const glow = this.rooms.glows?.find((g) => g.furniture === f)?.glow;
    glow?.setTint(Phaser.Display.Color.HexStringToColor(nl.tint).color);
  }

  /** A fire lit a little while ago is still burning when the pet comes back. */
  fireplace(f) {
    const until = this.rooms.current.state.fireUntil ?? 0;
    if (until > Date.now()) this.rooms.setActive(f, true, 'burning');
  }

  clear() {
    for (const o of this.objects) o.destroy();
    this.objects = [];
  }

  destroy() {
    this.clear();
  }
}

/** A painting record as a small texture (one pixel per cell), made once. */
export function paintingTexture(scene, p) {
  const key = `painting_${hash(p.cells + p.palette.join(''))}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, p.w, p.h);
  const ctx = tex.context;
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      ctx.fillStyle = p.palette[Number(p.cells[y * p.w + x])] ?? '#ffffff';
      ctx.fillRect(x, y, 1, 1);
    }
  }
  tex.refresh();
  return key;
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
