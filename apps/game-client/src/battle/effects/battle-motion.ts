import {
  battleClips,
  clearClip,
  clipImage,
  playClip,
  type BattleClip,
} from "./battle-clips";
import type { Battle, Frame, Effect, Species } from "@gemora/game-core";
import { SKILL_ART, skillPose } from "./skill-art";
import { petArt } from "./pet-art";
import { registerCastPose } from "./sprite-layout";
import {
  fieldSprite,
  secondarySprites,
  setVfxSprite,
  SKILL_VFX_ATLAS,
  spellEase,
  spellLandingFrames,
  spellPoseAt,
  spellSprites,
  spentShields,
  wardAnchor,
  type VfxSprite,
} from "./skill-vfx";

const releaseAnchors: Partial<Record<Species, readonly [number, number]>> = {
  emberhorn: [0.83, 0.57],
  coralfin: [0.72, 0.68],
  glimwing: [0.24, 0.64],
  noctyra: [0.65, 0.59],
  leafwing: [0.68, 0.63],
};

function skillImpactSprite(
  species: Species,
  spell: VfxSprite,
  effect: Effect,
  frame: Frame,
): VfxSprite {
  if (effect.visual === "execute" && species === "duskfox") return "nightfall";
  if (effect.visual) return secondarySprites[effect.visual];
  if (effect.kind === "heal") {
    if (species === "coralfin") return spell;
    if (species === "auralis") return "glint";
    if (species === "glimwing") return "aurora";
    return "wave";
  }
  if (effect.kind === "guard" && species === "auralis") return "wing";
  if (effect.kind === "mana") return "spark";
  if (effect.kind === "status" && effect.side === "enemy") {
    if (species === "thornpaw") return "seed";
    if (species === "frostshell") return "ice";
  }
  if (
    effect.kind === "status" &&
    frame.state.field &&
    (spell === "caldera" || spell === "sanctuary")
  ) {
    return fieldSprite(frame.state.field.kind);
  }
  return spell;
}

/** Animation owns presentation only; every HP/mana/damage value comes from the reducer. */
export function createBattleMotion(
  root: HTMLElement,
  enabled: () => boolean,
  signal: AbortSignal,
) {
  const animations = new Set<Animation>();
  const particles = new Set<HTMLElement>();
  let fighter: HTMLElement | null = null;
  let sprite: HTMLElement | null = null;
  let revision = 0;
  let pose: Animation | undefined;
  let performing = false;
  let enemyPose: { element: HTMLElement; animation: Animation } | undefined;
  const enemyImages = new Map<string, HTMLImageElement>();
  function enemyImage(element: HTMLElement) {
    const src = `${element.dataset.enemyAtlas}-attack.webp`;
    let image = enemyImages.get(src);
    if (!image) {
      image = new Image();
      image.src = src;
      enemyImages.set(src, image);
      void image.decode().catch(() => {});
    }
    return image;
  }
  function clearEnemyAttack() {
    if (!enemyPose) return;
    enemyPose.animation.cancel();
    clearClip(enemyPose.element);
    enemyPose = undefined;
  }
  function playEnemyAttack(element: HTMLElement) {
    const image = enemyImage(element);
    if (!image.complete || !image.naturalWidth) return false;
    clearEnemyAttack();
    const animation = playClip(element, "attack", image);
    enemyPose = { element, animation };
    animation.onfinish = () => {
      if (enemyPose?.animation === animation) clearEnemyAttack();
    };
    return true;
  }
  const actionImages = new Map<BattleClip, HTMLImageElement>();
  const poseImages = new Map<string, HTMLImageElement>();
  const vfxAtlas = new Image();
  vfxAtlas.src = SKILL_VFX_ATLAS;
  void vfxAtlas.decode().catch(() => {});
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
    if (sprite) clearClip(sprite);
    clearEnemyAttack();
    animations.forEach((a) => a.cancel());
    animations.clear();
    particles.forEach((p) => p.remove());
    particles.clear();
    fighter?.classList.remove("has-skill-pose", "is-acting");
  }
  function sync() {
    root.classList.toggle("b-motion-paused", !active());
    if (!active()) cancel();
    const next = root.querySelector<HTMLElement>(".b-pet-motion");
    if (next !== fighter) {
      cancel();
      if (fighter) observer.unobserve(fighter);
      fighter = next;
      sprite = fighter?.querySelector<HTMLElement>(".b-pet-sprite") ?? null;
      visible = true;
      if (fighter) observer.observe(fighter);
      actionImages.clear();
      poseImages.clear();
    }
    const enemy = root.querySelector<HTMLElement>("[data-enemy-atlas]");
    if (enemy && active()) enemyImage(enemy);
    if (!enabled()) actionImages.clear();
    if (active() && performing) return;
    if (sprite) clearClip(sprite);
    fighter?.classList.remove("is-acting");
  }
  const observer = new IntersectionObserver((entries) => {
    // A resize can batch both leave/enter entries for the same sprite.
    // Use the latest entry so a visible pet cannot remain stuck in paused state.
    const current = [...entries].reverse().find((e) => e.target === fighter);
    if (current) {
      visible = current.isIntersecting;
      sync();
    }
  });
  const modal = new MutationObserver(sync);
  for (const dialog of root.querySelectorAll("dialog")) {
    modal.observe(dialog, { attributes: true, attributeFilter: ["open"] });
  }
  document.addEventListener("visibilitychange", sync, { signal });
  signal.addEventListener(
    "abort",
    () => {
      actionImages.clear();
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
  function spellParticle(
    sprite: VfxSprite,
    x: number,
    y: number,
    size: number,
  ) {
    const el = particle("b-spell-fx b-vfx-sprite", x, y);
    el.style.setProperty("--vfx-size", size + "px");
    setVfxSprite(el, sprite);
    return el;
  }

  async function flySpell(
    sprite: VfxSprite,
    from: { x: number; y: number },
    to: { x: number; y: number },
    size: number,
    arcing: boolean,
  ) {
    const trail = spellParticle(sprite, from.x, from.y, size);
    trail.dataset.vfxPhase = "flight";
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const distance = Math.hypot(dx, dy);
    const lift = Math.min(arcing ? 55 : 22, distance * (arcing ? 0.22 : 0.06));
    const facing = arcing || dx >= 0 ? 1 : -1;
    await animate(
      trail,
      [0, 0.15, 0.38, 0.62, 0.84, 1].map((t, index) => ({
        offset: t,
        transform:
          spellPoseAt(
            dx * t,
            dy * t - 4 * lift * t * (1 - t),
            [0.54, 0.88, 1, 0.92, 0.72, 0.52][index],
            (t - 0.5) * (arcing ? 28 : 12),
          ) + ` scaleX(${facing})`,
        opacity: [0, 0.94, 0.93, 0.83, 0.5, 0][index],
      })),
      Math.min(arcing ? 230 : 200, 120 + distance * 0.16),
      "cubic-bezier(.25,.46,.58,1)",
    );
    remove(trail);
  }

  async function scatterGlints(x: number, y: number, size: number) {
    await Promise.all(
      [-1, 1].map(async (side) => {
        const mote = spellParticle("glint", x + size * 0.13 * side, y, 14);
        mote.dataset.vfxPhase = "mote";
        await animate(
          mote,
          [
            { transform: spellPoseAt(0, 2, 0.3), opacity: 0 },
            {
              transform: spellPoseAt(size * 0.15 * side, -5, 0.72),
              offset: 0.26,
              opacity: 0.84,
            },
            {
              transform: spellPoseAt(size * 0.36 * side, -16, 0.36, 17 * side),
              opacity: 0,
            },
          ],
          270,
          spellEase,
        );
        remove(mote);
      }),
    );
  }

  /** The reducer has already committed the outcome. These layers only visualize
   * its targets, including zero-damage status casts and off-stage reserves. */
  async function showSkill(
    frame: Frame,
    onImpact?: () => void,
    previous?: Battle,
  ) {
    const hero = frame.state.heroes[frame.state.actor];
    const art = SKILL_ART[hero.species];
    const spell = spellSprites[hero.species][Number(Boolean(frame.ultimate))];
    const actor = root.querySelector<HTMLElement>(".b-pet-motion")!;
    const ticket = ++revision;
    const clipName = frame.ultimate ? "ultimate" : "skill";
    const { duration, release: releaseAt } = battleClips[clipName];
    const [anchorX, anchorY] = releaseAnchors[hero.species] ?? [0.72, 0.63];
    const castBounds = actor.getBoundingClientRect();
    const castFx = spellParticle(
      spell,
      castBounds.x + castBounds.width * anchorX,
      castBounds.y + castBounds.height * anchorY,
      Math.max(36, castBounds.width * (frame.ultimate ? 0.38 : 0.27)),
    );
    castFx.dataset.spell = hero.species;
    castFx.dataset.skillType = frame.ultimate ? "ultimate" : "normal";
    castFx.dataset.vfxPhase = "cast";
    const charge = animate(
      castFx,
      [
        {
          transform: spellPoseAt(-5, 5, 0.4, -12),
          opacity: 0,
          easing: spellEase,
        },
        {
          transform: spellPoseAt(0, 0, 0.77, -5),
          opacity: 0.7,
          offset: 0.45,
          easing: "ease-out",
        },
        {
          transform: spellPoseAt(6, -3, 1, 2),
          opacity: 0.88,
          offset: releaseAt / (releaseAt + 100),
        },
        {
          transform: spellPoseAt(12, -4, 1.04, 3),
          opacity: 0,
        },
      ],
      releaseAt + 100,
      "linear",
    ).then(() => remove(castFx));
    // Atlas playback remains available for the four original dragons.
    const current = sprite;
    performing = true;
    actor.classList.add("is-acting");
    let anticipating = true;
    const stillPose = skillPose(hero.species, Boolean(frame.ultimate));
    let poseLayer: HTMLElement | undefined;
    if (stillPose) {
      const image = poseImages.get(stillPose.src) ?? new Image();
      if (!poseImages.has(stillPose.src)) {
        image.src = stillPose.src;
        poseImages.set(stillPose.src, image);
      }
      void image
        .decode()
        .then(() => {
          if (!active() || ticket !== revision || !anticipating) return;
          poseLayer = document.createElement("span");
          poseLayer.className = "b-skill-pose";
          poseLayer.setAttribute("aria-hidden", "true");
          poseLayer.dataset.pose = `${hero.species}-${clipName}`;
          poseLayer.style.backgroundImage = `url("${stillPose.src}")`;
          poseLayer.style.backgroundSize = `${stillPose.columns * 100}% 200%`;
          poseLayer.style.backgroundPosition = `${stillPose.x}% ${stillPose.y}%`;
          registerCastPose(poseLayer, hero.species, Boolean(frame.ultimate));
          actor.append(poseLayer);
          actor.classList.add("has-skill-pose");
          particles.add(poseLayer);
        })
        .catch(() => {});
    }
    if (current?.dataset.art) {
      const image =
        actionImages.get(clipName) ?? clipImage(current.dataset.art, clipName);
      actionImages.set(clipName, image);
      void image
        .decode()
        .then(() => {
          if (!active() || ticket !== revision || !anticipating) return;
          pose?.cancel();
          pose = playClip(current, clipName, image);
        })
        .catch(() => {});
    }
    const motion = animate(
      actor,
      [
        { transform: "translate(0, 0)" },
        {
          transform: "translate(-2px, 1px)",
          offset: 0.22,
        },
        {
          transform: "translate(2px, -3px)",
          offset: releaseAt / duration,
        },
        { transform: "translate(0, 0)" },
      ],
      duration,
      spellEase,
    ).then(() => {
      if (ticket !== revision) return;
      performing = false;
      if (poseLayer) remove(poseLayer);
      actor.classList.remove("has-skill-pose");
      pose?.cancel();
      pose = undefined;
      sync();
    });
    await animate(actor, [{}, {}], releaseAt);
    anticipating = false;
    if (!active() || ticket !== revision) {
      await Promise.all([charge, motion]);
      return;
    }
    // Each support step lands together across its recipients. Different steps
    // in a cast get their own beat so that Mana, healing and guard read in order.
    const steps = [...new Set(frame.effects.map((effect) => effect.kind))];
    const portraits = new Map<number, HTMLElement>();
    await Promise.all([
      charge,
      motion,
      ...frame.effects.map(async (effect) => {
        const enemy = effect.side === "enemy" || effect.kind === "skill";
        const reserve = !enemy && effect.target !== frame.state.actor;
        const onBoard =
          effect.kind === "status" &&
          (spell === "caldera" || spell === "sanctuary") &&
          frame.state.field;
        let destination = root.querySelector<HTMLElement>(
          onBoard
            ? "#b-board"
            : enemy
              ? `[data-target="${effect.target}"]`
              : reserve
                ? `[data-actor="${effect.target}"]`
                : ".b-pet-motion",
        );
        if (
          reserve &&
          (!destination || !destination.getBoundingClientRect().width)
        ) {
          const ally = frame.state.heroes[effect.target];
          if (!ally) return;
          let portrait = portraits.get(effect.target);
          if (!portrait) {
            const wheel = root
              .querySelector<HTMLElement>(".b-switch-wheel")!
              .getBoundingClientRect();
            portrait = particle(
              "b-spell-receiver",
              Math.min(window.innerWidth - 48, wheel.x + portraits.size * 46),
              Math.max(4, wheel.y - 44),
            );
            portrait.style.setProperty("--spell-color", art.color);
            portrait.style.opacity = "1";
            portrait.innerHTML = `<img src="${petArt(ally.species)}" alt="">`;
            portraits.set(effect.target, portrait);
          }
          destination = portrait;
        }
        if (!destination) return;
        const step = steps.indexOf(effect.kind);
        const delay = effect.visual
          ? 270
          : (enemy && effect.kind === "status") ||
              (spell === "claw" && effect.kind === "heal")
            ? 215
            : step * 140 + (reserve && step > 0 ? 115 : 0);
        if (delay) await animate(actor, [{}, {}], delay);
        if (!active() || ticket !== revision) return;
        const bounds = destination.getBoundingClientRect();
        const protecting = effect.kind === "guard" && !reserve;
        const canopy = spell === "canopy" && protecting;
        const offensive = effect.kind === "skill" || Boolean(effect.visual);
        const landing = {
          x:
            bounds.x +
            bounds.width *
              (onBoard
                ? 0.92
                : enemy || reserve
                  ? 0.5
                  : protecting
                    ? wardAnchor.x
                    : 0.7),
          y:
            bounds.y +
            bounds.height *
              (onBoard
                ? 0.12
                : canopy
                  ? 0.56
                  : enemy || reserve
                    ? 0.59
                    : protecting
                      ? wardAnchor.y
                      : 0.71),
        };
        const sprite = skillImpactSprite(hero.species, spell, effect, frame);
        const emptySupport =
          effect.amount === 0 &&
          (effect.kind === "heal" ||
            effect.kind === "mana" ||
            effect.kind === "guard");
        if (emptySupport) return;
        if (
          (enemy || (reserve && step === 0)) &&
          !effect.visual &&
          effect.kind !== "status"
        ) {
          const from = actor.getBoundingClientRect();
          const flight =
            spell === "canopy"
              ? "leaf"
              : spell === "fang"
                ? "nightfall"
                : sprite;
          await flySpell(
            flight,
            {
              x: from.x + from.width * anchorX,
              y: from.y + from.height * anchorY,
            },
            landing,
            Math.max(
              20,
              Math.min(57, castBounds.width * (reserve ? 0.18 : 0.27)),
            ),
            reserve,
          );
          if (!active() || ticket !== revision) return;
        }
        onImpact?.();
        const size = Math.max(
          reserve ? 30 : 36,
          Math.min(
            onBoard ? 90 : offensive ? 140 : 106,
            bounds.width * (frame.ultimate ? 0.62 : 0.43),
          ),
        );
        const fx = spellParticle(sprite, landing.x, landing.y, size);
        fx.dataset.spell = hero.species;
        fx.dataset.skillType = clipName;
        fx.dataset.vfxPhase = "impact";
        if (effect.visual) fx.dataset.secondary = effect.visual;
        const oldTarget = previous?.enemies[effect.target];
        const strengthened =
          spell === "fang" &&
          oldTarget &&
          oldTarget.hp * 100 < oldTarget.maxHp * 40;
        const pierces =
          spell === "eclipse" &&
          !effect.visual &&
          oldTarget?.lunar?.source === frame.state.actor &&
          (oldTarget.guard ?? 0) > 0;
        if (strengthened) fx.classList.add("b-vfx-empowered");
        if (pierces) fx.classList.add("b-vfx-piercing");
        const span = frame.ultimate ? 450 : 350;
        const visual = animate(
          fx,
          spellLandingFrames(
            sprite,
            onBoard
              ? "field"
              : protecting && !canopy
                ? "ward"
                : offensive
                  ? "strike"
                  : "support",
          ),
          span,
          "linear",
        );
        const restingWard = protecting
          ? actor.querySelector<HTMLElement>(
              `.b-vfx-shield[data-vfx-sprite="${canopy ? "leaf" : sprite}"]`,
            )
          : null;
        await Promise.all([
          visual,
          restingWard &&
            animate(
              restingWard,
              [
                { opacity: 0.28, transform: "scale(.85)" },
                { opacity: 0.28, transform: "scale(.86)", offset: 0.5 },
                { opacity: 0.88, transform: "scale(1)" },
              ],
              span,
            ),
          !reserve &&
          !effect.visual &&
          (protecting || (offensive && frame.ultimate))
            ? scatterGlints(landing.x, landing.y, size)
            : undefined,
          effect.amount > 0
            ? impact(
                destination,
                effect.amount,
                effect.kind,
                frame.ultimate,
                0.62,
                undefined,
                false,
                effect.kind === "guard" && steps.includes("heal") ? 1 : 0,
              )
            : Promise.resolve(),
          spell === "claw" &&
          effect.kind === "heal" &&
          effect.amount > 0 &&
          !enemy
            ? (async () => {
                const target = root
                  .querySelector(`[data-target="${frame.state.target}"]`)
                  ?.getBoundingClientRect();
                if (target)
                  await flySpell(
                    "seed",
                    {
                      x: target.x + target.width / 2,
                      y: target.y + target.height / 2,
                    },
                    landing,
                    34,
                    true,
                  );
              })()
            : undefined,
        ]);
        remove(fx);
      }),
    ]);
    portraits.forEach(remove);
  }
  async function impact(
    destination: HTMLElement,
    amount: number,
    kind: string,
    ultimate = false,
    pace = 1,
    visual?: Effect["visual"],
    showBurst = true,
    numberLane = 0,
  ) {
    if (!active()) return;
    const offensive = kind === "attack" || kind === "skill" || kind === "enemy";
    const box = destination.getBoundingClientRect(),
      x = box.x + box.width / 2 + numberLane * 22,
      y =
        box.y +
        box.height * (offensive ? 0.18 : showBurst ? 0.38 : 0.32) +
        numberLane * 23;
    const number = particle(
      `b-combat-number b-number-${kind}${ultimate ? " is-ultimate" : ""}${showBurst ? "" : " b-skill-number"}`,
      x,
      y,
    );
    number.textContent = `${offensive ? "−" : "+"}${amount.toLocaleString("en-US")}${kind === "heal" ? " HP" : kind === "guard" ? " shield" : kind === "mana" ? " MP" : kind === "rage" ? " Rage" : ""}`;
    const burst = !showBurst
      ? undefined
      : kind === "guard"
        ? spellParticle("guard", x, y + 20, 70)
        : particle(
            offensive ? "b-hit-burst" : `b-aura b-aura-${kind}`,
            x,
            offensive ? box.y + box.height * 0.46 : y + 20,
          );
    if (!amount) number.style.display = "none";
    if (visual && burst) {
      burst.className = "b-combat-fx b-spell-fx b-vfx-sprite";
      setVfxSprite(burst, secondarySprites[visual]);
      burst.dataset.secondary = visual;
    }
    // Recoil the enemy's visual wrapper so its registered atlas, portrait and
    // input target keep their own geometry during a hit.
    const art =
      destination.querySelector<HTMLElement>(".b-enemy-visual") ??
      destination.querySelector<HTMLElement>(
        ".has-atlas > .b-pet-sprite, .has-skill-pose > .b-skill-pose",
      ) ??
      destination.querySelector<HTMLElement>("img") ??
      destination;
    const attacker = root
      .querySelector<HTMLElement>(
        kind === "enemy" ? ".b-enemy-visual" : ".b-pet-motion",
      )
      ?.getBoundingClientRect();
    const hitFromRight = attacker
      ? attacker.x + attacker.width / 2 > x
      : kind === "enemy";
    const direction = hitFromRight ? -1 : 1;
    // Only recoil away from the attacker, then settle at the original anchor.
    // This never creates a counterattack or changes any battle state.
    const recoil = Math.min(10, box.width * 0.035) * direction;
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
      burst &&
        animate(
          burst,
          [
            { transform: "translate(-50%, -50%) scale(.25)", opacity: 1 },
            { transform: "translate(-50%, -50%) scale(1.3)", opacity: 0 },
          ],
          430 * pace,
        ),
      (offensive || showBurst) &&
        animate(
          art,
          offensive
            ? [
                {
                  transform: "translate(0, 0) rotate(0)",
                  filter: "brightness(1)",
                },
                {
                  transform: `translate(${recoil}px, -2px) rotate(${direction * 2}deg)`,
                  filter: "brightness(1.16)",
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
    if (burst) remove(burst);
  }
  async function shieldHit(frame: Frame, previous: Battle) {
    const { actor } = frame.state;
    const before = previous.heroes[actor];
    const after = frame.state.heroes[actor];
    const destination = root.querySelector<HTMLElement>(".b-pet-motion");
    if (!before || !after || !destination) return;
    const bounds = destination.getBoundingClientRect();
    const x = bounds.x + bounds.width * wardAnchor.x;
    const y = bounds.y + bounds.height * wardAnchor.y;
    const size = Math.max(30, Math.min(86, bounds.width * 0.39));
    const layers = spentShields(before, after);
    const ticket = revision;
    await Promise.all(
      layers.map(async ({ sprite, broken }, index) => {
        // The outer layer reacts first when the same hit reaches multiple sources.
        if (index) await animate(destination, [{}, {}], index * 54);
        if (!active() || ticket !== revision) return;
        const flash = spellParticle(sprite, x, y, size);
        flash.dataset.vfxPhase = broken ? "shield-break" : "shield-block";
        const rest = destination.querySelector<HTMLElement>(
          `.b-vfx-shield[data-vfx-sprite="${sprite}"]`,
        );
        const contact = broken ? 125 : 260;
        await Promise.all([
          animate(
            flash,
            [
              { transform: spellPoseAt(0, 0, 0.6, 5), opacity: 0.32 },
              {
                transform: spellPoseAt(-3, 0, 0.95, -7),
                opacity: 1,
                offset: 0.32,
              },
              {
                transform: spellPoseAt(
                  0,
                  1,
                  broken ? 0.95 : 0.64,
                  broken ? -7 : 5,
                ),
                opacity: 0,
              },
            ],
            contact,
            spellEase,
          ),
          rest &&
            animate(
              rest,
              [
                { opacity: 0.4 },
                { opacity: 0.52, offset: 0.55 },
                { opacity: 0.88 },
              ],
              contact,
            ),
          index === 0
            ? scatterGlints(x + size * 0.24, y - size * 0.1, size * 0.62)
            : undefined,
          broken &&
            animate(flash, [{}, {}], 75).then(async () => {
              if (!active() || ticket !== revision) return;
              // Reuse the original art's color and grain in the falling fragments.
              const cuts =
                sprite === "leaf"
                  ? [
                      "polygon(24% 24%, 59% 12%, 69% 39%, 43% 53%, 23% 47%)",
                      "polygon(62% 36%, 83% 31%, 83% 68%, 54% 84%, 47% 57%)",
                      "polygon(16% 48%, 40% 49%, 55% 76%, 48% 88%, 18% 80%)",
                    ]
                  : [
                      "polygon(0 0, 67% 0, 47% 40%, 30% 100%, 0 100%)",
                      "polygon(67% 0, 100% 0, 100% 100%, 30% 100%, 47% 40%)",
                    ];
              await Promise.all(
                cuts.map(async (cut, i) => {
                  const direction = i - (cuts.length - 1) / 2;
                  const fragment = spellParticle(sprite, x, y, size);
                  fragment.dataset.vfxPhase = "fragment";
                  fragment.style.clipPath = cut;
                  await animate(
                    fragment,
                    [
                      { transform: spellPoseAt(-2, 0, 0.95, -7), opacity: 0 },
                      {
                        transform: spellPoseAt(
                          direction * 7,
                          -4,
                          0.9,
                          direction * 12,
                        ),
                        opacity: 0.86,
                        offset: 0.2,
                      },
                      {
                        transform: spellPoseAt(
                          7 + direction * size * 0.43,
                          size * (0.35 + i * 0.1),
                          0.64,
                          direction * 35 + 13,
                        ),
                        opacity: 0,
                      },
                    ],
                    290 + i * 26,
                    spellEase,
                  );
                  remove(fragment);
                }),
              );
            }),
        ]);
        remove(flash);
      }),
    );
  }
  async function show(
    frame: Frame,
    onImpact?: () => void,
    previous?: Battle,
    onCharge?: () => void,
  ) {
    if (!active()) return;
    if (frame.stage === "skill") {
      onCharge?.();
      await showSkill(frame, onImpact, previous);
      return;
    }
    if (
      frame.stage === "ready" &&
      frame.effects.some(
        (effect) =>
          effect.kind === "expire" && effect.target === frame.state.actor,
      )
    ) {
      const bounds = root
        .querySelector(".b-pet-motion")!
        .getBoundingClientRect();
      const fade = spellParticle(
        "guard",
        bounds.x + bounds.width * wardAnchor.x,
        bounds.y + bounds.height * wardAnchor.y,
        Math.max(30, bounds.width * wardAnchor.size),
      );
      fade.dataset.vfxPhase = "shield-expire";
      await animate(
        fade,
        [
          { transform: spellPoseAt(0, 0, 1), opacity: 0.68 },
          { transform: spellPoseAt(2, 7, 0.79, 11), opacity: 0 },
        ],
        195,
      );
      remove(fade);
      return;
    }
    if (frame.stage === "enemy") {
      if (frame.effects.some((effect) => effect.kind === "enemy")) {
        const foe = root.querySelector<HTMLElement>(
          ".b-forest-battle .b-enemy-visual",
        );
        const atlas = foe?.querySelector<HTMLElement>("[data-enemy-atlas]");
        if (foe && !(atlas && playEnemyAttack(atlas)))
          void animate(
            foe,
            [
              { transform: "translateX(0)" },
              {
                transform: "translateX(max(-10px, -4%)) rotate(-2deg)",
                offset: 0.42,
              },
              { transform: "translateX(0)" },
            ],
            360,
          );
      }
      await Promise.all([
        previous &&
        frame.effects.some(
          (effect) => effect.kind === "enemy" && effect.blocked,
        )
          ? shieldHit(frame, previous)
          : undefined,
        ...frame.effects.map((e) => {
          const dest = root.querySelector<HTMLElement>(
            e.kind === "enemy"
              ? ".b-pet-motion"
              : `[data-target="${e.target}"]`,
          );
          return dest && (e.amount || e.visual)
            ? impact(dest, e.amount, e.kind, false, 1, e.visual)
            : undefined;
        }),
      ]);
      return;
    }
    const actor = root.querySelector<HTMLElement>(".b-pet-motion")!;
    const offensive = frame.effects.some(
      (e) => e.kind === "attack" || e.kind === "skill",
    );
    const useful = frame.effects.some(
      (e) => e.amount && !["expire", "shuffle"].includes(e.kind),
    );
    if (!useful && !offensive) return;
    const name = frame.ultimate ? "ultimate" : !offensive ? "skill" : "attack";
    const clip = battleClips[name];
    const pace = frame.stage === "action" ? 0.62 : 1;
    const ticket = revision;
    performing = true;
    actor.classList.add("is-acting");
    const current = sprite;
    const useActionPose = offensive || frame.ultimate;
    pose?.cancel();
    pose = undefined;
    if (useActionPose && current?.dataset.art) {
      const image =
        actionImages.get(name) ?? clipImage(current.dataset.art, name);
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
      if (image.complete && image.naturalWidth)
        (pose = playClip(current, name, image)).playbackRate = 1 / pace;
      else clearClip(current);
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
    const cast = (
      useActionPose
        ? animate(
            actor,
            offensive
              ? [
                  { transform: "translateX(0)" },
                  {
                    transform: "translateX(-3px) rotate(-2deg)",
                    offset: 0.25,
                    easing: "cubic-bezier(.55,0,.9,.55)",
                  },
                  {
                    transform: "translateX(min(10px, 4%)) rotate(2deg)",
                    offset: clip.release / clip.duration,
                  },
                  { transform: "translateX(0)" },
                ]
              : [
                  { transform: "translateY(0)" },
                  { transform: "translateY(-3px)", offset: 0.45 },
                  { transform: "translateY(0)" },
                ],
            clip.duration * pace,
            "linear",
          )
        : release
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
          // Match the projectile origin to the illustration in the release frame.
          const origin =
            current?.dataset.art === "leaf"
              ? [0.86, 0.55]
              : current?.dataset.art === "water"
                ? [0.84, 0.66]
                : current?.dataset.art === "crystal"
                  ? [0.78, 0.46]
                  : [0.88, 0.72];
          const x = start.x + start.width * origin[0],
            y = start.y + start.height * origin[1];
          const dx = end.x + end.width / 2 - x,
            dy = end.y + end.height * 0.45 - y;
          const orb = particle(
            `b-projectile ${effect.kind === "skill" && current?.dataset.art === "fire" ? "b-fire-projectile" : ""} ${frame.ultimate ? "b-ultimate-projectile" : ""}`,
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
  async function switchPet(change: () => void) {
    if (active()) {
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
