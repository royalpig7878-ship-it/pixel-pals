import Phaser from 'phaser';
import { ROOM_W } from '../config/view.js';
import { Data, frameIndex } from '../data/index.js';
import { Outfit } from '../entities/Outfit.js';
import { LookCover } from '../entities/LookCover.js';
import { roomShade } from '../systems/RoomLight.js';
import { ensureSheets } from '../systems/CreatureSheets.js';
import { PHOTO_W, PHOTO_H } from '../systems/PhotoSystem.js';

// confetti for birthdays and evolutions: [x, y, fx]
const CONFETTI = [[8, 8, 'star'], [24, 18, 'heart'], [40, 6, 'sparkle'], [62, 12, 'star'], [80, 7, 'heart'], [88, 24, 'sparkle'], [10, 30, 'sparkle'], [74, 30, 'star']];

/** The sheet definition of any creature sprite by its texture key. */
function spriteByKey(key) {
  for (const c of Object.values(Data.creatures)) {
    for (const def of Object.values(c.sprites)) if (def.key === key) return { def, creature: c };
  }
  return null;
}

/** Everything in the picture, in room coordinates, inside one container. */
function rebuild(scene, photo) {
  const c = scene.make.container({ x: 0, y: 0 }, false);
  const room = Data.rooms[photo.room];
  const S = room?.surfaces ?? Data.rooms.bedroom.surfaces;
  const strip = (tex, top, height) => tex && scene.textures.exists(tex)
    && c.add(scene.make.tileSprite({ x: 0, y: top, width: ROOM_W, height, key: tex }, false).setOrigin(0));
  const image = (key, x, y, frame = 0) => scene.make.image({ x, y, key, frame }, false);
  const [wall, panel, floor] = photo.walls;
  if (S.sky) c.add(image(S.sky[photo.phase === 'night' ? 'night' : photo.phase === 'evening' ? 'sunset' : 'day'], 0, 0).setOrigin(0));
  if (S.wallpaper) strip(wall, S.wallpaper.top, S.wallpaper.bottom - S.wallpaper.top);
  if (S.wainscot) strip(panel, S.wainscot.top, S.wainscot.bottom - S.wainscot.top);
  strip(floor, S.floor.top, S.floor.bottom - S.floor.top);
  if (S.baseboard) strip(S.baseboard.texture, S.baseboard.top, scene.textures.get(S.baseboard.texture).source[0].height);

  const addPet = ([key, frame, px, py, flip], outfit, look) => {
    const found = spriteByKey(key);
    if (!found || !scene.textures.exists(key)) return;
    c.add(image('shadow_small', px, py - 1));
    const sprite = scene.make.sprite({ x: px, y: py, key, frame }, false).setOrigin(0.5, 1).setFlipX(!!flip);
    c.add(sprite);
    if (look) new LookCover(scene, sprite, { container: c }).set(look);
    if (outfit) new Outfit(scene, sprite, { oneEyed: found.creature.oneEyed, container: c }).set(outfit);
  };
  const friends = photo.friends ?? [];
  // back to front: after `i` pieces of furniture come the friends behind the pet, the pet, the others
  const addPets = (i) => {
    const looks = photo.friendLooks ?? [];
    friends.forEach((f, j) => { if (f[5] === i && f[6]) addPet(f, f[7], looks[j]); });
    if (i === Math.min(photo.behind, photo.items.length)) addPet(photo.pet, photo.outfit, photo.look);
    friends.forEach((f, j) => { if (f[5] === i && !f[6]) addPet(f, f[7], looks[j]); });
  };
  photo.items.forEach(([id, x, y, f, angle], i) => {
    addPets(i);
    const def = Data.furniture[id];
    if (def) c.add(image(def.texture.key, x, y, f).setOrigin(0.5, 1).setAngle(angle ?? 0));
  });
  addPets(photo.items.length);
  return c;
}

/**
 * A photo as a picture of PHOTO_W x PHOTO_H pixels at (x, y), added to `container`. Photos of when
 * the pet was younger may need an older sprite sheet, so the picture can appear a moment later.
 */
export function addPhoto(scene, container, x, y, photo, scale = 1) {
  const rt = scene.make.renderTexture({ x, y, width: PHOTO_W, height: PHOTO_H }, false).setOrigin(0).setScale(scale);
  rt.fill(0xe8dcc8);
  container.add(rt);
  const sheets = [photo.pet, ...(photo.friends ?? [])].map((p) => spriteByKey(p[0])).filter(Boolean);
  const draw = () => {
    if (!rt.scene) return;
    const world = rebuild(scene, photo);
    rt.draw(world, -photo.at[0], -photo.at[1]);
    world.destroy();
    const light = Data.rooms[photo.room] && roomShade(Data.rooms[photo.room], Data.lighting, photo.phase, photo.dark ? 'off' : 'on');
    if (light?.alpha) rt.fill(Phaser.Display.Color.HexStringToColor(light.color).color, light.alpha * (photo.dark ? 1 : 0.6));
    if (photo.party) for (const [cx, cy, fx] of CONFETTI) rt.drawFrame('fx', frameIndex('fx', fx), cx - 4, cy - 4);
  };
  Promise.all(sheets.map((s) => ensureSheets(scene, [s.def], s.creature))).then(draw);
  return rt;
}
