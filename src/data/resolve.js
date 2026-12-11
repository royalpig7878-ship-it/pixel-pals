// Pure content resolution (no bundler-only imports) so tests can share it with the game.

/** Attach the shared animation set to each creature (creatures may also define their own). */
export function resolveCreatures(creatures, sets) {
  const out = {};
  for (const [id, c] of Object.entries(creatures)) {
    const animations = c.animations ?? sets[c.animationSet];
    if (!animations) throw new Error(`Creature '${id}' has no animations (set '${c.animationSet}')`);
    out[id] = { ...c, animations };
  }
  return out;
}
