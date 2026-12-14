import Phaser from 'phaser';

const PARTS = ['tl', 't', 'tr', 'l', 'c', 'r', 'bl', 'b', 'br'];

/** Slice a spritesheet frame into 9 named sub-frames (once per texture/frame). */
function ensureSliceFrames(texture, frame, size, corner) {
  if (texture.has(`${frame}_c`)) return;
  const base = texture.get(frame);
  const m = size - corner * 2;
  const rects = {
    tl: [0, 0, corner, corner], t: [corner, 0, m, corner], tr: [size - corner, 0, corner, corner],
    l: [0, corner, corner, m], c: [corner, corner, m, m], r: [size - corner, corner, corner, m],
    bl: [0, size - corner, corner, corner], b: [corner, size - corner, m, corner], br: [size - corner, size - corner, corner, corner],
  };
  for (const p of PARTS) {
    const [x, y, w, h] = rects[p];
    texture.add(`${frame}_${p}`, base.sourceIndex, base.cutX + x, base.cutY + y, w, h);
  }
}

/**
 * Nine-slice panel built from plain Images so it works in both WebGL and Canvas renderers.
 * Edge and centre pieces are uniform along their stretch axis, so stretching stays pixel-crisp.
 */
export class NineSlice extends Phaser.GameObjects.Container {
  constructor(scene, x, y, width, height, key, frame = 0, { size = 16, corner = 4 } = {}) {
    super(scene, Math.round(x), Math.round(y));
    this.key = key;
    this.size = size;
    this.corner = corner;
    this.texture = scene.textures.get(key);
    this.parts = {};
    for (const p of PARTS) {
      this.parts[p] = scene.make.image({ x: 0, y: 0, key }, false).setOrigin(0, 0);
      this.add(this.parts[p]);
    }
    this.setFrameIndex(frame);
    this.resize(width, height);
    scene.add.existing(this);
  }

  // The engine takes a container's position as its middle when it looks for taps. Panels are placed by
  // their top left corner, and so are the tap areas given to them.
  get displayOriginX() { return 0; }
  get displayOriginY() { return 0; }

  setFrameIndex(frame) {
    if (this.frameIndex === frame) return this;
    this.frameIndex = frame;
    ensureSliceFrames(this.texture, frame, this.size, this.corner);
    for (const p of PARTS) this.parts[p].setFrame(`${frame}_${p}`);
    return this;
  }

  resize(width, height) {
    const c = this.corner;
    const w = Math.max(c * 2, Math.round(width));
    const h = Math.max(c * 2, Math.round(height));
    this.panelWidth = w;
    this.panelHeight = h;
    const mw = w - c * 2, mh = h - c * 2;
    const P = this.parts;
    P.tl.setPosition(0, 0);
    P.t.setPosition(c, 0).setDisplaySize(mw, c);
    P.tr.setPosition(w - c, 0);
    P.l.setPosition(0, c).setDisplaySize(c, mh);
    P.c.setPosition(c, c).setDisplaySize(mw, mh);
    P.r.setPosition(w - c, c).setDisplaySize(c, mh);
    P.bl.setPosition(0, h - c);
    P.b.setPosition(c, h - c).setDisplaySize(mw, c);
    P.br.setPosition(w - c, h - c);
    this.setSize(w, h);
    return this;
  }
}
