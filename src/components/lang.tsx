"use client";
import { SegmentedControl } from "@mantine/core";
import { createContext, type ReactNode, useContext, useEffect, useSyncExternalStore } from "react";
import { lang } from "@/lib/lang";
import { type Lang, LANGS, WORDS } from "@/lib/words";

/** The page's language; 中文 where no provider says (the component tests render in it unless they ask). */
export const LangContext = createContext<Lang>("zh");

export const useLang = () => useContext(LangContext);

/** The page's words in its language (src/lib/words). */
export const useWords = () => WORDS[useContext(LangContext)];

/**
 * The reader's language for the page under it (lib/lang.ts; 中文 for the static export's first paint, then the
 * reader's), with <html lang> and the tab's title to match (a <title> React puts in the head: the layout's metadata
 * has none, which would win over one set by hand).
 */
export function LangProvider({ children }: { children: ReactNode }) {
  const l = useSyncExternalStore(lang.subscribe, lang.get, () => "zh" as Lang);
  useEffect(() => {
    document.documentElement.lang = WORDS[l].htmlLang;
  }, [l]);
  return (
    <LangContext.Provider value={l}>
      <title>{`${WORDS[l].title} · Cameyware`}</title>
      {children}
    </LangContext.Provider>
  );
}

/** 中文 / English, in the header and on the sign-in: a radio group (arrow keys move it), remembered in this browser. */
export function LangToggle() {
  const l = useLang();
  return (
    <SegmentedControl
      size="xs"
      value={l}
      onChange={(v) => lang.set(v as Lang)}
      data={LANGS.map((x) => ({ value: x, label: <span lang={WORDS[x].htmlLang}>{WORDS[x].name}</span> }))}
      role="radiogroup"
      aria-label={WORDS[l].toggle}
      data-testid="lang"
    />
  );
}
