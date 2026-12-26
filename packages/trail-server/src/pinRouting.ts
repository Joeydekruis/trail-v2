import {
  isProjectTerminalSessionId,
  projectIdFromTerminalSessionId,
  ProjectId,
  type DiscoveredLocalServer,
  type ThreadId,
} from "@t3tools/contracts";
import type { TrailPinSuggestedTarget } from "@t3tools/trail-contracts";

import { isLoopbackPageUrl } from "./pinStatus.ts";
import { parsePreviewPort, projectIdsForPreviewPort } from "./portRouting.ts";

export interface PinRoutingProject {
  readonly id: ProjectId;
  readonly scripts: ReadonlyArray<{ readonly previewUrl?: string | undefined }>;
}

export function threadIdForPreviewPort(
  servers: ReadonlyArray<DiscoveredLocalServer>,
  port: number,
): ThreadId | null {
  for (const server of servers) {
    if (server.port !== port) continue;
    const threadId = server.terminal?.threadId ?? server.agent?.threadId ?? null;
    if (threadId !== null && threadId !== undefined && !isProjectTerminalSessionId(threadId)) {
      return threadId;
    }
  }
  return null;
}

function projectIdForPreviewPort(
  servers: ReadonlyArray<DiscoveredLocalServer>,
  port: number,
): ProjectId | null {
  for (const server of servers) {
    if (server.port !== port) continue;
    const sessionId = server.terminal?.threadId;
    if (sessionId === undefined) continue;
    const projectId = projectIdFromTerminalSessionId(sessionId);
    if (projectId !== null) return ProjectId.make(projectId);
  }
  return null;
}

/** First match wins, as in the Trail Pins briefing. A composer pick is applied by the caller. */
export function suggestPinTarget(input: {
  readonly pageUrl: string;
  readonly servers: ReadonlyArray<DiscoveredLocalServer>;
  readonly projects: ReadonlyArray<PinRoutingProject>;
  readonly rememberedProjectId: ProjectId | null;
  readonly threadProjectId: (threadId: ThreadId) => ProjectId | null;
}): TrailPinSuggestedTarget {
  const loopback = isLoopbackPageUrl(input.pageUrl);
  const port = parsePreviewPort(input.pageUrl);

  if (port !== null) {
    const threadId = threadIdForPreviewPort(input.servers, port);
    if (threadId !== null) {
      const projectId = input.threadProjectId(threadId);
      if (projectId !== null) {
        return { kind: "thread", threadId, projectId };
      }
    }
    const projectTerminalId = projectIdForPreviewPort(input.servers, port);
    if (projectTerminalId !== null) {
      return { kind: "new", projectId: projectTerminalId, workspace: "root" };
    }

    const projectIds = projectIdsForPreviewPort(
      input.projects.map((project) => ({
        id: project.id,
        scripts: project.scripts.map((script, index) => ({
          id: `script-${index}`,
          name: "script",
          command: "true",
          icon: "play" as const,
          runOnWorktreeCreate: false,
          ...(script.previewUrl === undefined ? {} : { previewUrl: script.previewUrl }),
        })),
      })),
      port,
    );
    const projectId = [...projectIds][0];
    if (projectId !== undefined) {
      return { kind: "new", projectId, workspace: "root" };
    }
  }

  if (!loopback) {
    return { kind: "issue", projectId: input.rememberedProjectId };
  }

  if (input.rememberedProjectId !== null) {
    return { kind: "new", projectId: input.rememberedProjectId, workspace: "root" };
  }

  return { kind: "ask" };
}
