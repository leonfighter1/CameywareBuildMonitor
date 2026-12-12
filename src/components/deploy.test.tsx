// The 部署 card's plan on TickGrid (S93 moved its boxes there, for the 检查 tab's areas too): the parts that moved
// ticked at first, 全选 counting them, 只选有更新的 beside it.
import { expect, it } from "vitest";
import { render, textOf } from "../test/render";
import { DeployPanel } from "./deploy";

it("ticks the parts that moved at first, with 全选's count and 只选有更新的", () => {
  const html = render(
    <DeployPanel
      env="preview"
      now={Date.parse("2026-12-05T06:00:00Z")}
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
  );
  const text = textOf(html);
  expect(text).toContain("全选（已选 1/2）");
  expect(text).toContain("只选有更新的（1）");
  expect(text).toContain("有更新 56.0.0 → 57.0.0");
  expect(text).toContain("部署到预览站（1 项）");
  expect(html).toContain('data-testid="part-auth"');
  // By kind (2026-12-07): 禄命秘解 under App, 账号服务 under 公共服务, each with its own 全选.
  expect(html).toContain('data-testid="kind-app"');
  expect(html).toContain('data-testid="kind-api"');
  expect(html).not.toContain('data-testid="kind-web"');
  expect(text).toContain("App 应用：接口、网页版和管理后台 全选（已选 1/1）");
  expect(text).toContain("公共服务 各个应用共用的服务 全选（已选 0/1） 账号服务");
});

// The owner, 2026-12-11: 「增加一个 提示 要求docker打开后才能进行部署」 (CameywareServer rule 43): the preview's images are
// built on the deploying computer, so its Docker off says so and holds the preview's button; production goes on.
const dockerPanel = (env: "preview" | "production", docker?: boolean) =>
  render(
    <DeployPanel
      env={env}
      now={Date.parse("2026-12-11T06:00:00Z")}
      deployed={{ app: "58.0.0" }}
      from={{ app: "58.1.0" }}
      d={{
        online: true,
        runner: {
          machine: "PC",
          seen: "2026-12-11T05:59:57Z",
          repos: [],
          parts: { app: "58.1.0" },
          ...(docker !== undefined && { docker }),
        },
        job: null,
        deploys: { allowed: true, production: true },
      }}
    />,
  );

it("asks for Docker on the deploying computer before a preview deploy", () => {
  const html = dockerPanel("preview", false);
  expect(html).toContain('data-testid="docker-off"');
  expect(textOf(html)).toContain("部署电脑（PC）的 Docker 没有运行：请先在那台电脑上打开 Docker Desktop");
  expect(html).toMatch(
    /<button[^>]*disabled[^>]*data-testid="deploy-ask"|data-testid="deploy-ask"[^>]*disabled/,
  );
});

it("leaves the button to a running Docker, a runner from before and production", () => {
  for (const html of [
    dockerPanel("preview", true),
    dockerPanel("preview"),
    dockerPanel("production", false),
  ]) {
    expect(html).not.toContain('data-testid="docker-off"');
    expect(html).not.toMatch(
      /<button[^>]*disabled[^>]*data-testid="deploy-ask"|data-testid="deploy-ask"[^>]*disabled/,
    );
  }
});

// NEXUS BUILD (2026-12-06: 「也需要更改build monitor，可以部署预览站和正式站」): a box of its own on production's tab, from
// the images the preview runs, while production runs it; off production (2026-12-07: 「从正式站撤下」) never offered.
const nexusPanel = (deployed: Record<string, string>) =>
  render(
    <DeployPanel
      env="production"
      now={Date.parse("2026-12-06T06:00:00Z")}
      deployed={deployed}
      from={{
        app: "57.4.0",
        nexusbuild: "cccccccccccc",
        nexusbuildApi: "0123456789ab",
        nexusbuildWeb: "ba9876543210",
      }}
      d={{
        online: true,
        runner: { machine: "PC", seen: "2026-12-06T05:59:57Z", repos: [] },
        job: null,
        deploys: { allowed: true, production: true },
      }}
    />,
  );

it("offers NEXUS BUILD to production from the preview's images while production runs it", () => {
  const html = nexusPanel({ app: "57.4.0", nexusbuildApi: "dca122600000", nexusbuildWeb: "24451b0b0000" });
  const text = textOf(html);
  expect(html).toContain('data-testid="part-nexusbuild"');
  expect(text).toContain("NEXUS BUILD（接口和网页）");
  expect(text).toContain("dca12260.24451b0b → 01234567.ba987654");
  expect(text).toContain("部署到正式站（1 项）");
});

it("never offers NEXUS BUILD to production while it is off production", () => {
  const html = nexusPanel({ app: "57.4.0" });
  expect(html).not.toContain('data-testid="part-nexusbuild"');
});
