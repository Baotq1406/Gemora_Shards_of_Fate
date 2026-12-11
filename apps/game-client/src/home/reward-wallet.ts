import type { Economy } from "../api/players";
import { eggQuantity } from "./home-services";
import "./reward-wallet.css";
import { playSfx } from "../app/sfx";

const resources = ["eggs", "gold"] as const;
type Resource = (typeof resources)[number];
const images = {
  eggs: "/art/items/rainbow-gacha-egg.webp",
  gold: "/art/items/gold-coin.webp",
};

/** Shares server balances between the lobby and its Events surface. Only the
 * displayed values wait for collection. Closing a dialog settles them at once. */
export function createRewardWallet(getEconomy: () => Economy | undefined) {
  let previewEconomy: Economy | undefined;
  let held = false;
  const animations = new Set<Animation>();
  const particles = new Set<HTMLElement>();
  const number = new Intl.NumberFormat("en-US");
  function values() {
    const economy = previewEconomy ?? getEconomy();
    return {
      eggs: economy && eggQuantity(economy),
      gold: economy?.balances.GOLD,
    };
  }
  function markup(summonShortcut = false) {
    const balances = values();
    return `<div class="home-wallet" aria-label="Your resources">${resources
      .map((resource) => {
        const isShortcut = summonShortcut && resource === "eggs";
        const tag = isShortcut ? "button" : "div";
        const label = isShortcut
          ? 'data-info="Summon" aria-haspopup="dialog" aria-label="Open Summon"'
          : `aria-label="${resource === "eggs" ? "Rainbow Gacha Eggs" : "Gold"}"`;
        return `<${tag} class="home-wallet-counter" data-wallet="${resource}" ${label}><img src="${images[resource]}" alt="" /><strong>${balances[resource] === undefined ? "-" : number.format(balances[resource])}</strong></${tag}>`;
      })
      .join("")}</div>`;
  }
  function update(resource: Resource) {
    const value = values()[resource];
    document
      .querySelectorAll<HTMLElement>(`[data-wallet="${resource}"] strong`)
      .forEach((node) => {
        node.textContent = value === undefined ? "—" : number.format(value);
      });
  }
  function refresh() {
    if (!held) resources.forEach(update);
  }
  function finish() {
    held = false;
    animations.forEach((animation) => animation.cancel());
    animations.clear();
    particles.forEach((particle) => particle.remove());
    particles.clear();
    refresh();
  }
  async function play(
    node: HTMLElement,
    frames: Keyframe[],
    options: KeyframeAnimationOptions,
  ) {
    const animation = node.animate(frames, options);
    animations.add(animation);
    await animation.finished.catch(() => {});
    animations.delete(animation);
  }
  async function collect(panel: HTMLElement, day: number, signal: AbortSignal) {
    if (
      !held ||
      !panel.isConnected ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      finish();
      return;
    }
    // Read the current layout after the claimed card has been drawn. The two
    // surfaces have identical values, but flights target the visible Events HUD.
    await Promise.all(
      resources.map(async (resource, group) => {
        const source = panel.querySelector<HTMLElement>(
          `[data-day="${day}"] [data-reward="${resource}"]`,
        );
        const target = panel
          .closest(".g-dialog-backdrop")
          ?.querySelector<HTMLElement>(`[data-wallet="${resource}"]`);
        if (!source || !target) return;
        const from = source.getBoundingClientRect();
        const to = target.querySelector("img")!.getBoundingClientRect();
        const x = from.x + from.width / 2 - 14;
        const y = from.y + from.height / 2 - 14;
        const dx = to.x + to.width / 2 - 14 - x;
        const dy = to.y + to.height / 2 - 14 - y;
        const count = group === 0 ? 3 : 4;
        await Promise.all(
          Array.from({ length: count }, async (_, i) => {
            const particle = document.createElement("img");
            particle.className = "home-reward-flight";
            particle.src = images[resource];
            particle.alt = "";
            particle.setAttribute("aria-hidden", "true");
            particle.style.left = `${x}px`;
            particle.style.top = `${y}px`;
            document.body.append(particle);
            particles.add(particle);
            const spread = (i - (count - 1) / 2) * 26;
            await play(
              particle,
              [
                { transform: "translate(0, 0) scale(.7)", opacity: 0 },
                {
                  transform: `translate(${spread}px, -42px) scale(1.5) rotate(${spread / 2}deg)`,
                  opacity: 1,
                  offset: 0.28,
                },
                {
                  transform: `translate(${dx * 0.45 + spread}px, ${dy * 0.45 - 65}px) scale(1.1)`,
                  opacity: 1,
                  offset: 0.55,
                },
                {
                  transform: `translate(${dx}px, ${dy}px) scale(.5)`,
                  opacity: 0,
                },
              ],
              {
                duration: day === 7 ? 950 : 800,
                delay: 300 + group * 80 + i * 45,
                easing: "ease-in",
                fill: "both",
              },
            );
            particle.remove();
            particles.delete(particle);
          }),
        );
        if (!held || !panel.isConnected) return;
        update(resource);
        if (resource === "gold") playSfx("rewards/gold", { signal });
        await play(
          target,
          [
            { transform: "scale(1)" },
            { transform: "scale(1.14)", filter: "brightness(1.3)" },
            { transform: "scale(1)" },
          ],
          { duration: 240 },
        );
      }),
    );
    finish();
  }
  return {
    preview: (economy: Economy | undefined) => {
      previewEconomy = economy;
      refresh();
    },
    markup,
    refresh,
    finish,
    collect,
    hold: () => {
      held = true;
    },
  };
}

export type RewardWallet = ReturnType<typeof createRewardWallet>;
