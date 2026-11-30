export type AdminAccount = {
  id: string;
  email: string;
  role: "ADMIN";
};

class AuthRequestError extends Error {
  constructor(readonly status: number) {
    super(`Admin request failed (${status}).`);
  }
}

async function authRequest<T = void>(
  path: string,
  body?: object,
  signal?: AbortSignal,
  expectedStatus = 200,
): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, 12_000);
  signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) abort();
  try {
    const response = await fetch(`/api/v1${path}`, {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
      ...(body && {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
    if (response.status !== expectedStatus) {
      throw new AuthRequestError(response.status);
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}

export type AdminAccessState =
  | { kind: "checking" }
  | { kind: "unavailable"; message: string }
  | { kind: "sign-in"; message?: string }
  | { kind: "signed-in"; admin: AdminAccount };

export async function checkAdminSession(
  signal?: AbortSignal,
): Promise<AdminAccessState> {
  try {
    // The login endpoint establishes a shared game session. Only admin/me
    // verifies the current account against the server's administrator policy.
    const { admin } = await authRequest<{ admin?: AdminAccount }>(
      "/admin/me",
      undefined,
      signal,
    );
    if (
      admin?.role === "ADMIN" &&
      typeof admin.email === "string" &&
      typeof admin.id === "string"
    ) {
      return { kind: "signed-in", admin };
    }
  } catch (error) {
    if (error instanceof AuthRequestError) {
      if (error.status === 401) return { kind: "sign-in" };
      if (error.status === 403) {
        return {
          kind: "sign-in",
          message:
            "Administrator access is required. Sign in with an admin account.",
        };
      }
      if (error.status === 429) {
        return {
          kind: "unavailable",
          message: "Too many requests. Wait a moment, then try again.",
        };
      }
    }
  }
  return {
    kind: "unavailable",
    message:
      "We couldn't verify your session. Check your connection and try again.",
  };
}

export async function signInAdmin(email: string, password: string) {
  try {
    await authRequest("/auth/login", { email, password });
  } catch (error) {
    if (error instanceof AuthRequestError) {
      if (error.status === 400 || error.status === 401) {
        throw new Error("Check your email and password and try again.");
      }
      if (error.status === 403) {
        throw new Error("Sign-in is not allowed from this dashboard address.");
      }
      if (error.status === 429) {
        throw new Error(
          "Too many sign-in attempts. Wait a moment, then try again.",
        );
      }
    }
    throw new Error("We couldn't sign you in. Try again in a moment.");
  }
}

export async function signOutAdmin() {
  await authRequest("/auth/logout", {}, undefined, 204);
}
