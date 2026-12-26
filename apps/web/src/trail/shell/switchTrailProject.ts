import { isProjectTerminalSessionId } from "@t3tools/contracts";
import { parseScopedThreadKey } from "@t3tools/client-runtime/environment";

import { selectThreadTerminalUiState, useTerminalUiStateStore } from "../../terminalUiStateStore";
import { useUiStateStore } from "../../uiStateStore";
import { useTrailUiModeStore } from "../ide/trailUiModeStore";

function hideOpenProjectTerminalDrawers(): void {
  const store = useTerminalUiStateStore.getState();
  for (const key of Object.keys(store.terminalUiStateByThreadKey)) {
    const ref = parseScopedThreadKey(key);
    if (ref === null || !isProjectTerminalSessionId(ref.threadId)) continue;
    if (!selectThreadTerminalUiState(store.terminalUiStateByThreadKey, ref).terminalOpen) continue;
    store.setTerminalOpen(ref, false);
  }
}

export function switchTrailProjectScope(projectKey: string, lastAgentPath = "/dashboard"): void {
  hideOpenProjectTerminalDrawers();
  useUiStateStore.getState().setSidebarProjectScopeKeys([projectKey]);
  useTrailUiModeStore.getState().setIdeFolderOverride(null);
  useTrailUiModeStore.getState().setLastAgentPath(lastAgentPath);
}
