import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** A storage as the browser's, in memory. */
const storage = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
};

let reload: ReturnType<typeof vi.fn>;
beforeEach(() => {
  reload = vi.fn();
  vi.stubGlobal("window", { location: { origin: "http://localhost:3000", reload } });
  vi.stubGlobal("localStorage", storage());
  vi.stubGlobal("sessionStorage", storage());
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("a call that gets no answer (Cloudflare Access's pass expired) keeps the session and reloads once in 5 minutes", async () => {
  const { ops, session, Unreachable } = await import("./api");
  session.set({ access_token: "a", refresh_token: "r" });
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
  const first = await ops("/overview").catch((e: unknown) => e);
  expect(first).toBeInstanceOf(Unreachable);
  expect((first as InstanceType<typeof Unreachable>).reloading).toBe(true);
  expect(reload).toHaveBeenCalledTimes(1);
  expect(session.get()).toEqual({ access_token: "a", refresh_token: "r" });
  // Again at once: no second reload, the session still kept.
  const again = await ops("/overview").catch((e: unknown) => e);
  expect((again as InstanceType<typeof Unreachable>).reloading).toBe(false);
  expect(reload).toHaveBeenCalledTimes(1);
  expect(session.get()).toBeDefined();
});

it("a refresh that got no answer keeps the session; one auth refused ends it", async () => {
  const { ops, session, Unreachable } = await import("./api");
  session.set({ access_token: "a", refresh_token: "r" });
  const answer = (status: number) =>
    new Response("{}", { status, headers: { "content-type": "application/json" } });
  // 401, then the refresh unanswered.
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValueOnce(answer(401)).mockRejectedValueOnce(new TypeError("Failed to fetch")),
  );
  expect(await ops("/overview").catch((e: unknown) => e)).toBeInstanceOf(Unreachable);
  expect(session.get()).toBeDefined();
  // 2026-12-05, auth restarting in a deploy: the monitor's 503 auth_unavailable, and a refresh answered 502 or 503,
  // keep the session (tried again by the next refetch).
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ title: "auth isn't answering: try again", code: "auth_unavailable" }), {
        status: 503,
      }),
    ),
  );
  expect(await ops("/overview").catch((e: unknown) => e)).toMatchObject({
    status: 503,
    code: "auth_unavailable",
  });
  expect(session.get()).toBeDefined();
  for (const status of [502, 503]) {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(answer(401)).mockResolvedValueOnce(answer(status)));
    expect(await ops("/overview").catch((e: unknown) => e)).toMatchObject({ status });
    expect(session.get()).toBeDefined();
  }
  // 401, then auth refuses the refresh: signed out.
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(answer(401)).mockResolvedValueOnce(answer(401)));
  await ops("/overview").catch(() => undefined);
  expect(session.get()).toBeUndefined();
});
