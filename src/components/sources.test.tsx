// The GitHub tab: a repository the token isn't given is named on its own, the others' builds still shown (2026-12-07:
// NexusBuilder's 404 had emptied the whole tab).
import { expect, it } from "vitest";
import { render, textOf } from "../test/render";
import { GithubTab } from "./sources";

it("names a repository GitHub won't show and still lists the others' builds", () => {
  const run = {
    repo: "leonfighter1/cameyware_api",
    id: 1,
    workflow: "CI",
    title: "a commit",
    branch: "main",
    event: "push",
    status: "completed",
    conclusion: "success",
    started: "2026-12-07T10:00:00Z",
    updated: "2026-12-07T10:05:00Z",
    url: "https://github.com/leonfighter1/cameyware_api/actions/runs/1",
  };
  const unreadable = [
    "leonfighter1/NexusBuilder: GitHub answered 404 for /repos/leonfighter1/NexusBuilder/actions/runs",
  ];
  const html = render(<GithubTab now={Date.parse("2026-12-07T11:00:00Z")} />, [
    [["github"], { configured: true, runs: [run], unreadable }],
  ]);
  const text = textOf(html);
  expect(text).toContain("有的仓库读不到");
  expect(text).toContain("leonfighter1/NexusBuilder: GitHub answered 404");
  expect(text).toContain("a commit");
  expect(text).not.toContain("现在读不到 GitHub 的构建记录");
});
