"use client";
import { Checkbox, Group, SimpleGrid, Stack } from "@mantine/core";
import type { ReactNode } from "react";

/**
 * Boxes to tick in a grid, two columns from a tablet's width up, under a 全选 box that ticks or clears them all and says
 * how many are ticked (S84's plan of parts; S93's areas, a grid per repository). [chosen]: the keys ticked (others' too);
 * [onChoose] (the superadmin's; none: read only) gets this grid's keys ticked now; [extra] sits beside 全选.
 */
export function TickGrid<T>({
  items,
  keyOf,
  label,
  chosen,
  onChoose,
  all = "全选",
  extra,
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
  testId: string;
  allTestId: string;
  itemTestId: (key: string) => string;
}) {
  const keys = items.map(keyOf);
  const ticked = keys.filter((k) => chosen.has(k));
  const every = keys.length > 0 && ticked.length === keys.length;
  return (
    <Stack gap="sm" data-testid={testId}>
      <Group justify="space-between" wrap="wrap" gap="xs">
        <Checkbox
          label={`${all}（已选 ${ticked.length}/${keys.length}）`}
          checked={every}
          indeterminate={ticked.length > 0 && !every}
          disabled={!onChoose}
          onChange={() => onChoose?.(every ? [] : keys)}
          data-testid={allTestId}
        />
        {extra}
      </Group>
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md" verticalSpacing="sm">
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
            />
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
