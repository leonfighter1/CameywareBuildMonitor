/**
 * The page's words, one home in two languages (the owner, 2026-12-05: 「给部署监控的网站增加英文内容。这样可以做lang
 * toggle.」): 简体中文 (zh.ts) and English (en.ts), the same keys; what a language picks them by (the reader's, lang.ts;
 * components read them with useWords). What reads a name from a table (a group, a service, a part, a step) lives here
 * once for both, and so does what says the same in both (sizes, a clock, a version). A group, service or part it
 * doesn't know yet shows by its own name.
 */
import type { Step } from "../types";
import { en } from "./en";
import { type Dict, zh } from "./zh";

export type Lang = "zh" | "en";
export const LANGS: readonly Lang[] = ["zh", "en"];

/**
 * The preview's parts' keys (S84: CameywareServer scripts/parts.ts, deployed.json's keys), in the order a deploy takes
 * them; last, the standalone apps' (2026-12-06: NEXUS BUILD; 2026-12-22: LeeYonge Atelier), each deployed by its own
 * script after the rest.
 */
export const PART_KEYS = [
  "app",
  "auth",
  "website",
  "cmsapi",
  "cms",
  "site",
  "monitor",
  "page",
  "agent",
  "nexusbuild",
  "leeyonge",
] as const;

/** A part's value as read: a version as it is, a commit by its first 8 (a standalone app's two images' tags, each). */
export const partValue = (v: string) =>
  v
    .split(".")
    .map((x) => (/^[0-9a-f]{12,}$/.test(x) ? x.slice(0, 8) : x))
    .join(".");

export function bytes(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} GB`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} MB`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)} KB`;
  return `${n} B`;
}

/** A span as a clock: 04:36, 1:02:09 (the ring's middle). */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  return h
    ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
    : `${two(Math.floor(s / 60))}:${two(s % 60)}`;
}

/** [key]'s name in [table], or the key itself when the table doesn't know it. */
const named = (table: object, key: string) => (table as Record<string, string | undefined>)[key] ?? key;

/** A language's words: its dictionary, and the names read from its tables. */
function words(d: Dict) {
  const groupName = (g: string) => named(d.groups, g);
  /** A service by what it is: its group's kind (app or web) tells 网页版 from 官网. */
  const serviceName = (group: string, service: string) =>
    named(group.startsWith("cameyware-web") ? d.webServices : d.appServices, service);
  const partName = (k: string) => named(d.parts, k);
  return {
    ...d,
    groupName,
    serviceName,
    partName,
    projectName: (p: string) => named(d.projects, p),
    /** A service a site can close (关闭服务, S2) by its switch's name. */
    switchName: (k: string) => named(d.switches.names, k),
    cmsAction: (a: string) => named(d.cms.actions, a),
    /** A deploy's category under its ring (S86): 健康检查, 准备, the app's short name, else its part's. */
    categoryName: (c: string) => (c in d.categories ? named(d.categories, c) : partName(c)),
    /** What a step does, in a few words (a local step: its own, as the deploy said it, in this language). */
    stepTitle(s: Step): string {
      switch (s.kind) {
        case "upload":
          return d.step.upload(s.file ?? "");
        case "load":
          return d.step.load(s.file ?? "");
        case "start":
          return d.step.start(groupName(s.group));
        case "restart":
          return d.step.restart(serviceName(s.group, s.service ?? ""));
        case "exec":
          return (
            (d.step.scripts as Record<string, string | undefined>)[s.script ?? ""] ??
            d.step.run(s.script ?? "")
          );
        case "container":
          return d.step.container(serviceName(s.group, s.service ?? ""));
        case "local":
          return d.step.local(s);
      }
    },
  };
}

export type Words = ReturnType<typeof words>;

export const WORDS: Record<Lang, Words> = { zh: words(zh), en: words(en) };
