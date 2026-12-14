const GAIN = 1.25; // a short swipe goes a bit further than the finger
const TAP = 4; // game pixels a finger may wobble and still be tapping

/**
 * Left/right control for the catching games. With a mouse the pet goes where you point. A finger would
 * hide the pet that way, so on a touch screen a drag moves the pet along from wherever the finger is;
 * a tap still sends it to that spot. `target` is where the pet should go, or null.
 */
export class SideDrag {
  constructor(scene, { getX, min, max }) {
    this.input = scene.input;
    this.xOf = (p) => scene.cameras?.main.getWorldPoint(p.x, p.y).x ?? p.x; // (the field may be shown smaller)
    this.getX = getX;
    this.clamp = (x) => Math.min(max, Math.max(min, x));
    this.target = null;
    this.grip = null; // { finger, x, moved } while a finger is down
    this.input.on('pointerdown', this.down, this);
    this.input.on('pointermove', this.move, this);
    this.input.on('pointerup', this.up, this);
    this.input.on('pointerupoutside', this.up, this);
  }

  down(p) {
    const at = this.xOf(p);
    if (p.wasTouch) this.grip = { finger: at, x: this.getX(), moved: false };
    else this.target = this.clamp(at);
  }

  move(p) {
    if (!p.isDown) return;
    const g = this.grip;
    const at = this.xOf(p);
    if (!g) {
      this.target = this.clamp(at);
      return;
    }
    if (!g.moved && Math.abs(at - g.finger) < TAP) return;
    g.moved = true;
    const x = g.x + (at - g.finger) * GAIN;
    this.target = this.clamp(x);
    // past the edge: hold on there, so turning back works at once
    if (x !== this.target) Object.assign(g, { finger: at, x: this.target });
  }

  up(p) {
    if (this.grip && !this.grip.moved) this.target = this.clamp(this.xOf(p));
    this.grip = null;
  }

  destroy() {
    this.input.off('pointerdown', this.down, this);
    this.input.off('pointermove', this.move, this);
    this.input.off('pointerup', this.up, this);
    this.input.off('pointerupoutside', this.up, this);
  }
}
