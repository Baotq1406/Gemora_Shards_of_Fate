import type { Species } from "@gemora/game-core";

/** Uniform scale and offsets in a 256-unit square, measured against the idle
 * portrait as displayed with object-fit: contain. Use one correction per pose
 * or clip so the planted foot stays registered and the drawn motion survives. */
type SpriteRegistration = readonly [scale: number, left: number, top: number];

const castRegistration: Partial<
  Record<
    Species,
    readonly [normal: SpriteRegistration, ultimate: SpriteRegistration]
  >
> = {
  glimwing: [
    [0.92, 3, 3.5],
    [0.92, 9, 3.5],
  ],
  ashclaw: [
    [0.94, 8, 6],
    [0.96, 2, 2],
  ],
  frostshell: [
    [0.94, 8, -1],
    [0.9, 13, 6],
  ],
  thornpaw: [
    [0.91, 18, 11],
    [0.9, 16, 11],
  ],
  duskfox: [
    [0.94, 8, 10],
    [0.95, 7, 10],
  ],
  auralis: [
    [0.9, 13, 8],
    [0.9, 14, 9],
  ],
  noctyra: [
    [0.92, 12, 13],
    [0.92, 13, 14],
  ],
};

// The woodland clips use the same idle illustration in their first and last
// cells, with more transparent padding than the individual portraits.
const enemyRegistration: Record<string, SpriteRegistration> = {
  acorncap: [1.219, -27.4, -31.5],
  "briartusk-boar": [1.191, -25, -43.2],
  "brookbell-frog": [1.191, -25, -48],
  "elderbloom-bound": [1.096, -9.8, -13.2],
  "groveheart-stag": [1.219, -27.4, -30.3],
  "hollow-owl": [1.217, -27, -30.8],
  "lanternwing-moth": [1.203, -26.5, -39.7],
  mossback: [1.187, -23.9, -52.1],
  "rootbridge-beetle": [1.191, -25, -55.2],
  "sprout-drake": [1.123, -15.1, -53.9],
};

export function registerSprite(
  sprite: HTMLElement,
  registration: SpriteRegistration = [1, 0, 0],
) {
  const [scale, left, top] = registration;
  sprite.style.transformOrigin = "0 0";
  sprite.style.translate = `${left / 2.56}% ${top / 2.56}%`;
  sprite.style.scale = String(scale);
}

export function registerBattleClip(sprite: HTMLElement) {
  const enemy = sprite.dataset.enemyAtlas?.split("/").pop();
  // Fire, Water and Leaf already share the frame-zero canvas with their stills.
  // Gem's idle is a separately exported, non-square illustration.
  registerSprite(
    sprite,
    enemy
      ? enemyRegistration[enemy]
      : sprite.dataset.art === "crystal"
        ? [1.095, 16.5, -29.3]
        : undefined,
  );
}

export function registerCastPose(
  sprite: HTMLElement,
  species: Species,
  ultimate: boolean,
) {
  registerSprite(sprite, castRegistration[species]?.[Number(ultimate)]);
}
