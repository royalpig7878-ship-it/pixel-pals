// Frame order of assets/ui/decor_icons.png: every furniture type (doors excluded), then every
// surface, in data-file order. Shared by the art generator and the game so they cannot disagree.
// Run `npm run assets` after adding a piece.
export const SURFACE_KINDS = ['wallpaper', 'panel', 'floor'];

export function decorIconOrder(furniture, surfaces) {
  return [
    ...Object.keys(furniture).filter((id) => furniture[id].texture && furniture[id].category !== 'door'),
    ...SURFACE_KINDS.flatMap((kind) => Object.keys(surfaces[kind] ?? {})),
  ];
}
