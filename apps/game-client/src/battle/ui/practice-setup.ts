import {
  DUMMY_TIERS,
  ELEMENTS,
  SPECIES,
  practiceSpecies,
  type PracticeOptions,
  type Species,
} from "@gemora/game-core";
import { PETS, petArt } from "../effects/pet-art";
import "./practice-setup.css";

const boards = {
  "": "Random board",
  row: "4 in a row",
  column: "4 in a column",
  burst: "T / L burst",
  prism: "5 in a line / Fate Prism",
};
export type PracticeDrill = Exclude<keyof typeof boards, ""> | null;
const speciesList = Object.keys(PETS) as Species[];
const elementName = (element: string) =>
  element[0].toUpperCase() + element.slice(1);
function choices<T extends string | number>(
  entries: ReadonlyArray<readonly [T, string]>,
  active?: T,
) {
  return entries
    .map(
      ([value, label]) =>
        `<option value="${value}" ${active === value ? "selected" : ""}>${label}</option>`,
    )
    .join("");
}

function setupMarkup(options: PracticeOptions, drill: PracticeDrill) {
  return `<form id="b-config">
    <header class="b-setup-heading">
      <h2 id="b-settings-title" tabindex="-1">Practice Setup</h2>
      <button type="button" data-setup-close aria-label="Close Practice Setup">×</button>
    </header>
    <div class="b-setup-scroll">
      <div class="b-setup-fields">
        <fieldset class="b-setup-team"><legend data-setup-team-title></legend>
          <div class="b-setup-team-slots" data-setup-team></div>
        </fieldset>
        <fieldset class="b-setup-dummy"><legend>Training Dummy</legend>
          <div class="b-setup-pair">
            <label>Element<select name="targetElement">${choices(
              ELEMENTS.map((el) => [el, elementName(el)]),
              options.targetElement ?? "normal",
            )}</select></label>
            <label>Rank<select name="tier">${choices(
              Object.entries(DUMMY_TIERS).map(([key, rank]) => [
                key,
                `${rank.name} · DEF ${rank.def}`,
              ]),
              options.tier,
            )}</select></label>
          </div>
        </fieldset>
        <fieldset class="b-setup-board"><legend>Board</legend>
          <select name="drill" aria-label="Practice board">${choices(Object.entries(boards), drill ?? "")}</select>
        </fieldset>
        <details class="b-setup-advanced">
          <summary>Advanced <span data-setup-summary></span></summary>
          <div class="b-setup-pair">
            <label>Starting HP<select name="hp">${choices(
              [50, 75, 100].map((n) => [n, `${n}% HP`]),
              options.hpPercent,
            )}</select></label>
            <label>Starting mana<select name="mana">${choices(
              [0, 50, 100].map((n) => [n, `${n} / 100`]),
              options.mana,
            )}</select></label>
          </div>
        </details>
      </div>
      <section data-setup-picker hidden></section>
    </div>
    <footer class="b-setup-footer">
      <button type="button" class="b-button" data-setup-close>Cancel</button>
      <button type="submit" class="b-button b-primary">Start new session</button>
    </footer>
  </form>`;
}

/** Only submit hands the draft back to battle. The native modal owns focus while open. */
export function bindPracticeSetup(
  dialog: HTMLDialogElement,
  signal: AbortSignal,
  start: (options: PracticeOptions, drill: PracticeDrill) => void,
) {
  let slots: (Species | undefined)[] = [];
  let switchCooldown = true;
  let slot: number | undefined;
  let mainScroll = 0;
  let trigger: HTMLButtonElement;
  const find = <T extends HTMLElement = HTMLElement>(selector: string) =>
    dialog.querySelector<T>(selector)!;
  const input = (name: string) =>
    find<HTMLSelectElement>(`select[name="${name}"]`).value;
  const team = () =>
    slots.filter((species): species is Species => species !== undefined);

  function updateSummary() {
    find("[data-setup-summary]").textContent =
      `${input("hp")}% HP · ${input("mana")} mana`;
  }

  function renderTeam() {
    const active = team();
    find("[data-setup-team-title]").textContent = `Team · ${active.length}/3`;
    find("[data-setup-team]").innerHTML = [0, 1, 2]
      .map((index) => {
        const species = slots[index];
        const pet = species && SPECIES[species];
        return `<button type="button" class="b-setup-slot" data-setup-slot="${index}" aria-label="${pet ? `Change ${pet.name}${index === 0 ? " (Lead)" : ""}` : `Add pet to slot ${index + 1}`}">
        ${pet ? `${index === 0 ? "<small class='b-setup-lead'>Lead</small>" : ""}<img src="${petArt(species)}" width="72" height="72" alt=""><strong>${pet.name}</strong><small>${elementName(pet.element)}</small>` : "<span aria-hidden='true'>+</span><strong>Empty slot</strong>"}
      </button>`;
      })
      .join("");
  }

  function showPicker(index: number) {
    slot = index;
    const scroll = find(".b-setup-scroll");
    mainScroll = scroll.scrollTop;
    const picker = find("[data-setup-picker]");
    picker.innerHTML = `<header class="b-setup-picker-bar">
      <h3>${index === 0 ? "Choose the lead pet" : `Choose a pet for slot ${index + 1}`}</h3>
      <button type="button" class="b-button" data-setup-back>Back</button>
    </header>
    <div class="b-setup-pet-list">${speciesList
      .map((species) => {
        const taken = slots.indexOf(species);
        const current = taken === index;
        return `<button type="button" class="b-setup-slot" data-setup-pet="${species}" aria-pressed="${current}" ${taken >= 0 && !current ? "disabled" : ""}>
        <img src="${petArt(species)}" width="72" height="72" alt=""><strong>${SPECIES[species].name}</strong><small>${taken >= 0 ? `Slot ${taken + 1} · ` : ""}${PETS[species].role}</small>
      </button>`;
      })
      .join("")}</div>
    ${slots[index] && team().length > 1 ? '<button type="button" class="b-button" data-setup-remove>Remove pet</button>' : ""}`;
    find(".b-setup-fields").hidden = true;
    find(".b-setup-footer").hidden = true;
    picker.hidden = false;
    scroll.scrollTop = 0;
    find("[data-setup-back]").focus();
  }

  function closePicker() {
    const index = slot!;
    slot = undefined;
    const picker = find("[data-setup-picker]");
    picker.hidden = true;
    picker.replaceChildren();
    find(".b-setup-fields").hidden = false;
    find(".b-setup-footer").hidden = false;
    find(".b-setup-scroll").scrollTop = mainScroll;
    find(`[data-setup-slot="${index}"]`).focus({ preventScroll: true });
  }

  dialog.addEventListener(
    "click",
    (event) => {
      const button = (event.target as Element).closest("button");
      if (!button) return;
      const data = button.dataset;
      if ("setupClose" in data) dialog.close();
      else if (data.setupSlot !== undefined) showPicker(Number(data.setupSlot));
      else if ("setupBack" in data) closePicker();
      else if (slot !== undefined && (data.setupPet || "setupRemove" in data)) {
        if (data.setupPet) slots[slot] = data.setupPet as Species;
        else {
          slots.splice(slot, 1);
          slots = team();
        }
        renderTeam();
        closePicker();
      }
    },
    { signal },
  );
  dialog.addEventListener("change", updateSummary, { signal });
  dialog.addEventListener(
    "cancel",
    (event) => {
      if (slot === undefined) return;
      event.preventDefault();
      closePicker();
    },
    { signal },
  );
  dialog.addEventListener(
    "close",
    () => trigger.focus({ preventScroll: true }),
    { signal },
  );
  dialog.addEventListener(
    "submit",
    (event) => {
      event.preventDefault();
      if (slot !== undefined) return;
      start(
        {
          pets: team(),
          tier: input("tier") as PracticeOptions["tier"],
          targetElement: input(
            "targetElement",
          ) as PracticeOptions["targetElement"],
          count: 1,
          hpPercent: Number(input("hp")) as PracticeOptions["hpPercent"],
          mana: Number(input("mana")) as PracticeOptions["mana"],
          switchCooldown,
        },
        (input("drill") || null) as PracticeDrill,
      );
    },
    { signal },
  );

  return (
    options: PracticeOptions,
    drill: PracticeDrill,
    button: HTMLButtonElement,
  ) => {
    slots = options.pets.map(practiceSpecies);
    switchCooldown = options.switchCooldown;
    slot = undefined;
    trigger = button;
    dialog.innerHTML = setupMarkup(options, drill);
    renderTeam();
    updateSummary();
    dialog.showModal();
    find("#b-settings-title").focus();
  };
}
