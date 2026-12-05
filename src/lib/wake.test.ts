// 唤醒部署电脑 (WP92.8): what the 部署 card says of the last wake while the runner is offline.
import { describe, expect, it } from "vitest";
import type { Runner } from "./types";
import { WATCH_SILENT_MS, wakeOf } from "./wake";
import { WORDS } from "./words";

const { when } = WORDS.zh;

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
    // Silent: the button may be pressed again (WP92.10: it approves the computer's key too).
    expect(wakeOf({ online: false, runner, wake }, at(asked, WATCH_SILENT_MS + 1_000))).toMatchObject({
      state: "silent",
      pending: false,
    });
    // Heard last long before the ask: silent at once.
    expect(
      wakeOf({ online: false, runner, wake, watch_seen_at: "2026-11-30T09:05:00Z" }, at(asked, 1_000))?.line,
    ).toMatch(
      /^部署电脑没有消息：可能关机、睡眠或断网；如果它的部署登录失效、又没有设备钥匙.*npm run deploy:login/,
    );
  });

  // 禄命秘解 S92 WP92.10: the deploy session ended, the computer's key asks every minute; the button approves it.
  it("says the computer's key asks to sign in again, then that it is approved, before any wake", () => {
    const wake = { requested_at: asked, by: "boss" };
    const askedAt = "2026-11-30T09:12:00Z";
    expect(wakeOf({ online: false, runner, wake }, at(askedAt, 30_000), { asked_at: askedAt })).toEqual({
      state: "relogin",
      line: `部署电脑的部署登录失效了（${when(askedAt)} 来申请过）：按「唤醒部署电脑」批准它重新登录。`,
      pending: false,
    });
    // Without a wake asked too.
    expect(wakeOf({ online: false, runner }, at(askedAt), { asked_at: askedAt })?.state).toBe("relogin");
    // Its asking long past: the wake's words again.
    expect(
      wakeOf({ online: false, runner, wake }, at(askedAt, WATCH_SILENT_MS + 1_000), { asked_at: askedAt })
        ?.state,
    ).toBe("silent");
    const until = "2026-11-30T09:22:00Z";
    expect(
      wakeOf({ online: false, runner, wake }, at(askedAt, 1_000), {
        asked_at: askedAt,
        approved_until: until,
      }),
    ).toEqual({
      state: "approved",
      line: `已批准部署电脑重新登录（${when(until)} 前有效），它一分钟内会来取，然后上线。`,
      pending: true,
    });
    // An approval run out, or the runner back: nothing of it.
    expect(wakeOf({ online: false, runner }, at(until, 1_000), { approved_until: until })).toBeUndefined();
    expect(
      wakeOf({ online: true, runner }, at(askedAt), { asked_at: askedAt, approved_until: until }),
    ).toBeUndefined();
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
