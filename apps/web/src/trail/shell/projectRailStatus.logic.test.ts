import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { EnvironmentId, ProjectId, ProviderInstanceId, ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { resolveProjectRailChatKind, summarizeProjectRailStatus } from "./projectRailStatus.logic";

const environmentId = EnvironmentId.make("environment-local");
const projectId = ProjectId.make("project-1");
const otherProjectId = ProjectId.make("project-2");
const memberProjectRefs = [{ environmentId, projectId }];

function makeThread(
  overrides: Partial<EnvironmentThreadShell> & Pick<EnvironmentThreadShell, "id">,
): EnvironmentThreadShell {
  return {
    environmentId,
    projectId,
    title: overrides.id,
    providerInstanceId: ProviderInstanceId.make("codex"),
    modelSelection: { instanceId: ProviderInstanceId.make("codex"), model: "gpt-5" },
    runtimeMode: "full-access",
    interactionMode: "default",
    branch: null,
    worktreePath: null,
    lineage: { kind: "root" },
    forkedFrom: null,
    linkOrigin: null,
    delegatedFrom: null,
    handoff: null,
    workflowRun: null,
    activeProviderThreadId: null,
    latestRun: null,
    runtime: null,
    latestUserMessageAt: null,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    hasActionableProposedPlan: false,
    pendingBackgroundTasks: [],
    providerInstanceHistory: [],
    goal: null,
    itemCount: 0,
    visibleItemCount: 0,
    createdAt: "2026-03-09T10:00:00.000Z",
    updatedAt: "2026-03-09T10:00:00.000Z",
    archivedAt: null,
    settledOverride: null,
    settledAt: null,
    unsettledAt: null,
    snoozedUntil: null,
    snoozedAt: null,
    pinnedAt: null,
    pinOrderKey: null,
    activeOrderKey: null,
    pullRequests: [],
    deletedAt: null,
    source: {} as EnvironmentThreadShell["source"],
    ...overrides,
  } as EnvironmentThreadShell;
}

const runningRuntime = {
  status: "running" as const,
  providerName: "Codex",
  providerInstanceId: ProviderInstanceId.make("codex"),
  activeRunId: "turn-1" as never,
  lastError: null,
  updatedAt: "2026-03-09T10:00:00.000Z",
};

describe("resolveProjectRailChatKind", () => {
  it("counts Working and preparing Connecting as working", () => {
    expect(
      resolveProjectRailChatKind(
        makeThread({ id: ThreadId.make("working"), runtime: runningRuntime }),
        undefined,
      ),
    ).toEqual({ kind: "working", needsYouKind: null });
    expect(
      resolveProjectRailChatKind(
        makeThread({
          id: ThreadId.make("queued"),
          runtime: { ...runningRuntime, status: "queued", activeRunId: null },
        }),
        undefined,
      ),
    ).toEqual({ kind: "working", needsYouKind: null });
  });

  it("does not count a connection Connecting pill as working", () => {
    expect(
      resolveProjectRailChatKind(
        makeThread({
          id: ThreadId.make("offline-connect"),
          connectionPhase: "connecting",
          runtime: runningRuntime,
        }),
        undefined,
      ),
    ).toBeNull();
  });

  it("counts unseen completions as done and drops them after a visit", () => {
    const thread = makeThread({
      id: ThreadId.make("done"),
      lastVisitedAt: "2026-03-09T10:04:00.000Z",
      latestRun: {
        runId: "turn-1" as never,
        status: "completed",
        assistantMessageId: null,
        requestedAt: "2026-03-09T10:00:00.000Z",
        startedAt: "2026-03-09T10:00:00.000Z",
        completedAt: "2026-03-09T10:05:00.000Z",
      },
      runtime: { ...runningRuntime, status: "completed", activeRunId: null },
    });
    expect(resolveProjectRailChatKind(thread, thread.lastVisitedAt ?? undefined)).toEqual({
      kind: "done",
      needsYouKind: null,
    });
    expect(resolveProjectRailChatKind(thread, "2026-03-09T10:06:00.000Z")).toBeNull();
  });

  it("classifies approval and input as needs you", () => {
    expect(
      resolveProjectRailChatKind(
        makeThread({
          id: ThreadId.make("approval"),
          hasPendingApprovals: true,
          runtime: runningRuntime,
        }),
        undefined,
      ),
    ).toEqual({ kind: "needsYou", needsYouKind: "approval" });
    expect(
      resolveProjectRailChatKind(
        makeThread({
          id: ThreadId.make("input"),
          hasPendingUserInput: true,
          runtime: runningRuntime,
        }),
        undefined,
      ),
    ).toEqual({ kind: "needsYou", needsYouKind: "input" });
  });
});

describe("summarizeProjectRailStatus", () => {
  it("counts per project, skips archived chats, and orders needs you then working then done", () => {
    const summary = summarizeProjectRailStatus({
      memberProjectRefs,
      lastVisitedAtByThreadKey: {},
      threads: [
        makeThread({
          id: ThreadId.make("done"),
          title: "Done chat",
          lastVisitedAt: "2026-03-09T10:04:00.000Z",
          latestRun: {
            runId: "turn-1" as never,
            status: "completed",
            assistantMessageId: null,
            requestedAt: "2026-03-09T10:00:00.000Z",
            startedAt: "2026-03-09T10:00:00.000Z",
            completedAt: "2026-03-09T10:05:00.000Z",
          },
          runtime: { ...runningRuntime, status: "completed", activeRunId: null },
        }),
        makeThread({
          id: ThreadId.make("working"),
          title: "Working chat",
          runtime: runningRuntime,
        }),
        makeThread({
          id: ThreadId.make("needs"),
          title: "Needs chat",
          hasPendingApprovals: true,
          runtime: runningRuntime,
        }),
        makeThread({
          id: ThreadId.make("archived"),
          archivedAt: "2026-03-09T11:00:00.000Z",
          runtime: runningRuntime,
        }),
        makeThread({
          id: ThreadId.make("other"),
          projectId: otherProjectId,
          runtime: runningRuntime,
        }),
      ],
    });
    expect(summary).toMatchObject({ working: 1, needsYou: 1, done: 1 });
    expect(summary.chats.map((chat) => chat.title)).toEqual([
      "Needs chat",
      "Working chat",
      "Done chat",
    ]);
  });
});
