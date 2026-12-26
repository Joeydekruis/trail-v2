import { useEffect } from "react";

import { setCurrentTrailIdeWorkspaceKey } from "./openTrailIdeFile";
import { useTrailIdeWorkspace } from "./useTrailIdeWorkspace";

/** Keeps the current IDE folder available when a file is opened from Agent mode. */
export function TrailIdeWorkspaceTracker() {
  const { workspaceKey } = useTrailIdeWorkspace();
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- publishes the current IDE folder for file opens from Agent mode
  useEffect(() => {
    setCurrentTrailIdeWorkspaceKey(workspaceKey);
    return () => setCurrentTrailIdeWorkspaceKey(null);
  }, [workspaceKey]);
  return null;
}
