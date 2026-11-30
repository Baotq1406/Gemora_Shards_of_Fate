import { ELEMENTS } from "@gemora/game-core";
import { isBattleSpecies } from "@gemora/game-core/catalog";
import { useState } from "react";
import type { Pet } from "../data";
import { InlineEmpty, elementLabel, ElementBadge } from "../components/page-ui";

export function PetsPage({
  pets,
  onOpen,
}: {
  pets: Pet[];
  onOpen: (pet: Pet) => void;
}) {
  const [query, setQuery] = useState("");
  const [element, setElement] = useState("");
  const search = query.trim().toLowerCase();
  const filtered = pets.filter(
    (pet) =>
      (pet.name.toLowerCase().includes(search) ||
        pet.species.includes(search)) &&
      (!element || pet.element === element),
  );
  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>Pet catalog</h2>
          <p>Shared with the game client. Reload to reset preview edits.</p>
        </div>
        <span className="record-count">
          {filtered.length} {filtered.length === 1 ? "pet" : "pets"}
        </span>
      </div>
      <div className="filters">
        <label className="search-field">
          <span>⌕</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name or species ID"
            aria-label="Search pets"
          />
        </label>
        <select
          value={element}
          onChange={(event) => setElement(event.target.value)}
          aria-label="Filter by element"
        >
          <option value="">All elements</option>
          {ELEMENTS.map((value) => (
            <option key={value} value={value}>
              {elementLabel(value)}
            </option>
          ))}
        </select>
      </div>
      {filtered.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Pet</th>
                <th>Element</th>
                <th>Usage</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((pet) => (
                <tr key={pet.species}>
                  <td>
                    <strong>{pet.name}</strong>
                    <small>{pet.species}</small>
                  </td>
                  <td>
                    <ElementBadge element={pet.element} />
                  </td>
                  <td>
                    {isBattleSpecies(pet.species)
                      ? "Battle pet"
                      : "Collection only"}
                  </td>
                  <td>
                    <button
                      className="text-button"
                      type="button"
                      aria-label={`Details for ${pet.name}`}
                      onClick={() => onOpen(pet)}
                    >
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <InlineEmpty />
      )}
    </section>
  );
}
