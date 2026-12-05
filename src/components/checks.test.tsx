// The 检查 tab (S93 WP93.3), on the preview's real answers: the areas by repository with their last results, ticked to
// run (none at first), why 运行检查 can't be pressed, the check going on with its rings and 停止, a failing area's key
// lines in place, the records; never a 删除.
import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { AREAS, CHECKS } from "@/lib/checks.fixtures";
import type { Check, CheckAreas, Overview } from "@/lib/types";
import { disabled, render, textOf } from "../test/render";
import { CheckBody, ChecksTab, whyNotCheck } from "./checks";
import { problem, RUNNER_OLD } from "./stop";

const NOW = Date.parse("2026-12-05T06:00:00.000Z");
const overview = (over: Partial<Overview> = {}): Overview => ({
  agent: { at: "2026-12-05T05:59:58.000Z", stale: false },
  online: true,
  runner: { machine: "DESKTOP-FV71413", seen: "2026-12-05T05:59:57.000Z", repos: [], checks: true },
  job: null,
  deploys: { allowed: true, production: true },
  envs: { preview: { services: [], running: null }, production: { services: [], running: null } },
  ...over,
});
const real = (id: string) => CHECKS.items.find((c) => c.id.startsWith(id))!;
/** 9e932d2f as it was a minute in: website-cms going on, 8 of its 13 files done. */
const going: Check = (() => {
  const c = real("9e932d2f");
  const { ended: _e, secs: _s, ...rest } = c;
  const { ended: _ae, secs: _as, ...a } = c.areas[0]!;
  return { ...rest, state: "running", areas: [{ ...a, state: "running" }] };
})();

const tab = (o: Overview, areas: CheckAreas = AREAS) =>
  render(<ChecksTab overview={o} now={NOW} />, [
    [["check-areas"], areas],
    [["checks", {}, "", "", 1, 10], CHECKS],
  ]);

describe("the 检查 tab", () => {
  it("lists each repository's areas with their last result and when, none ticked, and the records without 删除", () => {
    const html = tab(overview());
    const text = textOf(html);
    expect(html).toContain('data-testid="areas-cameyware_api"');
    expect(html).toContain('data-testid="areas-server"');
    expect(html).toContain('data-testid="area-cameyware_api/build-monitor"');
    expect(text).toContain("build-monitor 通过 5 个测试文件 · 13 分 56 秒前 · 用时 12 秒");
    expect(text).toContain(
      "website-cms 已停止 13 个测试文件 · 8 分 4 秒前 · 用时 1 分 2 秒 · 做完 8/13 个文件",
    );
    expect(text).toContain("全选（已选 0/2）");
    expect(text).toContain("全选（已选 0/1）");
    // The runner hasn't counted the areas yet (counted_at null): only those run are listed, and it says so.
    expect(text).toContain("只列出运行过的区");
    expect(disabled(html, "check-ask")).toBe(true);
    expect(text).toContain("至少勾选一个要检查的区。");
    // The records: by result with counts, in pages of a size picked, each check on a line; nothing deleted.
    expect(text).toContain("检查记录");
    expect(text).toContain("全部 5");
    expect(html).toContain('data-testid="checks-per-page"');
    expect(html.match(/data-testid="check-row"/g)).toHaveLength(5);
    expect(text).not.toContain("删除");
  });

  it("says why 运行检查 waits: an admin reads only, the runner is old or offline, a deploy or a check goes on", () => {
    const a = (over: Partial<CheckAreas> = {}): CheckAreas => ({ ...AREAS, ...over });
    expect(whyNotCheck(overview(), a({ allowed: false }), 1)).toContain("只有超级管理员可以从页面运行检查");
    expect(whyNotCheck(overview({ runner: { machine: "PC", seen: "", repos: [] } }), a(), 1)).toBe(
      RUNNER_OLD,
    );
    expect(RUNNER_OLD).toContain("部署电脑上的 runner 还是旧版，请运行 npm run runner:install");
    expect(whyNotCheck(overview({ online: false }), a(), 1)).toContain("部署电脑不在线");
    expect(whyNotCheck(overview(), a({ check: going }), 1)).toContain("检查正在进行");
    const job = { id: "j", by: "admin", requested: "", state: "queued" as const, lines: 0 };
    expect(whyNotCheck(overview({ job: { ...job, env: "preview" } }), a(), 1)).toContain("部署正在进行");
    expect(whyNotCheck(overview({ job: { ...job, kind: "check" } }), a(), 1)).toContain("检查已经发起");
    expect(whyNotCheck(overview(), a(), 1)).toBeUndefined();
    // Refused all the same (a runner reinstalled since the page last read it): said as clearly.
    expect(problem(new ApiError(409, "the runner doesn't run checks yet", "runner_old"))).toBe(RUNNER_OLD);
    expect(problem(new ApiError(409, "busy", "busy"))).toContain("部署或检查在进行");
    // On the tab: the old runner's words under the button, which is off.
    const html = tab(overview({ runner: { machine: "PC", seen: "2026-12-05T05:59:57.000Z", repos: [] } }));
    expect(textOf(html)).toContain("npm run runner:install");
    expect(disabled(html, "check-ask")).toBe(true);
  });

  it("shows the check going on: its bar and a ring per area by files done of all, what runs, 停止 for the superadmin", () => {
    const html = tab(overview(), { ...AREAS, check: going });
    const text = textOf(html);
    expect(html).toContain('data-testid="check"');
    expect(text).toContain("8/13 个文件和步骤");
    expect(text).toContain("正在 website-cms › website-cms (its own harness: lint, tests) › lint");
    expect(text).toContain("刚做完 test/mail.test.ts");
    expect(html.match(/data-testid="check-area"/g)).toHaveLength(1);
    expect(html).toContain('aria-valuenow="62"');
    expect(html).toContain('data-testid="check-stop"');
    expect(text).toContain("检查正在进行：进度在下面，可以在那里停止。");
    // An admin watches it: no 停止, no ticking.
    const read = tab(overview({ deploys: { allowed: false, production: true } }), {
      ...AREAS,
      check: going,
      allowed: false,
    });
    expect(read).not.toContain('data-testid="check-stop"');
    expect(disabled(read, "areas-all-server")).toBe(true);
  });

  it("puts a failing area's key lines in place (2df3df7b: server's lint)", () => {
    const text = textOf(render(<CheckBody check={real("2df3df7b")} now={NOW} />));
    expect(text).toContain("1/13 个文件和步骤");
    expect(text).toContain("server · server 失败在 lint (typecheck and format)");
    expect(text).toContain("scripts/edge.ts(28,48): error TS18046: 'a' is of type 'unknown'.");
    expect(text).toContain("[summary] 19 lines in, 11 key lines");
    expect(text).toContain("失败");
    expect(text).toContain("总时长 6 秒");
  });

  it("lists a failing file and its tests under its area", () => {
    const c = real("2df3df7b");
    const failed: Check = {
      ...c,
      areas: [
        {
          ...c.areas[0]!,
          failures: [
            { file: "test/layout.test.ts", gate: "tests", failed: ["the layout keeps the compose files"] },
          ],
        },
      ],
    };
    const html = render(<CheckBody check={failed} now={NOW} />);
    expect(html.match(/data-testid="check-failed-file"/g)).toHaveLength(1);
    expect(textOf(html)).toContain("test/layout.test.ts ✗ the layout keeps the compose files");
  });
});
