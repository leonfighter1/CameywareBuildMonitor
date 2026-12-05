/**
 * The page's calls: auth's sign-in (its own session, kept apart from the website's so neither refreshes the other's) and
 * the backend's /ops/v1, at the company's services for the page's origin: www's at api.cameyware.com, the preview's at
 * its /api (as the website finds them), any other at its own (NEXT_PUBLIC_API_ROOT for this computer).
 */
import addresses from "../generated/addresses.json";

export const servicesRoot = (origin: string) =>
  origin === addresses.company.site
    ? addresses.company.server
    : origin === addresses.company.preview
      ? addresses.company.previewApi
      : (process.env.NEXT_PUBLIC_API_ROOT ?? origin);

const root = () => servicesRoot(window.location.origin).replace(/\/+$/, "");

interface Tokens {
  access_token: string;
  refresh_token: string;
}

const KEY = "cameyware-build-monitor.session";
const listeners = new Set<() => void>();

/** The page's own session, in this browser alone; every change told to the page. */
export const session = {
  get(): Tokens | undefined {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as Tokens) : undefined;
    } catch {
      return undefined;
    }
  },
  set(t: Tokens | undefined) {
    try {
      if (t) localStorage.setItem(KEY, JSON.stringify(t));
      else localStorage.removeItem(KEY);
    } catch {
      // storage off: signed in for this page's life alone
    }
    for (const l of listeners) l();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

/** When the page last reloaded itself for Cloudflare Access (sessionStorage), so it never does twice in 5 minutes. */
const RELOADED = "cameyware-build-monitor.access-reload";

/**
 * A call that never got an answer: the network, or (on the preview) Cloudflare Access's pass in this browser expired, so
 * the call was sent to Access's sign-in, which the browser blocks. Not the session's end: the page reloads once (Access
 * renews its pass on a page load; the owner, 2026-12-05: a sign-in failed until Ctrl+F5) and says so.
 */
export class Unreachable extends Error {
  readonly reloading: boolean;
  constructor() {
    super("unreachable");
    let last = 0;
    try {
      last = Number(sessionStorage.getItem(RELOADED) ?? 0);
    } catch {
      // storage off: no reload
      last = Date.now();
    }
    this.reloading = Date.now() - last > 5 * 60_000;
    if (this.reloading) {
      try {
        sessionStorage.setItem(RELOADED, String(Date.now()));
      } catch {
        // storage off
      }
      window.location.reload();
    }
  }
}

/** fetch, with a call that got no answer as Unreachable. */
async function call(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new Unreachable();
  }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await call(`${root()}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as { title?: string; code?: string };
  if (!res.ok) throw new ApiError(res.status, json.title ?? `HTTP ${res.status}`, json.code);
  return json as T;
}

/** Signed in with a login (username, email or phone) and password, as the website's staff sign in. */
export async function signIn(login: string, password: string) {
  session.set(await post<Tokens>("/auth/v1/login", { login, password, client: "web" }));
}

/**
 * Opened from the CMS's menu (禄命秘解 S77; the owner, 2026-11-26: 「如果用户登录admin了，可以直接登录部署监控，无需再登录了」):
 * its one-time code (?code=…) redeemed for this page's own session, then taken out of the address. A code used or late
 * leaves the sign-in form.
 */
export async function takeHandoff() {
  const url = new URL(window.location.href);
  const code = url.searchParams.get("code");
  if (!code) return;
  url.searchParams.delete("code");
  window.history.replaceState(null, "", url.toString());
  try {
    session.set(await post<Tokens>("/auth/v1/handoff/redeem", { code }));
  } catch {
    // used or late: sign in as usual
  }
}

let refreshing: Promise<boolean> | undefined;
/**
 * A new pair for the old, once at a time; false (and signed out) when the session has ended. Auth away (a 5xx: restarting
 * in a deploy) is not its end either: kept, the call said as it failed, asked again by the next refetch (2026-12-05).
 */
function refresh(): Promise<boolean> {
  refreshing ??= (async () => {
    const t = session.get();
    try {
      if (!t) return false;
      session.set(await post<Tokens>("/auth/v1/refresh", { refresh_token: t.refresh_token }));
      return true;
    } catch (e) {
      // No answer is not the session's end (Unreachable): kept for the reload.
      if (e instanceof Unreachable || (e instanceof ApiError && e.status >= 500)) throw e;
      session.set(undefined);
      return false;
    } finally {
      refreshing = undefined;
    }
  })();
  return refreshing;
}

/**
 * GET /ops/v1[path] as the signed-in reader, or POST it when there's a [body] (a deploy asked for or stopped: S83); an
 * ended session signs out. A 503 (auth_unavailable: auth restarting) keeps the session: an ApiError to try again.
 */
export const ops = <T>(path: string, body?: unknown) => asked<T>(`/ops/v1${path}`, body);

/**
 * GET /auth/v1[path] as the signed-in reader, or POST it with a [body]: the deploying computers' keys (禄命秘解 S92
 * WP92.10, auth's /devices), which the page approves for the superadmin.
 */
export const authAsk = <T>(path: string, body?: unknown) => asked<T>(`/auth/v1${path}`, body);

async function asked<T>(path: string, body?: unknown): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const t = session.get();
    if (!t) throw new ApiError(401, "signed out");
    const res = await call(`${root()}${path}`, {
      headers: {
        authorization: `Bearer ${t.access_token}`,
        ...(body !== undefined && { "content-type": "application/json" }),
      },
      ...(body !== undefined && { method: "POST", body: JSON.stringify(body) }),
    });
    if (res.status === 401 && attempt === 0 && (await refresh())) continue;
    const json = (await res.json().catch(() => ({}))) as T & { title?: string; code?: string };
    if (!res.ok) {
      if (res.status === 401) session.set(undefined);
      throw new ApiError(res.status, json.title ?? `HTTP ${res.status}`, json.code);
    }
    return json;
  }
  throw new ApiError(401, "signed out");
}
