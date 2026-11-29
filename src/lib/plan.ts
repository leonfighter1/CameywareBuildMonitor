import { PART_NAMES } from "./words";

/** A part in the plan (S84): what runs, what a deploy would make it, whether that moves. */
export interface PlanRow {
  key: string;
  running?: string;
  next: string;
  changed: boolean;
}

/**
 * Each part's row: what runs ([deployed]: its groups' deployed.json) against what a deploy would make it ([next]), in
 * PART_NAMES' order, the parts [next] has alone.
 */
export function planOf(deployed?: Record<string, string>, next?: Record<string, string>): PlanRow[] {
  if (!next) return [];
  return PART_NAMES.filter(([k]) => next[k]).map(([k]) => ({
    key: k,
    running: deployed?.[k],
    next: next[k]!,
    changed: deployed?.[k] !== next[k],
  }));
}

/** Production's parts (CameywareServer's scripts/deploy.ts): it takes the preview's images and builds nothing. */
export const PRODUCTION_PARTS = ["app", "auth", "website"] as const;

/** What a production deploy would make each of its parts (S88): the preview's, as they run there. */
export const productionNext = (preview?: Record<string, string>) =>
  preview && Object.fromEntries(PRODUCTION_PARTS.filter((k) => preview[k]).map((k) => [k, preview[k]!]));
