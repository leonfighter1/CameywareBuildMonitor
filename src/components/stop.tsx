"use client";
import { Alert, Button, Group, Modal, Stack, Text } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconPlayerStop } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, ops } from "@/lib/api";

/** The runner on the deploying computer is from before the checks (S93: the monitor refuses them, runner_old). */
export const RUNNER_OLD =
  "部署电脑上的 runner 还是旧版，请运行 npm run runner:install（在部署电脑的 C:\\CameywareCorpApps\\server 里），装好以后才能从页面运行检查。";

/** A refused ask, in words. */
export function problem(e: unknown): string {
  if (!(e instanceof ApiError)) return "现在连不上部署监控，请稍后再试。";
  if (e.status === 403) return "只有超级管理员可以从页面部署或运行检查。";
  if (e.code === "busy") return "已经有一个部署或检查在进行：一次只能一个。";
  if (e.code === "runner_old") return RUNNER_OLD;
  if (e.code === "areas") return "勾选的区不对：请刷新页面后重新勾选。";
  if (e.code === "offline") return "部署电脑不在线，这次没有发起。";
  if (e.code === "production_off") return "正式站从页面部署还没有打开（部署监控的 OPS_PRODUCTION_DEPLOYS）。";
  if (e.code === "confirm") return "请输入「正式站」确认。";
  if (e.code === "not_stoppable") return "已经结束，或者部署电脑上没有可以停止的进程。";
  if (e.code === "runner_online") return "部署电脑已经在线，不用唤醒。";
  return e.message;
}

/** What 停止's dialog says: a deploy's (S83, S86), or a check's (S93). */
export interface StopWords {
  title: string;
  body: string;
  /** The button that keeps it going, and the one that stops it. */
  keep: string;
  stop: string;
}

export const DEPLOY_STOP: StopWords = {
  title: "停止这次部署？",
  body: "部署电脑会马上结束这次部署的构建和上传。已经在服务器上开始的那一步（比如启动一组服务）可能会做完；这次部署记为已停止，之后可以重新部署。",
  keep: "继续部署",
  stop: "停止部署",
};

/**
 * 停止, asked first ([words]: its dialog's, a deploy's unless given): a deploy asked for from the page (its job, S83: [path] its cancel), or one run in a terminal (S86;
 * the owner, 2026-11-28: 「我看到你在部署的时候监控部署的网站没有显示停止」: [path] its deploy's stop, which the runner on
 * its computer carries out). [asked]: 停止 was asked already. [onDone]: once the monitor took it.
 */
export function StopButton({
  path,
  asked = false,
  testId,
  onDone,
  words = DEPLOY_STOP,
}: {
  path: string;
  asked?: boolean;
  testId: string;
  onDone?: () => void;
  words?: StopWords;
}) {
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
        {asked ? "正在停止…" : "停止"}
      </Button>
      <Modal opened={open} onClose={dialog.close} title={words.title}>
        <Stack gap="md">
          <Text size="sm">{words.body}</Text>
          {stop.error && <Alert color="red">{problem(stop.error)}</Alert>}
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
