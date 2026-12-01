// 唤醒部署电脑 (WP92.8): what the 部署 card says of the last wake while the runner is offline.
import { describe, expect, it } from "vitest";
import type { Runner } from "./types";
import { WATCH_SILENT_MS, wakeOf } from "./wake";
import { when } from "./words";

const runner: Runner = { machine: "DESKTOP-TEST", seen: "2026-11-30T09:00:00Z", repos: [] };
const asked = "2026-11-30T09:10:00Z";
const at = (iso: string, ms = 0) => Date.parse(iso) + ms;

describe("the wake", () => {
  it("is nothing while the runner is online, or before one was asked this time", () => {
    expect(
      wakeOf({ online: true, runner, wake: { requested_at: asked, by: "boss" } }, at(asked)),
    ).toBeUndefined();
    expect(wakeOf({ online: false, runner }, at(asked))).toBeUndefined();
    // Asked before the runner's last word: an earlier time it was offline.
    expect(
      wakeOf(
        { online: false, runner: { ...runner, seen: asked }, wake: { requested_at: asked, by: "boss" } },
        at(asked),
      ),
    ).toBeUndefined();
  });

  it("waits for the watcher, then says this computer is off when the watcher is silent", () => {
    const wake = { requested_at: asked, by: "boss" };
    expect(wakeOf({ online: false, runner, wake, watch_seen_at: asked }, at(asked, 30_000))).toEqual({
      state: "asked",
      line: `已请求唤醒（${when(asked)}），等部署电脑响应…`,
      pending: true,
    });
    // Never heard since the monitor started: counted from the ask.
    expect(wakeOf({ online: false, runner, wake }, at(asked, WATCH_SILENT_MS))?.state).toBe("asked");
    expect(wakeOf({ online: false, runner, wake }, at(asked, WATCH_SILENT_MS + 1_000))).toMatchObject({
      state: "silent",
      pending: true,
    });
    // Heard last long before the ask: silent at once.
    expect(
      wakeOf({ online: false, runner, wake, watch_seen_at: "2026-11-30T09:05:00Z" }, at(asked, 1_000))?.line,
    ).toMatch(/^部署电脑没有消息：可能关机、睡眠或断网，也可能它的部署登录失效.*npm run deploy:login/);
  });

  it("says the runner restarted, or why not, and lets the button be pressed again", () => {
    const handled_at = "2026-11-30T09:10:40Z";
    expect(
      wakeOf(
        {
          online: false,
          runner,
          watch_seen_at: handled_at,
          wake: { requested_at: asked, by: "boss", handled_at, did: "restarted" },
        },
        at(handled_at, 10 * 60_000),
      ),
    ).toEqual({
      state: "restarted",
      line: `部署电脑已重启 runner（${when(handled_at)}），稍等它上线。`,
      pending: false,
    });
    expect(
      wakeOf(
        {
          online: false,
          runner,
          wake: {
            requested_at: asked,
            by: "boss",
            handled_at,
            did: "failed",
            detail: "ERROR: Access is denied.",
          },
        },
        at(handled_at),
      ),
    ).toEqual({
      state: "failed",
      line: `部署电脑没能重启 runner（${when(handled_at)}）：ERROR: Access is denied.`,
      pending: false,
    });
  });
});
