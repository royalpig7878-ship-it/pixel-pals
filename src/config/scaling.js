// Integer ("pixel-perfect") scaling. The canvas always renders at 480x270; its container is
// sized to the largest whole multiple that fits the window, measured in *device* pixels so it
// stays crisp on 125%/150% Windows scaling and high-DPI phones. When snapping to a whole
// multiple would waste too much of the screen (e.g. a phone in portrait), it fills the
// available space instead; nearest-neighbour sampling keeps it pixelated either way.
import { GAME_WIDTH, GAME_HEIGHT } from './constants.js';

export const MIN_INTEGER_FILL = 0.75;

export function computeScale(viewW, viewH, dpr = 1) {
  const fit = Math.min(viewW / GAME_WIDTH, viewH / GAME_HEIGHT);
  const deviceFit = fit * dpr;
  const whole = Math.floor(deviceFit);
  if (whole >= 1 && whole / deviceFit >= MIN_INTEGER_FILL) return whole / dpr;
  return fit;
}

export function installIntegerScaling(game, container) {
  const apply = () => {
    const vv = window.visualViewport;
    const w = vv ? vv.width : window.innerWidth;
    const h = vv ? vv.height : window.innerHeight;
    const scale = computeScale(w, h, window.devicePixelRatio || 1);
    container.style.width = `${GAME_WIDTH * scale}px`;
    container.style.height = `${GAME_HEIGHT * scale}px`;
    game.scale.refresh();
  };
  window.addEventListener('resize', apply);
  window.visualViewport?.addEventListener('resize', apply);
  document.addEventListener('fullscreenchange', () => requestAnimationFrame(apply));
  apply();
  return apply;
}
