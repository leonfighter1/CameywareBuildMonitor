"use client";
import { Badge, Loader } from "@mantine/core";
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCircleX,
  IconClock,
  IconPlayerStop,
} from "@tabler/icons-react";
import type { ReactNode } from "react";
import type { AreaState, Health, JobState, State } from "@/lib/types";
import { useWords } from "./lang";

/** The company's state colours (its tokens: site-tokens.css), never a colour written here; a state never colour alone. */
export type Tone = "success" | "warning" | "danger" | "info" | "muted";

export function ToneBadge({
  tone,
  icon,
  size,
  children,
}: {
  tone: Tone;
  icon?: ReactNode;
  size?: "xs" | "sm";
  children: ReactNode;
}) {
  const fg = tone === "muted" ? "var(--t-text-secondary)" : `var(--t-${tone})`;
  const bg = tone === "muted" ? "var(--t-inset)" : `var(--t-${tone}-soft)`;
  return (
    <Badge variant="light" size={size} leftSection={icon} styles={{ root: { background: bg, color: fg } }}>
      {children}
    </Badge>
  );
}

/**
 * 运行中 beside a tab's name (the owner, 2026-12-05: 「添加正在运行的标签」): something goes on in it now; its words in
 * the tab's name, so a screen reader says them too; the pulsing dot is the page's (cy-dot, still for less motion).
 */
export function RunningBadge({ testId }: { testId?: string }) {
  const w = useWords();
  return (
    <span data-testid={testId}>
      <ToneBadge
        tone="info"
        size="xs"
        icon={<span className="cy-dot" aria-hidden style={{ width: 6, height: 6 }} />}
      >
        {w.common.running}
      </ToneBadge>
    </span>
  );
}

const HEALTH_TONE: Record<Health, Tone> = {
  online: "success",
  starting: "info",
  restarting: "warning",
  unhealthy: "danger",
  stopped: "danger",
};

export function HealthBadge({ health }: { health: Health }) {
  const w = useWords();
  const icon =
    health === "online" ? (
      <IconCircleCheck size={14} />
    ) : health === "starting" || health === "restarting" ? (
      <IconClock size={14} />
    ) : health === "stopped" ? (
      <IconPlayerStop size={14} />
    ) : (
      <IconAlertTriangle size={14} />
    );
  return (
    <ToneBadge tone={HEALTH_TONE[health]} icon={icon}>
      {w.health[health]}
    </ToneBadge>
  );
}

export function StateBadge({ state }: { state: State }) {
  const w = useWords();
  return (
    <ToneBadge
      tone={state === "done" ? "success" : state === "failed" ? "danger" : "info"}
      icon={<StateIcon state={state} />}
    >
      {w.state[state]}
    </ToneBadge>
  );
}

/** A deploy asked for from the page (S83): waiting for the runner, going on, or how it ended. */
export function JobBadge({ state }: { state: JobState }) {
  const w = useWords();
  if (state === "queued")
    return (
      <ToneBadge tone="info" icon={<IconClock size={14} />}>
        {w.job.queued}
      </ToneBadge>
    );
  if (state === "cancelled")
    return (
      <ToneBadge tone="muted" icon={<IconPlayerStop size={14} />}>
        {w.job.cancelled}
      </ToneBadge>
    );
  return <StateBadge state={state} />;
}

/** A check's or an area's state (S93): its words, its tone and its mark (a check's states are an area's too). */
export function CheckBadge({ state }: { state: AreaState }) {
  const w = useWords();
  const tone: Tone =
    state === "passed"
      ? "success"
      : state === "failed"
        ? "danger"
        : state === "running"
          ? "info"
          : state === "stopped"
            ? "warning"
            : "muted";
  const icon =
    state === "passed" ? (
      <IconCircleCheck size={14} />
    ) : state === "failed" ? (
      <IconCircleX size={14} />
    ) : state === "running" ? (
      <Loader size={12} color="var(--t-info)" />
    ) : state === "stopped" ? (
      <IconPlayerStop size={14} />
    ) : (
      <IconClock size={14} />
    );
  return (
    <ToneBadge tone={tone} icon={icon}>
      {w.area[state]}
    </ToneBadge>
  );
}

export function StateIcon({ state, size = 14 }: { state: State; size?: number }) {
  if (state === "running") return <Loader size={size - 2} color="var(--t-info)" />;
  if (state === "done") return <IconCircleCheck size={size} color="var(--t-success)" />;
  return <IconCircleX size={size} color="var(--t-danger)" />;
}
