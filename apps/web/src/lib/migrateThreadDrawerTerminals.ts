import { parseScopedThreadKey } from "@t3tools/client-runtime/environment";
import { isProjectTerminalSessionId } from "@t3tools/contracts";

import { useRightPanelStore } from "../rightPanelStore";
import { useTerminalUiStateStore } from "../terminalUiStateStore";

const MIGRATION_KEY = "trail:project-terminal-drawer:v1";

/** Old chat drawers become local right-panel terminals; the bottom drawer is project-wide. */
export function migrateThreadDrawerTerminalsToLocalPanel(): void {
  if (typeof localStorage === "undefined") return;
  if (localStorage.getItem(MIGRATION_KEY) === "1") return;

  const drawer = useTerminalUiStateStore.getState();
  const panels = useRightPanelStore.getState();
  for (const [key, state] of Object.entries(drawer.terminalUiStateByThreadKey)) {
    const threadRef = parseScopedThreadKey(key);
    if (threadRef === null || isProjectTerminalSessionId(threadRef.threadId)) continue;
    for (const terminalId of state.terminalIds) {
      panels.openTerminal(threadRef, terminalId);
    }
    drawer.removeTerminalUiState(threadRef);
  }
  localStorage.setItem(MIGRATION_KEY, "1");
}
