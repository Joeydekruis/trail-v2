export type TrailIdeWorkspace = {
  readonly environmentId: string;
  readonly projectId: string;
  readonly projectName: string;
  readonly cwd: string;
  readonly worktreePath: string | null;
  readonly branch: string | null;
};

export type TrailIdeChatFolder = {
  readonly environmentId: string;
  readonly projectId: string;
  readonly worktreePath: string | null | undefined;
  readonly branch: string | null | undefined;
};

/**
 * First match wins: the open chat or draft worktree, then the last chat in the
 * selected project, then the project root.
 */
export function resolveTrailIdeWorkspace(input: {
  readonly selectedProject: {
    readonly environmentId: string;
    readonly projectId: string;
    readonly projectName: string;
    readonly workspaceRoot: string;
  } | null;
  readonly openChat: TrailIdeChatFolder | null;
  readonly lastChatInProject: TrailIdeChatFolder | null;
}): TrailIdeWorkspace | null {
  const project = input.selectedProject;
  if (project === null) return null;
  const projectRoot = project.workspaceRoot.trim();
  if (projectRoot.length === 0) return null;

  const open =
    input.openChat !== null &&
    input.openChat.environmentId === project.environmentId &&
    input.openChat.projectId === project.projectId
      ? input.openChat
      : null;
  const last =
    input.lastChatInProject !== null &&
    input.lastChatInProject.environmentId === project.environmentId &&
    input.lastChatInProject.projectId === project.projectId
      ? input.lastChatInProject
      : null;
  const folder = open ?? last;
  const worktree = folder?.worktreePath?.trim() || null;
  const cwd = worktree ?? projectRoot;
  return {
    environmentId: project.environmentId,
    projectId: project.projectId,
    projectName: project.projectName,
    cwd,
    worktreePath: worktree,
    branch: folder?.branch?.trim() || null,
  };
}

export function pickLastChatInProject<
  T extends {
    readonly environmentId: string;
    readonly projectId: string;
    readonly updatedAt?: string | null;
  },
>(threads: ReadonlyArray<T>, environmentId: string, projectId: string): T | null {
  let latest: T | null = null;
  for (const thread of threads) {
    if (thread.environmentId !== environmentId || thread.projectId !== projectId) continue;
    if (latest === null) {
      latest = thread;
      continue;
    }
    const nextTime = thread.updatedAt ?? "";
    const latestTime = latest.updatedAt ?? "";
    if (nextTime > latestTime) latest = thread;
  }
  return latest;
}
