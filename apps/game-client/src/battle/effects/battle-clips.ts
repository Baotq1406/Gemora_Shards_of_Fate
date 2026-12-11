import { registerBattleClip } from "./sprite-layout";

export const battleClips = {
  attack: { frames: 12, duration: 480, release: 200 },
  skill: { frames: 12, duration: 600, release: 250 },
  ultimate: { frames: 20, duration: 840, release: 504 },
} as const;
export type BattleClip = keyof typeof battleClips;

export function clipImage(art: string, name: BattleClip) {
  const image = new Image();
  image.src = `/art/companions/battle/${art}-${name}.webp`;
  return image;
}

export function playClip(
  sprite: HTMLElement,
  name: BattleClip,
  image: HTMLImageElement,
) {
  const { frames, duration } = battleClips[name];
  const rows = frames / 4;
  registerBattleClip(sprite);
  sprite.style.backgroundSize = `400% ${rows * 100}%`;
  sprite.style.backgroundImage = `url("${image.src}")`;
  sprite.dataset.clip = name;
  sprite.dataset.loaded = "true";
  sprite.parentElement!.classList.add("has-atlas");
  const positions = Array.from({ length: frames }, (_, i) => ({
    backgroundPosition: `${((i % 4) * 100) / 3}% ${(Math.floor(i / 4) * 100) / (rows - 1)}%`,
    offset: i / frames,
    easing: "steps(1,end)",
  }));
  positions.push({ ...positions[frames - 1], offset: 1 });
  return sprite.animate(positions, {
    duration,
    fill: "forwards",
  });
}

export function clearClip(sprite: HTMLElement) {
  sprite.parentElement?.classList.remove("has-atlas");
  sprite.style.backgroundImage = "";
  delete sprite.dataset.loaded;
  delete sprite.dataset.clip;
}
