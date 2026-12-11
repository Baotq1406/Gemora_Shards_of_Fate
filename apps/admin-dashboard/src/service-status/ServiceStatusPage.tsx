import { useEffect, useState } from "react";
import "./service-status.css";

const services = [
  { name: "Game API", path: "/api/v1/health" },
  { name: "PostgreSQL", path: "/api/v1/admin/health/ready" },
] as const;

type Service = (typeof services)[number];
type Status = "healthy" | "degraded" | "unreachable" | "unknown";
type CheckResult = {
  status: Status;
  label: string;
  checkedAt: Date;
  latencyMs?: number;
};
type Results = Partial<Record<Service["name"], CheckResult>>;

const refreshMs = 30_000;
const timeFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "short",
  timeStyle: "medium",
});

async function checkService(
  service: Service,
  signal: AbortSignal,
): Promise<CheckResult> {
  const start = performance.now();
  const isDatabase = service.name === "PostgreSQL";
  try {
    const response = await fetch(service.path, {
      cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
    });
    const data = await response.json().catch(() => null);
    const measurement = {
      checkedAt: new Date(),
      latencyMs: Math.round(performance.now() - start),
    };
    if (
      response.status === 200 &&
      data?.status === "ok" &&
      (!isDatabase || data.database === "ready")
    ) {
      return {
        ...measurement,
        status: "healthy",
        label: isDatabase ? "Ready" : "Operational",
      };
    }
    if (
      isDatabase &&
      response.status === 503 &&
      data?.code === "database_not_ready"
    ) {
      return { ...measurement, status: "degraded", label: "Not ready" };
    }
    if (isDatabase) {
      return { ...measurement, status: "unknown", label: "Unknown" };
    }
    if (![502, 503, 504].includes(response.status) || data?.statusCode) {
      return { ...measurement, status: "degraded", label: "Check failed" };
    }
  } catch {
    // A transport failure cannot tell us whether the database itself is down.
  }
  return {
    checkedAt: new Date(),
    status: isDatabase ? "unknown" : "unreachable",
    label: isDatabase ? "Unknown" : "Unreachable",
  };
}

export function ServiceStatusPage() {
  const [results, setResults] = useState<Results>({});
  const [refreshCount, setRefreshCount] = useState(0);
  const checking = services.some(({ name }) => !results[name]);

  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;

    async function refresh() {
      if (controller.signal.aborted || document.hidden || inFlight) return;
      inFlight = true;
      setResults({});
      // Each row updates as soon as its own endpoint responds.
      await Promise.all(
        services.map(async (service) => {
          const result = await checkService(service, controller.signal);
          if (!controller.signal.aborted) {
            setResults((current) => ({ ...current, [service.name]: result }));
          }
        }),
      );
      inFlight = false;
    }

    // Let a discarded React mount clean up before issuing network requests.
    queueMicrotask(() => void refresh());
    const interval = window.setInterval(refresh, refreshMs);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [refreshCount]);

  return (
    <section className="service-status" aria-label="Service check results">
      <div className="service-status-toolbar">
        <p>Checks run every 30 seconds while this page is visible.</p>
        <button
          className="secondary-action"
          type="button"
          disabled={checking}
          onClick={() => setRefreshCount((count) => count + 1)}
        >
          Check again
        </button>
      </div>
      <ul className="service-status-list" aria-live="polite">
        {services.map(({ name }) => {
          const result = results[name];
          return (
            <li className="service-status-row" key={name}>
              <strong>{name}</strong>
              <span
                className="service-status-pill"
                data-status={result?.status}
              >
                {result?.label ?? "Checking…"}
              </span>
              {result && (
                <span className="service-status-time">
                  <time dateTime={result.checkedAt.toISOString()}>
                    {timeFormat.format(result.checkedAt)}
                  </time>
                  {result.latencyMs !== undefined && (
                    <small>{result.latencyMs} ms</small>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
