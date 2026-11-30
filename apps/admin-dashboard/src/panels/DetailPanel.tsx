import {
  ELEMENTS,
  SPECIES,
  SPECIES_SKILLS,
  type Element,
} from "@gemora/game-core";
import { isBattleSpecies } from "@gemora/game-core/catalog";
import { useState } from "react";
import type { FormEvent } from "react";
import { formatDateTime } from "../data";
import type { Battle, Pet, Player, Stage } from "../data";
import { type PanelState } from "./types";
import { StatusBadge, elementLabel } from "../components/page-ui";

export function DetailPanel({
  panel,
  onClose,
  onTogglePlayer,
  onSavePet,
  onSaveStage,
}: {
  panel: PanelState;
  onClose: () => void;
  onTogglePlayer: (player: Player) => void;
  onSavePet: (pet: Pet) => void;
  onSaveStage: (stage: Stage) => void;
}) {
  return (
    <div className="panel-backdrop" role="presentation">
      <aside
        className="detail-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="panel-title"
      >
        <div className="panel-header">
          <div>
            <p>{panel.kind === "pet" ? "Pet details" : "Sample details"}</p>
            <h2 id="panel-title">{panelTitle(panel)}</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="Close panel"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        {panel.kind === "player" && (
          <PlayerDetail
            player={panel.item}
            onToggle={() => onTogglePlayer(panel.item)}
          />
        )}
        {panel.kind === "pet" && (
          <PetEditor
            key={panel.item.species}
            pet={panel.item}
            onCancel={onClose}
            onSave={onSavePet}
          />
        )}
        {panel.kind === "stage" && (
          <StageEditor
            key={panel.item.id}
            stage={panel.item}
            onCancel={onClose}
            onSave={onSaveStage}
          />
        )}
        {panel.kind === "battle" && <BattleDetail battle={panel.item} />}
      </aside>
    </div>
  );
}

export function panelTitle(panel: PanelState): string {
  if (panel.kind === "player") return panel.item.username;
  if (panel.kind === "pet") return panel.item.name;
  if (panel.kind === "stage") return panel.item.name;
  return panel.item.id;
}

export function PlayerDetail({
  player,
  onToggle,
}: {
  player: Player;
  onToggle: () => void;
}) {
  return (
    <div className="panel-body">
      <div className="profile-summary">
        <span className="large-avatar">
          {player.username.slice(0, 2).toUpperCase()}
        </span>
        <div>
          <strong>{player.username}</strong>
          <span>{player.email}</span>
          <StatusBadge value={player.status} />
        </div>
      </div>
      <dl className="detail-list">
        <div>
          <dt>Player ID</dt>
          <dd>{player.id}</dd>
        </div>
        <div>
          <dt>Level</dt>
          <dd>{player.level}</dd>
        </div>
        <div>
          <dt>Highest stage</dt>
          <dd>Stage {player.highestStage}</dd>
        </div>
        <div>
          <dt>Last active</dt>
          <dd>{formatDateTime(player.lastActive)}</dd>
        </div>
      </dl>
      <div className="notice">
        This action only changes data in prototype memory.
      </div>
      <button
        className={
          player.status === "ACTIVE" ? "danger-button" : "primary-button"
        }
        type="button"
        onClick={onToggle}
      >
        {player.status === "ACTIVE"
          ? "Lock demo account"
          : "Unlock demo account"}
      </button>
    </div>
  );
}

export function PetEditor({
  pet,
  onCancel,
  onSave,
}: {
  pet: Pet;
  onCancel: () => void;
  onSave: (pet: Pet) => void;
}) {
  const [draft, setDraft] = useState(pet);
  const battleSpecies = isBattleSpecies(pet.species) ? pet.species : null;
  const stats = battleSpecies && SPECIES[battleSpecies];
  const skills = battleSpecies && SPECIES_SKILLS[battleSpecies];
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (draft.name.trim()) onSave({ ...draft, name: draft.name.trim() });
  };
  return (
    <form className="panel-body editor-form" onSubmit={submit}>
      <dl className="detail-list pet-detail-list">
        <div>
          <dt>Species ID</dt>
          <dd>{pet.species}</dd>
        </div>
        <div>
          <dt>Usage</dt>
          <dd>{battleSpecies ? "Battle pet" : "Collection only"}</dd>
        </div>
        {stats && skills && (
          <>
            <div>
              <dt>Base HP</dt>
              <dd>{stats.maxHp}</dd>
            </div>
            <div>
              <dt>Base ATK</dt>
              <dd>{stats.atk}</dd>
            </div>
            <div>
              <dt>Skill</dt>
              <dd>{skills.normal.name}</dd>
            </div>
            <div>
              <dt>Ultimate</dt>
              <dd>{skills.ultimate.name}</dd>
            </div>
          </>
        )}
      </dl>
      <label>
        Pet name
        <input
          required
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
      </label>
      <label>
        Element
        <select
          value={draft.element}
          onChange={(event) =>
            setDraft({
              ...draft,
              element: event.target.value as Element,
            })
          }
        >
          {ELEMENTS.map((value) => (
            <option key={value} value={value}>
              {elementLabel(value)}
            </option>
          ))}
        </select>
      </label>
      <div className="notice">
        Name and element edits apply to this dashboard preview until reload.
      </div>
      <div className="form-actions">
        <button className="secondary-action" type="button" onClick={onCancel}>
          Cancel
        </button>
        <button className="primary-button" type="submit">
          Save preview
        </button>
      </div>
    </form>
  );
}

export function StageEditor({
  stage,
  onCancel,
  onSave,
}: {
  stage: Stage;
  onCancel: () => void;
  onSave: (stage: Stage) => void;
}) {
  const [draft, setDraft] = useState(stage);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (draft.name.trim() && draft.goldReward >= 0)
      onSave({ ...draft, name: draft.name.trim() });
  };
  return (
    <form className="panel-body editor-form" onSubmit={submit}>
      <label>
        Stage name
        <input
          required
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
      </label>
      <label>
        Type
        <select
          value={draft.type}
          onChange={(event) =>
            setDraft({ ...draft, type: event.target.value as Stage["type"] })
          }
        >
          {["Tutorial", "Normal", "Elite", "Boss"].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      <label>
        Gold reward
        <input
          type="number"
          min="0"
          required
          value={draft.goldReward}
          onChange={(event) =>
            setDraft({ ...draft, goldReward: Number(event.target.value) })
          }
        />
      </label>
      <label>
        Status
        <select
          value={draft.status}
          onChange={(event) =>
            setDraft({
              ...draft,
              status: event.target.value as Stage["status"],
            })
          }
        >
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
        </select>
      </label>
      <div className="notice">
        Changes will be lost when the page is reloaded.
      </div>
      <div className="form-actions">
        <button className="secondary-action" type="button" onClick={onCancel}>
          Cancel
        </button>
        <button className="primary-button" type="submit">
          Save sample
        </button>
      </div>
    </form>
  );
}

export function BattleDetail({ battle }: { battle: Battle }) {
  return (
    <div className="panel-body">
      <div className="result-hero">
        <StatusBadge value={battle.result} />
        <strong>{battle.player}</strong>
        <span>
          {battle.stage} · {battle.turns} turns
        </span>
      </div>
      <dl className="detail-list">
        <div>
          <dt>Battle ID</dt>
          <dd>{battle.id}</dd>
        </div>
        <div>
          <dt>Player</dt>
          <dd>{battle.player}</dd>
        </div>
        <div>
          <dt>Stage</dt>
          <dd>{battle.stage}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{formatDateTime(battle.playedAt)}</dd>
        </div>
      </dl>
      <div className="notice">
        Prototype battle logs are read-only and do not contain real action
        sequences.
      </div>
    </div>
  );
}
