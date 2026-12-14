/**
 * Phones pause a page's sound whenever something gets in the way: entering fullscreen, a message, a
 * call, another app. Phaser waits for the window to get its focus back before it resumes, and phones
 * do not always report that, so the game stayed silent until it was restarted.
 * Here every tap and key (the moments a browser allows sound to start) and every return to the game
 * checks whether sound is running, and starts it if not. Phaser-free: `sound` is game.sound.
 */
export function keepSoundAwake(sound, { touch = false, win = window, doc = document } = {}) {
  const { context } = sound;
  if (!context) return () => {}; // no Web Audio
  // a phone has no "other window": only leaving the game (hidden, below) makes it silent
  if (touch) sound.pauseOnBlur = false;

  const wake = () => {
    if (doc.hidden) return;
    sound.gameLostFocus = false;
    if (context.state === 'running') {
      if (sound.locked) sound.unlocked = true; // (tells Phaser, which then starts what is waiting)
      return;
    }
    // not allowed right now: the next tap tries again
    context.resume()?.then(() => { if (sound.locked) sound.unlocked = true; }, () => {});
  };
  const onVisibility = () => {
    if (!doc.hidden) return wake();
    sound.gameLostFocus = true;
    if (!sound.locked) context.suspend()?.catch?.(() => {});
  };

  for (const e of ['touchend', 'pointerup', 'click', 'keydown']) win.addEventListener(e, wake, { capture: true, passive: true });
  for (const e of ['focus', 'pageshow']) win.addEventListener(e, wake);
  for (const e of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(e, wake);
  doc.addEventListener('visibilitychange', onVisibility);
  return wake;
}
