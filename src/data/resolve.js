// Pure content resolution (no bundler-only imports) so tests can share it with the game.

/**
 * Sprite sheet name for a growth stage (+ evolution form for adult/elder), e.g. "teen",
 * "adult_swift", "elder_swift". Matches the files written by tools/generate-assets.mjs.
 */
export function spriteName(stage, form = null) {
  return form && (stage === 'adult' || stage === 'elder') ? `${stage}_${form}` : stage;
}

/** The rare forms (ADR-51) a growth stage can have: every creature can take every one. */
export const rareFormsFor = (evolution, stage) => (evolution?.rareOrder ?? []).filter((f) => (evolution.forms[f]?.stages ?? ['adult', 'elder']).includes(stage));

/**
 * Attach the shared animation set to each creature (creatures may also define their own) and
 * fill in the conventional sprite sheets for every growth stage and evolution form
 * (`pets/<creature>_<sprite>.png`). Explicit `sprites` entries in creatures.json win.
 */
export function resolveCreatures(creatures, sets, evolution = null) {
  const out = {};
  for (const [id, c] of Object.entries(creatures)) {
    const animations = c.animations ?? sets[c.animationSet];
    if (!animations) throw new Error(`Creature '${id}' has no animations (set '${c.animationSet}')`);
    const sprites = { ...c.sprites };
    if (evolution) {
      const base = c.sprites.baby;
      const forms = c.evolution?.forms ?? [];
      for (const g of c.growthStages) {
        const stage = evolution.stages[g.stage];
        if (!stage) continue;
        const names = stage.evolves || g.stage === 'elder' ? [...forms, ...rareFormsFor(evolution, g.stage)].map((f) => spriteName(g.stage, f)) : [spriteName(g.stage)];
        for (const name of names) {
          sprites[name] ??= {
            key: `pet_${id}_${name}`,
            url: `assets/pets/${id}_${name}.png`,
            frameWidth: stage.frame,
            frameHeight: stage.frame,
            columns: base.columns,
            facing: base.facing,
          };
        }
      }
    }
    out[id] = { ...c, animations, sprites };
  }
  return out;
}
