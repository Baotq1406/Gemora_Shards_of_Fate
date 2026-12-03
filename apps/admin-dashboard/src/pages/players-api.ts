import { useEffect, useState } from "react";

type Result<T> = { path: string; data?: T; error?: string; status?: number };

export function usePlayerRequest<T>(
  path: string,
  onSessionExpired: () => void,
) {
  const [result, setResult] = useState<Result<T>>({ path: "" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setResult({ path });
    async function load() {
      try {
        const response = await fetch(`/api/v1/admin/players${path}`, {
          credentials: "same-origin",
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(12000),
          ]),
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          onSessionExpired();
          return;
        }
        if (!response.ok) {
          const messages: Record<number, string> = {
            400: "The search or page link is invalid. Return to the first page and try again.",
            403: "Access denied. An administrator account is required.",
            404: "Player account not found.",
            429: "Too many requests. Wait a moment, then try again.",
          };
          setResult({
            path,
            status: response.status,
            error:
              messages[response.status] ??
              "Unable to load player data. Try again.",
          });
          return;
        }
        const data = (await response.json()) as T;
        if (!controller.signal.aborted) setResult({ path, data });
      } catch {
        if (!controller.signal.aborted)
          setResult({
            path,
            error:
              "Connection interrupted. Check your connection and try again.",
          });
      }
    }
    void load();
    return () => controller.abort();
  }, [path, attempt, onSessionExpired]);
  const current = result.path === path ? result : { path };
  return {
    ...current,
    loading: !current.data && !current.error,
    retry: () => setAttempt((value) => value + 1),
  };
}
