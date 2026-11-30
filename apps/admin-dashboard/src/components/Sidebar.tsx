import { pageMeta } from "../data";
import type { PageId } from "../data";

const navigation = Object.entries(pageMeta) as Array<
  [PageId, (typeof pageMeta)[PageId]]
>;

export function Sidebar({
  page,
  open,
  onNavigate,
  onClose,
}: {
  page: PageId;
  open: boolean;
  onNavigate: (page: PageId) => void;
  onClose: () => void;
}) {
  return (
    <>
      <div
        className={`sidebar-scrim ${open ? "visible" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="admin-brand">
          <span className="brand-symbol">◆</span>
          <span>
            <strong>GEMORA</strong>
            <small>ADMIN CONSOLE</small>
          </span>
        </div>
        <nav aria-label="Admin navigation">
          {navigation.map(([id, item]) => (
            <button
              key={id}
              className={`nav-item ${page === id ? "active" : ""}`}
              type="button"
              onClick={() => onNavigate(id)}
              aria-current={page === id ? "page" : undefined}
            >
              <span className="nav-icon" aria-hidden="true">
                {item.icon}
              </span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <span className="status-dot" />
          Prototype frontend<strong>v0.1</strong>
        </div>
      </aside>
    </>
  );
}
