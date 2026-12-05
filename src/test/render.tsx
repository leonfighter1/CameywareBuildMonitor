// The component tests' renderer (S93): a component with the page's providers, its queries' answers given first (no
// network), rendered to markup in Node as the static export's first paint is; what it says read back as text.
import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { theme } from "@/generated/theme";
import type { Lang } from "@/lib/words";
import { LangContext } from "../components/lang";

/** [ui]'s markup in [lang] (中文 unless asked), with each [answers]' query key answered by its value. */
export function render(ui: ReactNode, answers: [unknown[], unknown][] = [], lang: Lang = "zh"): string {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  for (const [key, value] of answers) client.setQueryData(key, value);
  return renderToString(
    <MantineProvider theme={theme}>
      <QueryClientProvider client={client}>
        <LangContext.Provider value={lang}>{ui}</LangContext.Provider>
      </QueryClientProvider>
    </MantineProvider>,
  );
}

/** The words a reader sees in [html]: React's text joins and Mantine's styles out, tags out, entities read, spaces joined. */
export const textOf = (html: string) =>
  html
    .replace(/<!-- -->/g, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

/** Whether the element with [testId] in [html] is disabled. */
export const disabled = (html: string, testId: string) =>
  (html.match(/<[^>]+>/g) ?? []).some(
    (tag) => tag.includes(`data-testid="${testId}"`) && tag.includes(' disabled=""'),
  );
