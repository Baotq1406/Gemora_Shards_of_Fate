import { useEffect, useState } from "react";

type Options = {
  replace?: boolean;
  previous?: string[];
  openedProfile?: boolean;
};
const changeEvent = "admin:navigation";

// The URL owns visible navigation. history.state preserves the cursor chain
// across refreshes without a growing array in shareable links.
export function useAdminNavigation() {
  const [, render] = useState(0);
  useEffect(() => {
    const changed = () => render((value) => value + 1);
    window.addEventListener("popstate", changed);
    window.addEventListener(changeEvent, changed);
    return () => {
      window.removeEventListener("popstate", changed);
      window.removeEventListener(changeEvent, changed);
    };
  }, []);
  const params = new URLSearchParams(window.location.search);
  const saved: unknown = window.history.state?.playersPrevious;
  const previous: string[] =
    Array.isArray(saved) && saved.every((value) => typeof value === "string")
      ? saved
      : [];
  function update(
    change: (next: URLSearchParams) => void,
    options: Options = {},
  ) {
    const next = new URL(window.location.href);
    change(next.searchParams);
    const state = {
      ...window.history.state,
      playersPrevious: options.previous ?? previous,
      openedProfile: options.openedProfile ?? false,
    };
    window.history[options.replace ? "replaceState" : "pushState"](
      state,
      "",
      next,
    );
    window.dispatchEvent(new Event(changeEvent));
  }
  function closeProfile() {
    if (window.history.state?.openedProfile) window.history.back();
    else update((next) => next.delete("player"), { replace: true });
  }
  return { params, previous, update, closeProfile };
}
export type AdminNavigation = ReturnType<typeof useAdminNavigation>;
