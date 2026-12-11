// Builds Phaser animations from data so new creatures need no code changes.
// Key format: "<spriteKey>:<animationName>", e.g. "pet_mochi_kit_baby:walk".

export const animKey = (spriteKey, name) => `${spriteKey}:${name}`;

export function registerCreatureAnimations(scene, creature) {
  for (const sprite of Object.values(creature.sprites)) {
    for (const [name, a] of Object.entries(creature.animations)) {
      const key = animKey(sprite.key, name);
      if (scene.anims.exists(key)) continue;
      const indices = a.sequence ?? Array.from({ length: a.frames }, (_, i) => i);
      scene.anims.create({
        key,
        frames: indices.map((i) => ({ key: sprite.key, frame: a.row * sprite.columns + i })),
        frameRate: a.frameRate,
        repeat: a.repeat ?? -1,
      });
    }
  }
}

/** Simple looping strip animation for props (e.g. a rolling ball). */
export function registerStripAnimation(scene, textureKey, name, frameCount, frameRate, repeat = -1) {
  const key = animKey(textureKey, name);
  if (scene.anims.exists(key)) return key;
  scene.anims.create({
    key,
    frames: scene.anims.generateFrameNumbers(textureKey, { start: 0, end: frameCount - 1 }),
    frameRate,
    repeat,
  });
  return key;
}

/** Furniture animation from explicit frames, e.g. the TV picture: {frames:[1,2], frameRate:3}. */
export function registerFrameAnimation(scene, textureKey, name, { frames, frameRate = 6, repeat = -1 }) {
  const key = animKey(textureKey, name);
  if (scene.anims.exists(key)) return key;
  scene.anims.create({ key, frames: frames.map((frame) => ({ key: textureKey, frame })), frameRate, repeat });
  return key;
}

/**
 * Egg sheet layout (tools/art/eggs.mjs): row 0 = upright/lean-left/upright/lean-right,
 * row 1 = crack 1..3, bottom shell, top shell.
 */
export const EGG_FRAMES = Object.freeze({ whole: 0, crack: [0, 8, 9, 10], bottomShell: 11, topShell: 12 });

export function registerEggAnimations(scene, textureKey) {
  const key = animKey(textureKey, 'wobble');
  if (scene.anims.exists(key)) return;
  scene.anims.create({ key, frames: [0, 1, 0, 3, 0].map((frame) => ({ key: textureKey, frame })), frameRate: 10, repeat: 0 });
}
