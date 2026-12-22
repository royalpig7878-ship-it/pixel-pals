// How dark a room is, and where its lamps, screens and windows keep the darkness away (lighting.json).
// Plain arithmetic, no Phaser: RoomSystem paints the result over the room.

/** 'on' | 'off', or 'none' for a room without a single lamp (it just follows the time of day). */
export function lightState(furniture, lampOn) {
  if (!furniture.some((f) => f.def.category === 'light')) return 'none';
  return lampOn ? 'on' : 'off';
}

/** The shade over the whole room: { color, alpha }. Without a rule for this state: the room's own. */
export function roomShade(roomDef, rules, phase, state) {
  const own = roomDef.lighting?.overlay?.[phase] ?? { color: '#000000', alpha: 0 };
  return rules[roomDef.outdoor ? 'outdoor' : 'indoor'][phase]?.[state] ?? own;
}

/** Everything that gives light right now: [{ x, y, reach, amount }]. */
export function lightSources(roomDef, rules, phase, state, furniture) {
  const list = [];
  for (const f of furniture) {
    const { light, category } = f.def;
    if (light?.nightlight) {
      // a nightlight shines only while it is on and the lamps are off (ADR-50)
      if (!f.active || state === 'on') continue;
      list.push({ x: f.x + light.offset[0], y: f.y + light.offset[1], reach: light.radius * rules.screen.reach, amount: rules.screen.amount * (light.strength ?? 1) });
    } else if (light) {
      const lamp = category === 'light';
      if (lamp ? state !== 'on' : light.whenActive && !f.active) continue;
      const { reach, amount } = lamp ? rules.lamp : rules.screen;
      list.push({ x: f.x + light.offset[0], y: f.y + light.offset[1], reach: light.radius * reach, amount: amount * (light.strength ?? 1) });
    } else if (category === 'window' && state === 'off' && rules.window.amount[phase]) {
      list.push({ x: f.x, y: f.y - (f.def.size?.[1] ?? 0) / 2, reach: rules.window.reach, amount: rules.window.amount[phase] });
    }
  }
  return list;
}

/** How much light reaches a spot: 0 (none) to 1, in `steps` rings like the rest of the pixel art. */
export function lightAt(x, y, sources, steps) {
  let dark = 1;
  for (const s of sources) {
    const d = Math.hypot(x - s.x, y - s.y) / s.reach;
    if (d < 1) dark *= 1 - s.amount * (1 - d * d);
  }
  return Math.round((1 - dark) * steps) / steps;
}

/** Fill an RGBA pixel array with the shade, thinner where there is light. */
export function paintShade(data, w, h, shade, sources, steps) {
  const rgb = parseInt(shade.color.slice(1), 16);
  const [r, g, b] = [rgb >> 16, (rgb >> 8) & 255, rgb & 255];
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = Math.round(255 * shade.alpha * (1 - (sources.length ? lightAt(x, y, sources, steps) : 0)));
    }
  }
}
