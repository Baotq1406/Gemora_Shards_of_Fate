import { useEffect, useState } from "react";
import { useAdminNavigation } from "./navigation";
import type { AdminAccount } from "./auth/admin-auth";
import { ServiceStatusPage } from "./service-status/ServiceStatusPage";
import {
  initialBattles,
  initialPets,
  initialPlayers,
  initialStages,
  pageMeta,
} from "./data";
import type { PageId, Pet, PreviewState, Stage } from "./data";
import { type PanelState } from "./panels/types";
import { Sidebar } from "./components/Sidebar";
import { OverviewPage } from "./pages/OverviewPage";
import { PlayersPage } from "./pages/PlayersPage";
import { PetsPage } from "./pages/PetsPage";
import { StagesPage } from "./pages/StagesPage";
import { BattlesPage } from "./pages/BattlesPage";
import { DetailPanel } from "./panels/DetailPanel";
import { PreviewBoundary, Toast } from "./components/page-ui";

export function App({
  admin,
  onSignOut,
  onSessionExpired,
}: {
  admin: AdminAccount;
  onSignOut: () => Promise<void>;
  onSessionExpired: () => void;
}) {
  const navigation = useAdminNavigation();
  const selectedPage = navigation.params.get("page") as PageId;
  const page: PageId = Object.prototype.hasOwnProperty.call(
    pageMeta,
    selectedPage,
  )
    ? selectedPage
    : "overview";
  const [previewState, setPreviewState] = useState<PreviewState>("normal");
  const [menuOpen, setMenuOpen] = useState(false);
  const players = initialPlayers;
  const [pets, setPets] = useState(initialPets);
  const [stages, setStages] = useState(initialStages);
  const [panel, setPanel] = useState<PanelState | null>(null);
  useEffect(() => setPanel(null), [page]);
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
    navigation.update((params) => {
      params.set("page", next);
      params.delete("player");
    });
    setPanel(null);
    setMenuOpen(false);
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
            {page !== "services" && page !== "players" && (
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
            state={
              page === "services" || page === "players"
                ? "normal"
                : previewState
            }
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
                navigation={navigation}
                onSessionExpired={onSessionExpired}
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
          onSavePet={savePet}
          onSaveStage={saveStage}
        />
      )}
      {toast && <Toast message={toast} onClose={() => setToast("")} />}
    </div>
  );
}
