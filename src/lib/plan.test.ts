// The 部署 card's plan (S84; production's, S88): each part, what runs against what a deploy would make it.
import { describe, expect, it } from "vitest";
import { byKind, PART_KINDS, planOf, productionNext, valueIn } from "./plan";
import { PART_KEYS, partValue } from "./words";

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

  it("reads NEXUS BUILD's value as its two images' tags, on the preview and from it on production (2026-12-06)", () => {
    const api = "0123456789ab";
    const web = "ba9876543210";
    const running = { nexusbuild: "ffffffffffff", nexusbuildApi: api, nexusbuildWeb: web, app: "57.4.0" };
    expect(valueIn(running, "nexusbuild")).toBe(`${api}.${web}`);
    expect(valueIn({ nexusbuildApi: api }, "nexusbuild")).toBeUndefined();
    expect(valueIn(running, "app")).toBe("57.4.0");
    // The runner's next value is the same join: unchanged when the images are.
    expect(planOf(running, { app: "57.4.0", nexusbuild: `${api}.${web}` })).toEqual([
      { key: "app", running: "57.4.0", next: "57.4.0", changed: false },
      { key: "nexusbuild", running: `${api}.${web}`, next: `${api}.${web}`, changed: false },
    ]);
    // Last in the plan, after every deploy:preview part; new where it never ran.
    expect(planOf({}, { nexusbuild: `${api}.${web}`, agent: "a" }).map((r) => [r.key, r.changed])).toEqual([
      ["agent", true],
      ["nexusbuild", true],
    ]);
    // Production takes the preview's images, while production runs NEXUS BUILD.
    const old = { nexusbuildApi: "dca122600000", nexusbuildWeb: "24451b0b0000", app: "57.4.0" };
    expect(productionNext(running, old)).toEqual({ app: "57.4.0", nexusbuild: `${api}.${web}` });
    expect(planOf(old, productionNext(running, old)).map((r) => [r.key, r.changed])).toEqual([
      ["app", false],
      ["nexusbuild", true],
    ]);
    // Off production (2026-12-07: 「从正式站撤下」, its deployed.json moved aside): never offered there.
    expect(productionNext(running, { app: "57.4.0" })).toEqual({ app: "57.4.0" });
    expect(productionNext(running)).toEqual({ app: "57.4.0" });
    expect(partValue(`${api}.${web}`)).toBe("01234567.ba987654");
    expect(partValue("57.4.0")).toBe("57.4.0");
  });

  it("reads LeeYonge's value as its two images' tags, last in the plan, and offers production none until it runs there (2026-12-22)", () => {
    const api = "cccccccccccc";
    const web = "dddddddddddd";
    const preview = {
      leeyonge: "ffffffffffff",
      leeyongeApi: api,
      leeyongeWeb: web,
      nexusbuildApi: "a",
      nexusbuildWeb: "b",
    };
    expect(valueIn(preview, "leeyonge")).toBe(`${api}.${web}`);
    expect(valueIn({ leeyongeWeb: web }, "leeyonge")).toBeUndefined();
    expect(planOf(preview, { leeyonge: `${api}.${web}`, nexusbuild: "a.b", app: "1" })).toEqual([
      { key: "app", next: "1", changed: true },
      { key: "nexusbuild", running: "a.b", next: "a.b", changed: false },
      { key: "leeyonge", running: `${api}.${web}`, next: `${api}.${web}`, changed: false },
    ]);
    // Not on production yet (its WP2.12, on the owner's word): never offered there; once production runs it, as NEXUS
    // BUILD's.
    expect(productionNext(preview, {})).toEqual({});
    expect(productionNext(preview, { leeyongeApi: "000000000000", leeyongeWeb: "111111111111" })).toEqual({
      leeyonge: `${api}.${web}`,
    });
  });
});

// The owner, 2026-12-07: 「把服务归类……app的就是app的，web的就是web的，webapp也要分开」.
describe("the parts by kind", () => {
  it("gives every part one kind", () => {
    const kinded = Object.values(PART_KINDS).flat();
    expect([...kinded].sort()).toEqual([...PART_KEYS].sort());
  });
  it("groups the rows in the kinds' order, leaving out a kind with none", () => {
    const rows = planOf(
      {},
      { leeyonge: "c.d", nexusbuild: "a.b", auth: "x", app: "1", site: "s", website: "w" },
    );
    expect(byKind(rows).map((g) => [g.kind, g.rows.map((r) => r.key)])).toEqual([
      ["app", ["app"]],
      ["web", ["site", "website"]],
      ["webapp", ["nexusbuild", "leeyonge"]],
      ["api", ["auth"]],
    ]);
  });
});
