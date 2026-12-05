// The 中文 / English toggle (2026-12-05: 「给部署监控的网站增加英文内容。这样可以做lang toggle.」): the language picked is
// kept in this browser, else the browser's own; the toggle names itself; the page's parts say the same in English.
import { afterEach, describe, expect, it, vi } from "vitest";
import { AREAS, CMS_RUNNING, going, overview } from "@/lib/checks.fixtures";
import { lang, pickLang } from "@/lib/lang";
import { WORDS } from "@/lib/words";
import { disabled, render, textOf } from "../test/render";
import { ChecksTab, RepoAreas } from "./checks";
import { DeployPanel } from "./deploy";
import { GoingOnStrip, workNow } from "./going-on";
import { LangContext, LangToggle } from "./lang";
import { MonitorTabs } from "./monitor";

const NOW = Date.parse("2026-12-05T06:00:00.000Z");
/** No checks recorded yet. */
const NO_CHECKS = {
  items: [],
  counts: { running: 0, passed: 0, failed: 0, stopped: 0 },
  total: 0,
  all: 0,
  page: 1,
  per_page: 10,
};

/** A browser's storage, in memory. */
function storage() {
  const kept = new Map<string, string>();
  return {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("the language", () => {
  it("is the one picked, else the browser's: zh… is 中文, anything else English", () => {
    expect(pickLang("en", ["zh-CN"])).toBe("en");
    expect(pickLang("zh", ["en-US"])).toBe("zh");
    expect(pickLang(null, ["zh-TW", "en"])).toBe("zh");
    expect(pickLang(null, ["zh"])).toBe("zh");
    expect(pickLang(undefined, ["en-GB", "zh-CN"])).toBe("en");
    expect(pickLang("fr", ["de"])).toBe("en");
    expect(pickLang(null, [])).toBe("en");
  });

  it("switches when the toggle picks, tells the page and is remembered in this browser", () => {
    vi.stubGlobal("localStorage", storage());
    vi.stubGlobal("navigator", { languages: ["zh-CN"], language: "zh-CN" });
    expect(lang.get()).toBe("zh");
    const told = vi.fn();
    const stop = lang.subscribe(told);
    lang.set("en");
    expect(told).toHaveBeenCalledTimes(1);
    expect(lang.get()).toBe("en");
    expect(localStorage.getItem("cameyware-build-monitor.lang")).toBe("en");
    stop();
    lang.set("zh");
    expect(told).toHaveBeenCalledTimes(1);
    expect(lang.get()).toBe("zh");
  });

  it("names the toggle in the page's language, each choice in its own", () => {
    const zh = render(<LangToggle />);
    expect(zh).toContain('aria-label="界面语言"');
    expect(zh).toContain('role="radiogroup"');
    expect(textOf(zh)).toBe("中文 English");
    expect(zh).toContain('<span lang="en">English</span>');
    expect(zh).toMatch(/value="zh"[^>]*checked=""|checked=""[^>]*value="zh"/);
    const en = render(<LangToggle />, [], "en");
    expect(en).toContain('aria-label="Language"');
    expect(en).toMatch(/value="en"[^>]*checked=""|checked=""[^>]*value="en"/);
  });
});

describe("the page in English", () => {
  it("names the tabs, says Running on the busy ones and nothing going on in the open one", () => {
    const html = render(
      <MonitorTabs overview={overview()} now={NOW} />,
      [
        [["check-areas"], { ...AREAS, check: going }],
        [["cms"], CMS_RUNNING],
        [["github"], { configured: true, runs: [] }],
      ],
      "en",
    );
    const text = textOf(html);
    for (const tab of ["Preview", "Production", "Checks", "CMS deploys", "GitHub builds"])
      expect(text).toContain(tab);
    expect(text).toContain("Checks Running");
    expect(text).toContain("Nothing going on right now");
    expect(html).toContain('aria-label="Work going on"');
    expect(text).not.toMatch(/[一-鿿]/);
  });

  it("puts the work going on on the strip with its time elapsed", () => {
    const work = workNow(overview(), { ...AREAS, check: going }, CMS_RUNNING, undefined, NOW, WORDS.en);
    const text = textOf(render(<GoingOnStrip work={work} now={NOW} />, [], "en"));
    expect(text).toContain("Going on · 2");
    expect(text).toContain("62% · 9 min 8 s elapsed");
    expect(text).toContain("CMS Push to preview #9 · editor");
  });

  it("asks for the repositories first on the Checks tab, and says why Run checks waits", () => {
    const html = render(
      <ChecksTab overview={overview()} now={NOW} />,
      [
        [["check-areas"], AREAS],
        [["checks", {}, "", "", 1, 10], NO_CHECKS],
      ],
      "en",
    );
    const text = textOf(html);
    expect(text).toContain("① Pick repositories");
    expect(text).toContain("All · 3 areas");
    expect(text).toContain("server · 1 area");
    expect(text).toContain("Tick at least one area to check.");
    expect(text).toContain("Check history");
    expect(text).toContain("No checks yet.");
    expect(disabled(html, "check-ask")).toBe(true);
  });

  it("heads each repository with its areas, last results and Select all", () => {
    const text = textOf(
      render(
        <RepoAreas
          items={AREAS.items}
          repos={["cameyware_api"]}
          open={["cameyware_api"]}
          onOpen={() => {}}
          chosen={new Set(["cameyware_api/website-cms"])}
          onChoose={() => {}}
          now={NOW}
        />,
        [],
        "en",
      ),
    );
    expect(text).toContain("cameyware_api 2 areas Last: Passed 1 · Stopped 1 Select all (1/2)");
    expect(text).toContain("build-monitor Passed 5 test files · 13 min 56 s ago · took 12 s");
    expect(text).toContain(
      "website-cms Stopped 13 test files · 8 min 4 s ago · took 1 min 2 s · 8/13 files done",
    );
  });

  it("ticks the parts that moved on the Deploy card", () => {
    const text = textOf(
      render(
        <DeployPanel
          env="preview"
          now={NOW}
          deployed={{ app: "56.0.0", auth: "aaaaaaaaaaaa" }}
          d={{
            online: true,
            runner: {
              machine: "PC",
              seen: "2026-12-05T05:59:57Z",
              repos: [],
              parts: { app: "57.0.0", auth: "aaaaaaaaaaaa" },
            },
            job: null,
            deploys: { allowed: true, production: true },
          }}
        />,
        [],
        "en",
      ),
    );
    expect(text).toContain("Deploying computer online PC · reported 3 s ago");
    expect(text).toContain("Deploy to preview (1 part)");
    expect(text).toContain("Select all (1/2) Only changed (1)");
    expect(text).toContain("禄命秘解 (API, web app and admin) Changed 56.0.0 → 57.0.0");
    expect(text).toContain("Accounts service Unchanged aaaaaaaa");
  });

  it("defaults to 中文 where nothing says otherwise", () => {
    expect(textOf(render(<LangContext.Consumer>{(l) => l}</LangContext.Consumer>))).toBe("zh");
  });
});
