// The 部署 card's plan (S84; production's, S88): each part, what runs against what a deploy would make it.
import { describe, expect, it } from "vitest";
import { planOf, productionNext } from "./plan";

const preview = { app: "56.0.0", auth: "28b4a6a49b20", website: "28b4a6a49b20", cms: "0fe918211da5" };

describe("the plan", () => {
  it("lists the parts a deploy would make, in their order, with what runs and whether it moves", () => {
    expect(planOf({ app: "55.3.1", auth: "28b4a6a49b20" }, { auth: "28b4a6a49b20", app: "56.0.0" })).toEqual([
      { key: "app", running: "55.3.1", next: "56.0.0", changed: true },
      { key: "auth", running: "28b4a6a49b20", next: "28b4a6a49b20", changed: false },
    ]);
    expect(planOf({ app: "1" }, undefined)).toEqual([]);
    expect(planOf(undefined, { app: "1" })).toEqual([{ key: "app", next: "1", changed: true }]);
  });

  it("takes production's parts alone from the preview's, as they run there (S88)", () => {
    expect(productionNext(preview)).toEqual({
      app: "56.0.0",
      auth: "28b4a6a49b20",
      website: "28b4a6a49b20",
    });
    expect(productionNext({ app: "56.0.0" })).toEqual({ app: "56.0.0" });
    expect(productionNext(undefined)).toBeUndefined();
    const rows = planOf(
      { app: "55.3.1", auth: "28b4a6a49b20", website: "28b4a6a49b20" },
      productionNext(preview),
    );
    expect(rows.filter((r) => r.changed).map((r) => r.key)).toEqual(["app"]);
  });
});
