import {
  SPECIES,
  type Battle,
  type Effect,
  type Species,
} from "@gemora/game-core";
import "./skill-vfx.css";

export const SKILL_VFX_ATLAS = "/art/skills/pet-skill-effects.webp";

// Cells read left to right in the retained 5 × 5 source atlas.
const cells = {
  leaf: 0,
  canopy: 1,
  crystal: 2,
  shard: 3,
  guard: 4,
  flame: 5,
  roar: 6,
  wave: 7,
  tide: 8,
  spark: 9,
  aurora: 10,
  armor: 11,
  caldera: 12,
  ice: 13,
  glacier: 14,
  thorn: 15,
  claw: 16,
  seed: 17,
  fang: 18,
  nightfall: 19,
  wing: 20,
  sanctuary: 21,
  lunar: 22,
  eclipse: 23,
  glint: 24,
} as const;

export type VfxSprite = keyof typeof cells;
type ShieldSprite = "leaf" | "crystal" | "ice" | "wing" | "guard";

// Keep the temporary and resting ward centered at the same point on the pet.
export const wardAnchor = { x: 0.745, y: 0.755, size: 0.24 };

export const spellEase = "cubic-bezier(.22,.68,.32,1)";
export const spellPoseAt = (x: number, y: number, scale: number, angle = 0) =>
  `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) rotate(${angle}deg) scale(${scale})`;

export function spellLandingFrames(
  sprite: VfxSprite,
  style: "ward" | "support" | "strike" | "field",
): Keyframe[] {
  const low = sprite === "wave" || sprite === "tide" || sprite === "glacier";
  const [x, y, angle, scale] = {
    ward: [-6, 3, -13, 0.48],
    support: [0, low ? 10 : 6, low ? -6 : 4, 0.64],
    strike: [-14, 5, -8, 0.72],
    field: [0, 12, 0, 0.65],
  }[style];
  const ward = style === "ward";
  const lift = style === "support" && !low ? 10 : 3;
  return [
    {
      transform: spellPoseAt(x, y, scale, angle),
      opacity: 0,
      easing: spellEase,
    },
    {
      transform: spellPoseAt(0, 0, 1, 0),
      opacity: 0.96,
      offset: style === "strike" ? 0.19 : 0.3,
      easing: "ease-out",
    },
    {
      transform: spellPoseAt(ward ? 0 : 3, ward ? 0 : -lift * 0.45, 0.98),
      opacity: 0.83,
      offset: 0.55,
      easing: "ease-in-out",
    },
    {
      transform: spellPoseAt(
        ward ? 0 : 7,
        ward ? 0 : -lift,
        ward ? 0.54 : 1.06,
      ),
      opacity: 0,
    },
  ];
}

export const spellSprites: Record<Species, readonly [VfxSprite, VfxSprite]> = {
  gem: ["crystal", "shard"],
  emberhorn: ["flame", "roar"],
  coralfin: ["wave", "tide"],
  leafwing: ["leaf", "canopy"],
  glimwing: ["spark", "aurora"],
  ashclaw: ["armor", "caldera"],
  frostshell: ["ice", "glacier"],
  thornpaw: ["thorn", "claw"],
  duskfox: ["fang", "nightfall"],
  auralis: ["wing", "sanctuary"],
  noctyra: ["lunar", "eclipse"],
};

export const secondarySprites = {
  seed: "seed",
  reflect: "armor",
  execute: "eclipse",
  chill: "glacier",
} as const satisfies Record<NonNullable<Effect["visual"]>, VfxSprite>;

export function setVfxSprite(element: HTMLElement, sprite: VfxSprite) {
  const index = cells[sprite];
  element.dataset.vfxSprite = sprite;
  element.style.setProperty("--vfx-x", (index % 5) * 25 + "%");
  element.style.setProperty("--vfx-y", Math.floor(index / 5) * 25 + "%");
}

function spriteMarkup(sprite: VfxSprite, className = "") {
  const index = cells[sprite];
  return `<i class="b-vfx-sprite ${className}" data-vfx-sprite="${sprite}" style="--vfx-x:${(index % 5) * 25}%;--vfx-y:${Math.floor(index / 5) * 25}%" aria-hidden="true"></i>`;
}

const shieldSpriteBySource: ReadonlyMap<string, ShieldSprite> = new Map([
  [SPECIES.leafwing.name, "leaf"],
  [SPECIES.gem.name, "crystal"],
  [SPECIES.frostshell.name, "ice"],
  [SPECIES.auralis.name, "wing"],
]);

type ShieldOwner = Pick<Battle["heroes"][number], "guard" | "shields">;
function temporaryGuard(pet: ShieldOwner) {
  return (
    pet.guard -
    (pet.shields ?? []).reduce((sum, layer) => sum + layer.amount, 0)
  );
}

export function shieldSprites(pet: ShieldOwner): ShieldSprite[] {
  if (pet.guard <= 0) return [];
  const layers = (pet.shields ?? [])
    .filter((layer) => layer.amount > 0)
    .map((layer) => shieldSpriteBySource.get(layer.source) ?? "guard");
  if (temporaryGuard(pet) > 0) layers.push("guard");
  return [...new Set(layers)];
}

/** The combat snapshot records the actual loss of each layer, including full blocks. */
export function spentShields(before: ShieldOwner, after: ShieldOwner) {
  const spent: { sprite: ShieldSprite; broken: boolean }[] = [];
  const remainingTemp = temporaryGuard(after);
  if (remainingTemp < temporaryGuard(before)) {
    spent.push({ sprite: "guard", broken: remainingTemp === 0 });
  }
  for (const layer of before.shields ?? []) {
    const remaining =
      after.shields?.find((next) => next.source === layer.source)?.amount ?? 0;
    if (remaining < layer.amount) {
      spent.push({
        sprite: shieldSpriteBySource.get(layer.source) ?? "guard",
        broken: remaining === 0,
      });
    }
  }
  return spent;
}

export function fighterVfx(pet: Battle["heroes"][number]) {
  if (pet.hp <= 0) return "";
  const shield = shieldSprites(pet)[0];
  return (
    (pet.armor ? spriteMarkup("armor", "b-vfx-armor") : "") +
    (shield
      ? `<span class="b-vfx-ward-anchor" style="left:${100 * wardAnchor.x}%;top:${100 * wardAnchor.y}%;width:${100 * wardAnchor.size}%">${spriteMarkup(shield, "b-vfx-shield")}</span>`
      : "")
  );
}

export function shieldBadges(pet: Battle["heroes"][number]) {
  const badges = pet.hp > 0 ? shieldSprites(pet) : [];
  return badges.length
    ? `<i class="b-vfx-badges" aria-hidden="true">${badges.map((sprite) => spriteMarkup(sprite)).join("")}</i>`
    : "";
}

export function fieldSprite(
  kind: NonNullable<Battle["field"]>["kind"],
): VfxSprite {
  return kind === "burning" ? "caldera" : "sanctuary";
}

export function fieldVfx(kind: NonNullable<Battle["field"]>["kind"]) {
  const corner = spriteMarkup(fieldSprite(kind), "b-vfx-field-corner");
  return corner + corner;
}

export function targetVfx(pet: Battle["enemies"][number]) {
  if (pet.hp <= 0) return "";
  const marks = [
    pet.briar && [spriteMarkup("seed"), pet.briar.remaining],
    pet.lunar && [
      spriteMarkup("lunar"),
      pet.lunar.remaining + (pet.lunar.bonus ? "✦" : ""),
    ],
    pet.chill && [
      spriteMarkup(pet.chill.reduction === 35 ? "glacier" : "ice"),
      pet.chill.remaining,
    ],
  ].filter(Boolean) as [string, number | string][];
  return marks.map(([icon, turns]) => `<span>${icon}${turns}</span>`).join("");
}
