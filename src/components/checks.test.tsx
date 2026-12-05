// The 检查 tab (S93 WP93.3), on the preview's real answers: the repositories picked first, then on 确定 their areas, each
// repository a section that opens and closes, with their last results, ticked to run (none at first), why 运行检查
// can't be pressed, the check going on with its rings and 停止, a failing area's key lines in place, the records; never
// a 删除.
import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { AREAS, CHECKS, going, overview } from "@/lib/checks.fixtures";
import type { Check, CheckAreas, Overview } from "@/lib/types";
import { disabled, render, textOf } from "../test/render";
import { CheckBody, ChecksTab, confirmRepos, RepoAreas, whyNotCheck } from "./checks";
import { WORDS } from "@/lib/words";
import { problem } from "./stop";

const RUNNER_OLD = WORDS.zh.problem.runnerOld;

const NOW = Date.parse("2026-12-05T06:00:00.000Z");
const real = (id: string) => CHECKS.items.find((c) => c.id.startsWith(id))!;

const tab = (o: Overview, areas: CheckAreas = AREAS) =>
  render(<ChecksTab overview={o} now={NOW} />, [
    [["check-areas"], areas],
    [["checks", {}, "", "", 1, 10], CHECKS],
  ]);

/** Step ② as 确定 left it: [repos] shown, [open] of them open, [chosen] ticked; read only without [choose]. */
const step2 = (repos: string[], open: string[], chosen: string[] = [], choose = true) =>
  render(
    <RepoAreas
      items={AREAS.items}
      repos={repos}
      open={open}
      onOpen={() => {}}
      chosen={new Set(chosen)}
      {...(choose && { onChoose: () => {} })}
      now={NOW}
    />,
  );

describe("the 检查 tab", () => {
  it("asks for the repositories first (each with its areas' count, or 全部), the areas only after 确定; the records without 删除", () => {
    const html = tab(overview());
    const text = textOf(html);
    // Step ①: a chip per repository and 全部, none picked; 确定 off until one is.
    expect(text).toContain("① 选择仓库");
    expect(text).toContain("全部 · 3 个区");
    expect(text).toContain("cameyware_api · 2 个区");
    expect(text).toContain("server · 1 个区");
    expect(html).toContain('data-testid="repo-cameyware_api"');
    expect(disabled(html, "repos-ok")).toBe(true);
    // Step ② waits: no area is listed yet.
    expect(text).toContain("选好仓库、按「确定」后，这里列出它们的区。");
    expect(html).not.toContain('data-testid="repo-areas"');
    expect(html).not.toContain('data-testid="area-cameyware_api/build-monitor"');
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
    expect(disabled(step2(["server"], ["server"], [], false), "areas-all-server")).toBe(true);
  });

  it("确定 shows the repositories picked in the runner's order, keeps only their ticks, opens a lone one", () => {
    const ticked = new Set(["server/server", "cameyware_api/build-monitor"]);
    const one = confirmRepos(new Set(["server"]), AREAS.items, ticked);
    expect(one.repos).toEqual(["server"]);
    expect([...one.chosen]).toEqual(["server/server"]);
    expect(one.open).toEqual(["server"]);
    const all = confirmRepos(new Set(["server", "cameyware_api"]), AREAS.items, ticked);
    expect(all.repos).toEqual(["cameyware_api", "server"]);
    expect(all.chosen.size).toBe(2);
    expect(all.open).toEqual([]);
  });

  it("puts each repository picked in a section that opens and closes, its header its count, last results and 全选", () => {
    const html = step2(["cameyware_api", "server"], ["cameyware_api"], ["cameyware_api/website-cms"]);
    const text = textOf(html);
    expect(html).toContain('data-testid="areas-cameyware_api"');
    expect(html).toContain('data-testid="areas-server"');
    // The headers, open or closed: the name, its areas' count and last results, 全选 with its count beside.
    expect(text).toContain("cameyware_api 2 个区 上次：通过 1 · 已停止 1 全选（已选 1/2）");
    expect(text).toContain("server 1 个区 上次：通过 1 全选（已选 0/1）");
    expect(html).toMatch(/aria-expanded="true"[^>]*data-testid="areas-open-cameyware_api"/);
    expect(html).toMatch(/aria-expanded="false"[^>]*data-testid="areas-open-server"/);
    // Open: its areas, each a card with its result; closed: none drawn.
    expect(html).toContain('data-testid="area-cameyware_api/build-monitor"');
    expect(text).toContain("build-monitor 通过 5 个测试文件 · 13 分 56 秒前 · 用时 12 秒");
    expect(text).toContain(
      "website-cms 已停止 13 个测试文件 · 8 分 4 秒前 · 用时 1 分 2 秒 · 做完 8/13 个文件",
    );
    expect(html).not.toContain('data-testid="areas-grid-server"');
    // 全选 sits in the header alone: no second row of it inside.
    expect(html.match(/data-testid="areas-all-cameyware_api"/g)).toHaveLength(1);
    // An area kept only by its last result (the runner doesn't count it): listed all the same, its size unknown.
    const kept = render(
      <RepoAreas
        items={[
          {
            repo: "lumingApp",
            area: "web",
            files: 0,
            steps: 0,
            last: { ...AREAS.items[0]!.last!, state: "failed", files: 0, files_done: 0 },
          },
        ]}
        repos={["lumingApp"]}
        open={["lumingApp"]}
        onOpen={() => {}}
        chosen={new Set()}
        now={NOW}
      />,
    );
    expect(textOf(kept)).toContain("web 失败 数量还不知道 · 13 分 56 秒前 · 用时 12 秒");
    expect(textOf(kept)).not.toContain("做完 0/0");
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
