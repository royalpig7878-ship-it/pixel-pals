// Sizing. The canvas always renders at 480x270; its container is sized to fit the window.
// On ordinary screens that is the largest whole multiple in *device* pixels, so it stays crisp on
// 125%/150% Windows scaling too. Phone screens are so fine that uneven pixels cannot be seen, and a
// whole multiple would leave bars above and below: there the game fills the full height (or width).
// When a whole multiple would waste too much of an ordinary screen, it fills as well.
import { GAME_WIDTH, GAME_HEIGHT } from './constants.js';

export const MIN_INTEGER_FILL = 0.75;
export const FINE_SCREEN = 2; // device pixels per CSS pixel

export function computeScale(viewW, viewH, dpr = 1) {
  const fit = Math.min(viewW / GAME_WIDTH, viewH / GAME_HEIGHT);
  if (dpr >= FINE_SCREEN) return fit;
  const deviceFit = fit * dpr;
  const whole = Math.floor(deviceFit);
  if (whole >= 1 && whole / deviceFit >= MIN_INTEGER_FILL) return whole / dpr;
  return fit;
}

export function installScaling(game, container) {
  const apply = () => {
    const vv = window.visualViewport;
    // the space inside the notch margins (style.css)
    const css = getComputedStyle(container.parentElement);
    const inset = (a, b) => (parseFloat(css[a]) || 0) + (parseFloat(css[b]) || 0);
    const w = (vv ? vv.width : window.innerWidth) - inset('paddingLeft', 'paddingRight');
    const h = (vv ? vv.height : window.innerHeight) - inset('paddingTop', 'paddingBottom');
    const scale = computeScale(w, h, window.devicePixelRatio || 1);
    container.style.width = `${GAME_WIDTH * scale}px`;
    container.style.height = `${GAME_HEIGHT * scale}px`;
    game.scale.refresh();
  };
  // phones report the new size a moment after turning or entering fullscreen: look again
  const settle = () => {
    apply();
    for (const ms of [100, 400, 1000]) setTimeout(apply, ms);
  };
  window.addEventListener('resize', apply);
  window.visualViewport?.addEventListener('resize', apply);
  window.addEventListener('orientationchange', settle);
  window.addEventListener('pageshow', settle);
  for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, settle);
  apply();
  return apply;
}
