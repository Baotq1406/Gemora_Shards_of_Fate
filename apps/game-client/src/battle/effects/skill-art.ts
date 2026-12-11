import type { Species } from "@gemora/game-core";
import "./skill-art.css";

/** Atlas order is shared by battle buttons, the roster and the asset exporter. */
export const SKILL_ART: Record<Species, { index: number; color: string }> = {
  gem: { index: 0, color: "#bd8afa" },
  emberhorn: { index: 2, color: "#ff9a42" },
  coralfin: { index: 4, color: "#67e0dc" },
  leafwing: { index: 6, color: "#a9d76a" },
  glimwing: { index: 8, color: "#ffdc76" },
  ashclaw: { index: 10, color: "#ff773d" },
  frostshell: { index: 12, color: "#97e4ff" },
  thornpaw: { index: 14, color: "#a7d565" },
  duskfox: { index: 16, color: "#b77af1" },
  auralis: { index: 18, color: "#f9d6ed" },
  noctyra: { index: 20, color: "#c6a1ff" },
};

export function skillIcon(species: Species, ultimate = false) {
  const cell = SKILL_ART[species].index + Number(ultimate);
  return `<span class="pet-skill-art" data-skill-art="${species}-${ultimate ? "ultimate" : "normal"}" style="--skill-x:${((cell % 4) * 100) / 3}%;--skill-y:${(Math.floor(cell / 4) * 100) / 5}%" aria-hidden="true"></span>`;
}

/** Shrine poses are paired normal/ultimate in the retained source sheets. */
export function skillPose(species: Species, ultimate: boolean) {
  const index = SKILL_ART[species].index - 8 + Number(ultimate);
  if (index < 0) return undefined;
  const second = index >= 8;
  const cell = second ? index - 8 : index;
  const columns = second ? 3 : 4;
  return {
    src: `/art/skills/skill-poses-chibi-${second ? "b" : "a"}.webp`,
    columns,
    x: ((cell % columns) * 100) / (columns - 1),
    y: Math.floor(cell / columns) * 100,
  };
}
