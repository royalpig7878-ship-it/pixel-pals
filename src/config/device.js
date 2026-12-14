// What the phone or browser can do: fullscreen, orientation, frame rate, installed-app updates.

/** A finger is the main pointer: buttons get bigger. */
export const TOUCH = !!globalThis.matchMedia?.('(pointer: coarse)').matches;

/** Opened from the home screen: the browser's bars are gone already. */
export const INSTALLED = !!globalThis.navigator?.standalone
  || ['fullscreen', 'standalone'].some((m) => globalThis.matchMedia?.(`(display-mode: ${m})`).matches);

/** iPhones and iPads keep web pages mute while silent mode is on (only Safari has audioSession). */
export const OBEYS_SILENT_MODE = TOUCH && 'audioSession' in (globalThis.navigator ?? {});

/** 'ready' (the button works), 'app' (already full) or 'none' (iPhone: only from the home screen). */
export function fullscreenSupport(scene) {
  if (INSTALLED) return 'app';
  return scene.scale.fullscreen.available ? 'ready' : 'none';
}

/** Must be called from a tap. Turns the screen sideways where the browser allows it (Android). */
export function enterFullscreen(scene) {
  if (scene.scale.isFullscreen || fullscreenSupport(scene) !== 'ready') return;
  scene.scale.off('enterfullscreen', turnScreen);
  scene.scale.once('enterfullscreen', turnScreen);
  scene.scale.startFullscreen();
}

function turnScreen() {
  try {
    globalThis.screen?.orientation?.lock?.('landscape')?.catch?.(() => {});
  } catch { /* not supported */ }
}

export function toggleFullscreen(scene) {
  if (scene.scale.isFullscreen) scene.scale.stopFullscreen();
  else enterFullscreen(scene);
}

/** Phones play in fullscreen unless the player switched it off; computers only when switched on. */
export const wantsFullscreen = (settings) => settings.fullscreen ?? TOUCH;

/** Battery saver: draw 30 pictures a second instead of 60 (the game itself runs at the same speed). */
export function setFrameLimit(game, limited) {
  const loop = game.loop;
  const fps = limited ? 30 : 0;
  if (loop.fpsLimit === fps) return;
  loop.fpsLimit = fps;
  loop.hasFpsLimit = fps > 0;
  // a few ms of slack: two 16.6 ms screen refreshes fall just short of 33.3 ms, and waiting for a
  // third would give 20 pictures a second
  loop._limitRate = fps ? 1000 / fps - 4 : 0;
  if (!loop.running) return;
  // the loop picks its step function when it (re)starts
  loop.sleep();
  loop.wake(true);
}

/**
 * Offline play and updates for the installed app (public build only, see tools/pwa.mjs). The
 * service worker keeps a complete copy of one version; a new version is downloaded in the
 * background and only takes over when the player asks for it or starts the app again, so files of
 * two versions never mix.
 */
export function installServiceWorker(onUpdate) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller; // (the very first visit is not an update)
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had || reloading) return;
    reloading = true;
    location.reload();
  });
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      const offer = (worker) => onUpdate(() => worker.postMessage('activate'));
      if (reg.waiting && had) offer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => worker.state === 'installed' && navigator.serviceWorker.controller && offer(worker));
      });
      // an app that stays open for days looks for a new version now and then
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update().catch(() => {}));
      navigator.storage?.persist?.(); // ask the browser not to clear the save when space runs low
    } catch (err) {
      console.warn('[PWA] no offline copy', err);
    }
  });
}
