import { selectGroupDefaultProject } from "@t3tools/client-runtime/state/project-grouping";
import { scopeProjectRef, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { ScopedThreadRef } from "@t3tools/contracts";

import { useComposerDraftStore } from "../../composerDraftStore";
import { useSidebarProjectGroups } from "../../hooks/useSidebarProjectGroups";
import { useThreadRouteTarget } from "../../hooks/useThreadRouteTarget";
import { readProject, useQuietThreadShell, useVisibleThreadShells } from "../../state/entities";
import { useUiStateStore } from "../../uiStateStore";
import { resolveTrailSidebarProjectScopeKeys } from "../projectScope.logic";
import { trailIdeWorkspaceKey } from "./trailUiMode.logic";
import { useTrailUiModeStore } from "./trailUiModeStore";
import {
  pickLastChatInProject,
  resolveTrailIdeWorkspace,
  type TrailIdeWorkspace,
} from "./trailIdeWorkspace.logic";

export function useTrailSelectedProject() {
  const groups = useSidebarProjectGroups();
  const persistedKeys = useUiStateStore((store) => store.sidebarProjectScopeKeys);
  const scopeKeys = resolveTrailSidebarProjectScopeKeys({
    groups,
    persistedKeys,
    canClearMissingScope: true,
  });
  const group = groups.find((candidate) => candidate.projectKey === scopeKeys[0]);
  if (!group) return null;
  const member = selectGroupDefaultProject(group.memberProjects);
  if (!member) return null;
  const project = readProject(scopeProjectRef(member.environmentId, member.id));
  return {
    environmentId: member.environmentId,
    projectId: member.id,
    projectName: group.displayName,
    workspaceRoot: project?.workspaceRoot ?? member.workspaceRoot,
    projectRef: scopeProjectRef(member.environmentId, member.id),
    memberCount: group.memberProjects.length,
  };
}

export function useTrailIdeWorkspace(): {
  readonly project: ReturnType<typeof useTrailSelectedProject>;
  readonly workspace: TrailIdeWorkspace | null;
  readonly workspaceKey: string | null;
  readonly openThreadRef: ScopedThreadRef | null;
} {
  const project = useTrailSelectedProject();
  const routeTarget = useThreadRouteTarget();
  const threads = useVisibleThreadShells();
  const draftSession = useComposerDraftStore((store) =>
    routeTarget?.kind === "draft" ? store.getDraftSession(routeTarget.draftId) : null,
  );
  const serverThread = useQuietThreadShell(
    routeTarget?.kind === "server" ? routeTarget.threadRef : null,
  );

  const openChat = serverThread
    ? {
        environmentId: serverThread.environmentId,
        projectId: serverThread.projectId,
        worktreePath: serverThread.worktreePath,
        branch: serverThread.branch,
      }
    : draftSession
      ? {
          environmentId: draftSession.environmentId,
          projectId: draftSession.projectId,
          worktreePath: draftSession.worktreePath,
          branch: draftSession.branch,
        }
      : null;

  const latest =
    project === null
      ? null
      : pickLastChatInProject(threads, project.environmentId, project.projectId);
  const lastChat =
    latest === null
      ? null
      : {
          environmentId: latest.environmentId,
          projectId: latest.projectId,
          worktreePath: latest.worktreePath,
          branch: latest.branch,
        };

  const resolved = resolveTrailIdeWorkspace({
    selectedProject:
      project === null
        ? null
        : {
            environmentId: project.environmentId,
            projectId: project.projectId,
            projectName: project.projectName,
            workspaceRoot: project.workspaceRoot,
          },
    openChat,
    lastChatInProject: lastChat,
  });
  const folderOverride = useTrailUiModeStore((store) => store.ideFolderOverride);
  const workspace =
    resolved !== null && folderOverride !== null && folderOverride.length > 0
      ? { ...resolved, cwd: folderOverride }
      : resolved;

  const openThreadRef =
    routeTarget?.kind === "server"
      ? routeTarget.threadRef
      : draftSession
        ? scopeThreadRef(draftSession.environmentId, draftSession.threadId)
        : null;

  return {
    project,
    workspace,
    workspaceKey: workspace ? trailIdeWorkspaceKey(workspace.environmentId, workspace.cwd) : null,
    openThreadRef,
  };
}
