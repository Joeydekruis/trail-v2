import type { ScopedThreadRef } from "@t3tools/contracts";

import { enterTrailIdeMode } from "./trailIdeSwitch";
import { useTrailIdeFileTabsStore } from "./trailIdeFileTabsStore";
import { useTrailUiModeStore } from "./trailUiModeStore";

let currentWorkspaceKey: string | null = null;

export function setCurrentTrailIdeWorkspaceKey(key: string | null): void {
  currentWorkspaceKey = key;
}

function rememberCurrentAgentPath(): void {
  if (typeof window === "undefined") return;
  if (useTrailUiModeStore.getState().mode === "ide") return;
  const pathname = window.location.pathname;
  if (pathname.startsWith("/settings")) return;
  useTrailUiModeStore.getState().setLastAgentPath(pathname);
}

export function openTrailIdeFile(workspaceKey: string, relativePath: string, line?: number): void {
  rememberCurrentAgentPath();
  enterTrailIdeMode();
  useTrailIdeFileTabsStore.getState().openFile(workspaceKey, relativePath, line);
}

export function openTrailIdeDiff(workspaceKey: string, relativePath: string): void {
  rememberCurrentAgentPath();
  enterTrailIdeMode();
  useTrailIdeFileTabsStore.getState().openDiff(workspaceKey, relativePath);
}

/** Chat links and the design library open files in IDE mode. */
export function openTrailFileFromAgent(
  _threadRef: ScopedThreadRef | null,
  relativePath: string,
  line?: number,
): void {
  const workspaceKey = currentWorkspaceKey;
  if (workspaceKey === null) {
    rememberCurrentAgentPath();
    useTrailUiModeStore.getState().setMode("ide");
    return;
  }
  openTrailIdeFile(workspaceKey, relativePath, line);
}
