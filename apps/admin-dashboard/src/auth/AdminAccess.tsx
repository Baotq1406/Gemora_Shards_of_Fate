import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import island from "../../../game-client/public/art/cute-crystal-island.webp?url";
import prism from "../../../game-client/public/art/board/tile-prism-v1.webp?url";
import { checkAdminSession, signInAdmin, signOutAdmin } from "./admin-auth";
import type { AdminAccessState } from "./admin-auth";
import { App } from "../App";
import { ValidatedInput } from "../components/ValidatedInput";
import "./admin-sign-in.css";

const useDemoCredentials =
  import.meta.env.DEV &&
  ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);

export function AdminAccess() {
  const [access, setAccess] = useState<AdminAccessState>({ kind: "checking" });
  const sessionExpired = useCallback(() => {
    setAccess({
      kind: "sign-in",
      message: "Your session has expired. Sign in again.",
    });
  }, []);

  useEffect(() => {
    let activeCheck: AbortController | undefined;

    function restoreSession() {
      activeCheck?.abort();
      const controller = new AbortController();
      activeCheck = controller;
      setAccess({ kind: "checking" });
      void checkAdminSession(controller.signal).then((result) => {
        if (!controller.signal.aborted) setAccess(result);
      });
    }

    function handlePageShow(event: PageTransitionEvent) {
      // History navigation can restore a dashboard whose session has expired.
      if (event.persisted) restoreSession();
    }

    restoreSession();
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      activeCheck?.abort();
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, []);

  async function recheck() {
    setAccess({ kind: "checking" });
    setAccess(await checkAdminSession());
  }

  if (access.kind === "signed-in") {
    return (
      <App
        admin={access.admin}
        onSessionExpired={sessionExpired}
        onSignOut={async () => {
          await signOutAdmin();
          setAccess({ kind: "sign-in" });
        }}
      />
    );
  }

  return (
    <main className="admin-sign-in">
      <div className="sign-in-card">
        <div className="sign-in-scene">
          <img className="sign-in-island" src={island} alt="" />
          <div className="sign-in-wordmark">
            <strong>Gemora</strong>
            <span>Shards of Fate</span>
          </div>
        </div>
        <section className="sign-in-panel" aria-labelledby="sign-in-title">
          <div className="sign-in-content">
            <div className="sign-in-crest" aria-hidden="true">
              <img src={prism} width={32} height={32} alt="" />
            </div>
            <h1 id="sign-in-title">Admin sign in</h1>
            <p className="sign-in-subtitle">
              Use your administrator account to continue.
            </p>
            {access.kind === "checking" && (
              <p className="sign-in-status" role="status">
                Checking your session…
              </p>
            )}
            {access.kind === "unavailable" && (
              <div className="sign-in-form">
                <p className="sign-in-error" role="alert">
                  {access.message}
                </p>
                <button
                  className="sign-in-submit"
                  type="button"
                  onClick={recheck}
                >
                  Try again
                </button>
              </div>
            )}
            {access.kind === "sign-in" && (
              <SignInForm
                sessionMessage={access.message}
                onSignIn={async (email, password) => {
                  await signInAdmin(email, password);
                  const result = await checkAdminSession();
                  setAccess(
                    result.kind === "sign-in" && !result.message
                      ? {
                          kind: "sign-in",
                          message:
                            "Your session could not be verified. Sign in again.",
                        }
                      : result,
                  );
                }}
              />
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function SignInForm({
  sessionMessage,
  onSignIn,
}: {
  sessionMessage?: string;
  onSignIn: (email: string, password: string) => Promise<void>;
}) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string>();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setSubmitting(true);
    setPasswordVisible(false);
    setMessage(undefined);
    try {
      await onSignIn(
        String(fields.get("email")).trim(),
        String(fields.get("password")),
      );
      form.reset();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Sign-in failed. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const error = message ?? (!submitting ? sessionMessage : undefined);
  return (
    <form className="sign-in-form" onSubmit={handleSubmit}>
      <div className="sign-in-field">
        <label htmlFor="admin-email">Email</label>
        <ValidatedInput
          validationMessage="Enter a valid email address."
          id="admin-email"
          name="email"
          type="email"
          defaultValue={
            useDemoCredentials ? import.meta.env.VITE_DEMO_ADMIN_EMAIL : ""
          }
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="name@example.com"
          required
          readOnly={submitting}
        />
      </div>
      <div className="sign-in-field">
        <label htmlFor="admin-password">Password</label>
        <div className="sign-in-password">
          <ValidatedInput
            validationMessage="Enter your password."
            id="admin-password"
            name="password"
            type={passwordVisible ? "text" : "password"}
            defaultValue={
              useDemoCredentials ? import.meta.env.VITE_DEMO_ADMIN_PASSWORD : ""
            }
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            readOnly={submitting}
          />
          <button
            className="sign-in-reveal"
            type="button"
            aria-label={passwordVisible ? "Hide password" : "Show password"}
            aria-controls="admin-password"
            onClick={() => setPasswordVisible(!passwordVisible)}
            disabled={submitting}
          >
            <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
              <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
              <circle cx="12" cy="12" r="2.5" />
              {passwordVisible && <path d="m3 3 18 18" />}
            </svg>
          </button>
        </div>
      </div>
      {error && (
        <p className="sign-in-error" role="alert">
          {error}
        </p>
      )}
      <button className="sign-in-submit" type="submit" disabled={submitting}>
        <span>{submitting ? "Signing in…" : "Sign in"}</span>
        {!submitting && (
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M4 12h15m-6-6 6 6-6 6" />
          </svg>
        )}
      </button>
      <span className="sr-only" role="status">
        {submitting && "Signing in…"}
      </span>
    </form>
  );
}
