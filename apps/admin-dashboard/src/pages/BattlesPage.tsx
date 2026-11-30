import { useState } from "react";
import type { Battle, BattleResult } from "../data";
import { BattleTable } from "../components/page-ui";

export function BattlesPage({
  battles,
  onOpen,
}: {
  battles: Battle[];
  onOpen: (battle: Battle) => void;
}) {
  const [result, setResult] = useState<"ALL" | BattleResult>("ALL");
  const filtered = battles.filter(
    (battle) => result === "ALL" || battle.result === result,
  );
  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>Battle log</h2>
          <p>Read-only sample battle results</p>
        </div>
        <span className="record-count">{filtered.length} battles</span>
      </div>
      <div className="filters compact">
        <select
          value={result}
          onChange={(event) =>
            setResult(event.target.value as "ALL" | BattleResult)
          }
          aria-label="Filter by result"
        >
          <option value="ALL">All results</option>
          <option value="WON">Won</option>
          <option value="LOST">Lost</option>
          <option value="ABANDONED">Abandoned</option>
        </select>
      </div>
      <BattleTable battles={filtered} onOpen={onOpen} />
    </section>
  );
}
