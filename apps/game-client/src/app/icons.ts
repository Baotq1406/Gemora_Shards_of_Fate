export type SymbolName =
  | "gem"
  | "moon"
  | "sun"
  | "leaf"
  | "swords"
  | "map"
  | "bag"
  | "heroes"
  | "shop"
  | "events"
  | "summon"
  | "mail"
  | "settings"
  | "arrow"
  | "lock"
  | "spark"
  | "sound"
  | "close"
  | "check"
  | "edit";
const paths: Record<SymbolName, string> = {
  edit: '<path d="m15 4 5 5M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14l-1 7Z"/>',
  gem: '<path d="m12 2 8 7-8 13L4 9l8-7Z"/><path d="M4 9h16M12 2 8 9l4 13 4-13-4-7Z"/>',
  moon: '<path d="M20 15.4A8.8 8.8 0 0 1 8.6 4 8.8 8.8 0 1 0 20 15.4Z"/><path d="m17 2 .8 2.2L20 5l-2.2.8L17 8l-.8-2.2L14 5l2.2-.8L17 2Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1m0-15.6-2.1 2.1M6.3 17.7l-2.1 2.1"/>',
  leaf: '<path d="M20 3C8 1 2 7 5 15c3 8 16 4 15-12Z"/><path d="M3 22 16 8M8 17v-6m0 6h7"/>',
  swords:
    '<path d="m4 2 3 1 12 14-2 2L3 7 4 2Zm16 0-3 1-5 6m-3 3-4 5 2 2 5-4M3 15l6 6m6-18 6 6M2 22l4-4m12 0 4 4M15 21l6-6"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16"/>',
  bag: '<path d="M5 7h14l2 14H3L5 7Z"/><path d="M8 8V5a4 4 0 0 1 8 0v3M9 13h6"/>',
  shop: '<path d="M4 10v10h16V10M3 8l2-5h14l2 5v1a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0V8Zm6 0 1-5m5 5-1-5M8 20v-6h5v6"/>',
  events:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-9 2 1 2 2 .4-1.5 1.5.3 2.1-1.8-1-1.8 1 .3-2.1L9 14.4l2-.4Z"/>',
  summon:
    '<path d="m12 2 5 6-5 7-5-7 5-6Z" fill="#e1b6f3"/><path d="m12 2-1 6 1 7M5 14c-5 2-2 7 7 7s12-5 7-7M19 3v4m-2-2h4"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6M4 17l5-5m6 0 5 5"/>',
  heroes:
    '<circle cx="12" cy="7" r="3"/><path d="M6 21v-4a6 6 0 0 1 12 0v4M3 18v-3a4 4 0 0 1 3-4m15 7v-3a4 4 0 0 0-3-4"/>',
  settings:
    '<path d="m9 3 6 0 1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1 1-3Z"/><circle cx="12" cy="12" r="3"/>',
  arrow: '<path d="M3 12h17m-6-6 6 6-6 6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v2"/>',
  spark:
    '<path d="m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8L12 2Z"/>',
  sound:
    '<path d="m11 4-6 5H2v6h3l6 5V4Zm4 4a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
};
export const svg = (name: SymbolName, extra = "") =>
  `<svg class="g-icon ${extra}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
