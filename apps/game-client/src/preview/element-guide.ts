import { elementMultiplier } from "@gemora/game-core";
import "./element-guide.css";

const strong = "×" + elementMultiplier("fire", "nature");
const reverse = "×" + elementMultiplier("nature", "fire").toFixed(2);
const mutual = "×" + elementMultiplier("light", "dark");
const neutral = "×" + elementMultiplier("normal", "fire");

function companionSeal(
  label: string,
  art: string,
  x: number,
  y: number,
  ink: string,
  tint: string,
): string {
  return `<g transform="translate(${x} ${y})">
    <circle r="33" fill="${tint}" stroke="${ink}" stroke-width="2"/>
    <circle r="29" fill="none" stroke="#fff" stroke-opacity=".8"/>
    <image href="/art/companions/animated/${art}-still-v1.webp" x="-35" y="-36" width="70" height="70"/>
    <rect x="-33" y="25" width="66" height="19" rx="9.5" fill="${ink}"/>
    <text y="39" class="eg-name">${label}</text>
  </g>`;
}

export const elementGuideMarkup = `<div class="element-guide">
  <h2 id="g-dialog-title">Element guide</h2>
  <figure class="eg-cycle">
    <svg viewBox="0 0 300 214" role="img" aria-labelledby="eg-cycle-title eg-cycle-desc">
      <title id="eg-cycle-title">Fire beats Nature, Nature beats Water, Water beats Fire</title>
      <desc id="eg-cycle-desc">Attack in the direction of an arrow for ${strong} damage. In reverse, deal ${reverse} damage.</desc>
      <g fill="none" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
        <path stroke="#ac5128" d="M191 44 Q226 58 239 95 m-13 -6 13 6 4 -14"/>
        <path stroke="#467239" d="M208 161 Q150 197 91 161 m5 14 -5 -14 15 -2"/>
        <path stroke="#2e7593" d="M59 96 Q73 61 109 44 m-15 -3 15 3 -6 14"/>
      </g>
      ${companionSeal("Fire", "fire", 150, 39, "#a64227", "#ffdfaa")}
      ${companionSeal("Nature", "leaf", 245, 140, "#446e37", "#d4eab1")}
      ${companionSeal("Water", "water", 55, 140, "#286885", "#c4e9ef")}
      <text x="150" y="120" class="eg-power">${strong}</text>
      <text x="150" y="139" class="eg-caption">Strong hit</text>
    </svg>
    <figcaption>Against the arrows <b>${reverse}</b></figcaption>
  </figure>
  <div class="eg-pair" role="img" aria-label="Light and Dark each deal ${mutual} damage to the other">
    <span class="eg-side"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="#fff0b2"/><g fill="#f7bc43" stroke="#9c5d19" stroke-width="2.4" stroke-linecap="round"><circle cx="20" cy="20" r="7"/><path d="M20 5v4m0 22v4M5 20h4m22 0h4M9 9l3 3m16 16 3 3M31 9l-3 3M12 28l-3 3"/></g></svg>Light</span>
    <span class="eg-both"><svg viewBox="0 0 92 18" aria-hidden="true"><path d="M5 9h82M13 2 5 9l8 7m66-14 8 7-8 7" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg><b>${mutual} both ways</b></span>
    <span class="eg-side"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="#eae0f7"/><path d="M24 7a12 12 0 0 0 8 19A13 13 0 1 1 24 7Z" fill="#9771b9" stroke="#603c7d" stroke-width="2"/><path d="m30 8 1.2 3.5 3.5 1.2-3.5 1.2L30 17l-1.2-3.1-3.4-1.2 3.4-1.2Z" fill="#603c7d"/></svg>Dark</span>
  </div>
  <div class="eg-neutral"><img src="/art/companions/animated/crystal-still-v1.webp" width="52" height="52" alt=""><div><strong>Gem · Normal</strong><small>Any foe · all unlinked pairs</small></div><b>${neutral}</b></div>
</div>`;
