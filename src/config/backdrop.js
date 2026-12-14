// Phone screens are longer than the game's 16:9. Instead of black bars, the space beside (or above
// and below) the game glows softly in the colours of the room: a tiny copy of the picture, stretched
// over the whole screen by the browser, which blurs it. Costs next to nothing (two 32x18 copies a second).
import Phaser from 'phaser';

const W = 32, H = 18;
const EVERY = 500; // ms

export function installBackdrop(game, canvas, container) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  let last = -Infinity;
  const hasBars = () => window.innerWidth - container.clientWidth > 8 || window.innerHeight - container.clientHeight > 8;
  // right after drawing is the only moment the WebGL picture can be copied
  game.events.on(Phaser.Core.Events.POST_RENDER, () => {
    const now = performance.now();
    if (now - last < EVERY) return;
    const first = last === -Infinity;
    last = now;
    if (!hasBars()) return;
    ctx.globalAlpha = first ? 1 : 0.4; // changes fade in
    ctx.drawImage(game.canvas, 0, 0, W, H);
  });
}
