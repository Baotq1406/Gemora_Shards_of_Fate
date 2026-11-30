import { useState } from "react";
import type { Stage } from "../data";
import { StatusBadge } from "../components/page-ui";

export function StagesPage({
  stages,
  onEdit,
}: {
  stages: Stage[];
  onEdit: (stage: Stage) => void;
}) {
  const [type, setType] = useState("ALL");
  const filtered = stages.filter(
    (stage) => type === "ALL" || stage.type === type,
  );
  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>Campaign stages</h2>
          <p>Sample stage order, types, and gold rewards</p>
        </div>
        <span className="record-count">{filtered.length} stages</span>
      </div>
      <div className="filters compact">
        <select
          value={type}
          onChange={(event) => setType(event.target.value)}
          aria-label="Filter by stage type"
        >
          <option value="ALL">All stage types</option>
          {["Tutorial", "Normal", "Elite", "Boss"].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Order</th>
              <th>Stage</th>
              <th>Type</th>
              <th>Gold reward</th>
              <th>Status</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((stage) => (
              <tr key={stage.id}>
                <td>
                  <span className="order-chip">{stage.order}</span>
                </td>
                <td>
                  <strong>{stage.name}</strong>
                  <small>{stage.id}</small>
                </td>
                <td>{stage.type}</td>
                <td>{stage.goldReward.toLocaleString("en-US")}</td>
                <td>
                  <StatusBadge value={stage.status} />
                </td>
                <td>
                  <button
                    className="text-button"
                    type="button"
                    onClick={() => onEdit(stage)}
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
