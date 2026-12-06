import { GameManager } from "./app/game-manager";
import { startPlayerScreen } from "./app/player-screen";
import { players, type Economy, type Roster } from "./api/players";
import type { AuthProvidersResponse } from "@gemora/shared-types";
import { auth } from "./api/auth";
import { ApiError, errorMessage } from "./api/http";
import { readSession, type Session } from "./auth/session";

type AuthMode = "login" | "register";
type FieldName = "displayName" | "email" | "password" | "confirmPassword";

interface AuthValues {
  displayName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

interface AuthState {
  mode: AuthMode;
  values: AuthValues;
  errors: Partial<Record<FieldName, string>>;
  isSubmitting: boolean;
  visiblePasswords: Set<FieldName>;
  message: string;
}

const app = document.querySelector<HTMLDivElement>("#app") as HTMLDivElement;
if (!app) throw new Error("Could not find #app to initialize the interface.");

let playButton: HTMLButtonElement | null = null;
let modalRoot: HTMLDivElement | null = null;
let session: Session = { status: "checking", user: null, message: "" };
let providers: AuthProvidersResponse | null = null;
let providerError = false;
let notice = "";
let mutationPending = false;
let modalVersion = 0;
let sessionVersion = 0;
let refreshPending = false;
let linking = false;
let accountOpen = false;

const state: AuthState = {
  mode: "login",
  values: { displayName: "", email: "", password: "", confirmPassword: "" },
  errors: {},
  isSubmitting: false,
  visiblePasswords: new Set(),
  message: "",
};

const demoLogin =
  import.meta.env.DEV &&
  ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) &&
  import.meta.env.VITE_DEMO_EMAIL &&
  import.meta.env.VITE_DEMO_PASSWORD
    ? {
        email: import.meta.env.VITE_DEMO_EMAIL as string,
        password: import.meta.env.VITE_DEMO_PASSWORD as string,
      }
    : null;

function prefillDemoLogin(): void {
  if (
    demoLogin &&
    (!state.values.email || state.values.email === demoLogin.email)
  )
    Object.assign(state.values, demoLogin);
}

const game = new GameManager();
let homeData:
  | { user: string; roster: Roster; economy: Economy; checkedDay: string }
  | undefined;
const vietnamDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
});
let uncertainCreate = false;
function gameNotice(message: string, retry: () => void): void {
  app.querySelector(".g-connection-notice")?.remove();
  const box = document.createElement("div");
  box.className = "g-connection-notice";
  box.setAttribute("role", "status");
  const text = document.createElement("span");
  text.textContent = message;
  const button = document.createElement("button");
  button.textContent = "Retry";
  button.addEventListener("click", retry);
  box.append(text, button);
  app.prepend(box);
}
async function loadHome(): Promise<void> {
  if (
    session.status !== "authenticated" ||
    session.user.onboardingState !== "READY"
  )
    return;
  const id = session.user.id,
    version = sessionVersion;
  try {
    const { player, roster, economy } = await players.home();
    if (version !== sessionVersion || session.user?.id !== id) return;
    session.user.player = player;
    homeData = { user: id, roster, economy, checkedDay: vietnamDate.format() };
    app.querySelector(".g-connection-notice")?.remove();
    renderLanding();
  } catch (error) {
    if (version !== sessionVersion || session.user?.id !== id) return;
    if (
      error instanceof ApiError &&
      (error.status === 401 || error.code === "PROFILE_REQUIRED")
    ) {
      await refreshSession();
      return;
    }
    gameNotice(errorMessage(error), () => void loadHome());
  }
}
function renderLanding(): void {
  if (session.status === "checking") {
    app.innerHTML =
      '<main class="landing"><p role="status">Checking your session…</p></main>';
    return;
  }
  if (session.status === "authenticated") {
    const user = session.user;
    const ready = user.onboardingState === "READY";
    if (ready && homeData?.user !== user.id) {
      app.innerHTML =
        '<main class="landing"><p role="status">Loading your companions…</p></main>';
      void loadHome();
      return;
    }
    const playerKey = JSON.stringify([user.player, homeData?.checkedDay]);
    const identity = { user: user.id, ready, key: playerKey };
    if (game.matches(identity)) return;
    const justCreated = game.wasCreating(user.id) && ready;
    uncertainCreate = false;
    const destination = ready
      ? location.pathname === "/campaign"
        ? "campaign"
        : "home"
      : "create-player";
    const gameUrl = new URL(location.href);
    const requestedRealm = gameUrl.searchParams.get("realm");
    const openShrine = gameUrl.searchParams.get("summon") === "1";
    gameUrl.pathname = "/" + destination;
    gameUrl.search = "";
    if (destination === "campaign" && requestedRealm) {
      gameUrl.searchParams.set("realm", requestedRealm);
    }
    if (destination === "home" && openShrine) {
      gameUrl.searchParams.set("summon", "1");
    }
    history.replaceState(null, "", gameUrl);
    game.mount(identity, () =>
      startPlayerScreen(destination, {
        player: user.player,
        demoCheckIn:
          !!demoLogin &&
          user.email.toLowerCase() === demoLogin.email.toLowerCase(),
        justCreated,
        roster: homeData?.roster,
        economy: homeData?.economy,
        updateHome: (roster, economy) => {
          if (homeData?.user !== user.id) return;
          homeData.roster = roster;
          if (economy) homeData.economy = economy;
        },
        account: openAccount,
        refreshSession,
        signOut,
        create: async (name, avatar) => {
          if (mutationPending) return;
          mutationPending = true;
          const version = ++sessionVersion;
          try {
            if (uncertainCreate) {
              const restored = await auth.me();
              if (restored.user.id !== user.id)
                throw new ApiError(
                  401,
                  "Your account changed. Please sign in again.",
                );
              if (restored.user.onboardingState === "READY") {
                session = {
                  status: "authenticated",
                  user: restored.user,
                  message: "",
                };
                renderLanding();
                return;
              }
              uncertainCreate = false;
            }
            const result = await players.create(name, avatar);
            if (version !== sessionVersion) return;
            session = {
              status: "authenticated",
              user: result.user,
              message: "",
            };
            renderLanding();
          } catch (error) {
            if (version !== sessionVersion) return;
            if (error instanceof ApiError && error.status === 401) {
              session = { status: "guest", user: null, message: "" };
              renderLanding();
              return;
            }
            if (
              error instanceof ApiError &&
              (error.status === 0 ||
                error.status >= 500 ||
                error.code === "PROFILE_ALREADY_COMPLETED")
            ) {
              uncertainCreate = true;
              try {
                const result = await auth.me();
                if (version !== sessionVersion) return;
                if (result.user.id !== user.id) {
                  session = {
                    status: "authenticated",
                    user: result.user,
                    message: "",
                  };
                  renderLanding();
                  return;
                }
                if (result.user.onboardingState === "READY") {
                  session = {
                    status: "authenticated",
                    user: result.user,
                    message: "",
                  };
                  renderLanding();
                  return;
                }
                uncertainCreate = false;
              } catch {
                /* Keep reconciliation required before another write. */
              }
            }
            throw error;
          } finally {
            mutationPending = false;
          }
        },
        avatar: async (key) => {
          const version = ++sessionVersion;
          mutationPending = true;
          try {
            let player;
            try {
              player = (await players.avatar(key)).player;
            } catch (error) {
              if (
                error instanceof ApiError &&
                (error.status === 0 || error.status >= 500)
              )
                player = (await players.home()).player;
              else throw error;
            }
            if (version !== sessionVersion || session.user?.id !== user.id)
              throw new Error("Session changed.");
            session.user.player = player;
            return player;
          } catch (error) {
            if (error instanceof ApiError && error.status === 401) {
              session = { status: "guest", user: null, message: "" };
              renderLanding();
            }
            throw error;
          } finally {
            mutationPending = false;
          }
        },
      }),
    );

    return;
  }
  game.clear();
  homeData = undefined;
  if (location.pathname !== "/") history.replaceState(null, "", "/");
  app.innerHTML = `
    <main class="landing" aria-labelledby="game-title">
      <div class="landing-companion" aria-hidden="true"><img src="/art/gemora-baby-dragon.webp" alt="" width="320" height="320" /></div>
      <section class="landing-content">
        <h1 class="game-title" id="game-title">GEMORA</h1>
        <p class="game-subtitle">Shards of Fate</p>
        <button class="play-button" id="play-now" type="button">Play Now</button>
        <p class="landing-note" id="account-status" aria-live="polite"></p>
        <div class="account-actions"></div>
        <p class="landing-note" id="account-notice" role="status"></p>
      </section>
    </main>`;

  playButton = document.querySelector<HTMLButtonElement>("#play-now");
  bindLanding();
}

function resetSensitiveState(): void {
  state.values.password = "";
  state.values.confirmPassword = "";
  state.errors = {};
  state.isSubmitting = false;
  state.visiblePasswords.clear();
  state.message = "";
}

function openAuthModal(link = false): void {
  if (mutationPending) return;
  linking = link;
  modalVersion++;
  state.mode = "login";
  resetSensitiveState();
  if (!link) prefillDemoLogin();
  document.body.classList.add("modal-open");
  mountAuthModal();
}

function closeAuthModal(): void {
  accountOpen = false;
  app.inert = false;
  modalVersion++;
  resetSensitiveState();
  modalRoot?.remove();
  modalRoot = null;
  document.body.classList.remove("modal-open");
  document.removeEventListener("keydown", handleModalKeydown);
  if (game.active)
    app.querySelector<HTMLButtonElement>('[data-info="Account"]')?.focus();
  else playButton?.focus();
}

function switchMode(mode: AuthMode): void {
  if (mutationPending || state.mode === mode) return;
  modalVersion++;
  state.mode = mode;
  state.values.password = "";
  state.values.confirmPassword = "";
  if (mode === "login") prefillDemoLogin();
  else if (demoLogin && state.values.email === demoLogin.email)
    state.values.email = "";
  state.errors = {};
  state.visiblePasswords.clear();
  state.message = "";
  updateAuthModal();
}

function fieldTemplate(
  name: FieldName,
  label: string,
  type: string,
  autocomplete: string,
  placeholder: string,
): string {
  const passwordField = type === "password";
  return `
    <div class="field">
      <label for="${name}">${label}</label>
      <div class="${passwordField ? "password-wrap" : ""}">
        <input id="${name}" name="${name}" type="${type}"
          autocomplete="${autocomplete}" placeholder="${placeholder}"
          aria-invalid="false" aria-describedby="${name}-error" />
        ${
          passwordField
            ? `<button class="toggle-password" type="button" data-toggle-password="${name}" aria-controls="${name}">Show</button>`
            : ""
        }
      </div>
      <p class="field-error" id="${name}-error"></p>
    </div>`;
}

function mountAuthModal(): void {
  accountOpen = false;
  app.inert = true;
  modalRoot?.remove();
  document.removeEventListener("keydown", handleModalKeydown);
  modalRoot = document.createElement("div");
  modalRoot.className = linking
    ? "modal-backdrop"
    : "modal-backdrop auth-entry";
  modalRoot.innerHTML = `
    <section class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title" aria-describedby="auth-description">
      <header class="modal-header">
        <p class="modal-eyebrow">Gemora · Shards of Fate</p>
        <h2 class="modal-title" id="auth-title">Welcome to Gemora</h2>
        <p class="sr-only" id="auth-description">Sign in or create an account to continue.</p>
      </header>
      <button class="close-button" type="button" aria-label="Close sign-in dialog">×</button>
      <div class="auth-layout">${linking ? linkTemplate() : authContentTemplate()}</div>
    </section>`;
  document.body.append(modalRoot);
  bindModalEvents();
  document.addEventListener("keydown", handleModalKeydown);

  updateAuthModal();
  modalRoot.querySelector<HTMLElement>(".close-button")?.focus();
}

function updateAuthModal(): void {
  if (!modalRoot || accountOpen) return;
  const login = state.mode === "login";
  for (const tab of modalRoot.querySelectorAll<HTMLButtonElement>(
    "[data-mode]",
  )) {
    tab.setAttribute("aria-selected", String(tab.dataset.mode === state.mode));
    tab.disabled = mutationPending;
  }
  for (const input of modalRoot.querySelectorAll<HTMLInputElement>("input")) {
    const name = input.name as FieldName;
    const inactive = name === "confirmPassword" && login;
    input.closest<HTMLElement>(".field")!.hidden = inactive;
    input.disabled = mutationPending || inactive;
    if (input.value !== state.values[name]) input.value = state.values[name];
    const error = state.errors[name] ?? "";
    input.setAttribute("aria-invalid", String(Boolean(error)));
    modalRoot.querySelector<HTMLElement>(`#${name}-error`)!.textContent = error;
    const toggle = input.parentElement?.querySelector<HTMLButtonElement>(
      "[data-toggle-password]",
    );
    if (toggle) {
      input.autocomplete =
        name === "password" && login ? "current-password" : "new-password";
      toggle.disabled = input.disabled;
      updatePasswordVisibility(input, toggle);
    }
  }
  const submit = modalRoot.querySelector<HTMLButtonElement>(".submit-button")!;
  submit.disabled = state.isSubmitting;
  submit.textContent = state.isSubmitting
    ? "Processing…"
    : linking
      ? "Continue to Google"
      : login
        ? "Sign in"
        : "Create account";
  const message = modalRoot.querySelector<HTMLElement>(".status-message")!;
  message.textContent = state.message;
  message.hidden = !state.message;
  if (linking) return;
  modalRoot.querySelector<HTMLButtonElement>(".google-button")!.disabled =
    !providers?.google || mutationPending;
  modalRoot.querySelector<HTMLElement>(".social-copy")!.textContent =
    providers?.google
      ? "Continue with your Google account."
      : providerError
        ? "Unable to check Google availability."
        : "Google sign-in is not configured on this server.";
  modalRoot.querySelector<HTMLElement>("[data-retry-providers]")!.hidden =
    !providerError;
}

function updatePasswordVisibility(
  input: HTMLInputElement,
  toggle: HTMLButtonElement,
): void {
  const visible = state.visiblePasswords.has(input.name as FieldName);
  input.type = visible ? "text" : "password";
  toggle.textContent = visible ? "Hide" : "Show";
  toggle.setAttribute(
    "aria-label",
    `${toggle.textContent} ${input.name === "confirmPassword" ? "confirmation password" : "password"}`,
  );
}

function authContentTemplate(): string {
  return `
    <div class="auth-main">
      <div class="tabs" role="tablist" aria-label="Choose an authentication method">
        <button class="tab-button" id="login-tab" type="button" role="tab" data-mode="login">Sign in</button>
        <button class="tab-button" id="register-tab" type="button" role="tab" data-mode="register">Sign up</button>
      </div>
      <form class="auth-form" novalidate>
        ${fieldTemplate("email", "Email", "email", "email", "you@example.com")}
        ${fieldTemplate("password", "Password", "password", "current-password", "Enter your password")}
        ${fieldTemplate("confirmPassword", "Confirm password", "password", "new-password", "Re-enter your password")}
        <button class="submit-button" type="submit"></button>
      </form>
    </div>
    <aside class="auth-social" aria-label="Sign in with another service">
      <p class="social-title">A faster way to continue</p>
      <p class="social-copy"></p>
      <button class="google-button" type="button"><span class="google-icon" aria-hidden="true">G</span>Continue with Google</button>
      <p class="status-message" aria-live="polite"></p>
      <button type="button" class="secondary-button" data-retry-providers>Retry Google availability</button>
    </aside>`;
}

function bindModalEvents(): void {
  if (!modalRoot) return;
  modalRoot
    .querySelector<HTMLButtonElement>(".close-button")
    ?.addEventListener("click", closeAuthModal);
  modalRoot
    .querySelector<HTMLButtonElement>("[data-return-landing]")
    ?.addEventListener("click", closeAuthModal);
  modalRoot
    .querySelectorAll<HTMLButtonElement>("[data-mode]")
    .forEach((button) => {
      button.addEventListener("click", () =>
        switchMode(button.dataset.mode as AuthMode),
      );
    });
  modalRoot.querySelectorAll<HTMLInputElement>("input").forEach((input) => {
    input.addEventListener("input", () => {
      const name = input.name as FieldName;
      state.values[name] = input.value;
      delete state.errors[name];
      input.setAttribute("aria-invalid", "false");
      const error = modalRoot?.querySelector<HTMLElement>(`#${name}-error`);
      if (error) error.textContent = "";
    });
  });
  modalRoot
    .querySelectorAll<HTMLButtonElement>("[data-toggle-password]")
    .forEach((button) =>
      button.addEventListener("click", () => {
        const name = button.dataset.togglePassword as FieldName;
        if (state.visiblePasswords.has(name))
          state.visiblePasswords.delete(name);
        else state.visiblePasswords.add(name);
        updatePasswordVisibility(
          button.parentElement!.querySelector("input")!,
          button,
        );
      }),
    );
  modalRoot
    .querySelector<HTMLButtonElement>(".google-button")
    ?.addEventListener("click", () => {
      if (providers?.google && !mutationPending)
        window.location.assign("/api/v1/auth/google/start");
    });
  modalRoot
    .querySelector("[data-retry-providers]")
    ?.addEventListener("click", () => void loadProviders());
  modalRoot
    .querySelector<HTMLFormElement>(".link-form")
    ?.addEventListener("submit", handleLink);
  modalRoot
    .querySelector<HTMLFormElement>(".auth-form")
    ?.addEventListener("submit", handleSubmit);
}

function hasControlCharacter(value: string): boolean {
  return [...value].some(
    (char) => char.codePointAt(0)! < 32 || char.codePointAt(0) === 127,
  );
}

function validateForm(): Partial<Record<FieldName, string>> {
  const errors: Partial<Record<FieldName, string>> = {};
  const email = state.values.email.trim();
  if (!email) errors.email = "Please enter your email.";
  else if (
    email.length > 254 ||
    hasControlCharacter(email) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  )
    errors.email = "Please enter a valid email address.";
  if (!state.values.password) errors.password = "Please enter your password.";
  else if (
    [...state.values.password].length > 128 ||
    (state.mode === "register" && [...state.values.password].length < 15)
  )
    errors.password =
      state.mode === "register"
        ? "Password must be between 15 and 128 characters."
        : "Password must be at most 128 characters.";
  if (
    state.mode === "register" &&
    state.values.confirmPassword !== state.values.password
  )
    errors.confirmPassword = "Passwords do not match.";
  return errors;
}

function handleModalKeydown(event: KeyboardEvent): void {
  if (!modalRoot) return;
  if (event.key === "Escape") {
    event.preventDefault();
    closeAuthModal();
    return;
  }
  if (event.key !== "Tab") return;
  const focusable = Array.from(
    modalRoot.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => !element.closest("[hidden]"));
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!first || !last) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function bindLanding(): void {
  const status = app.querySelector<HTMLElement>("#account-status")!;
  status.textContent =
    session.status === "authenticated"
      ? `Welcome, ${session.user.profile?.displayName || session.user.email}`
      : session.status === "checking"
        ? "Checking your session…"
        : session.status === "error"
          ? session.message
          : "";
  app.querySelector<HTMLElement>("#account-notice")!.textContent = notice;
  playButton!.disabled = mutationPending || session.status === "checking";
  playButton!.textContent =
    session.status === "authenticated"
      ? "My account"
      : session.status === "error"
        ? "Retry connection"
        : "Play Now";
  playButton?.addEventListener("click", () => {
    if (session.status === "error") void refreshSession();
    else if (session.status === "authenticated") {
      notice = "You are signed in. Gameplay is still in development.";
      renderLanding();
    } else openAuthModal();
  });
  const actions = app.querySelector<HTMLElement>(".account-actions")!;
  if (session.status === "authenticated") {
    if (session.user.authMethods.password && !session.user.authMethods.google) {
      const link = document.createElement("button");
      link.className = "secondary-button";
      link.textContent = providers?.google
        ? "Link Google account"
        : "Google linking unavailable";
      link.disabled = mutationPending || !providers?.google;
      link.addEventListener("click", () => openAuthModal(true));
      actions.append(link);
    }
    const logout = document.createElement("button");
    logout.className = "secondary-button";
    logout.textContent = mutationPending ? "Processing…" : "Sign out";
    logout.disabled = mutationPending;
    const feedback = app.querySelector<HTMLElement>("#account-notice")!;
    logout.addEventListener("click", () => void signOut(logout, feedback));
    actions.append(logout);
  }
}

function openAccount(): void {
  if (mutationPending || session.status !== "authenticated") return;
  closeAuthModal();
  accountOpen = true;
  app.inert = true;
  modalRoot = document.createElement("div");
  modalRoot.className = "modal-backdrop";
  modalRoot.innerHTML = `<section class="auth-modal account-panel" role="dialog" aria-modal="true" aria-labelledby="account-title">
    <header class="account-panel-heading"><h2 id="account-title">Account</h2>
      <button class="close-button" aria-label="Close account">&times;</button>
    </header>
    <div class="account-panel-body">
      <dl class="account-identity"><dt>Email address</dt><dd>${escapeAttribute(session.user.email)}</dd></dl>
      <p role="status">${escapeAttribute(notice)}</p>
      <div class="account-panel-actions">
        ${session.user.authMethods.password && !session.user.authMethods.google ? `<button data-link ${!providers?.google ? "disabled" : ""}>${providers?.google ? "Link Google account" : "Google linking unavailable"}</button>` : ""}
        <button data-logout>Sign out</button>
      </div>
    </div>
  </section>`;
  document.body.append(modalRoot);
  document.body.classList.add("modal-open");
  modalRoot
    .querySelector(".close-button")
    ?.addEventListener("click", closeAuthModal);
  modalRoot
    .querySelector("[data-link]")
    ?.addEventListener("click", () => openAuthModal(true));
  const logout = modalRoot.querySelector<HTMLButtonElement>("[data-logout]")!;
  const status = modalRoot.querySelector<HTMLElement>('[role="status"]')!;
  logout.addEventListener("click", () => void signOut(logout, status));
  document.addEventListener("keydown", handleModalKeydown);
  modalRoot.querySelector<HTMLButtonElement>("button")?.focus();
}

function linkTemplate(): string {
  return `<div class="auth-main">
    <h2>Link your Google account</h2>
    <p>Confirm your Gemora password, then choose the Google account with the same email.</p>
    <form class="link-form">
      ${fieldTemplate("password", "Password", "password", "current-password", "Enter your password")}
      <button class="submit-button" type="submit"></button>
    </form>
    <p class="status-message" role="status"></p>
  </div>`;
}

async function handleSubmit(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  if (mutationPending) return;
  state.errors = validateForm();
  if (Object.keys(state.errors).length > 0) {
    updateAuthModal();
    document.getElementById(Object.keys(state.errors)[0])?.focus();
    return;
  }
  const version = modalVersion;
  const mode = state.mode;
  const { email, password } = state.values;
  mutationPending = state.isSubmitting = true;
  sessionVersion++;
  state.message = "";
  renderLanding();
  updateAuthModal();
  try {
    if (mode === "register") {
      await auth.register({
        email: email.trim(),
        password,
      });
      notice = "Account created. Sign in with your email and password.";
      if (version === modalVersion) {
        state.mode = "login";
        state.message = notice;
      }
    } else {
      const { user } = await auth.login({ email: email.trim(), password });
      session = { status: "authenticated", user, message: "" };
      notice = "Signed in successfully. Gameplay is still in development.";
      if (version === modalVersion) closeAuthModal();
    }
  } catch (error) {
    notice = errorMessage(error);
    if (version === modalVersion) state.message = notice;
    // A lost response can follow a committed login; reconcile without retrying POST.
    if (
      mode === "login" &&
      error instanceof ApiError &&
      (error.status === 0 || error.status >= 500)
    ) {
      session = await readSession();
      if (session.status === "authenticated") {
        notice = "Your session has been restored.";
        if (version === modalVersion) closeAuthModal();
      }
    }
  } finally {
    mutationPending = state.isSubmitting = false;
    state.values.password = state.values.confirmPassword = "";
    state.visiblePasswords.clear();
    renderLanding();
    if (modalRoot) updateAuthModal();
  }
}

async function handleLink(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  if (mutationPending) return;
  if (!state.values.password) {
    state.errors.password = "Please enter your password.";
    updateAuthModal();
    return;
  }
  const version = modalVersion;
  const password = state.values.password;
  mutationPending = state.isSubmitting = true;
  sessionVersion++;
  state.message = "";
  renderLanding();
  updateAuthModal();
  try {
    const { authorizationUrl } = await auth.linkGoogle(password);
    if (version === modalVersion) window.location.assign(authorizationUrl);
  } catch (error) {
    notice = errorMessage(error);
    // Link returns 401 for both a bad password and a lost session. Check /me.
    if (error instanceof ApiError && error.status === 401) {
      session = await readSession();
      if (session.status !== "authenticated" && version === modalVersion)
        closeAuthModal();
    }
    if (version === modalVersion) state.message = notice;
  } finally {
    mutationPending = state.isSubmitting = false;
    state.values.password = "";
    state.visiblePasswords.clear();
    renderLanding();
    if (modalRoot) updateAuthModal();
  }
}

async function signOut(
  button: HTMLButtonElement,
  status: HTMLElement,
): Promise<void> {
  if (mutationPending || session.status !== "authenticated") return;
  const userId = session.user.id;
  mutationPending = true;
  sessionVersion++;
  button.disabled = true;
  button.textContent = "Signing out…";
  status.textContent = "Signing out…";
  try {
    await auth.logout();
    session = { status: "guest", user: null, message: "" };
  } catch (error) {
    const next = await readSession();
    if (next.status === "error" || next.user?.id === userId) {
      status.textContent = `Sign-out could not be confirmed. ${errorMessage(error)}`;
      button.disabled = false;
      button.textContent = "Sign out";
      return;
    }
    session = next;
  } finally {
    mutationPending = false;
  }
  notice =
    session.status === "guest"
      ? "You have signed out."
      : "Your account changed.";
  if (modalRoot) closeAuthModal();
  renderLanding();
  if (session.status === "guest") playButton?.focus();
}

async function refreshSession(): Promise<void> {
  if (mutationPending || refreshPending) return;
  refreshPending = true;
  const version = ++sessionVersion;
  const previousUser = session.user?.id;
  const next = await readSession();
  refreshPending = false;
  if (version !== sessionVersion) return;
  if (next.status === "error" && game.active) {
    notice = next.message;
    gameNotice(notice, () => void refreshSession());
    return;
  }
  app.querySelector(".g-connection-notice")?.remove();
  session = next;
  if (
    next.status === "authenticated" &&
    homeData?.user === next.user.id &&
    homeData.checkedDay !== vietnamDate.format()
  ) {
    await loadHome();
    return;
  }
  if (previousUser && next.user?.id !== previousUser) {
    notice =
      next.status === "guest"
        ? "Your session ended. Please sign in again."
        : next.message;
    if (modalRoot) closeAuthModal();
  }
  renderLanding();
}

async function loadProviders(): Promise<void> {
  try {
    providers = await auth.providers();
    providerError = false;
  } catch {
    providers = null;
    providerError = true;
  }
  renderLanding();
  if (modalRoot) {
    if (accountOpen) openAccount();
    else updateAuthModal();
  }
}

const callback = new URL(window.location.href);
const authResult = callback.searchParams.get("auth");
if (authResult) {
  const messages: Record<string, string> = {
    success: "Checking your Google sign-in…",
    account_link_required:
      "This email already has an account. Sign in with your password, then choose Link Google account.",
    google_link_conflict:
      "This Google account cannot be linked. Use the Google account with the same email.",
    session_changed: "Your session changed. Please try Google sign-in again.",
    google_cancelled: "Google sign-in was cancelled.",
    google_failed: "Google sign-in failed. Please try again.",
  };
  notice =
    messages[authResult] ||
    "Unable to complete Google sign-in. Please try again.";
  callback.searchParams.delete("auth");
  window.history.replaceState(
    null,
    "",
    callback.pathname + callback.search + callback.hash,
  );
}
renderLanding();
void loadProviders();
void refreshSession().then(() => {
  if (authResult === "success") {
    notice =
      session.status === "authenticated"
        ? "Google account verified. You are signed in."
        : session.status === "error"
          ? "Unable to confirm Google sign-in. Retry the connection."
          : "Google sign-in did not create an active session. Please try again.";
    renderLanding();
  }
  if (authResult === "account_link_required" && session.status === "guest")
    openAuthModal();
});
window.addEventListener("popstate", () => {
  if (session.status === "authenticated")
    history.replaceState(
      null,
      "",
      session.user.onboardingState === "READY" ? "/home" : "/create-player",
    );
  else renderLanding();
});
window.addEventListener("focus", () => void refreshSession());
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") void refreshSession();
});
