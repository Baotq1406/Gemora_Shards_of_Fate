import { type Element } from "@gemora/game-core";
import type { ReactNode } from "react";
import { formatDateTime } from "../data";
import type { Battle, PreviewState } from "../data";

export function PreviewBoundary({
  state,
  onRetry,
  children,
}: {
  state: PreviewState;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (state === "loading") return <LoadingState />;
  if (state === "empty")
    return (
      <PageMessage
        icon="◇"
        title="No data yet"
        description="No records were found for this page."
        action="Return to normal view"
        onAction={onRetry}
      />
    );
  if (state === "error")
    return (
      <PageMessage
        icon="!"
        title="Unable to load data"
        description="This is an error preview. You can try again now."
        action="Try again"
        onAction={onRetry}
        tone="error"
      />
    );
  return <>{children}</>;
}

export function LoadingState() {
  return (
    <div className="loading-grid" aria-label="Loading data">
      <div className="skeleton-card wide" />
      <div className="skeleton-card" />
      <div className="skeleton-card" />
      <div className="skeleton-table">
        <span />
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

export function PageMessage({
  icon,
  title,
  description,
  action,
  onAction,
  tone = "neutral",
}: {
  icon: string;
  title: string;
  description: string;
  action: string;
  onAction: () => void;
  tone?: "neutral" | "error";
}) {
  return (
    <section className={`page-message ${tone}`}>
      <span className="message-icon">{icon}</span>
      <h2>{title}</h2>
      <p>{description}</p>
      <button className="primary-button" type="button" onClick={onAction}>
        {action}
      </button>
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  icon: string;
  tone: string;
}) {
  return (
    <article className="stat-card">
      <span className={`stat-icon ${tone}`}>{icon}</span>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        <small>{hint}</small>
      </div>
    </article>
  );
}

export function BattleTable({
  battles,
  onOpen,
}: {
  battles: Battle[];
  onOpen: (battle: Battle) => void;
}) {
  if (!battles.length) return <InlineEmpty />;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Battle</th>
            <th>Player</th>
            <th>Stage</th>
            <th>Result</th>
            <th>Turns</th>
            <th>Time</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {battles.map((battle) => (
            <tr key={battle.id}>
              <td>
                <strong>{battle.id}</strong>
              </td>
              <td>{battle.player}</td>
              <td>{battle.stage}</td>
              <td>
                <StatusBadge value={battle.result} />
              </td>
              <td>{battle.turns}</td>
              <td>{formatDateTime(battle.playedAt)}</td>
              <td>
                <button
                  className="text-button"
                  type="button"
                  onClick={() => onOpen(battle)}
                >
                  Details
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function InlineEmpty() {
  return (
    <div className="inline-empty">
      <span>⌕</span>
      <strong>No matching results</strong>
      <p>Try a different search term or filter.</p>
    </div>
  );
}

export function StatusBadge({ value }: { value: string }) {
  const labels: Record<string, string> = {
    ACTIVE: "Active",
    LOCKED: "Locked",
    PUBLISHED: "Published",
    DRAFT: "Draft",
    WON: "Won",
    LOST: "Lost",
    ABANDONED: "Abandoned",
  };
  return (
    <span className={`status-badge status-${value.toLowerCase()}`}>
      <i />
      {labels[value] ?? value}
    </span>
  );
}

export function elementLabel(element: Element) {
  return element.charAt(0).toUpperCase() + element.slice(1);
}

export function ElementBadge({ element }: { element: Element }) {
  return (
    <span className={`element-badge element-${element}`}>
      {elementLabel(element)}
    </span>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  danger,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  danger: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="dialog-backdrop">
      <section
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
      >
        <span className={`confirm-icon ${danger ? "danger" : "safe"}`}>
          {danger ? "!" : "✓"}
        </span>
        <h2 id="confirm-title">{title}</h2>
        <p>{message}</p>
        <div className="form-actions">
          <button className="secondary-action" type="button" onClick={onCancel}>
            Cancel
          </button>
          <button
            className={danger ? "danger-button" : "primary-button"}
            type="button"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}

export function Toast({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  return (
    <div className="toast" role="status">
      <span>✓</span>
      <p>{message}</p>
      <button type="button" aria-label="Dismiss notification" onClick={onClose}>
        ×
      </button>
    </div>
  );
}
