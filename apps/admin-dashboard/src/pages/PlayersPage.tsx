import { useEffect, useState } from "react";
import type { AdminPlayersResponse } from "@gemora/shared-types";
import type { AdminNavigation } from "../navigation";
import { formatDateTime } from "../data";
import { StatusBadge } from "../components/page-ui";
import { usePlayerRequest } from "./players-api";
import { PlayerProfilePanel } from "../panels/PlayerProfilePanel";
import "./players.css";

export function PlayersPage({
  navigation,
  onSessionExpired,
}: {
  navigation: AdminNavigation;
  onSessionExpired: () => void;
}) {
  const { params, previous, update, closeProfile } = navigation;
  const q = params.get("q") ?? "";
  const status = params.get("status") ?? "";
  const character = params.get("character") ?? "";
  const cursor = params.get("cursor") ?? "";
  const userId = params.get("player");
  const [draft, setDraft] = useState(q);
  useEffect(() => setDraft(q), [q]);
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ q, status, character, cursor })) {
    if (value) query.set(key, value);
  }
  const result = usePlayerRequest<AdminPlayersResponse>(
    `?${query}`,
    onSessionExpired,
  );
  function filter(key: string, value: string) {
    if (key === "q") setDraft(value);
    if ((params.get(key) ?? "") === value && !cursor) {
      result.retry();
      return;
    }
    update(
      (next) => {
        if (value) next.set(key, value);
        else next.delete(key);
        next.delete("cursor");
        next.delete("player");
      },
      { previous: [] },
    );
  }
  return (
    <section className="card players-page" aria-label="Player accounts">
      <div className="card-header">
        <h2>Player list</h2>
        <button
          className="secondary-action"
          type="button"
          disabled={result.loading}
          onClick={result.retry}
        >
          Refresh
        </button>
      </div>
      <form
        className="filters players-filters"
        onSubmit={(event) => {
          event.preventDefault();
          filter("q", draft.trim());
        }}
      >
        <label className="search-field">
          <input
            aria-label="Search players"
            placeholder="Account ID, full email, or character name"
            value={draft}
            maxLength={254}
            onChange={(event) => setDraft(event.target.value)}
          />
        </label>
        <button
          className="primary-button"
          type="submit"
          disabled={result.loading}
        >
          Search
        </button>
        <label>
          Account status
          <select
            aria-label="Account status"
            value={status}
            onChange={(event) => filter("status", event.target.value)}
          >
            <option value="">All accounts</option>
            <option value="ACTIVE">Active</option>
            <option value="LOCKED">Locked</option>
          </select>
        </label>
        <label>
          Character status
          <select
            aria-label="Character status"
            value={character}
            onChange={(event) => filter("character", event.target.value)}
          >
            <option value="">All characters</option>
            <option value="READY">Created</option>
            <option value="NEEDS_PROFILE">No character created</option>
          </select>
        </label>
      </form>
      {result.loading && (
        <p className="players-message" role="status">
          Loading players…
        </p>
      )}
      {result.error && (
        <div className="players-message" role="alert">
          <p>{result.error}</p>
          <button
            className="secondary-action"
            type="button"
            onClick={result.retry}
          >
            Retry
          </button>
          {result.status === 400 && (
            <button
              className="secondary-action"
              type="button"
              onClick={() =>
                update(
                  (next) => {
                    for (const key of ["q", "status", "character", "cursor"])
                      next.delete(key);
                    setDraft("");
                  },
                  { previous: [] },
                )
              }
            >
              Reset search
            </button>
          )}
        </div>
      )}
      {result.data && (
        <>
          {result.data.items.length === 0 ? (
            <p className="players-message" role="status">
              No players found.
            </p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Character / Account ID</th>
                    <th className="players-email">Email</th>
                    <th>Account status</th>
                    <th className="players-created">Registered</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.items.map((item) => (
                    <tr key={item.userId}>
                      <td>
                        <strong>
                          {item.playerName ?? "No character created"}
                        </strong>
                        <small className="account-id">{item.userId}</small>
                      </td>
                      <td className="players-email">{item.maskedEmail}</td>
                      <td>
                        <StatusBadge value={item.status} />
                      </td>
                      <td className="players-created">
                        {formatDateTime(item.createdAt)}
                      </td>
                      <td>
                        <button
                          className="text-button"
                          type="button"
                          onClick={() =>
                            update((next) => next.set("player", item.userId), {
                              openedProfile: true,
                            })
                          }
                        >
                          View profile
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="players-pagination">
            <button
              className="secondary-action"
              type="button"
              disabled={!cursor}
              onClick={() =>
                update(
                  (next) => {
                    const prior = previous[previous.length - 1] ?? "";
                    if (prior) next.set("cursor", prior);
                    else next.delete("cursor");
                  },
                  { previous: previous.slice(0, -1) },
                )
              }
            >
              {previous.length || !cursor ? "Previous" : "First page"}
            </button>
            <span>{result.data.items.length} accounts on this page</span>
            <button
              className="secondary-action"
              type="button"
              disabled={!result.data.nextCursor}
              onClick={() =>
                update(
                  (next) => {
                    next.set("cursor", result.data!.nextCursor!);
                  },
                  { previous: [...previous, cursor] },
                )
              }
            >
              Next
            </button>
          </div>
        </>
      )}
      {userId && (
        <PlayerProfilePanel
          key={userId}
          userId={userId}
          onClose={closeProfile}
          onSessionExpired={onSessionExpired}
        />
      )}
    </section>
  );
}
