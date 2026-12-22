// Rare evolution forms (expansion phase 6, ADR-51). Pure rules over evolution.json, tested in
// tests/collectibles.test.js.
//
// The five ordinary forms are scored from how the pet was raised and one is picked for it. Rare forms
// are never picked that way: each has a goal the player can read in the collection book, and a pet
// that meets it is offered the form, when it grows up or any time after. The player chooses; saying
// no is remembered (the book can still change it later).

/** The rare forms in order. */
export const rareForms = (evo) => (evo.rareOrder ?? []).filter((f) => evo.forms[f]?.rare);

/** Can a pet at this stage take the form? */
export const rareStageOk = (def, stage) => (def.stages ?? ['adult', 'elder']).includes(stage);

/**
 * How far a pet is with a rare form's goal: { met, parts: [{ label, have, need }] }.
 * ctx: { stage, personality, metrics, setFound(id), setSize(id), setName(id), achievements, bond, bondName(level),
 *        tricks, quests, days, personalityName(id) }
 */
export function rareGoal(def, ctx) {
  const g = def.goal ?? {};
  let parts = [];
  switch (g.type) {
    case 'set':
      parts = [{ label: `${ctx.setName(g.set)} found`, have: ctx.setFound(g.set), need: ctx.setSize(g.set) }];
      break;
    case 'achievements':
      parts = [{ label: 'awards', have: ctx.achievements, need: g.count }];
      break;
    case 'mischief':
      parts = [
        { label: (g.personalities ?? []).map((p) => ctx.personalityName(p)).join(', ').replace(/, ([^,]*)$/, ' or $1'), have: g.personalities.includes(ctx.personality) ? 1 : 0, need: 1, yesNo: true },
        { label: 'mischief', have: Math.round((ctx.metrics[g.metric] ?? 0) * 100), need: Math.round(g.min * 100), percent: true },
      ];
      break;
    case 'milestones':
      parts = g.parts.map((p) => (p.key === 'bond'
        ? { label: p.label ?? ctx.bondName(p.min), have: ctx.bond >= p.min ? 1 : 0, need: 1, yesNo: true }
        : { label: p.label, have: ctx[p.key] ?? 0, need: p.min }));
      break;
    case 'elder':
      parts = [
        { label: 'days visited', have: ctx.days, need: g.days },
        { label: 'an elder', have: ctx.stage === 'elder' ? 1 : 0, need: 1, yesNo: true },
      ];
      break;
    default:
      return { met: false, parts: [] };
  }
  return { met: parts.every((p) => p.have >= p.need), parts };
}

/** "3/5 awards, Best Friend: yes, 12% of 25% mischief": a goal's progress in a few words. */
export const goalText = (goal) => goal.parts.map((p) => {
  if (p.yesNo) return `${p.label}: ${p.have >= p.need ? 'yes' : 'not yet'}`;
  if (p.percent) return `${p.have}% of ${p.need}% ${p.label}`;
  return `${Math.min(p.have, p.need)}/${p.need} ${p.label}`;
}).join(', ');

/**
 * The rare forms a pet could take now, best first: goal met, right stage, not its form already and
 * not turned down. A pet that already has a rare form can still become one that only elders can take.
 */
export function rareOffers(evo, pet, ctx) {
  if (!pet?.evolution?.form) return [];
  const current = evo.forms[pet.evolution.form];
  const declined = pet.evolution.declined ?? [];
  return rareForms(evo).filter((f) => {
    const def = evo.forms[f];
    if (f === pet.evolution.form || declined.includes(f) || !rareStageOk(def, pet.stage)) return false;
    if (current?.rare && (def.stages ?? ['adult']).includes('adult')) return false;
    return rareGoal(def, ctx).met;
  });
}
