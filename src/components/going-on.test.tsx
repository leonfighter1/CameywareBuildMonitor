// What goes on now (2026-12-05: 「添加正在运行的标签」, 「工作条要显示到tabs下方」): a deploy of an environment or one asked for
// it, a check from the page or a terminal, a CMS deploy, a GitHub Actions run; on the strip under the tabs, each on a
// line with its bar when how far is known, or one quiet line when nothing goes on.
import { describe, expect, it } from "vitest";
import { AREAS, CMS_RUNNING, going, overview } from "@/lib/checks.fixtures";
import type { Run } from "@/lib/types";
import { render, textOf } from "../test/render";
import { GoingOnStrip, workNow } from "./going-on";

const NOW = Date.parse("2026-12-05T06:00:00.000Z");
const job = { id: "j", by: "admin", requested: "2026-12-05T05:59:00.000Z", lines: 0 } as const;
/** A production deploy two minutes in, its 禄命秘解 part going on (usually four minutes, prep done). */
const run: Run = {
  id: "r",
  env: "production",
  state: "running",
  started: "2026-12-05T05:58:00.000Z",
  steps: [
    {
      key: "a",
      kind: "local",
      group: "",
      name: "构建禄命秘解",
      part: "app",
      state: "running",
      started: "2026-12-05T05:58:00.000Z",
    },
  ],
};
const gh = (status: string) => ({
  configured: true as const,
  runs: [
    {
      repo: "leonfighter1/Cameyware",
      id: 1,
      workflow: "ci",
      title: "a commit",
      branch: "main",
      event: "push",
      status,
      conclusion: status === "completed" ? "success" : null,
      started: "2026-12-05T05:57:00.000Z",
      updated: "",
      url: "",
      jobs: [
        {
          name: "build",
          status,
          conclusion: null,
          steps: [
            { name: "install", status: "completed", conclusion: "success" },
            { name: "test", status: "in_progress", conclusion: null },
          ],
        },
      ],
    },
  ],
});

describe("what goes on now", () => {
  it("is nothing when nothing runs, a job ended included", () => {
    expect(workNow(overview(), AREAS, { configured: false }, gh("completed"), NOW)).toEqual([]);
    expect(
      workNow(overview({ job: { ...job, env: "preview", state: "done" } }), AREAS, undefined, undefined, NOW),
    ).toEqual([]);
  });

  it("lists each deploy, check, CMS deploy and GitHub run going on, with how far and what it does now", () => {
    const prod = overview({
      envs: {
        preview: { services: [], running: null },
        production: { services: [], running: run, estimate: [{ category: "app", typical: 240_000 }] },
      },
      job: { ...job, env: "preview", state: "queued" },
    });
    const work = workNow(prod, { ...AREAS, check: going }, CMS_RUNNING, gh("in_progress"), NOW);
    expect(work.map((w) => [w.tab, w.name, w.stage])).toEqual([
      ["preview", "预览站的部署", "等部署电脑接手"],
      ["production", "正式站的部署", "禄命秘解、构建禄命秘解"],
      ["checks", "检查", "website-cms › website-cms (its own harness: lint, tests) › lint"],
      ["cms", "CMS 推到预览站", "#9 · editor"],
      ["github", "Cameyware · ci", "test"],
    ]);
    // How far: a deploy as its card says, a check by its files, GitHub by its steps; a job waiting and the CMS: unknown.
    expect(work[0]!.share).toBeUndefined();
    expect(Math.round(work[1]!.share!)).toBe(50);
    expect(Math.round(work[2]!.share!)).toBe(62);
    expect(work[3]!.share).toBeUndefined();
    expect(work[4]!.share).toBe(50);
    // A check asked for, waiting for the runner (the areas don't have it yet).
    expect(
      workNow(
        overview({ job: { ...job, kind: "check", state: "queued" } }),
        AREAS,
        undefined,
        undefined,
        NOW,
      ),
    ).toMatchObject([{ tab: "checks", name: "检查", stage: "等部署电脑接手" }]);
  });

  it("puts each on a line of the strip, with its bar, time and 查看", () => {
    const work = workNow(overview(), { ...AREAS, check: going }, CMS_RUNNING, undefined, NOW);
    const html = render(<GoingOnStrip work={work} now={NOW} onOpen={() => {}} />);
    const text = textOf(html);
    expect(html.match(/data-testid="going-row"/g)).toHaveLength(2);
    expect(text).toContain("正在进行 · 2");
    expect(text).toContain("检查 website-cms");
    expect(text).toContain("62% · 已用时 9 分 8 秒");
    expect(text).toContain("CMS 推到预览站 #9 · editor");
    expect(text).toContain("已用时 30 秒");
    // A bar only where how far is known; read out with its name; 查看 for each, named.
    expect(html.match(/data-testid="going-bar"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="检查 62%"');
    expect(html).toContain('aria-label="查看检查"');
    expect(html).toContain('data-testid="going-open-cms"');
    expect(html).not.toContain('data-testid="going-none"');
  });

  it("says so on one quiet line when nothing goes on", () => {
    const html = render(<GoingOnStrip work={[]} now={NOW} onOpen={() => {}} />);
    expect(textOf(html)).toBe("现在没有正在进行的工作");
    expect(html).toContain('aria-label="正在进行的工作"');
    expect(html).not.toContain("cy-live");
  });
});
