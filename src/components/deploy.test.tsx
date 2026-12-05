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
});
