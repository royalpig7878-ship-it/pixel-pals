// Which music and background sound belong to a place and time of day (pure, see tests/audio.test.js).

const pickByPhase = (value, phase) => {
  if (!value || typeof value === 'string') return value ?? null;
  return value[phase] ?? value.default ?? null;
};

/**
 * rooms.json "soundscape": { music, ambience }, each a key from sounds.json or an object with keys
 * per day phase (morning, day, evening, night) plus "default". Rooms without one use `fallback`.
 */
export function soundscapeFor(room, phase, fallback = {}) {
  const own = room?.soundscape ?? {};
  return {
    music: pickByPhase(own.music ?? fallback.music, phase),
    ambience: pickByPhase(own.ambience ?? fallback.ambience, phase),
  };
}

/** Footstep sound: the creature's own (a slime squishes everywhere), a rug, or the floor. */
export function stepSound({ creature, onRug = false, floor }) {
  return creature?.step ?? (onRug ? 'step_soft' : `step_${floor?.step ?? 'wood'}`);
}

/** Young pets have high voices, old ones deeper; moods bend the pitch a little. */
const STAGE_RATE = { baby: 1.25, child: 1.15, teen: 1.05, adult: 1, elder: 0.86 };
const MOOD_RATE = { happy: 1.08, asking: 1.15, sad: 0.82, sleepy: 0.75, neutral: 1 };
export const voiceRate = (stage, mood = 'neutral') => (STAGE_RATE[stage] ?? 1) * (MOOD_RATE[mood] ?? 1);
