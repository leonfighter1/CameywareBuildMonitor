"use client";
import { Alert, Button, Group, Modal, Stack, Text } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconPlayerStop } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, ops } from "@/lib/api";
import { type Words, WORDS } from "@/lib/words";
import { useWords } from "./lang";

/**
 * A refused ask, in [w]'s words (中文 unless given; runner_old: the runner on the deploying computer is from before the
 * checks, S93).
 */
export function problem(e: unknown, w: Words = WORDS.zh): string {
  const p = w.problem;
  if (!(e instanceof ApiError)) return p.unreachable;
  if (e.status === 403) return p.forbidden;
  if (e.code === "busy") return p.busy;
  if (e.code === "runner_old") return p.runnerOld;
  if (e.code === "areas") return p.areas;
  if (e.code === "offline") return p.offline;
  if (e.code === "production_off") return p.productionOff;
  if (e.code === "confirm") return p.confirm;
  if (e.code === "not_stoppable") return p.notStoppable;
  if (e.code === "runner_online") return p.runnerOnline;
  if (e.code === "docker_off") return p.dockerOff;
  return e.message;
}

/**
 * 停止, asked first ([kind]: its dialog's words, a deploy's or a check's): a deploy asked for from the page (its job, S83: [path] its cancel), or one run in a terminal (S86;
 * the owner, 2026-11-28: 「我看到你在部署的时候监控部署的网站没有显示停止」: [path] its deploy's stop, which the runner on
 * its computer carries out). [asked]: 停止 was asked already. [onDone]: once the monitor took it.
 */
export function StopButton({
  path,
  asked = false,
  testId,
  onDone,
  kind = "deploy",
}: {
  path: string;
  asked?: boolean;
  testId: string;
  onDone?: () => void;
  kind?: "deploy" | "check";
}) {
  const w = useWords();
  const words = w.stop[kind];
  const qc = useQueryClient();
  const [open, dialog] = useDisclosure(false);
  const stop = useMutation({
    mutationFn: () => ops<unknown>(path, {}),
    onSuccess: () => {
      dialog.close();
      onDone?.();
      void qc.invalidateQueries({ queryKey: ["overview"] });
    },
  });
  return (
    <>
      <Button
        size="xs"
        color="red"
        variant="light"
        leftSection={<IconPlayerStop size={14} />}
        onClick={() => {
          stop.reset();
          dialog.open();
        }}
        disabled={asked}
        data-testid={testId}
      >
        {asked ? w.stop.asked : w.stop.button}
      </Button>
      <Modal opened={open} onClose={dialog.close} title={words.title}>
        <Stack gap="md">
          <Text size="sm">{words.body}</Text>
          {stop.error && <Alert color="red">{problem(stop.error, w)}</Alert>}
          <Group justify="flex-end">
            <Button variant="default" onClick={dialog.close}>
              {words.keep}
            </Button>
            <Button
              color="red"
              variant="light"
              leftSection={<IconPlayerStop size={16} />}
              loading={stop.isPending}
              onClick={() => stop.mutate()}
              data-testid={`${testId}-confirm`}
            >
              {words.stop}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
