// Small English helpers for messages.

/** "a robin", "an owl" (lower case). */
export const aOrAn = (w) => (/^[aeiou]/i.test(w) ? `an ${w.toLowerCase()}` : `a ${w.toLowerCase()}`);

/** First letter upper case. */
export const capitalise = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
