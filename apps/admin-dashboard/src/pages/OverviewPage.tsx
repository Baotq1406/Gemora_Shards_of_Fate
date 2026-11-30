import { useState } from "react";
import type { Battle, Player } from "../data";
import { StatCard, BattleTable } from "../components/page-ui";

export function OverviewPage({
  players,
  battles,
  onOpen,
}: {
  players: Player[];
  battles: Battle[];
  onOpen: (battle: Battle) => void;
}) {
  const [days, setDays] = useState<7 | 30>(7);
  const cutoff = new Date("2026-09-22T23:59:59Z");
  cutoff.setUTCDate(cutoff.getUTCDate() - days);
  const visibleBattles = battles.filter(
    (battle) => new Date(battle.playedAt) >= cutoff,
  );
  const won = visibleBattles.filter((battle) => battle.result === "WON").length;
  const lost = visibleBattles.filter(
    (battle) => battle.result === "LOST",
  ).length;
  return (
    <div className="page-stack">
      <div className="section-toolbar">
        <div>
          <h2>Operations overview</h2>
          <p>Metrics use the same sample dataset for the selected period.</p>
        </div>
        <div className="segmented">
          <button
            type="button"
            className={days === 7 ? "active" : ""}
            onClick={() => setDays(7)}
          >
            7 days
          </button>
          <button
            type="button"
            className={days === 30 ? "active" : ""}
            onClick={() => setDays(30)}
          >
            30 days
          </button>
        </div>
      </div>
      <div className="stat-grid">
        <StatCard
          label="Total players"
          value={players.length.toString()}
          hint={`${players.filter((item) => item.status === "ACTIVE").length} active`}
          icon="♙"
          tone="violet"
        />
        <StatCard
          label="Battles won"
          value={won.toString()}
          hint={`${visibleBattles.length ? Math.round((won / visibleBattles.length) * 100) : 0}% of battles`}
          icon="✓"
          tone="green"
        />
        <StatCard
          label="Battles lost"
          value={lost.toString()}
          hint={`${visibleBattles.length} battles in this period`}
          icon="×"
          tone="orange"
        />
      </div>
      <section className="card">
        <div className="card-header">
          <div>
            <h2>Recent activity</h2>
            <p>Latest battles in the last {days} days</p>
          </div>
          <span className="record-count">{visibleBattles.length} records</span>
        </div>
        <BattleTable battles={visibleBattles.slice(0, 6)} onOpen={onOpen} />
      </section>
    </div>
  );
}
