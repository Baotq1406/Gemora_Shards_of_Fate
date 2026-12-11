import "./campaign.css";
import "./minimal.css";
import "./islands.css";
import "./map-header.css";
import "./woods-map.css";
import {
  realms,
  regionOpen,
  regionCleared,
  challengeKind,
  challengeStatus,
} from "./realms";
import type { Roster } from "../api/players";
import { errorMessage } from "../api/http";
import { rewardPreview } from "./campaign-rewards";
import { OPENING } from "@gemora/game-core/opening";
import {
  woodsDemoUrl,
  woodsDemoExitUrl,
  woodsDemoActive,
  woodsEncounters,
  previewTeam,
  previewWoodsRewards,
} from "./woods-demo";
import { petArt } from "../battle/effects/pet-art";
import { isBattleSpecies } from "@gemora/game-core/catalog";
const art = "/art/campaign/";
const symbols: Record<string, string> = {
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
  spark: '<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z"/>',
  nature: '<path d="M20 3C7 1 1 9 6 17s16 0 14-14ZM4 22 16 8"/>',
  water:
    '<path d="M12 2C8 8 4 11 4 15a8 8 0 0 0 16 0c0-4-4-7-8-13Z"/><path d="M8 15q0 4 4 4"/>',
  fire: '<path d="M13 2c2 7-4 7-2 12 2-1 4-3 4-5 8 8 4 13-3 13S1 15 6 9c0 3 1 4 2 4-1-5 5-6 5-11Z"/>',
  light:
    '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  dark: '<path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"/><path d="m18 2 1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3Z"/>',
  gem: '<path d="m12 2 9 7-9 13L3 9l9-7ZM3 9h18M12 2 8 9l4 13 4-13-4-7Z"/>',
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  crown: '<path d="m3 6 5 5 4-8 4 8 5-5-2 14H5L3 6Zm3 10h12"/>',
  swords:
    '<path d="m4 3 3 1 12 14-2 2L3 7l1-4Zm16 0-3 1-5 6m-3 3-4 5 2 2 5-4M3 16l6 6m6 0 6-6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16"/>',
  target:
    '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
};
const icon = (name: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbols[name] || symbols.gem}</svg>`;
function encounter(index: number, stage: number) {
  const realm = realms[index];
  const enemy = realm.enemies?.[stage];
  if (enemy) {
    return {
      name: enemy.name,
      art: `<img class="d-enemy-sprite" src="/art/enemies/${realm.id}/${enemy.sprite}.webp" alt="${enemy.name}" draggable="false">`,
    };
  }
  const kind = challengeKind(stage);
  const boss = kind === "Boss";
  const name = boss
    ? realm.boss
    : kind === "Elite"
      ? `${realm.element} elder drake`
      : realm.dragon;
  const positions = boss ? [0, 23, 46, 73, 100] : [0, 23.5, 47, 73.5, 100];
  return {
    name,
    art: `<span class="d-dragon ${boss ? "is-boss-art" : ""}" style="--dragon-position:${positions[index]}%" role="img" aria-label="${name}"></span>`,
  };
}
const points = [
  [49, 92],
  [36, 84],
  [59, 76],
  [42, 68],
  [60, 60],
  [36, 52],
  [59, 44],
  [40, 36],
  [57, 28],
  [50, 17],
];
export interface CampaignState {
  roster?: Roster;
  selected: number;
  realm?: string;
  scrolls?: Record<string, number>;
  selections?: Record<string, number>;
  previewRealms?: string[];
}
export function campaignMarkup(): string {
  return '<main class="d-campaign"></main>';
}
const lockArt = () =>
  `<img class="d-island-lock" src="${art}island-lock-v1.webp" width="96" height="96" alt="" aria-hidden="true">`;
function header(world: boolean, index = 0, roster?: Roster): string {
  const r = realms[index];
  return `<header class="d-header${world ? " map-header" : ""}"><button class="d-back d-wood${world ? " map-control" : ""}" data-action="${world ? "home" : "world"}" aria-label="${world ? "Home" : "World map"}" title="${world ? "Home" : "World map"}">${icon("back")}</button><h1 tabindex="-1" ${world ? 'class="d-world-logo map-brand" aria-label="Adventure"' : ""}>${icon(world ? "gem" : r.id)} ${world ? "<span>GEMORA</span>" : r.name}</h1><div class="d-header-right${world ? " map-tools" : ""}">${!world && index === 0 && import.meta.env.DEV && !woodsDemoActive() ? `<a class="d-preview-pill" href="${woodsDemoUrl()}">Test all 10</a>` : ""}${woodsDemoActive() ? `<a class="d-preview-pill" href="${woodsDemoExitUrl()}">Exit demo</a>` : world ? "" : `<span class="d-compact-progress" aria-label="${regionCleared(index, roster?.openingCleared)} of 10 cleared">${regionCleared(index, roster?.openingCleared)}/10</span>`}${roster || (!world && index === 0 && woodsDemoActive()) ? "" : `<button class="d-preview-pill${world ? " map-control" : ""}" data-action="preview-info" aria-label="About this preview"><span class="map-control-label">Preview</span> ${icon("info")}</button>`}</div></header>`;
}
function worldMarkup(roster?: Roster): string {
  return `${header(true, 0, roster)}<section class="d-world d-layered-world" aria-label="World map"><div class="d-world-scene"><svg class="d-world-route" aria-hidden="true"><path/></svg><ol class="d-world-regions" aria-label="Elemental realms">${realms
    .map((r, i) => {
      const cleared = regionCleared(i, roster?.openingCleared);
      const layout = r.island,
        open = regionOpen(i, roster?.openingCleared);
      return `<li style="--island-x:${layout.x}%;--island-y:${layout.y}%;--island-size:${layout.size};--realm-color:${r.color}"><button class="d-island-label ${open ? "is-open" : "is-locked"}" data-realm="${r.id}" aria-label="${r.name}, ${r.element}, ${open ? `${cleared} of 10 cleared` : "locked"}" aria-haspopup="${open ? "false" : "dialog"}"><svg class="d-island-hit" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="${layout.shape}"/></svg><span class="d-island-visual"><img class="d-island-art" src="${art}island-${r.id}-v2.webp" loading="${i === 0 ? "eager" : "lazy"}" decoding="async" srcset="${art}island-${r.id}-v2-small.webp 512w, ${art}island-${r.id}-v2.webp 1024w" sizes="(max-width: 700px) 82vw, 34vw" width="1024" height="1024" alt="" draggable="false"><span class="d-island-name">${icon(r.id)}<strong>${r.name}</strong>${open ? `<span class="d-island-count">${cleared === 10 ? icon("check") : `${cleared}/10`}</span>` : lockArt()}</span></span></button></li>`;
    })
    .join(
      "",
    )}</ol></div><div class="d-world-bottom"><img class="d-guide-solo" src="/art/gemora-baby-dragon.webp" alt="Your crystal dragon companion"><button class="d-gold" data-action="continue">Continue ${icon("arrow")}</button></div></section>`;
}
function statusFor(index: number, stage: number, roster?: Roster) {
  if (!roster && index === 0 && woodsDemoActive()) return "available";
  if (!roster) return challengeStatus(index, stage);
  if (index !== 0) return "locked";
  const offset = stage;
  if (offset > roster.openingCleared) return "locked";
  return offset === roster.openingCleared ? "next" : "cleared";
}
// Desktop coordinates are percentages of the landscape artwork. The stage
// buttons and SVG route share that image's coordinate space.
const woodsDesktopMedia = "(min-width: 960px) and (min-aspect-ratio: 3/2)";
const woodsDesktopPoints = [
  [13, 74],
  [19, 66],
  [26, 53],
  [38, 51],
  [46, 58],
  [53, 68],
  [61, 65],
  [68, 53],
  [77, 49],
  [85, 36],
] as const;

// Intermediate points follow the painted bends between stage anchors.
const woodsDesktopBends: ReadonlyArray<
  ReadonlyArray<readonly [number, number]>
> = [
  [[15.5, 69.5]],
  [
    [22, 62],
    [24, 55.5],
  ],
  [
    [29, 50],
    [33, 50],
  ],
  [
    [42, 52.5],
    [44, 55],
  ],
  [
    [47, 63],
    [49, 66],
  ],
  [
    [56.5, 70],
    [59, 69],
  ],
  [
    [63, 61],
    [66, 58],
  ],
  [
    [70.5, 49],
    [73, 47],
  ],
  [
    [80, 49],
    [82, 45],
    [83, 40],
  ],
];

function regionMarkup(index: number, roster?: Roster): string {
  const r = realms[index],
    woods = r.id === "nature",
    desktopRoute = woodsDesktopPoints
      .flatMap((point, index) => [point, ...(woodsDesktopBends[index] ?? [])])
      .map(([x, y]) => `${x * 10},${y * 10}`)
      .join(" "),
    route = points.map(([x, y]) => `${x * 10},${y * 15}`).join(" ");
  return `${header(false, index, roster)}<section class="d-region${woods ? " d-woods-region" : ""}" style="--realm-color:${r.color};--realm-background:url('${art}${r.id}.webp')" aria-label="${r.name} map">${woods ? `<button class="d-wood d-woods-realm-toggle" data-action="woods-realms" aria-expanded="false" aria-controls="campaign-realm-tabs">${icon(r.id)} ${r.element}</button>` : ""}<nav id="campaign-realm-tabs" class="d-realm-tabs" aria-label="Switch realm">${realms.map((realm, i) => `<button data-realm="${realm.id}" aria-label="${realm.element} realm${regionOpen(i, roster?.openingCleared) ? "" : ", locked"}" title="${realm.element}${regionOpen(i, roster?.openingCleared) ? "" : " · Locked"}" aria-current="${i === index ? "page" : "false"}" style="--realm-color:${realm.color}">${icon(realm.id)}${i === index ? `<span>${realm.element}</span>` : ""}${regionOpen(i, roster?.openingCleared) ? "" : `<i>${icon("lock")}</i>`}</button>`).join("")}</nav><div class="d-region-layout"><div class="d-map-scroll" tabindex="0" aria-label="Scroll the challenge map"><div class="d-map-canvas">${woods ? `<picture><source media="${woodsDesktopMedia}" srcset="${art}nature-desktop.webp">` : ""}<img class="d-region-art" src="${art}${r.id}.webp" alt="" fetchpriority="high">${woods ? `</picture><svg class="d-trail d-woods-desktop-trail" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><polyline points="${desktopRoute}" fill="none" stroke="#553a22" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 15" vector-effect="non-scaling-stroke"/><polyline points="${desktopRoute}" fill="none" stroke="#ffe3a2" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 15" vector-effect="non-scaling-stroke"/></svg>` : ""}<svg class="d-trail" viewBox="0 0 1000 1500" preserveAspectRatio="none" aria-hidden="true"><polyline points="${route}" fill="none" stroke="#7c5434" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2 21" opacity=".65"/><polyline points="${route}" fill="none" stroke="#ffe2a0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2 21"/></svg><ol class="d-challenges" aria-label="10 challenges">${r.challenges
    .map((name, s) => {
      const status = statusFor(index, s, roster),
        kind = challengeKind(s);
      return `<li style="--node-x:${points[s][0]}%;--node-y:${points[s][1]}%${woods ? `;--desktop-x:${woodsDesktopPoints[s][0]}%;--desktop-y:${woodsDesktopPoints[s][1]}%` : ""}"><button class="d-node ${status} ${kind.toLowerCase()}" data-stage="${s}" aria-label="${r.element} challenge ${s + 1}: ${name}, ${kind}, ${status}" aria-pressed="false"><span class="d-node-gem">${icon(s === 9 ? "crown" : s === 3 || s === 7 ? "swords" : r.id)}<b>${s + 1}</b><i>${icon(status === "cleared" ? "check" : status === "locked" ? "lock" : "gem")}</i></span>${kind !== "Challenge" ? `<span class="d-kind-seal" aria-hidden="true">${icon(kind === "Boss" ? "crown" : "swords")}</span>` : ""}</button>${status === "next" ? '<img class="d-map-companion" src="/art/gemora-baby-dragon.webp" alt="" aria-hidden="true">' : ""}</li>`;
    })
    .join(
      "",
    )}</ol></div></div></div>${woods && roster?.pendingCampaignRewards ? `<div class="d-pending-rewards"><button class="d-wood" data-action="claim-rewards">Collect saved rewards</button><p role="status"></p></div>` : ""}<div class="d-map-controls"><button class="d-wood" data-action="current" aria-label="Current challenge" title="Current challenge">${icon("target")}</button></div></section>`;
}
function woodsEnemySummary(foe: (typeof OPENING)[number]) {
  const preparation =
    foe.stage >= 8
      ? "<p>Recommended: 3 equipped pets. Fire has an advantage against Nature.</p>"
      : "";
  return `<p>${foe.hp} HP · ${foe.atk} ATK · ${foe.speed} SPD</p><p>${foe.hint}</p>${preparation}`;
}

function detailMarkup(index: number, stage: number, roster?: Roster): string {
  const r = realms[index],
    kind = challengeKind(stage),
    status = statusFor(index, stage, roster);
  if (!roster && index === 0 && woodsDemoActive()) {
    const foe = woodsEncounters[stage];
    return `<div class="d-dialog-top" style="--realm-color:${r.color};background-image:url('${art}nature.webp')"><span class="d-ribbon">${kind} ${stage + 1}/10</span>${encounter(index, stage).art}<span class="d-encounter-badge">${foe.enemy}</span></div><div class="d-dialog-body"><h2 id="d-detail-title">${foe.title}</h2>${woodsEnemySummary(foe)}${rewardPreview(
      stage + 1,
      previewWoodsRewards().progress.find((row) => row.stage === stage + 1),
    )}<div class="d-team-slots" aria-label="Your party">${previewTeam()
      .map(
        (id) => `<img src="${petArt(id)}" width="46" height="46" alt="${id}">`,
      )
      .join(
        "",
      )}<button class="d-wood" data-edit-team>Edit team</button></div><a class="d-gold d-battle" href="${woodsDemoUrl()}&battle=${stage + 1}">Play demo</a></div>`;
  }
  if (roster && index === 0) {
    const opening = OPENING[stage];
    const party = roster.pets
      .filter((p) => p.slot !== null)
      .map((p) =>
        isBattleSpecies(p.species)
          ? `<img src="${petArt(p.species)}" width="46" height="46" alt="${p.name}" title="${p.name} · Lv. ${p.level}">`
          : "",
      )
      .join("");
    return `<div class="d-dialog-top" style="--realm-color:${r.color};background-image:url('${art}${r.id}.webp')"><span class="d-ribbon">${kind} ${stage + 1}/10</span>${encounter(index, stage).art}<span class="d-encounter-badge">${icon(opening.element)} ${opening.enemy}</span></div><div class="d-dialog-body"><h2 id="d-detail-title">${opening.title}</h2>${woodsEnemySummary(opening)}${rewardPreview(
      stage + 1,
      roster.campaignProgress?.find(
        (row) => row.realm === r.id && row.stage === stage + 1,
      ),
    )}<div class="d-team-slots" aria-label="Your party">${party}<button data-edit-team class="d-wood">Edit team</button></div>${status === "locked" ? `<p>Clear ${r.challenges[stage - 1]} to unlock.</p>` : `<a class="d-gold d-battle" href="/campaign?realm=${r.id}&battle=${stage + 1}">${icon("swords")} ${status === "cleared" ? "Replay" : "Play"}</a>`}</div>`;
  }
  const enemy = encounter(index, stage);
  const unlock = !regionOpen(index)
    ? `Defeat ${realms[index - 1].boss} to unlock.`
    : `Clear challenge ${stage} to unlock.`;
  return `<div class="d-dialog-top" style="--realm-color:${r.color};background-image:linear-gradient(0deg,#153d3ab0,transparent),url('${art}${r.id}.webp')"><span class="d-ribbon">${kind} ${String(stage + 1).padStart(2, "0")}/10</span>${enemy.art}<span class="d-encounter-badge">${icon(r.id)} ${enemy.name}</span></div><div class="d-dialog-body"><h2 id="d-detail-title">${r.challenges[stage]}</h2><div class="d-rewards"><button data-resource="gold" aria-label="${100 + index * 50 + stage * 20} Gold, sample reward" title="Gold"><img src="/art/items/gold-coin.webp" width="24" height="24" alt=""><strong>${100 + index * 50 + stage * 20}</strong></button><button data-resource="exp" aria-label="${30 + stage * 10} Hero EXP, sample reward" title="Hero EXP">${icon("spark")}<strong>${30 + stage * 10}</strong></button><button data-resource="shard" aria-label="First clear: one crystal shard, ${status === "cleared" ? "already claimed in sample" : "sample reward"}" title="First clear · Crystal shard"><img src="/art/items/crystal-shard.webp" width="24" height="24" alt=""><strong>${status === "cleared" ? icon("check") : "×1"}</strong></button></div><p class="d-resource-help" role="status"></p><div class="d-team-slots" aria-label="Party selection unavailable"><i aria-label="Empty party slot">+</i><i aria-label="Empty party slot">+</i><i aria-label="Empty party slot">+</i></div>${status === "locked" ? `<p class="d-unlock">${icon("lock")} ${unlock}</p>` : ""}<button class="d-gold d-battle" disabled>${icon(status === "locked" ? "lock" : "swords")} ${status === "locked" ? "Locked" : status === "cleared" ? "Replay" : "Play"}</button><p class="d-dialog-note">Battles coming soon</p></div>`;
}
function lockedMarkup(
  index: number,
  canPreview: boolean,
  roster?: Roster,
): string {
  const previous = realms[index - 1];
  if (roster)
    return `<div class="d-lock-details">${lockArt()}<h2 id="d-detail-title">${realms[index].name}</h2><p>This realm is coming in a future update.</p><button class="d-gold" data-action="continue">Whispering Woods</button></div>`;
  return `<div class="d-lock-details">${lockArt()}<h2 id="d-detail-title">${realms[index].name}</h2><p>Defeat ${previous.boss} to unlock.</p><button class="d-gold" data-unlock-target="${index}">${regionOpen(index - 1) ? "Go to boss" : "Continue"} ${icon("arrow")}</button>${canPreview ? `<button class="d-preview-link" data-view-preview="${index}">View preview</button>` : ""}</div>`;
}

export function bindCampaign(
  root: HTMLElement,
  state: CampaignState,
  home: () => void,
  editTeam?: (resume: () => void, enemySpeed: number) => void,
  claimRewards?: () => Promise<{ claimed: number; pending: number }>,
): () => void {
  const host = root.querySelector<HTMLElement>(".d-campaign")!,
    controller = new AbortController(),
    { signal } = controller;
  state.scrolls ??= {};
  state.selections ??= {};
  state.previewRealms ??= [];
  const canPreview =
    import.meta.env.DEV &&
    new URL(location.href).searchParams.get("preview") === "campaign";
  const currentStage = (index: number) =>
    Math.min(9, regionCleared(index, state.roster?.openingCleared));
  const isOpen = (index: number) =>
    regionOpen(index, state.roster?.openingCleared);
  const canEnter = (index: number) =>
    isOpen(index) ||
    (canPreview && state.previewRealms!.includes(realms[index].id));
  // Battle return links carry presentation state only. Access and progress still come from the roster.
  const fragment = new URLSearchParams(location.hash.slice(1));
  const stageParam = fragment.get("stage");
  let returnedStage =
    stageParam && /^([1-9]|10)$/.test(stageParam)
      ? Number(stageParam) - 1
      : null;
  let focusAfterNavigation: number | null = null;
  let realmIndex = -1,
    sheet: HTMLDialogElement | null = null,
    lastTrigger: HTMLElement | null = null,
    frame = 0;
  const openDialog = (content: string, trigger: HTMLElement | null) => {
    lastTrigger = trigger;
    sheet!.querySelector(".d-dialog-content")!.innerHTML = content;
    delete sheet!.dataset.mapSide;
    sheet!.showModal();
    sheet!.scrollTop = 0;
    document.body.classList.add("d-modal-open");
  };
  const woodsLayout = matchMedia(woodsDesktopMedia);
  const isWoodsDesktop = () => realmIndex === 0 && woodsLayout.matches;
  const saveScroll = () => {
    if (isWoodsDesktop()) return;
    const scroll = host.querySelector<HTMLElement>(".d-map-scroll");
    if (scroll && realmIndex >= 0)
      state.scrolls![realms[realmIndex].id] = scroll.scrollTop;
  };
  const focusChallenge = (stage: number) => {
    const scroll = host.querySelector<HTMLElement>(".d-map-scroll"),
      node = host.querySelector<HTMLElement>(`[data-stage="${stage}"]`);
    if (scroll && node) {
      if (!isWoodsDesktop()) {
        scroll.scrollTop =
          node.parentElement!.offsetTop - scroll.clientHeight * 0.52;
      }
      node.focus({ preventScroll: true });
    }
  };
  woodsLayout.addEventListener(
    "change",
    ({ matches }) => {
      if (realmIndex !== 0 || matches) return;
      const scroll = host.querySelector<HTMLElement>(".d-map-scroll");
      if (!scroll) return;
      const top = state.scrolls!.nature;
      if (top !== undefined) scroll.scrollTop = top;
      else if (!sheet?.open)
        focusChallenge(state.selections!.nature ?? currentStage(0));
    },
    { signal },
  );
  // The route follows the laid-out hit areas across desktop, tablet and phone layouts.
  const routeObserver = new ResizeObserver(([entry]) => {
    const scene = entry.target;
    const origin = scene.getBoundingClientRect();
    const centers = Array.from(
      scene.querySelectorAll(".d-island-hit"),
      (hit) => {
        const box = hit.getBoundingClientRect();
        return {
          x: box.left + box.width / 2 - origin.left,
          y: box.top + box.height / 2 - origin.top,
        };
      },
    );
    const path = centers.map(({ x, y }, i) =>
      i === 0 ? `M${x} ${y}` : `Q${centers[i - 1].x} ${y} ${x} ${y}`,
    );
    scene
      .querySelector(".d-world-route path")
      ?.setAttribute("d", path.join(" "));
  });
  const draw = () => {
    routeObserver.disconnect();
    cancelAnimationFrame(frame);
    realmIndex = realms.findIndex(
      (r) => r.id === new URL(location.href).searchParams.get("realm"),
    );
    const blocked = realmIndex >= 0 && !canEnter(realmIndex) ? realmIndex : -1;
    if (blocked >= 0) {
      realmIndex = -1;
      const url = new URL(location.href);
      url.searchParams.delete("realm");
      history.replaceState(null, "", url);
    }
    if (realmIndex >= 0) state.realm = realms[realmIndex].id;
    if (sheet?.open) sheet.close();
    document.body.classList.remove("d-modal-open");
    lastTrigger = null;
    host.classList.toggle("is-world", realmIndex < 0);
    host.classList.toggle("is-woods-region", realmIndex === 0);
    host.innerHTML =
      (realmIndex < 0
        ? worldMarkup(state.roster)
        : regionMarkup(realmIndex, state.roster)) +
      `<dialog class="d-dialog" aria-labelledby="d-detail-title"><div class="d-dialog-toolbar"><button class="d-dialog-close d-wood" aria-label="Close details">${icon("close")}</button></div><div class="d-dialog-content"></div></dialog>`;
    const scene = host.querySelector(".d-world-scene");
    if (scene) routeObserver.observe(scene);
    sheet = host.querySelector<HTMLDialogElement>(".d-dialog")!;
    if (realmIndex >= 0) {
      const selected = state.selections![realms[realmIndex].id];
      host
        .querySelector(`[data-stage="${selected}"]`)
        ?.setAttribute("aria-pressed", "true");
    }
    sheet.addEventListener(
      "close",
      () => {
        document.body.classList.remove("d-modal-open");
        lastTrigger?.focus({ preventScroll: true });
      },
      { signal },
    );
    sheet.addEventListener(
      "click",
      (e) => {
        if (e.target === sheet) {
          const rect = sheet!.getBoundingClientRect();
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            sheet!.close();
        }
      },
      { signal },
    );
    frame = requestAnimationFrame(() => {
      if (realmIndex >= 0) {
        const r = realms[realmIndex],
          scroll = host.querySelector<HTMLElement>(".d-map-scroll")!;
        if (returnedStage !== null) {
          const selected = returnedStage;
          returnedStage = null;
          state.selected = state.selections![r.id] = selected;
          const node = host.querySelector<HTMLElement>(
            `[data-stage="${selected}"]`,
          )!;
          host
            .querySelector('[aria-pressed="true"][data-stage]')
            ?.setAttribute("aria-pressed", "false");
          node.setAttribute("aria-pressed", "true");
          if (
            fragment.has("scroll") &&
            Number(fragment.get("width")) === window.innerWidth
          ) {
            scroll.scrollTop = Number(fragment.get("scroll")) || 0;
            node.focus({ preventScroll: true });
          } else focusChallenge(selected);
          if (fragment.has("unlock") && node.classList.contains("next"))
            node.classList.add("d-just-opened");
          history.replaceState(
            history.state,
            "",
            location.pathname + location.search,
          );
          return;
        }
        if (state.scrolls![r.id] !== undefined)
          scroll.scrollTop = state.scrolls![r.id];
        else focusChallenge(isOpen(realmIndex) ? currentStage(realmIndex) : 0);
      }
      host.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
      if (focusAfterNavigation !== null) {
        focusChallenge(focusAfterNavigation);
        focusAfterNavigation = null;
      }
      if (blocked >= 0)
        openDialog(
          lockedMarkup(blocked, canPreview, state.roster),
          host.querySelector(`[data-realm="${realms[blocked].id}"]`),
        );
    });
  };
  const navigate = (id: string | null, stage: number | null = null) => {
    saveScroll();
    focusAfterNavigation = stage;
    const url = new URL(location.href);
    if (id) {
      url.searchParams.set("realm", id);
      state.realm = id;
    } else url.searchParams.delete("realm");
    history.pushState(null, "", url);
    draw();
  };
  let edgeSwipe: { x: number; y: number; time: number } | null = null;
  host.addEventListener(
    "touchstart",
    (event) => {
      const touch = event.touches[0];
      edgeSwipe =
        event.touches.length === 1 &&
        touch.clientX <= 40 &&
        realmIndex < 0 &&
        !sheet?.open &&
        matchMedia("(max-width: 700px)").matches &&
        (event.target as Element).closest(".d-layered-world")
          ? { x: touch.clientX, y: touch.clientY, time: event.timeStamp }
          : null;
    },
    { signal, passive: true },
  );
  host.addEventListener(
    "touchmove",
    (event) => {
      if (!edgeSwipe) return;
      const dx = event.touches[0].clientX - edgeSwipe.x;
      const dy = Math.abs(event.touches[0].clientY - edgeSwipe.y);
      if (dy > 32 || (dy > 12 && dy > dx)) edgeSwipe = null;
      else if (dx > 12 && dx > dy * 2 && event.cancelable)
        event.preventDefault();
    },
    { signal, passive: false },
  );
  host.addEventListener(
    "touchcancel",
    () => {
      edgeSwipe = null;
    },
    { signal },
  );
  host.addEventListener(
    "touchend",
    (event) => {
      const start = edgeSwipe;
      edgeSwipe = null;
      if (!start || event.touches.length || sheet?.open || realmIndex >= 0)
        return;
      const touch = event.changedTouches[0];
      if (
        touch.clientX - start.x >= 80 &&
        Math.abs(touch.clientY - start.y) <= 32 &&
        event.timeStamp - start.time <= 450
      ) {
        if (event.cancelable) event.preventDefault();
        host.querySelector<HTMLButtonElement>(".d-back")?.click();
      }
    },
    { signal, passive: false },
  );
  host.addEventListener(
    "click",
    async (e) => {
      const link = (e.target as Element).closest<HTMLAnchorElement>(
        "a.d-battle",
      );
      if (link) {
        const scroll = host.querySelector<HTMLElement>(".d-map-scroll");
        if (scroll)
          link.hash = new URLSearchParams({
            scroll: String(Math.round(scroll.scrollTop)),
            width: String(innerWidth),
          }).toString();
        return;
      }
      const button = (e.target as Element).closest<HTMLButtonElement>("button");
      if (!button) return;
      if (
        button.dataset.action === "claim-rewards" &&
        state.roster &&
        claimRewards
      ) {
        const status = button.parentElement!.querySelector("[role=status]")!;
        button.disabled = true;
        try {
          const { claimed, pending } = await claimRewards();
          if (signal.aborted) return;
          state.roster.pendingCampaignRewards = pending;
          button.hidden = pending === 0;
          status.textContent = pending
            ? claimed
              ? `Collected ${claimed}. There are more rewards to collect.`
              : "Make room in your Items bag to collect these rewards."
            : claimed
              ? `Collected ${claimed} saved items.`
              : "All saved rewards collected.";
        } catch (error) {
          if (!signal.aborted) status.textContent = errorMessage(error);
        } finally {
          if (!signal.aborted) button.disabled = false;
        }
        return;
      }
      if (button.classList.contains("d-dialog-close")) {
        sheet?.close();
        return;
      }
      if (button.hasAttribute("data-edit-team") && editTeam) {
        const trigger = lastTrigger;
        sheet?.close();
        const foe = OPENING[state.selected];
        editTeam(
          () => {
            if (!signal.aborted)
              openDialog(
                detailMarkup(realmIndex, state.selected, state.roster),
                trigger,
              );
          },
          foe.speed ?? 88 + foe.stage * 3,
        );
        return;
      }
      if (button.dataset.realm) {
        const index = realms.findIndex((r) => r.id === button.dataset.realm);
        if (index < 0) return;
        // Locked tabs and islands always explain the requirement, even in a previewed realm.
        if (!isOpen(index))
          openDialog(lockedMarkup(index, canPreview, state.roster), button);
        else navigate(button.dataset.realm);
        return;
      }
      if (button.dataset.viewPreview !== undefined && canPreview) {
        const index = Number(button.dataset.viewPreview);
        if (!realms[index]) return;
        state.previewRealms!.push(realms[index].id);
        navigate(realms[index].id);
        return;
      }
      if (button.dataset.unlockTarget !== undefined) {
        const previous = Number(button.dataset.unlockTarget) - 1;
        if (previous >= 0 && isOpen(previous)) navigate(realms[previous].id, 9);
        else navigate("nature", currentStage(0));
        return;
      }
      if (button.dataset.resource) {
        const descriptions: Record<string, string> = {
          gold: "Gold · Sample reward",
          exp: "Hero EXP · Sample reward",
          shard: "Crystal shard · First clear reward (sample)",
        };
        sheet!.querySelector(".d-resource-help")!.textContent =
          descriptions[button.dataset.resource] || "";
        return;
      }
      if (button.dataset.stage !== undefined && realmIndex >= 0) {
        state.selected = Number(button.dataset.stage);
        state.selections![realms[realmIndex].id] = state.selected;
        lastTrigger = button;
        host
          .querySelectorAll("[data-stage]")
          .forEach((node) =>
            node.setAttribute("aria-pressed", String(node === button)),
          );
        sheet!.querySelector(".d-dialog-content")!.innerHTML = detailMarkup(
          realmIndex,
          state.selected,
          state.roster,
        );
        if (realmIndex === 0) {
          sheet!.dataset.mapSide =
            woodsDesktopPoints[state.selected][0] < 50 ? "right" : "left";
        }
        sheet!.showModal();
        sheet!.scrollTop = 0;
        document.body.classList.add("d-modal-open");
        return;
      }
      switch (button.dataset.action) {
        case "woods-realms":
          button.setAttribute(
            "aria-expanded",
            String(button.getAttribute("aria-expanded") !== "true"),
          );
          break;
        case "preview-info":
          openDialog(
            '<div class="d-lock-details"><h2 id="d-detail-title">Preview</h2><p>Progress and rewards are samples. Battles and party selection are coming soon.</p></div>',
            button,
          );
          break;
        case "home":
          saveScroll();
          home();
          break;
        case "world":
          navigate(null);
          break;
        case "continue":
          navigate("nature", currentStage(0));
          break;
        case "current":
          focusChallenge(isOpen(realmIndex) ? currentStage(realmIndex) : 0);
          break;
        case "boss":
          focusChallenge(9);
          break;
      }
    },
    { signal },
  );
  draw();
  return () => {
    cancelAnimationFrame(frame);
    saveScroll();
    routeObserver.disconnect();
    controller.abort();
    if (sheet?.open) sheet.close();
    document.body.classList.remove("d-modal-open");
  };
}
