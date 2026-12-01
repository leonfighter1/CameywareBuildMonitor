/**
 * 唤醒部署电脑 (禄命秘解's tech plan WP92.8; the owner, 2026-11-30: 「在部署网站中添加一个手动的可以发起握手的主动唤醒部署电脑
 * 让其上线的操作。这样如果发现不在也不需要每次都要跟你说了」, 「一个按钮就行」): while the runner is offline, what the 部署
 * card says of the last wake and whether its button waits. The server can't reach the deploying computer: a watcher there
 * (CameywareServer's runner/watch.ts) asks the monitor every minute, restarts the runner's task and says how that went.
 */
import type { Deploying } from "./types";
import { when } from "./words";

/**
 * A watcher silent longer than this (it asks every minute): its computer is off, asleep or offline, or its deploy session
 * is gone (revoked or expired: the watcher can't reach the monitor either).
 */
export const WATCH_SILENT_MS = 3 * 60_000;

export type WakeState = "asked" | "silent" | "restarted" | "failed";

/**
 * The last wake while the runner is offline: its state, its line and whether it is still to be carried out (the button
 * waits meanwhile); undefined when there is none, or it was asked before the runner's last word (an earlier time it
 * was offline).
 */
export function wakeOf(
  d: Pick<Deploying, "online" | "runner" | "watch_seen_at" | "wake">,
  now: number,
): { state: WakeState; line: string; pending: boolean } | undefined {
  const w = d.wake;
  if (d.online || !w) return undefined;
  const asked = Date.parse(w.requested_at);
  if (d.runner && Date.parse(d.runner.seen) >= asked) return undefined;
  if (w.handled_at)
    return w.did === "restarted"
      ? {
          state: "restarted",
          line: `部署电脑已重启 runner（${when(w.handled_at)}），稍等它上线。`,
          pending: false,
        }
      : {
          state: "failed",
          line: `部署电脑没能重启 runner（${when(w.handled_at)}）：${w.detail ?? "没有说原因"}`,
          pending: false,
        };
  // The watcher's last word; never heard since the monitor started: counted from the ask.
  const heard = d.watch_seen_at ? Date.parse(d.watch_seen_at) : asked;
  return now - heard > WATCH_SILENT_MS
    ? {
        state: "silent",
        line: "部署电脑没有消息：可能关机、睡眠或断网，也可能它的部署登录失效（在那台电脑的 CameywareServer 里运行 npm run deploy:login）。按钮叫不醒它。",
        pending: true,
      }
    : {
        state: "asked",
        line: `已请求唤醒（${when(w.requested_at)}），等部署电脑响应…`,
        pending: true,
      };
}
