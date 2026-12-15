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

/**
 * Where on the picture a finger landed. The engine works it out from where the page says the canvas
 * is, and an iPhone app on the home screen can be wrong about that when held upright: every tap
 * then lands above or below the finger. So each touch also asks the browser where it landed on the
 * canvas itself (offsetX/Y, the browser's own hit test) and the engine is corrected before it reads it.
 */
export function canvasOffset(event, rect, page = { x: 0, y: 0 }) {
  const fix = { x: event.pageX - event.offsetX - (rect.left + page.x), y: event.pageY - event.offsetY - (rect.top + page.y) };
  // (offsetX may be a whole number: ignore what rounding alone explains)
  return { x: Math.abs(fix.x) > 2 ? fix.x : 0, y: Math.abs(fix.y) > 2 ? fix.y : 0 };
}

function installTouchFix(game) {
  const scale = game.scale;
  const measure = scale.updateBounds.bind(scale);
  let fix = { x: 0, y: 0 };
  scale.updateBounds = () => {
    measure();
    scale.canvasBounds.x += fix.x;
    scale.canvasBounds.y += fix.y;
  };
  const check = (e) => {
    if (e.target !== game.canvas || !Number.isFinite(e.offsetX)) return;
    const was = fix;
    fix = canvasOffset(e, game.canvas.getBoundingClientRect(), { x: window.pageXOffset || 0, y: window.pageYOffset || 0 });
    if (e.type === 'pointerdown' || fix.x !== was.x || fix.y !== was.y) scale.updateBounds();
  };
  // pointer events come before the touch and mouse events the engine listens to
  for (const type of ['pointerdown', 'pointermove']) game.canvas.addEventListener(type, check, { capture: true, passive: true });
}

export function installScaling(game, container) {
  installTouchFix(game);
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
