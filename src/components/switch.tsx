"use client";
import { Alert, Button, Checkbox, Group, Modal, Stack, Text, TextInput } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconLock, IconLockOpen, IconPlugConnectedX } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ops } from "@/lib/api";
import type { Deploying, Env, Job } from "@/lib/types";
import { ToneBadge } from "./bits";
import { useWords } from "./lang";
import { problem } from "./stop";

/**
 * 关闭服务 (CameywareServer S2, the owner, 2026-12-07: 「在正式站我们可以部署，但是不提前开放（暂时关闭）」): beside the 部署
 * button, a dialog of the services the runner says a site can close, each 开放中 or 已关闭 with its own button. A switch
 * is a job the runner runs (npm run service); production's asks 正式站 typed, closing 账号服务 or 官网后端 a second
 * confirmation (the owner: 「关键服务二次确认」). [closed]: the site's closed services, as the agent reads them;
 * [reason]: why nothing can be asked now (the 部署 button's own).
 */
export function ServiceSwitch({
  env,
  d,
  closed,
  reason,
  onAsked,
}: {
  env: Env;
  d: Deploying;
  closed: string[];
  reason?: string | undefined;
  onAsked: (job: Job) => void;
}) {
  const w = useWords();
  const s = w.switches;
  const qc = useQueryClient();
  const [opened, dialog] = useDisclosure(false);
  const [pending, setPending] = useState<{ service: string; closed: boolean }>();
  const [typed, setTyped] = useState("");
  const [sure, setSure] = useState(false);
  const services = d.runner?.services;
  const critical = !!pending?.closed && !!services?.critical.includes(pending.service);
  const reset = () => {
    setPending(undefined);
    setTyped("");
    setSure(false);
  };
  const ask = useMutation({
    mutationFn: () =>
      ops<Job>("/jobs", {
        kind: "switch",
        env,
        service: pending!.service,
        closed: pending!.closed,
        ...(env === "production" && { confirm: typed.trim() }),
        ...(critical && { sure }),
      }),
    onSuccess: (job) => {
      onAsked(job);
      reset();
      dialog.close();
      void qc.invalidateQueries({ queryKey: ["overview"] });
      void qc.invalidateQueries({ queryKey: ["jobs"] });
    },
  });
  const ready = !!pending && (env !== "production" || typed.trim() === "正式站") && (!critical || sure);
  return (
    <>
      <Button
        variant="default"
        leftSection={<IconPlugConnectedX size={16} />}
        disabled={!!reason}
        onClick={() => {
          ask.reset();
          reset();
          dialog.open();
        }}
        data-testid="switch-ask"
      >
        {s.button}
      </Button>
      <Modal opened={opened} onClose={dialog.close} title={s.title(env)} size="lg">
        <Stack gap="md">
          <Text size="sm" c="var(--t-text-secondary)">
            {s.intro}
          </Text>
          {!services && <Alert color="yellow">{s.runnerOld}</Alert>}
          <Stack gap="xs" data-testid="switch-list">
            {(services?.all ?? []).map((k) => {
              const isClosed = closed.includes(k);
              const picked = pending?.service === k;
              return (
                <Group
                  key={k}
                  justify="space-between"
                  wrap="wrap"
                  gap="xs"
                  px="md"
                  py="xs"
                  data-testid={`switch-${k}`}
                  style={{
                    border: `1px solid ${picked ? "var(--t-accent)" : "var(--t-border)"}`,
                    borderRadius: "var(--mantine-radius-md)",
                    background: picked ? "var(--t-accent-soft)" : undefined,
                  }}
                >
                  <Group gap="xs" wrap="nowrap">
                    <Text size="sm" fw={600}>
                      {w.switchName(k)}
                    </Text>
                    {isClosed ? (
                      <ToneBadge tone="warning">{s.closed}</ToneBadge>
                    ) : (
                      <ToneBadge tone="success">{s.open}</ToneBadge>
                    )}
                  </Group>
                  <Button
                    size="xs"
                    variant={picked ? "filled" : "light"}
                    color={isClosed ? undefined : "var(--t-warning)"}
                    leftSection={isClosed ? <IconLockOpen size={14} /> : <IconLock size={14} />}
                    onClick={() => {
                      setPending({ service: k, closed: !isClosed });
                      setSure(false);
                    }}
                    data-testid={`switch-${k}-${isClosed ? "open" : "close"}`}
                  >
                    {isClosed ? s.reopen : s.close}
                  </Button>
                </Group>
              );
            })}
          </Stack>
          {pending && (
            <Stack gap="sm" data-testid="switch-confirm">
              <Text size="sm" fw={600}>
                {s.confirm(pending.closed, w.switchName(pending.service), env)}
              </Text>
              {critical && (
                <>
                  <Alert color="red">{s.critical(w.switchName(pending.service))}</Alert>
                  <Checkbox
                    label={s.sure}
                    checked={sure}
                    onChange={(e) => setSure(e.currentTarget.checked)}
                    data-testid="switch-sure"
                  />
                </>
              )}
              {env === "production" && (
                <TextInput
                  label={w.deploy.typeLabel}
                  value={typed}
                  onChange={(e) => setTyped(e.currentTarget.value)}
                  data-testid="switch-typed"
                />
              )}
            </Stack>
          )}
          {ask.error && <Alert color="red">{problem(ask.error, w)}</Alert>}
          <Group justify="flex-end">
            <Button variant="default" onClick={dialog.close}>
              {w.common.cancel}
            </Button>
            <Button
              color={pending?.closed ? "var(--t-warning)" : undefined}
              loading={ask.isPending}
              disabled={!ready}
              onClick={() => ask.mutate()}
              data-testid="switch-go"
            >
              {pending ? s.what(pending.closed, w.switchName(pending.service)) : s.go}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

/** The site's closed services in a line under the 部署 title (none: nothing). */
export function ClosedNow({ closed }: { closed: string[] }) {
  const w = useWords();
  if (!closed.length) return null;
  return (
    <ToneBadge tone="warning">
      <span data-testid="closed-now">{w.switches.closedNow(w.list(closed.map(w.switchName)))}</span>
    </ToneBadge>
  );
}
