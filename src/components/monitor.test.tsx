// The tabs (2026-12-05: 「添加正在运行的标签」): 运行中 in the name of each tab with something going on, read out as the
// tab's; the strip of what goes on under them, whichever tab is open.
import { expect, it } from "vitest";
import { AREAS, CMS_RUNNING, going, overview } from "@/lib/checks.fixtures";
import { render, textOf } from "../test/render";
import { MonitorTabs } from "./monitor";

it("puts 运行中 in the busy tabs' names alone, and their work on the strip under the tabs", () => {
  const html = render(<MonitorTabs overview={overview()} now={Date.parse("2026-12-05T06:00:00Z")} />, [
    [["check-areas"], { ...AREAS, check: going }],
    [["cms"], CMS_RUNNING],
    [["github"], { configured: true, runs: [] }],
  ]);
  expect(html).toContain('data-testid="running-checks"');
  expect(html).toContain('data-testid="running-cms"');
  expect(html).not.toContain('data-testid="running-preview"');
  expect(html).not.toContain('data-testid="running-production"');
  expect(html).not.toContain('data-testid="running-github"');
  // Inside the tab itself: its name says it (检查 运行中).
  const tab = html.slice(html.indexOf('data-testid="tab-checks"'), html.indexOf('data-testid="tab-cms"'));
  expect(textOf(`<x ${tab}`)).toContain("检查 运行中");
  // The strip, on the 预览站 tab (open first): its own work alone (「正在进行只管自己这一块」), none here; the check and
  // the CMS deploy are their tabs' 运行中.
  expect(html).not.toContain('data-testid="going-row"');
  expect(html).toContain('data-testid="going-none"');
  expect(html.indexOf('data-testid="going-on"')).toBeGreaterThan(html.indexOf('data-testid="tab-github"'));
});
