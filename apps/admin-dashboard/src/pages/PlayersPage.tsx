import { useState } from "react";
import { formatDateTime } from "../data";
import type { Player, PlayerStatus } from "../data";
import { InlineEmpty, StatusBadge } from "../components/page-ui";

export function PlayersPage({
  players,
  onOpen,
}: {
  players: Player[];
  onOpen: (player: Player) => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"ALL" | PlayerStatus>("ALL");
  const filtered = players.filter((player) => {
    const matchesQuery = `${player.username} ${player.email} ${player.id}`
      .toLowerCase()
      .includes(query.toLowerCase());
    return matchesQuery && (status === "ALL" || player.status === status);
  });
  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>Player list</h2>
          <p>Accounts and progress from sample data</p>
        </div>
        <span className="record-count">{filtered.length} players</span>
      </div>
      <div className="filters">
        <label className="search-field">
          <span>⌕</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, email, or ID"
            aria-label="Search players"
          />
        </label>
        <select
          value={status}
          onChange={(event) =>
            setStatus(event.target.value as "ALL" | PlayerStatus)
          }
          aria-label="Filter by status"
        >
          <option value="ALL">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="LOCKED">Locked</option>
        </select>
      </div>
      {filtered.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Player</th>
                <th>Level</th>
                <th>Highest stage</th>
                <th>Status</th>
                <th>Last active</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((player) => (
                <tr key={player.id}>
                  <td>
                    <strong>{player.username}</strong>
                    <small>
                      {player.email} · {player.id}
                    </small>
                  </td>
                  <td>{player.level}</td>
                  <td>Stage {player.highestStage}</td>
                  <td>
                    <StatusBadge value={player.status} />
                  </td>
                  <td>{formatDateTime(player.lastActive)}</td>
                  <td>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => onOpen(player)}
                    >
                      View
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
