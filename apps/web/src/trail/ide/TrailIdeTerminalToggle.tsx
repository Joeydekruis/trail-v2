import type { EnvironmentProject } from "@t3tools/client-runtime/state/models";
import {
  AuthTerminalOperateScope,
  AuthTerminalReadScope,
  type EnvironmentId,
  type ProjectId,
} from "@t3tools/contracts";
import { useGT } from "gt-react";
import { PanelBottomIcon } from "lucide-react";

import { Button } from "../../components/ui/button";
import { useThreadTerminalActions } from "../../components/terminal/useThreadTerminalActions";
import { closingTerminalIds } from "../../components/terminal/closingTerminals";
import { focusActiveDrawerTerminal } from "../../lib/terminalFocus";
import { projectTerminalSessionRef } from "../../lib/projectTerminal";
import { useKnownTerminalSessions } from "../../state/terminalSessions";
import { readEnvironmentScope } from "../../state/session";
import { selectThreadTerminalUiState, useTerminalUiStateStore } from "../../terminalUiStateStore";

export function TrailIdeTerminalToggle({
  environmentId,
  projectId,
  project,
}: {
  readonly environmentId: EnvironmentId | null;
  readonly projectId: ProjectId | null;
  readonly project: EnvironmentProject | null;
}) {
  const gt = useGT();
  const drawerRef =
    environmentId !== null && projectId !== null
      ? projectTerminalSessionRef(environmentId, projectId)
      : null;
  const terminalUiState = useTerminalUiStateStore((store) =>
    selectThreadTerminalUiState(store.terminalUiStateByThreadKey, drawerRef),
  );
  const storeSetTerminalOpen = useTerminalUiStateStore((store) => store.setTerminalOpen);
  const storeEnsureTerminal = useTerminalUiStateStore((store) => store.ensureTerminal);
  const drawerLocation =
    project === null ? null : { cwd: project.workspaceRoot, worktreePath: null };
  const drawerActions = useThreadTerminalActions(drawerRef, {
    project,
    defaultLocation: drawerLocation,
  });
  const drawerKnownSessions =
    useKnownTerminalSessions({
      environmentId: drawerRef?.environmentId ?? null,
      threadId: drawerRef?.threadId ?? null,
    }) ?? [];
  const terminalOpen = Boolean(terminalUiState.terminalOpen);

  const toggle = () => {
    if (!drawerRef || environmentId === null) return;
    const nextOpen = !terminalOpen;
    if (
      nextOpen &&
      !readEnvironmentScope(environmentId, AuthTerminalReadScope) &&
      !readEnvironmentScope(environmentId, AuthTerminalOperateScope)
    ) {
      return;
    }
    if (
      nextOpen &&
      readEnvironmentScope(environmentId, AuthTerminalOperateScope) &&
      terminalUiState.terminalIds.length === 0
    ) {
      const closingIds = new Set(closingTerminalIds(drawerRef));
      const existingTerminalId = drawerKnownSessions
        .map((session) => session.target.terminalId)
        .find((id) => !closingIds.has(id));
      if (existingTerminalId !== undefined) {
        storeEnsureTerminal(drawerRef, existingTerminalId, { open: true, active: true });
        focusActiveDrawerTerminal(drawerRef);
        return;
      }
      void drawerActions.launchTerminal({
        place: (terminalId) => storeEnsureTerminal(drawerRef, terminalId, { open: true }),
      })?.result;
      focusActiveDrawerTerminal(drawerRef);
      return;
    }
    storeSetTerminalOpen(drawerRef, nextOpen);
    focusActiveDrawerTerminal(drawerRef);
  };

  return (
    <Button
      aria-label={gt`Toggle terminal drawer`}
      aria-pressed={terminalOpen}
      disabled={drawerRef === null}
      onClick={toggle}
      size="icon-xs"
      type="button"
      variant="ghost"
    >
      <PanelBottomIcon />
    </Button>
  );
}
