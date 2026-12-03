import { useEffect, useRef, useState } from "react";
import type { AdminPlayerProfileResponse } from "@gemora/shared-types";
import { isPetSpecies, petCatalog } from "@gemora/game-core/catalog";
import { formatDateTime } from "../data";
import { StatusBadge } from "../components/page-ui";
import { usePlayerRequest } from "../pages/players-api";

function petName(species: string) {
  return isPetSpecies(species) ? petCatalog[species].name : species;
}

export function PlayerProfilePanel({
  userId,
  onClose,
  onSessionExpired,
}: {
  userId: string;
  onClose: () => void;
  onSessionExpired: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const result = usePlayerRequest<AdminPlayerProfileResponse>(
    `/${encodeURIComponent(userId)}`,
    onSessionExpired,
  );
  const [copyMessage, setCopyMessage] = useState("");
  useEffect(() => {
    const element = dialog.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element.showModal();
    return () => {
      element.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  const data = result.data;
  const character = data?.character;
  return (
    <dialog
      ref={dialog}
      className="detail-panel player-profile-dialog"
      aria-labelledby="player-profile-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="panel-header">
        <div>
          <p>Player profile</p>
          <h2 id="player-profile-title">
            {character?.playerName ?? "Account details"}
          </h2>
        </div>
        <button
          className="icon-button"
          type="button"
          aria-label="Close profile"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="panel-body">
        <div className="profile-account-id">
          <span className="account-id">{userId}</span>
          <button
            type="button"
            className="text-button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(userId);
                setCopyMessage("Account ID copied.");
              } catch {
                setCopyMessage("Select the account ID to copy it.");
              }
            }}
          >
            Copy ID
          </button>
          <span role="status">{copyMessage}</span>
        </div>
        {result.loading && <p role="status">Loading profile…</p>}
        {result.error && (
          <div role="alert">
            <p>{result.error}</p>
            <button
              className="secondary-action"
              type="button"
              onClick={result.retry}
            >
              Retry
            </button>
          </div>
        )}
        {data && (
          <>
            <section aria-labelledby="profile-account">
              <h3 id="profile-account">Account</h3>
              <dl className="detail-list">
                <div>
                  <dt>Email</dt>
                  <dd>{data.account.email}</dd>
                </div>
                <div>
                  <dt>Account status</dt>
                  <dd>
                    <StatusBadge value={data.account.status} />
                  </dd>
                </div>
                <div>
                  <dt>Registered</dt>
                  <dd>{formatDateTime(data.account.createdAt)}</dd>
                </div>
              </dl>
            </section>
            {!character ? (
              <p className="notice">No character created</p>
            ) : (
              <>
                <section aria-labelledby="profile-character">
                  <h3 id="profile-character">Character</h3>
                  <dl className="detail-list">
                    <div>
                      <dt>Character name</dt>
                      <dd>{character.playerName}</dd>
                    </div>
                    <div>
                      <dt>Avatar</dt>
                      <dd>{character.avatarKey}</dd>
                    </div>
                    <div>
                      <dt>Created</dt>
                      <dd>{formatDateTime(character.onboardingCompletedAt)}</dd>
                    </div>
                    <div>
                      <dt>Opening stages cleared</dt>
                      <dd>{character.openingCleared}</dd>
                    </div>
                  </dl>
                </section>
                <section aria-labelledby="profile-wallet">
                  <h3 id="profile-wallet">Gold and gacha items</h3>
                  <dl className="detail-list">
                    {character.wallets.map((wallet) => (
                      <div key={wallet.currencyCode}>
                        <dt>Gold</dt>
                        <dd>
                          {wallet.balance === null
                            ? "Not initialized"
                            : wallet.balance.toLocaleString("en-US")}
                        </dd>
                      </div>
                    ))}
                    <div>
                      <dt>Rainbow Gacha Eggs</dt>
                      <dd>{character.gachaEggs.toLocaleString("en-US")}</dd>
                    </div>
                  </dl>
                </section>
                <section aria-labelledby="profile-pets">
                  <h3 id="profile-pets">Pets and team</h3>
                  {character.pets.length === 0 ? (
                    <p>No pets owned.</p>
                  ) : (
                    <ul className="profile-assets">
                      {character.pets.map((pet) => (
                        <li key={pet.species}>
                          <strong>{petName(pet.species)}</strong>
                          <span>
                            Level {pet.level} ·{" "}
                            {pet.slot === null
                              ? "Outside team"
                              : `Team slot ${pet.slot}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
                <section aria-labelledby="profile-equipment">
                  <h3 id="profile-equipment">Equipment</h3>
                  {character.equipment.length === 0 ? (
                    <p>No equipment owned.</p>
                  ) : (
                    <ul className="profile-assets">
                      {character.equipment.map((item) => (
                        <li key={item.id}>
                          <strong>{item.name || item.itemCode}</strong>
                          <span>
                            {item.equippedSpecies === null
                              ? "Unequipped"
                              : `${petName(item.equippedSpecies)} · Slot ${item.equipSlot}`}
                          </span>
                          <small className="account-id">{item.id}</small>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </>
            )}
            <button
              className="secondary-action"
              type="button"
              onClick={result.retry}
            >
              Refresh profile
            </button>
          </>
        )}
        <button className="secondary-action" type="button" onClick={onClose}>
          Back to players
        </button>
      </div>
    </dialog>
  );
}
