"use client";
import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { theme } from "@/generated/theme";
import { LangProvider } from "./lang";

/**
 * The website's theme (synced, src/generated) and its colour scheme, light or dark as the reader's system is; the
 * reader's language (LangProvider).
 */
export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1 } } }));
  return (
    <MantineProvider theme={theme} defaultColorScheme="auto">
      <QueryClientProvider client={client}>
        <LangProvider>{children}</LangProvider>
      </QueryClientProvider>
    </MantineProvider>
  );
}
