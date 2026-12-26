import type { AnyRouter } from "@tanstack/react-router";

import { nextTrailUiMode, type TrailUiMode } from "./trailUiMode.logic";
import { useTrailUiModeStore } from "./trailUiModeStore";

function rememberTrailAgentPath(pathname: string): void {
  if (pathname.startsWith("/settings")) return;
  useTrailUiModeStore.getState().setLastAgentPath(pathname);
}

export function switchTrailUiMode(router: AnyRouter, mode?: TrailUiMode): void {
  const store = useTrailUiModeStore.getState();
  const next = mode ?? nextTrailUiMode(store.mode);
  if (next === store.mode) return;
  if (next === "ide") {
    rememberTrailAgentPath(router.state.location.pathname);
    store.setMode("ide");
    return;
  }
  store.setMode("agent");
  const path = store.lastAgentPath || "/dashboard";
  if (router.state.location.pathname !== path) {
    void router.navigate({ to: path });
  }
}

export function enterTrailIdeMode(router?: AnyRouter): void {
  const store = useTrailUiModeStore.getState();
  if (store.mode === "ide") return;
  if (router) rememberTrailAgentPath(router.state.location.pathname);
  store.setMode("ide");
}
