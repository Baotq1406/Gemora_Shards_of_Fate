import { useState } from "react";
import type { AdminAccount } from "./auth/admin-auth";
import { ServiceStatusPage } from "./service-status/ServiceStatusPage";
import {
  initialBattles,
  initialPets,
  initialPlayers,
  initialStages,
  pageMeta,
} from "./data";
import type {
  PageId,
  Pet,
  Player,
  PlayerStatus,
  PreviewState,
  Stage,
} from "./data";
import { type PanelState } from "./panels/types";
import { Sidebar } from "./components/Sidebar";
import { OverviewPage } from "./pages/OverviewPage";
import { PlayersPage } from "./pages/PlayersPage";
import { PetsPage } from "./pages/PetsPage";
import { StagesPage } from "./pages/StagesPage";
import { BattlesPage } from "./pages/BattlesPage";
import { DetailPanel } from "./panels/DetailPanel";
import { PreviewBoundary, ConfirmDialog, Toast } from "./components/page-ui";

export function App({
  admin,
  onSignOut,
}: {
  admin: AdminAccount;
  onSignOut: () => Promise<void>;
}) {
  const [page, setPage] = useState<PageId>("overview");
  const [previewState, setPreviewState] = useState<PreviewState>("normal");
  const [menuOpen, setMenuOpen] = useState(false);
  const [players, setPlayers] = useState(initialPlayers);
  const [pets, setPets] = useState(initialPets);
  const [stages, setStages] = useState(initialStages);
  const [panel, setPanel] = useState<PanelState | null>(null);
  const [confirmPlayer, setConfirmPlayer] = useState<Player | null>(null);
  const [toast, setToast] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  const signOut = async () => {
    setSigningOut(true);
    setSignOutError("");
    try {
      await onSignOut();
    } catch {
      setSignOutError("We couldn't sign you out. Try again in a moment.");
      setSigningOut(false);
    }
  };

  const changePage = (next: PageId) => {
    setPage(next);
    setPanel(null);
    setMenuOpen(false);
  };

  const togglePlayerStatus = () => {
    if (!confirmPlayer) return;
    const status: PlayerStatus =
      confirmPlayer.status === "ACTIVE" ? "LOCKED" : "ACTIVE";
    setPlayers((items) =>
      items.map((item) =>
        item.id === confirmPlayer.id ? { ...item, status } : item,
      ),
    );
    setPanel(null);
    setConfirmPlayer(null);
    setToast(
      status === "LOCKED" ? "Demo account locked." : "Demo account unlocked.",
    );
  };

  const savePet = (pet: Pet) => {
    setPets((items) =>
      items.map((item) => (item.species === pet.species ? pet : item)),
    );
    setPanel(null);
    setToast("Pet preview updated.");
  };

  const saveStage = (stage: Stage) => {
    setStages((items) =>
      items.map((item) => (item.id === stage.id ? stage : item)),
    );
    setPanel(null);
    setToast("Stage changes saved in demo memory.");
  };

  return (
    <div className="admin-shell">
      <Sidebar
        page={page}
        open={menuOpen}
        onNavigate={changePage}
        onClose={() => setMenuOpen(false)}
      />
      <div className="admin-main">
        <header className="topbar">
          <button
            className="icon-button menu-button"
            type="button"
            aria-label="Open menu"
            onClick={() => setMenuOpen(true)}
          >
            ☰
          </button>
          <div className="page-heading">
            <h1>{pageMeta[page].label}</h1>
            <p>{pageMeta[page].description}</p>
          </div>
          <div className="topbar-actions">
            {page !== "services" && (
              <>
                <label className="preview-picker">
                  <span>Preview state</span>
                  <select
                    value={previewState}
                    onChange={(event) =>
                      setPreviewState(event.target.value as PreviewState)
                    }
                  >
                    <option value="normal">Normal</option>
                    <option value="loading">Loading</option>
                    <option value="empty">Empty</option>
                    <option value="error">Error</option>
                  </select>
                </label>
                <span className="demo-badge">
                  {page === "pets" ? "Catalog preview" : "Sample data"}
                </span>
              </>
            )}
            <div className="admin-profile" title={admin.email}>
              <span className="avatar" aria-hidden="true">
                AD
              </span>
              <span>
                <strong>{admin.email}</strong>
                <small>Administrator</small>
              </span>
            </div>
            <button
              className="secondary-action sign-out-button"
              type="button"
              disabled={signingOut}
              onClick={signOut}
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </header>

        <main className="content">
          {signOutError && (
            <p className="admin-session-notice" role="alert">
              {signOutError}
            </p>
          )}
          <PreviewBoundary
            state={page === "services" ? "normal" : previewState}
            onRetry={() => setPreviewState("normal")}
          >
            {page === "services" && <ServiceStatusPage />}
            {page === "overview" && (
              <OverviewPage
                players={players}
                battles={initialBattles}
                onOpen={(item) => setPanel({ kind: "battle", item })}
              />
            )}
            {page === "players" && (
              <PlayersPage
                players={players}
                onOpen={(item) => setPanel({ kind: "player", item })}
              />
            )}
            {page === "pets" && (
              <PetsPage
                pets={pets}
                onOpen={(item) => setPanel({ kind: "pet", item })}
              />
            )}
            {page === "stages" && (
              <StagesPage
                stages={stages}
                onEdit={(item) => setPanel({ kind: "stage", item })}
              />
            )}
            {page === "battles" && (
              <BattlesPage
                battles={initialBattles}
                onOpen={(item) => setPanel({ kind: "battle", item })}
              />
            )}
          </PreviewBoundary>
        </main>
      </div>

      {panel && (
        <DetailPanel
          panel={panel}
          onClose={() => setPanel(null)}
          onTogglePlayer={(item) => setConfirmPlayer(item)}
          onSavePet={savePet}
          onSaveStage={saveStage}
        />
      )}
      {confirmPlayer && (
        <ConfirmDialog
          title={
            confirmPlayer.status === "ACTIVE"
              ? "Lock demo account?"
              : "Unlock demo account?"
          }
          message={`Status changes for ${confirmPlayer.username} last only until the page is reloaded.`}
          confirmLabel={
            confirmPlayer.status === "ACTIVE" ? "Lock account" : "Unlock"
          }
          danger={confirmPlayer.status === "ACTIVE"}
          onCancel={() => setConfirmPlayer(null)}
          onConfirm={togglePlayerStatus}
        />
      )}
      {toast && <Toast message={toast} onClose={() => setToast("")} />}
    </div>
  );
}
