// 关闭服务 (CameywareServer S2, the owner, 2026-12-07): beside 部署到…, 关闭 / 开放服务…; the site's closed services said
// under the card's title; a switch job in the records says what it switched.
import { expect, it } from "vitest";
import type { Deploying } from "@/lib/types";
import { render, textOf } from "../test/render";
import { DeployPanel } from "./deploy";

const d = (over: Partial<Deploying> = {}): Deploying => ({
  online: true,
  runner: {
    machine: "PC",
    seen: "2026-12-07T15:59:57Z",
    repos: [],
    parts: { nexusbuild: "a.b" },
    services: { all: ["lumingmijie", "nexusbuild", "auth", "website"], critical: ["auth", "website"] },
  },
  job: null,
  deploys: { allowed: true, production: true },
  ...over,
});
const panel = (dd: Deploying, closed?: string[]) =>
  render(
    <DeployPanel
      env="production"
      now={Date.parse("2026-12-07T16:00:00Z")}
      deployed={{ nexusbuildApi: "a", nexusbuildWeb: "b" }}
      from={{ nexusbuildApi: "a", nexusbuildWeb: "b" }}
      d={dd}
      {...(closed && { closed })}
    />,
  );

/** The 关闭 / 开放服务… button's tag. */
const askButton = (html: string) => html.match(/<button[^>]*data-testid="switch-ask"[^>]*>/)?.[0] ?? "";

it("offers 关闭 / 开放服务… beside the deploy button, and says what the site has closed", () => {
  const html = panel(d(), ["nexusbuild", "auth"]);
  const text = textOf(html);
  expect(text).toContain("关闭 / 开放服务…");
  expect(text).toContain("已关闭：NEXUS BUILD、账号服务");
  expect(askButton(html)).not.toMatch(/\sdisabled/);
  // The button sits before 部署到正式站.
  expect(text.indexOf("关闭 / 开放服务…")).toBeLessThan(text.indexOf("部署到正式站"));
});

it("says nothing closed when every service is open, and can't be pressed while a job goes on", () => {
  const html = panel(
    d({
      job: {
        id: "j1",
        kind: "switch",
        env: "preview",
        service: "nexusbuild",
        closed: true,
        by: "boss",
        requested: "2026-12-07T15:59:00Z",
        state: "running",
        lines: 0,
      },
    }),
  );
  expect(html).not.toContain('data-testid="closed-now"');
  expect(askButton(html)).toMatch(/\sdisabled/);
});
