// The page's words in two languages (2026-12-05: the 中文 / English toggle): the same keys in both, each of the same
// kind (a word, a table or a function of values); the words built from values in each.
import { describe, expect, it } from "vitest";
import { en } from "./en";
import { PART_KEYS, WORDS } from "./index";
import { zh } from "./zh";

/** Every key path in [o], with what it holds: "string", "function" or "object" (its keys follow). */
function shape(o: object, at = ""): string[] {
  return Object.entries(o).flatMap(([k, v]) => {
    const path = `${at}${k}`;
    return v && typeof v === "object"
      ? [`${path}: object`, ...shape(v as object, `${path}.`)]
      : [`${path}: ${typeof v}`];
  });
}

describe("the dictionaries", () => {
  it("have the same keys, each of the same kind, in 中文 and English", () => {
    const zhKeys = shape(zh);
    const enKeys = shape(en);
    expect(enKeys.filter((k) => !zhKeys.includes(k))).toEqual([]);
    expect(zhKeys.filter((k) => !enKeys.includes(k))).toEqual([]);
    expect(zhKeys.length).toBeGreaterThan(200);
  });

  it("name every part the deploy plan knows, in its order", () => {
    expect(Object.keys(zh.parts)).toEqual([...PART_KEYS]);
    expect(Object.keys(en.parts)).toEqual([...PART_KEYS]);
  });

  it("say spans, counts and times in each language", () => {
    const { zh: z, en: e } = WORDS;
    expect(z.elapsed(z.span(452_000))).toBe("已用时 7 分 32 秒");
    expect(e.elapsed(e.span(452_000))).toBe("7 min 32 s elapsed");
    expect(e.span(45_000)).toBe("45 s");
    expect(e.span(2 * 3600_000 + 5 * 60_000)).toBe("2 h 5 min");
    expect(e.span(24 * 3600_000 * 3)).toBe("3 days");
    expect(z.span(24 * 3600_000 * 3)).toBe("3 天");
    expect(e.ago("2026-12-05T05:58:00Z", Date.parse("2026-12-05T06:00:00Z"))).toBe("2 min ago");
    expect(z.ago("2026-12-05T05:58:00Z", Date.parse("2026-12-05T06:00:00Z"))).toBe("2 分前");
    // English plurals; 中文 has none.
    expect([e.files(1), e.files(3), e.checks.areas(1), e.checks.areas(2)]).toEqual([
      "1 file",
      "3 files",
      "1 area",
      "2 areas",
    ]);
    expect(e.deploy.to("preview", 1)).toBe("Deploy to preview (1 part)");
    expect(e.deploy.to("production")).toBe("Deploy to production");
    expect(z.deploy.to("preview", 2)).toBe("部署到预览站（2 项）");
    expect(e.list(["a", "b"])).toBe("a, b");
    expect(z.list(["a", "b"])).toBe("a、b");
  });

  it("name a step, a service and a category by their tables, or by their own names when unknown", () => {
    const { en: e } = WORDS;
    const base = { key: "k", state: "running", started: "" } as const;
    expect(e.stepTitle({ ...base, kind: "start", group: "cameyware-web-preview" })).toBe(
      "Start Website group",
    );
    expect(
      e.stepTitle({ ...base, kind: "container", group: "lumingmijie-app-preview", service: "auth" }),
    ).toBe("Accounts service: waiting for its health check");
    expect(e.stepTitle({ ...base, kind: "exec", group: "g", script: "rebuild-sites" })).toBe(
      "Rebuild the website and CMS preview",
    );
    // A local step says itself, as the deploy said it (the server's words), in the reader's language (2026-12-05);
    // a run from before the English words keeps its Chinese.
    expect(e.stepTitle({ ...base, kind: "local", group: "PC", name: "备份正式数据库" })).toBe(
      "备份正式数据库",
    );
    const both = {
      ...base,
      kind: "local",
      group: "PC",
      name: "构建并发送 App 镜像 57.2.0",
      name_en: "Build and send the app image 57.2.0",
    } as const;
    expect([e.stepTitle(both), WORDS.zh.stepTitle(both)]).toEqual([
      "Build and send the app image 57.2.0",
      "构建并发送 App 镜像 57.2.0",
    ]);
    expect(e.serviceName("x", "new")).toBe("new");
    expect([e.categoryName("health"), e.categoryName("cmsapi"), WORDS.zh.categoryName("prep")]).toEqual([
      "Health checks",
      "CMS backend",
      "准备",
    ]);
  });
});
