/**
 * The page's language (2026-12-05: the 中文 / English toggle): the one the reader picked, kept in this browser; else the
 * browser's own (zh… → 中文, anything else → English). Every change told to the page, as the session's (api.ts).
 */
import type { Lang } from "./words";

const KEY = "cameyware-build-monitor.lang";
const listeners = new Set<() => void>();
/** Picked while storage is off: kept for this page's life. */
let picked: Lang | undefined;

/** The language for a [saved] choice and the browser's [languages] (its first is the reader's). */
export function pickLang(saved: string | null | undefined, languages: readonly string[]): Lang {
  if (saved === "zh" || saved === "en") return saved;
  return languages[0]?.toLowerCase().startsWith("zh") ? "zh" : "en";
}

function saved(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function browser(): readonly string[] {
  if (typeof navigator === "undefined") return [];
  return navigator.languages?.length ? navigator.languages : [navigator.language];
}

export const lang = {
  get: (): Lang => pickLang(saved() ?? picked, browser()),
  set(l: Lang) {
    picked = l;
    try {
      localStorage.setItem(KEY, l);
    } catch {
      // storage off: this page's life alone
    }
    for (const f of listeners) f();
  },
  subscribe(f: () => void) {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
};
