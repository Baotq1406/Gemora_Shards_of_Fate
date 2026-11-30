import "./victory-dialog.css";

export function createVictoryDialog(host: HTMLElement) {
  const dialog = document.createElement("dialog");
  dialog.className = "b-victory";
  dialog.setAttribute("aria-labelledby", "b-victory-title");
  dialog.innerHTML = `
    <div class="b-victory-crest">
      <span class="b-victory-crystal" aria-hidden="true"></span>
      <h2 id="b-victory-title" tabindex="-1" autofocus>Victory</h2>
    </div>
    <div class="b-victory-stars"></div>
    <p class="b-victory-message" role="status"></p>
    <div class="b-victory-actions"></div>`;
  const title = dialog.querySelector("h2")!;
  const stars = dialog.querySelector(".b-victory-stars")!;
  const message =
    dialog.querySelector<HTMLParagraphElement>(".b-victory-message")!;
  const actions = dialog.querySelector(".b-victory-actions")!;
  // A completed battle stays behind the modal until the player navigates.
  dialog.addEventListener("cancel", (event) => event.preventDefault());
  host.append(dialog);

  return {
    show(starCount: 1 | 2 | 3, motion: boolean) {
      dialog.classList.toggle("b-victory-motion", motion);
      stars.setAttribute("role", "img");
      stars.setAttribute("aria-label", `${starCount} out of 3 stars`);
      stars.innerHTML = Array.from(
        { length: 3 },
        (_, index) =>
          `<span aria-hidden="true" class="${index < starCount ? "earned" : ""}"></span>`,
      ).join("");
      dialog.showModal();
    },
    saving() {
      if (actions.contains(document.activeElement)) title.focus();
      actions.replaceChildren();
      message.textContent = "Saving progress…";
    },
    failed(error: string, retrySave: () => void) {
      message.textContent = error;
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "b-victory-primary";
      retry.textContent = "Retry saving victory";
      retry.addEventListener("click", retrySave);
      actions.replaceChildren(retry);
      retry.focus();
    },
    ready(mapUrl: string, retryUrl: string, nextUrl?: string, reward = "") {
      message.textContent = reward;
      const link = (label: string, href: string, primary = false) => {
        const anchor = document.createElement("a");
        anchor.textContent = label;
        anchor.href = href;
        if (primary) anchor.className = "b-victory-primary";
        return anchor;
      };
      const retry = link("Retry", retryUrl);
      retry.addEventListener("click", (event) => {
        // The map's scroll position is in the hash, so following this URL
        // can be a same-document navigation instead of restarting the battle.
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
          return;
        event.preventDefault();
        location.reload();
      });
      actions.replaceChildren(link("Back to Map", mapUrl, !nextUrl), retry);
      if (nextUrl) actions.append(link("Next →", nextUrl, true));
    },
  };
}
