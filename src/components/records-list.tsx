"use client";
import { Card, Chip, Group, Pagination, Select, Stack, Text, TextInput } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { IconSearch } from "@tabler/icons-react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ops } from "@/lib/api";
import { countAll, PER_PAGES, pagesOf, recordsParams } from "@/lib/records";
import type { Page } from "@/lib/types";
import { useWords } from "./lang";

/**
 * A list of records (部署记录, 从页面发起的部署, 检查记录; one home since S93): in pages, by state with each one's count
 * (全部 first), searched as one types (300 ms) and at once on Enter; [perPages]: the page's size picked too (10, 20 or
 * 50). A log: none is deleted here (the backend keeps them, the owner: 「记录不用删除」). [name] keys its query and its
 * test ids; [path] and [fixed] are what it asks (/ops/v1[path]?[fixed]&page=…); [children] draws a page's items, given
 * the state picked; [refetch] how often it is read again, by the page last read.
 */
export function RecordsList<S extends string, T>({
  name,
  path,
  fixed = {},
  states,
  words,
  placeholder,
  none,
  nothing,
  refetch,
  perPages = false,
  children,
}: {
  name: string;
  path: string;
  fixed?: Record<string, string>;
  states: readonly S[];
  words: Record<S, string>;
  placeholder: string;
  /** Said when there are none at all, and when none match. */
  none: string;
  nothing: string;
  refetch: (d: Page<S, T> | undefined) => number;
  perPages?: boolean;
  children: (items: T[], state: S | "") => ReactNode;
}) {
  const w = useWords();
  const [state, setState] = useState<S | "">("");
  const [typed, setTyped] = useState("");
  const [debounced] = useDebouncedValue(typed.trim(), 300);
  const [enter, setEnter] = useState<string>();
  const q = enter ?? debounced;
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(PER_PAGES[0]);
  const records = useQuery({
    queryKey: [name, fixed, state, q, page, perPage],
    queryFn: () => ops<Page<S, T>>(`${path}?${recordsParams(fixed, { page, perPage, state, q })}`),
    placeholderData: keepPreviousData,
    refetchInterval: (x) => refetch(x.state.data),
  });
  const d = records.data;
  return (
    <Stack gap="md">
      <Card py="sm">
        <Group gap="sm" wrap="wrap">
          <TextInput
            aria-label={w.records.search}
            style={{ flex: 1, minWidth: 220 }}
            placeholder={placeholder}
            leftSection={<IconSearch size={16} />}
            value={typed}
            onChange={(e) => {
              setTyped(e.currentTarget.value);
              setEnter(undefined);
              setPage(1);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") setEnter(typed.trim());
            }}
            data-testid={`${name}-search`}
          />
          <Chip.Group
            multiple={false}
            value={state as string}
            onChange={(v) => {
              setState(v as S | "");
              setPage(1);
            }}
          >
            <Group gap="xs" data-testid={`${name}-states`}>
              <Chip value="">
                {w.records.all} {d ? countAll(d.counts, states) : ""}
              </Chip>
              {states.map((s) => (
                <Chip key={s} value={s}>
                  {words[s]} {d?.counts[s] ?? ""}
                </Chip>
              ))}
            </Group>
          </Chip.Group>
          {perPages && (
            <Select
              aria-label={w.records.perPageLabel}
              w={130}
              allowDeselect={false}
              value={String(perPage)}
              data={PER_PAGES.map((n) => ({ value: String(n), label: w.records.perPage(n) }))}
              onChange={(v) => {
                setPerPage(Number(v) || PER_PAGES[0]);
                setPage(1);
              }}
              data-testid={`${name}-per-page`}
            />
          )}
        </Group>
      </Card>
      {d && d.items.length === 0 ? (
        <Card>
          <Text c="var(--t-text-secondary)" ta="center" py="md" data-testid={`${name}-empty`}>
            {d.all === 0 ? none : nothing}
          </Text>
        </Card>
      ) : (
        d && children(d.items, state)
      )}
      {d && pagesOf(d) > 1 && (
        <Group justify="flex-end">
          <Pagination total={pagesOf(d)} value={d.page} onChange={setPage} size="sm" />
        </Group>
      )}
    </Stack>
  );
}
