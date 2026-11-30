import { svg } from "../app/icons";
import { escapeHtml as escape } from "../home/home-services";

/** Markup only. The app screen owns form events, requests and disposal. */
export function createPlayerMarkup({
  brand,
  avatar,
  playerName,
  live,
}: {
  brand: string;
  avatar: string;
  playerName: string;
  live: boolean;
}): string {
  return `<main class="g-world g-create g-create-compact">
      <header class="g-top">${brand}</header>
      <div class="g-onboarding">
        <div class="g-compact-companion"><p class="g-speech-bubble">Gem is ready to join your team!</p><img src="/art/gemora-baby-dragon.webp" alt="Baby crystal dragon with an orange scarf"></div>
        <section class="g-create-panel" aria-labelledby="create-title">
          <h1 id="create-title">What’s your name?</h1>
          <div class="g-avatar-center">${avatar}</div>
          <form id="g-create-form" novalidate>
            <div class="g-label-row"><label for="g-player-name">Name</label><button type="button" class="g-text-button" id="g-suggest" aria-label="Suggest a name">${svg("spark")}</button></div>
            <div class="g-name-wrap"><input id="g-player-name" autocomplete="off" maxlength="40" placeholder="Your name" value="${escape(playerName)}" aria-describedby="g-name-hint g-name-error"></div>
            <p class="g-field-hint" id="g-name-hint">3–16 characters</p>
            <p class="g-field-error" id="g-name-error" role="status"></p>
            <button class="g-primary g-play-button" type="submit">Let's play ${svg("arrow")}</button>
          </form>
        </section>
      </div>
      <footer class="g-footer">${live ? '<button class="g-text-button" data-info="Account">Account</button>' : "<span>Preview · Changes aren't saved</span>"}</footer>
    </main>`;
}
