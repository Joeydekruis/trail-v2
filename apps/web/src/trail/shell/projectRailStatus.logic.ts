import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import type { ScopedProjectRef } from "@t3tools/contracts";

import {
  resolveThreadLastVisitedAt,
  resolveThreadStatusPill,
  resolveWorkingStartedAt,
} from "../../components/Sidebar.logic";

export type ProjectRailChatKind = "needsYou" | "working" | "done";

export type ProjectRailNeedsYouKind = "approval" | "input";

export type ProjectRailChatRow = {
  readonly environmentId: EnvironmentThreadShell["environmentId"];
  readonly threadId: EnvironmentThreadShell["id"];
  readonly title: string;
  readonly kind: ProjectRailChatKind;
  readonly needsYouKind: ProjectRailNeedsYouKind | null;
  readonly workingStartedAt: string | null;
  readonly finishedAt: string | null;
};

export type ProjectRailStatusSummary = {
  readonly working: number;
  readonly needsYou: number;
  readonly done: number;
  readonly chats: readonly ProjectRailChatRow[];
};

const KIND_RANK: Record<ProjectRailChatKind, number> = {
  needsYou: 0,
  working: 1,
  done: 2,
};

function isPreparingRun(thread: EnvironmentThreadShell): boolean {
  const status = thread.runtime?.status;
  return status === "preparing" || status === "starting" || status === "queued";
}

export function resolveProjectRailChatKind(
  thread: EnvironmentThreadShell,
  lastVisitedAt: string | undefined,
): { kind: ProjectRailChatKind; needsYouKind: ProjectRailNeedsYouKind | null } | null {
  const pill = resolveThreadStatusPill({
    thread: { ...thread, lastVisitedAt },
  });
  if (pill === null) return null;
  if (
    pill.label === "Pending Approval" ||
    pill.label === "Needs you" ||
    pill.label === "Awaiting Input"
  ) {
    return {
      kind: "needsYou",
      needsYouKind: pill.label === "Pending Approval" ? "approval" : "input",
    };
  }
  if (pill.label === "Working" || (pill.label === "Connecting" && isPreparingRun(thread))) {
    return { kind: "working", needsYouKind: null };
  }
  if (pill.label === "Completed") {
    return { kind: "done", needsYouKind: null };
  }
  return null;
}

function threadBelongsToProjectGroup(
  thread: Pick<EnvironmentThreadShell, "environmentId" | "projectId">,
  memberProjectRefs: ReadonlyArray<ScopedProjectRef>,
): boolean {
  return memberProjectRefs.some(
    (ref) => ref.environmentId === thread.environmentId && ref.projectId === thread.projectId,
  );
}

export function summarizeProjectRailStatus(input: {
  readonly threads: ReadonlyArray<EnvironmentThreadShell>;
  readonly memberProjectRefs: ReadonlyArray<ScopedProjectRef>;
  readonly lastVisitedAtByThreadKey: Readonly<Record<string, string>>;
}): ProjectRailStatusSummary {
  const chats: ProjectRailChatRow[] = [];
  for (const thread of input.threads) {
    if (thread.archivedAt !== null) continue;
    if (!threadBelongsToProjectGroup(thread, input.memberProjectRefs)) continue;
    const lastVisitedAt = resolveThreadLastVisitedAt(
      thread.lastVisitedAt,
      input.lastVisitedAtByThreadKey[
        scopedThreadKey({ environmentId: thread.environmentId, threadId: thread.id })
      ],
    );
    const resolved = resolveProjectRailChatKind(thread, lastVisitedAt);
    if (resolved === null) continue;
    chats.push({
      environmentId: thread.environmentId,
      threadId: thread.id,
      title: thread.title,
      kind: resolved.kind,
      needsYouKind: resolved.needsYouKind,
      workingStartedAt: resolved.kind === "working" ? resolveWorkingStartedAt(thread) : null,
      finishedAt: resolved.kind === "done" ? (thread.latestRun?.completedAt ?? null) : null,
    });
  }
  chats.sort((left, right) => KIND_RANK[left.kind] - KIND_RANK[right.kind]);
  return {
    working: chats.filter((chat) => chat.kind === "working").length,
    needsYou: chats.filter((chat) => chat.kind === "needsYou").length,
    done: chats.filter((chat) => chat.kind === "done").length,
    chats,
  };
}
