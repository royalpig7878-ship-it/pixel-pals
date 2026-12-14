// Sizing. The canvas renders at the size of the view (480x270 sideways, 270x400-620 upright, see
// view.js); its container is sized to fit the window.
// On ordinary screens that is the largest whole multiple in *device* pixels, so it stays crisp on
// 125%/150% Windows scaling too. Phone screens are so fine that uneven pixels cannot be seen, and a
// whole multiple would leave bars above and below: there the game fills the full height (or width).
// When a whole multiple would waste too much of an ordinary screen, it fills as well.
import { view, chooseView, setView, announceView } from './view.js';

export const MIN_INTEGER_FILL = 0.75;
export const FINE_SCREEN = 2; // device pixels per CSS pixel
const TURN_DELAY = 120; // ms: phones report a few sizes while they turn

export function computeScale(viewW, viewH, dpr = 1, size = view) {
  const fit = Math.min(viewW / size.w, viewH / size.h);
  if (dpr >= FINE_SCREEN) return fit;
  const deviceFit = fit * dpr;
  const whole = Math.floor(deviceFit);
  if (whole >= 1 && whole / deviceFit >= MIN_INTEGER_FILL) return whole / dpr;
  return fit;
}

/** The space for the game: the window inside the notch margins (style.css). */
function space(container) {
  const vv = window.visualViewport;
  const css = getComputedStyle(container.parentElement);
  const inset = (a, b) => (parseFloat(css[a]) || 0) + (parseFloat(css[b]) || 0);
  return {
    w: (vv ? vv.width : window.innerWidth) - inset('paddingLeft', 'paddingRight'),
    h: (vv ? vv.height : window.innerHeight) - inset('paddingTop', 'paddingBottom'),
  };
}

/** Before the engine starts: the view for the way the phone is held now. */
export function startView(container) {
  const { w, h } = space(container);
  setView(chooseView(w, h));
}

export function installScaling(game, container) {
  let turning = null;
  const turn = () => {
    turning = null;
    const { w, h } = space(container);
    if (setView(chooseView(w, h))) {
      game.scale.setGameSize(view.w, view.h);
      size();
      announceView();
    }
  };
  const size = () => {
    const { w, h } = space(container);
    const scale = computeScale(w, h, window.devicePixelRatio || 1);
    container.style.width = `${view.w * scale}px`;
    container.style.height = `${view.h * scale}px`;
    game.scale.getParentBounds(); // (refresh alone keeps counting on the old size)
    game.scale.refresh();
  };
  const apply = () => {
    size();
    clearTimeout(turning);
    turning = setTimeout(turn, TURN_DELAY);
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
