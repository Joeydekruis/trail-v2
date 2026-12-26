import { formatWorkingDurationLabel } from "@t3tools/client-runtime/state/models";
import { formatRelativeTimeLabel } from "@t3tools/client-runtime/relative-time";
import { T, useGT, useMessages } from "gt-react";

import { useNowSecond } from "../../hooks/useNowSecond";
import { textDirection } from "../../textDirection";

import type { ProjectRailChatRow, ProjectRailStatusSummary } from "./projectRailStatus.logic";

function ChatMeta({ row, nowMs }: { readonly row: ProjectRailChatRow; readonly nowMs: number }) {
  const gt = useGT();
  const m = useMessages();
  if (row.kind === "needsYou") {
    return (
      <span data-trail-project-hover-meta="" data-kind="needsYou">
        {row.needsYouKind === "approval"
          ? gt({ context: "Trail project rail hover card" })`Approval`
          : gt({ context: "Trail project rail hover card" })`Input`}
      </span>
    );
  }
  if (row.kind === "working") {
    const startedMs = row.workingStartedAt === null ? null : Date.parse(row.workingStartedAt);
    const label =
      startedMs === null || Number.isNaN(startedMs)
        ? null
        : formatWorkingDurationLabel(nowMs - startedMs, m);
    return label === null ? null : (
      <span data-trail-project-hover-meta="" data-kind="working">
        {label}
      </span>
    );
  }
  if (row.finishedAt === null) return null;
  return (
    <span data-trail-project-hover-meta="" data-kind="done">
      {formatRelativeTimeLabel(row.finishedAt, m, nowMs)}
    </span>
  );
}

export function ProjectRailHoverCard({
  projectName,
  status,
  onOpenChat,
}: {
  readonly projectName: string;
  readonly status: ProjectRailStatusSummary;
  readonly onOpenChat: (row: ProjectRailChatRow) => void;
}) {
  const gt = useGT();
  const nowMs = useNowSecond();
  const stats = (
    [
      status.working > 0
        ? {
            kind: "working" as const,
            text: gt`${{ count: status.working }} working`,
          }
        : null,
      status.needsYou > 0
        ? {
            kind: "needsYou" as const,
            text: gt`${{ count: status.needsYou }} needs you`,
          }
        : null,
      status.done > 0
        ? {
            kind: "done" as const,
            text: gt`${{ count: status.done }} done`,
          }
        : null,
    ] as const
  ).filter((entry) => entry !== null);

  return (
    <div data-trail-project-hover-card="">
      <div data-trail-project-hover-title="">{projectName}</div>
      {stats.length > 0 ? (
        <div data-trail-project-hover-stats="">
          {stats.map((stat) => (
            <span data-trail-project-hover-stat="" key={stat.kind}>
              <span data-trail-project-hover-dot="" data-kind={stat.kind} />
              {stat.text}
            </span>
          ))}
        </div>
      ) : null}
      {status.chats.length === 0 ? (
        <div data-trail-project-hover-empty="">
          <T>No active chats</T>
        </div>
      ) : (
        status.chats.map((row) => (
          <button
            data-trail-project-hover-row=""
            key={`${row.environmentId}:${row.threadId}`}
            onClick={() => onOpenChat(row)}
            type="button"
          >
            <span data-trail-project-hover-dot="" data-kind={row.kind} />
            <span data-trail-project-hover-chat-title="" dir={textDirection(row.title)}>
              {row.title}
            </span>
            <ChatMeta nowMs={nowMs} row={row} />
          </button>
        ))
      )}
    </div>
  );
}

export function ProjectRailStatusBadges({
  working,
  done,
}: {
  readonly working: number;
  readonly done: number;
}) {
  if (working <= 0 && done <= 0) return null;
  return (
    <span aria-hidden data-trail-project-status-badges="">
      {working > 0 ? (
        <span data-trail-project-status-badge="" data-kind="working">
          {working}
        </span>
      ) : null}
      {done > 0 ? (
        <span data-trail-project-status-badge="" data-kind="done">
          {done}
        </span>
      ) : null}
    </span>
  );
}
