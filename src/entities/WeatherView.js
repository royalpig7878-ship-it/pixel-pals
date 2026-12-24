import { DEPTH } from '../config/constants.js';
import { ROOM_W, ROOM_H } from '../config/view.js';
import { frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { decorationsFor } from '../systems/WeatherSystem.js';

/**
 * What the weather and the season look like in the room on screen (ADR-48):
 * - outdoors: rain with splashes, or snow that settles on the ground; spring petals and autumn leaves;
 * - indoors: a grey sky in every real window (furniture.json "glass": [x, y, w, h] from the picture's
 *   top-left corner), with rain or snow falling behind the glass;
 * - seasonal decorations (weather.json "decorations"): a wreath on the doors, pumpkins in the garden.
 * (The grey garden sky and the sunbeam are RoomSystem.applyLighting's.) Cheap to call often: it only
 * draws again when something it shows has changed.
 */
export class WeatherView {
  constructor(scene) {
    this.scene = scene;
    this.objects = [];
    this.key = null;
    this.hidden = false;
  }

  apply(weather, phase, rooms, date = new Date()) {
    const cfg = gameState.content.weather;
    if (!cfg || !rooms?.current) return this.clear();
    const windows = rooms.furniture.filter((f) => f.def.glass);
    const decor = this.withFestival(decorationsFor(date, cfg));
    const key = [rooms.current.id, weather?.kind, weather?.season, phase, gameState.settings.batterySaver, decor.map((d) => `${d.texture}${d.frame ?? ''}`).join(),
      ...windows.map((f) => `${f.uid}@${f.x},${f.y}`), ...rooms.doors.map((f) => `${f.uid}@${f.x}`)].join('|');
    if (key === this.key && !this.hidden) return;
    this.clear();
    this.key = key;
    this.hidden = false;
    if (weather) {
      if (rooms.garden) this.outdoors(weather, rooms, cfg);
      else for (const f of windows) this.window(f, weather, phase);
    }
    this.decorations(decor, rooms);
  }

  // ------------------------------------------------------------------ outdoors
  outdoors(w, rooms, cfg) {
    const s = this.scene;
    const saver = gameState.settings.batterySaver ? 2 : 1;
    const { x1, x2, y1, y2 } = rooms.walkable;
    if (w.overcast) {
      // a grey day is a little darker out here (indoors the lamps make up for it)
      this.add(s.add.rectangle(0, 0, ROOM_W, ROOM_H, 0x4a5670, w.fall ? 0.16 : 0.1).setOrigin(0).setDepth(DEPTH.LIGHTING - 1));
    }
    if (w.fall === 'rain') {
      this.add(s.add.particles(0, 0, 'fx', {
        frame: frameIndex('fx', 'rain'), x: { min: -40, max: 520 }, y: { min: -20, max: -4 },
        speedY: { min: 300, max: 360 }, speedX: -50, lifespan: { min: 520, max: 880 },
        alpha: { start: 0.95, end: 0.7 }, quantity: 3, frequency: 26 * saver,
      }).setDepth(DEPTH.LIGHT_BEAM + 1));
      // little splashes on the ground, behind whoever stands there
      this.add(s.add.particles(0, 0, 'fx', {
        frame: frameIndex('fx', 'drop'), x: { min: x1 - 10, max: x2 + 10 }, y: { min: y1 - 14, max: y2 + 8 },
        speedY: { min: -26, max: -14 }, speedX: { min: -10, max: 10 }, gravityY: 220, lifespan: 260,
        scale: 0.5, alpha: { start: 0.8, end: 0 }, frequency: 50 * saver,
      }).setDepth(DEPTH.FLOOR_DECAL + 1));
    } else if (w.fall === 'snow') {
      this.add(s.add.particles(0, 0, 'fx', {
        frame: frameIndex('fx', 'snow'), x: { min: -20, max: 500 }, y: { min: -12, max: -4 },
        speedY: { min: 20, max: 38 }, speedX: { min: -14, max: 9 }, lifespan: { min: 7000, max: 9500 },
        alpha: { values: [0, 1, 1, 1, 0], interpolation: 'linear' }, frequency: 70 * saver,
      }).setDepth(DEPTH.LIGHT_BEAM + 1));
    }
    if (w.cover) {
      // the snow settles: on the ground, under everything that stands on it
      const floor = rooms.current.def.surfaces.floor;
      const cover = s.add.tileSprite(0, floor.top, 480, floor.bottom - floor.top, 'snow_cover').setOrigin(0).setDepth(DEPTH.FLOOR_DECAL - 1).setAlpha(0);
      this.add(cover);
      s.tweens.add({ targets: cover, alpha: 0.92, duration: 2500 });
    }
    const fx = !w.fall && cfg.seasonal?.[w.season]?.gardenFx;
    if (fx) {
      this.add(s.add.particles(0, 0, 'fx', {
        frame: frameIndex('fx', fx), x: { min: 0, max: 520 }, y: { min: -10, max: 40 },
        speedY: { min: 12, max: 22 }, speedX: { min: -18, max: -5 }, rotate: { min: -40, max: 40 },
        lifespan: { min: 9000, max: 12000 }, alpha: { values: [0, 1, 1, 0], interpolation: 'linear' }, frequency: 1100 * saver,
      }).setDepth(DEPTH.LIGHT_BEAM + 1));
    }
  }

  // ------------------------------------------------------------------ indoors: the view through a window
  window(f, w, phase) {
    if (!w.overcast) return;
    const s = this.scene;
    const [gx, gy, gw, gh] = f.def.glass;
    const [fw, fh] = f.def.size;
    const left = f.x - fw / 2 + gx;
    const top = f.y - fh + gy;
    const depth = f.sprite.depth;
    this.add(s.add.rectangle(left, top, gw, gh, phase === 'night' ? 0x3a4258 : 0x8c96a8, phase === 'night' ? 0.35 : 0.62).setOrigin(0).setDepth(depth + 0.05));
    if (w.fall === 'rain') {
      this.add(s.add.particles(0, 0, 'fx', {
        frame: frameIndex('fx', 'rain'), x: { min: left + 3, max: left + gw - 1 }, y: top - 3,
        speedY: 110, speedX: -8, lifespan: ((gh - 4) / 110) * 1000, scale: 0.75, alpha: 0.75, frequency: 70,
      }).setDepth(depth + 0.1));
    } else if (w.fall === 'snow') {
      this.add(s.add.particles(0, 0, 'fx', {
        frame: frameIndex('fx', 'snow'), x: { min: left + 3, max: left + gw - 3 }, y: top - 2,
        speedY: 14, speedX: { min: -4, max: 4 }, lifespan: ((gh - 3) / 14) * 1000, scale: 0.75,
        alpha: { values: [0, 1, 1, 0.2], interpolation: 'linear' }, frequency: 280,
      }).setDepth(depth + 0.1));
    }
  }

  // ------------------------------------------------------------------ seasonal decorations
  /** During a festival its own garland hangs over the doors (instead of the season's) and its corner stands in the garden. */
  withFestival(list) {
    const f = gameState.festivalNow();
    if (!f) return list;
    return [
      ...list.filter((d) => d.on !== 'doors'),
      { texture: 'festival_doors', frame: f.index, on: 'doors', offset: [0, 8] },
      { texture: 'festival_yard', frame: f.index, on: 'garden', at: gameState.festivalCfg.yard },
    ];
  }

  decorations(list, rooms) {
    const s = this.scene;
    for (const d of list) {
      if (d.on === 'doors' && !rooms.garden) {
        for (const f of rooms.doors) {
          if (f.def.category !== 'door' && !f.id.startsWith('door_')) continue;
          this.add(f.attach(s.add.image(f.x + d.offset[0], f.y - f.def.size[1] + d.offset[1], d.texture, d.frame).setDepth(f.sprite.depth + 0.2)));
        }
      } else if (d.on === 'garden' && rooms.garden) {
        this.add(s.add.image(d.at[0], d.at[1], d.texture, d.frame).setOrigin(0.5, 1).setDepth(DEPTH.WORLD + d.at[1]));
      }
    }
  }

  /** While decorating: out of the way (the windows may move). */
  hide() {
    this.clear();
    this.hidden = true;
  }

  add(o) {
    this.objects.push(o);
    return o;
  }

  clear() {
    for (const o of this.objects) o.destroy();
    this.objects = [];
    this.key = null;
  }
}
