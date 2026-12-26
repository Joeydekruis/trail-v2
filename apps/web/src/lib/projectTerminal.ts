import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  projectTerminalSessionId,
  ThreadId,
  type EnvironmentId,
  type ProjectId,
  type ScopedThreadRef,
} from "@t3tools/contracts";

import { useComposerDraftStore } from "../composerDraftStore";
import { readThreadShell } from "../state/entities";

/** Drawer terminals are keyed like a thread so the existing session and UI stores can own them. */
export function projectTerminalSessionRef(
  environmentId: EnvironmentId,
  projectId: ProjectId,
): ScopedThreadRef {
  return scopeThreadRef(environmentId, ThreadId.make(projectTerminalSessionId(projectId)));
}

function readProjectIdForThread(threadRef: ScopedThreadRef): ProjectId | null {
  const shell = readThreadShell(threadRef);
  if (shell !== null) return shell.projectId;
  return (
    useComposerDraftStore.getState().getDraftSessionByRef(threadRef)?.projectId ??
    useComposerDraftStore.getState().getDraftThreadByRef(threadRef)?.projectId ??
    null
  );
}

export function readProjectTerminalSessionRef(
  threadRef: ScopedThreadRef | null | undefined,
): ScopedThreadRef | null {
  if (!threadRef) return null;
  const projectId = readProjectIdForThread(threadRef);
  return projectId === null ? null : projectTerminalSessionRef(threadRef.environmentId, projectId);
}
