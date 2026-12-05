"use client";
import { Checkbox, Group, SimpleGrid, Stack } from "@mantine/core";
import type { ReactNode } from "react";

/**
 * 全选 with its count (已选 n/m): ticks or clears all of [keys], half ticked when some are; [onChoose] (none: read only)
 * gets the keys ticked now. TickGrid's, and a header's (S93's repository sections, 2026-12-05).
 */
export function AllBox({
  keys,
  chosen,
  onChoose,
  all = "全选",
  testId,
}: {
  keys: readonly string[];
  chosen: ReadonlySet<string>;
  onChoose?: ((keys: string[]) => void) | undefined;
  all?: string;
  testId: string;
}) {
  const ticked = keys.filter((k) => chosen.has(k));
  const every = keys.length > 0 && ticked.length === keys.length;
  return (
    <Checkbox
      label={`${all}（已选 ${ticked.length}/${keys.length}）`}
      checked={every}
      indeterminate={ticked.length > 0 && !every}
      disabled={!onChoose}
      onChange={() => onChoose?.(every ? [] : [...keys])}
      data-testid={testId}
    />
  );
}

/**
 * Boxes to tick in a grid, two columns from a tablet's width up, under a 全选 box that ticks or clears them all and says
 * how many are ticked (S84's plan of parts; S93's areas, a grid per repository). [chosen]: the keys ticked (others' too);
 * [onChoose] (the superadmin's; none: read only) gets this grid's keys ticked now; [extra] sits beside 全选. [head]
 * false: no 全选 row (it sits in a header, AllBox); [boxed]: each box a light card, its label the card's width, the
 * ticked ones edged in the accent (S93's areas, the owner, 2026-12-05: 「更加有序间隔明了，布局清爽」).
 */
export function TickGrid<T>({
  items,
  keyOf,
  label,
  chosen,
  onChoose,
  all = "全选",
  extra,
  head = true,
  boxed = false,
  testId,
  allTestId,
  itemTestId,
}: {
  items: readonly T[];
  keyOf: (item: T) => string;
  label: (item: T) => ReactNode;
  chosen: ReadonlySet<string>;
  onChoose?: (keys: string[]) => void;
  /** 全选's words, before its count. */
  all?: string;
  extra?: ReactNode;
  head?: boolean;
  boxed?: boolean;
  testId: string;
  allTestId: string;
  itemTestId: (key: string) => string;
}) {
  const keys = items.map(keyOf);
  const ticked = keys.filter((k) => chosen.has(k));
  return (
    <Stack gap="sm" data-testid={testId}>
      {head && (
        <Group justify="space-between" wrap="wrap" gap="xs">
          <AllBox keys={keys} chosen={chosen} onChoose={onChoose} all={all} testId={allTestId} />
          {extra}
        </Group>
      )}
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md" verticalSpacing={boxed ? "md" : "sm"}>
        {items.map((item) => {
          const k = keyOf(item);
          return (
            <Checkbox
              key={k}
              checked={chosen.has(k)}
              disabled={!onChoose}
              onChange={(e) =>
                onChoose?.(e.currentTarget.checked ? [...ticked, k] : ticked.filter((x) => x !== k))
              }
              label={label(item)}
              data-testid={itemTestId(k)}
              {...(boxed && {
                styles: {
                  root: {
                    padding: "var(--mantine-spacing-sm) var(--mantine-spacing-md)",
                    border: `1px solid ${chosen.has(k) ? "var(--t-accent)" : "var(--t-border)"}`,
                    borderRadius: "var(--mantine-radius-md)",
                    background: chosen.has(k) ? "var(--t-accent-soft)" : "var(--t-raised)",
                  },
                  body: { alignItems: "flex-start" },
                  labelWrapper: { flex: 1, minWidth: 0 },
                  label: { display: "block" },
                },
              })}
            />
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
