import { PART_KEYS } from "./words";

/** A part in the plan (S84): what runs, what a deploy would make it, whether that moves. */
export interface PlanRow {
  key: string;
  running?: string;
  next: string;
  changed: boolean;
}

/**
 * The parts whose value is several of deployed.json's keys joined by "." (the standalone apps' two images' tags, as
 * CameywareServer's runner says their next value: scripts/parts.ts nextStandalone; 2026-12-06 NEXUS BUILD, 2026-12-22
 * LeeYonge Atelier, its S2 WP2.11).
 */
const JOINED: Record<string, readonly string[]> = {
  nexusbuild: ["nexusbuildApi", "nexusbuildWeb"],
  leeyonge: ["leeyongeApi", "leeyongeWeb"],
};

/** [key]'s value in [deployed] (its groups' deployed.json): its own key's, or its joined keys' when each is there. */
export function valueIn(deployed: Record<string, string> | undefined, key: string): string | undefined {
  const keys = JOINED[key];
  if (!keys) return deployed?.[key];
  const values = keys.map((k) => deployed?.[k]);
  return values.every(Boolean) ? values.join(".") : undefined;
}

/**
 * Each part's row: what runs ([deployed]: its groups' deployed.json) against what a deploy would make it ([next]), in
 * PART_KEYS' order, the parts [next] has alone.
 */
export function planOf(deployed?: Record<string, string>, next?: Record<string, string>): PlanRow[] {
  if (!next) return [];
  return PART_KEYS.filter((k) => next[k]).map((k) => ({
    key: k,
    running: valueIn(deployed, k),
    next: next[k]!,
    changed: valueIn(deployed, k) !== next[k],
  }));
}

/**
 * The parts by kind, in the order the deploy card shows them (the owner, 2026-12-07: 「把服务归类，现在都挤在一起，app的就是
 * app的，web的就是web的，webapp也要分开」), as C:\CameywareCorpApps keeps the code: app (禄命秘解), website (官网 and its
 * CMS), webapp (NEXUS BUILD, LeeYonge), api (the services every app shares), ops (the build monitor).
 */
export const PART_KINDS = {
  app: ["app"],
  web: ["site", "website", "cms", "cmsapi"],
  webapp: ["nexusbuild", "leeyonge"],
  api: ["auth"],
  ops: ["monitor", "page", "agent"],
} as const satisfies Record<string, readonly (typeof PART_KEYS)[number][]>;
export type PartKind = keyof typeof PART_KINDS;

/** [rows] by their kind, in PART_KINDS' order and each kind's, a kind with none of them left out. */
export function byKind(rows: readonly PlanRow[]): { kind: PartKind; rows: PlanRow[] }[] {
  return (Object.entries(PART_KINDS) as [PartKind, readonly string[]][])
    .map(([kind, keys]) => ({
      kind,
      rows: keys.flatMap((k) => rows.filter((r) => r.key === k)),
    }))
    .filter((g) => g.rows.length > 0);
}

/**
 * Production's parts (CameywareServer's scripts/deploy.ts): it takes the preview's images and builds nothing; NEXUS
 * BUILD's too (its deploy:nexusbuild --production, 2026-12-06), and LeeYonge's once production runs it (its WP2.12,
 * on the owner's word; until then never offered, below).
 */
export const PRODUCTION_PARTS = ["app", "auth", "website", "nexusbuild", "leeyonge"] as const;

/**
 * What a production deploy would make each of its parts (S88): the preview's, as they run there. A standalone app's
 * part (NEXUS BUILD) only while production runs it ([production]: its groups' deployed.json): one off production
 * (CameywareServer's standalone.ts `production: false`, the owner, 2026-12-07: 「从正式站撤下」) is never offered, and
 * an app's first production deploy, with its gateway and www route, is CameywareServer's by hand.
 */
export const productionNext = (preview?: Record<string, string>, production?: Record<string, string>) =>
  preview &&
  Object.fromEntries(
    PRODUCTION_PARTS.flatMap((k) => {
      const v = valueIn(preview, k);
      if (k in JOINED && !valueIn(production, k)) return [];
      return v ? [[k, v]] : [];
    }),
  );
