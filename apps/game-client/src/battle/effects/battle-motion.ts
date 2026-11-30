import {
  battleClips,
  clipImage,
  playClip,
  type BattleClip,
} from "./battle-clips";
import type { Frame } from "@gemora/game-core";

/** Animation owns presentation only; every HP/mana/damage value comes from the reducer. */
export function createBattleMotion(
  root: HTMLElement,
  enabled: () => boolean,
  signal: AbortSignal,
) {
  const animations = new Set<Animation>();
  const particles = new Set<HTMLElement>();
  let sprite: HTMLElement | null = null;
  let revision = 0;
  let pose: Animation | undefined;
  let idle: HTMLImageElement | undefined;
  let preparingIdle = false;
  let performing = false;
  let enemyPose: Animation | undefined;
  let enemyClip: BattleClip | undefined;
  let enemyRevision = 0;
  const enemyImages = new Map<string, HTMLImageElement>();
  function syncEnemy(name: "attack" | "idle") {
    const element = root.querySelector<HTMLElement>("[data-enemy-atlas]");
    if (!element) return;
    if (enemyClip === name) return;
    enemyClip = name;
    const ticket = ++enemyRevision;
    const src = `${element.dataset.enemyAtlas}-${name}.webp`;
    const image = enemyImages.get(src) ?? new Image();
    if (!enemyImages.has(src)) {
      image.src = src;
      enemyImages.set(src, image);
    }
    void image
      .decode()
      .then(() => {
        if (ticket !== enemyRevision || !active()) return;
        enemyPose?.cancel();
        enemyPose = playClip(element, name, image);
        if (name === "attack") enemyPose.onfinish = () => syncEnemy("idle");
      })
      .catch(() => {
        if (ticket === enemyRevision) enemyClip = undefined;
      });
  }
  let nextIdle: HTMLImageElement | undefined;
  const actionImages = new Map<BattleClip, HTMLImageElement>();
  let visible = true;
  const active = () =>
    enabled() &&
    !document.hidden &&
    visible &&
    !root.querySelector("dialog[open]") &&
    !signal.aborted;
  async function animate(
    el: HTMLElement,
    frames: Keyframe[],
    duration: number,
    easing = "ease-out",
  ) {
    if (!active()) return;
    const a = el.animate(frames, { duration, easing });
    animations.add(a);
    await a.finished.catch(() => {});
    animations.delete(a);
  }
  function cancel() {
    revision++;
    performing = false;
    pose?.cancel();
    pose = undefined;
    enemyRevision++;
    enemyPose?.cancel();
    enemyPose = undefined;
    enemyClip = undefined;
    root
      .querySelector("[data-enemy-atlas]")
      ?.parentElement?.classList.remove("has-atlas");
    animations.forEach((a) => a.cancel());
    animations.clear();
    particles.forEach((p) => p.remove());
    particles.clear();
  }
  function sync() {
    root.classList.toggle("b-motion-paused", !active());
    if (!active()) cancel();
    const next = root.querySelector<HTMLElement>(".b-pet-sprite");
    if (next !== sprite) {
      cancel();
      if (sprite) observer.unobserve(sprite);
      sprite = next;
      if (sprite) observer.observe(sprite);
      idle = nextIdle;
      nextIdle = undefined;
      preparingIdle = false;
      actionImages.clear();
    }
    if (active() && !enemyClip) syncEnemy("idle");
    if (!sprite) return;
    if (!active()) {
      if (!enabled()) {
        actionImages.clear();
        idle = undefined;
        nextIdle = undefined;
      }
      sprite.parentElement!.classList.remove("has-atlas");
      sprite.style.backgroundImage = "";
      delete sprite.dataset.loaded;
      delete sprite.dataset.clip;
      return;
    }
    if (sprite.dataset.art === "crystal" || performing || pose || preparingIdle)
      return;
    const current = sprite;
    const art = current.dataset.art!;
    idle ??= clipImage(art, "idle");
    const image = idle;
    preparingIdle = true;
    void image
      .decode()
      .then(() => {
        if (current !== sprite || !active() || performing || pose) return;
        pose = playClip(current, "idle", image);
      })
      .catch(() => {})
      .finally(() => {
        if (current === sprite) preparingIdle = false;
      });
  }
  const observer = new IntersectionObserver((entries) => {
    // A resize can batch both leave/enter entries for the same sprite.
    // Use the latest entry so a visible pet cannot remain stuck in paused state.
    const current = [...entries].reverse().find((e) => e.target === sprite);
    if (current) {
      visible = current.isIntersecting;
      sync();
    }
  });
  const modal = new MutationObserver(sync);
  modal.observe(root.querySelector("dialog")!, {
    attributes: true,
    attributeFilter: ["open"],
  });
  document.addEventListener("visibilitychange", sync, { signal });
  signal.addEventListener(
    "abort",
    () => {
      actionImages.clear();
      idle = undefined;
      cancel();
      observer.disconnect();
      modal.disconnect();
    },
    { once: true },
  );
  function particle(className: string, x: number, y: number): HTMLSpanElement {
    const el = document.createElement("span");
    el.className = `b-combat-fx ${className}`;
    el.setAttribute("aria-hidden", "true");
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    document.body.append(el);
    particles.add(el);
    return el;
  }
  function remove(el: HTMLElement) {
    el.remove();
    particles.delete(el);
  }
  async function impact(
    destination: HTMLElement,
    amount: number,
    kind: string,
    ultimate = false,
    pace = 1,
  ) {
    if (!active()) return;
    const offensive = kind === "attack" || kind === "skill" || kind === "enemy";
    const box = destination.getBoundingClientRect(),
      x = box.x + box.width / 2,
      y = box.y + box.height * (offensive ? 0.18 : 0.38);
    const number = particle(
      `b-combat-number b-number-${kind}${ultimate ? " is-ultimate" : ""}`,
      x,
      y,
    );
    number.textContent = `${offensive ? "−" : "+"}${amount.toLocaleString("en-US")}${kind === "heal" ? " HP" : kind === "guard" ? " shield" : kind === "mana" ? " MP" : kind === "rage" ? " Rage" : ""}`;
    const burst = particle(
      offensive ? "b-hit-burst" : `b-aura b-aura-${kind}`,
      x,
      offensive ? box.y + box.height * 0.46 : y + 20,
    );
    const art = destination.querySelector<HTMLElement>("img") ?? destination;
    const attacker = root
      .querySelector<HTMLElement>(".b-pet-motion")
      ?.getBoundingClientRect();
    const direction = attacker && attacker.x + attacker.width / 2 > x ? -1 : 1;
    // Only recoil away from the attacker, then settle at the original anchor.
    // This never creates a counterattack or changes any battle state.
    const recoil = Math.min(18, Math.max(6, box.width * 0.06)) * direction;
    await Promise.all([
      animate(
        number,
        [
          { transform: "translate(-50%, 0) scale(.8)", opacity: 0 },
          {
            transform: "translate(-50%, -10px) scale(1.18)",
            opacity: 1,
            offset: 0.14,
          },
          {
            transform: "translate(-50%, -27px) scale(1)",
            opacity: 1,
            offset: 0.68,
          },
          { transform: "translate(-50%, -45px) scale(1)", opacity: 0 },
        ],
        900 * pace,
      ),
      animate(
        burst,
        [
          { transform: "translate(-50%, -50%) scale(.25)", opacity: 1 },
          { transform: "translate(-50%, -50%) scale(1.3)", opacity: 0 },
        ],
        430 * pace,
      ),
      animate(
        art,
        offensive
          ? [
              {
                transform: "translate(0, 0) rotate(0)",
                filter: "brightness(1)",
              },
              {
                transform: `translate(${recoil}px, -2px) rotate(${direction * 3}deg)`,
                filter: "brightness(1.3)",
                offset: 0.18,
              },
              {
                transform: `translateX(${recoil * 0.65}px) rotate(${direction}deg)`,
                filter: "brightness(1.05)",
                offset: 0.45,
              },
              {
                transform: `translateX(${recoil * 0.15}px) rotate(0)`,
                filter: "brightness(1)",
                offset: 0.75,
              },
              {
                transform: "translate(0, 0) rotate(0)",
                filter: "brightness(1)",
              },
            ]
          : [
              { filter: "brightness(1)" },
              { filter: "brightness(1.35)", offset: 0.4 },
              { filter: "brightness(1)" },
            ],
        480 * pace,
      ),
    ]);
    remove(number);
    remove(burst);
  }
  async function show(frame: Frame, onImpact?: () => void) {
    if (!active()) return;
    if (frame.stage === "enemy") {
      if (frame.effects.some((effect) => effect.kind === "enemy")) {
        const foe = root.querySelector<HTMLElement>(
          ".b-forest-battle .b-dummy img",
        );
        if (root.querySelector("[data-enemy-atlas]")) syncEnemy("attack");
        else if (foe)
          void animate(
            foe,
            [
              { transform: "translateX(0)" },
              { transform: "translate(-16%, -4%) rotate(-5deg)", offset: 0.42 },
              { transform: "translateX(0)" },
            ],
            360,
          );
      }
      await Promise.all(
        frame.effects.map((e) => {
          const dest = root.querySelector<HTMLElement>(
            e.kind === "enemy" ? ".b-pet-motion" : ".b-forest-battle .b-dummy",
          );
          return dest && e.amount ? impact(dest, e.amount, e.kind) : undefined;
        }),
      );
      return;
    }
    const actor = root.querySelector<HTMLElement>(".b-pet-motion")!;
    const offensive = frame.effects.some(
      (e) => e.kind === "attack" || e.kind === "skill",
    );
    const useful = frame.effects.some(
      (e) => e.amount && !["expire", "shuffle"].includes(e.kind),
    );
    if (!useful && frame.stage !== "skill") return;
    const name = frame.ultimate
      ? "ultimate"
      : frame.stage === "skill" || !offensive
        ? "skill"
        : "attack";
    const clip = battleClips[name];
    const pace = frame.stage === "action" ? 0.62 : 1;
    const ticket = revision;
    performing = true;
    const current = sprite!;
    if (current.dataset.art !== "crystal") {
      const image =
        actionImages.get(name) ?? clipImage(current.dataset.art!, name);
      actionImages.set(name, image);
      // A slow first download must not block a turn. Later casts reuse the decoded clip.
      let timeout = 0;
      await Promise.race([
        image.decode().catch(() => {}),
        new Promise<void>((resolve) => {
          timeout = window.setTimeout(resolve, 150);
        }),
      ]);
      window.clearTimeout(timeout);
      if (!active() || ticket !== revision) return;
      pose?.cancel();
      pose = undefined;
      if (image.complete && image.naturalWidth)
        (pose = playClip(current, name, image)).playbackRate = 1 / pace;
      else current.parentElement!.classList.remove("has-atlas");
    }
    const release = animate(actor, [{}, {}], clip.release * pace, "linear");
    const surge = frame.ultimate
      ? (async () => {
          const bounds = actor.getBoundingClientRect();
          const aura = particle(
            "b-ultimate-aura",
            bounds.x + bounds.width / 2,
            bounds.y + bounds.height * 0.6,
          );
          await animate(
            aura,
            [
              { transform: "translate(-50%, -50%) scale(.4)", opacity: 0 },
              {
                transform: "translate(-50%, -50%) scale(1)",
                opacity: 1,
                offset: 0.3,
              },
              { transform: "translate(-50%, -50%) scale(1.7)", opacity: 0 },
            ],
            650,
          );
          remove(aura);
        })()
      : Promise.resolve();
    const cast = animate(
      actor,
      offensive
        ? [
            { transform: "translateX(0)" },
            {
              transform: "translateX(-12px) rotate(-5deg)",
              offset: 0.25,
              easing: "cubic-bezier(.55,0,.9,.55)",
            },
            {
              transform: `translateX(${frame.ultimate ? 48 : 32}px) rotate(6deg) scale(${frame.ultimate ? 1.08 : 1.04})`,
              offset: clip.release / clip.duration,
            },
            { transform: "translateX(0)" },
          ]
        : [
            { transform: "translateY(0)" },
            { transform: "translateY(-12px) scale(1.05)", offset: 0.45 },
            { transform: "translateY(0)" },
          ],
      clip.duration * pace,
      "linear",
    ).then(() => {
      if (ticket !== revision) return;
      pose?.cancel();
      pose = undefined;
      performing = false;
      sync();
    });
    await Promise.all([
      cast,
      surge,
      ...frame.effects.map(async (effect) => {
        if (
          !effect.amount ||
          ["expire", "shuffle", "enemy"].includes(effect.kind)
        )
          return;
        await release;
        if (!active() || revision !== ticket) return;
        const hit = effect.kind === "attack" || effect.kind === "skill";
        const dest = root.querySelector<HTMLElement>(
          hit
            ? `[data-target="${effect.target}"]`
            : effect.kind === "rage"
              ? "#b-rage"
              : effect.target === frame.state.actor
                ? ".b-pet-motion"
                : `[data-actor="${effect.target}"]`,
        );
        if (!dest) return;
        if (hit) {
          const start = actor.getBoundingClientRect(),
            end = dest.getBoundingClientRect();
          // The three attack drawings release from the muzzle, palms or leaf.
          const origin =
            current.dataset.art === "leaf"
              ? [0.86, 0.55]
              : current.dataset.art === "water"
                ? [0.84, 0.66]
                : [0.88, 0.72];
          const x = start.x + start.width * origin[0],
            y = start.y + start.height * origin[1];
          const dx = end.x + end.width / 2 - x,
            dy = end.y + end.height * 0.45 - y;
          const orb = particle(
            `b-projectile ${effect.kind === "skill" && current.dataset.art === "fire" ? "b-fire-projectile" : ""} ${frame.ultimate ? "b-ultimate-projectile" : ""}`,
            x,
            y,
          );
          const rotation = `rotate(${Math.atan2(dy, dx)}rad)`;
          await animate(
            orb,
            [
              { transform: `translate(0,0) ${rotation} scale(.5)`, opacity: 0 },
              {
                transform: `translate(${dx * 0.15}px,${dy * 0.15}px) ${rotation} scale(1)`,
                opacity: 1,
                offset: 0.15,
              },
              {
                transform: `translate(${dx}px,${dy}px) ${rotation} scale(.7)`,
                opacity: 1,
              },
            ],
            270 * pace,
          );
          remove(orb);
        }
        if (ticket !== revision) return;
        onImpact?.();
        await impact(dest, effect.amount, effect.kind, frame.ultimate, pace);
      }),
    ]);
  }
  async function switchPet(art: string, change: () => void) {
    if (active() && art !== "crystal") {
      nextIdle = clipImage(art, "idle");
      void nextIdle.decode().catch(() => {});
      performing = true;
      pose?.pause();
    }
    const previous = root.querySelector<HTMLElement>(".b-pet-motion")!;
    await animate(
      previous,
      [
        { transform: "scale(1)", opacity: 1 },
        { transform: "scale(.15)", opacity: 0, filter: "brightness(3)" },
      ],
      220,
    );
    if (signal.aborted) return;
    change();
    sync();
    const next = root.querySelector<HTMLElement>(".b-pet-motion")!;
    await animate(
      next,
      [
        { transform: "scale(.15)", opacity: 0, filter: "brightness(3)" },
        {
          transform: "scale(1.08)",
          opacity: 1,
          filter: "brightness(1.3)",
          offset: 0.7,
        },
        { transform: "scale(1)", opacity: 1, filter: "brightness(1)" },
      ],
      320,
    );
  }
  return { sync, show, switchPet, cancel };
}
