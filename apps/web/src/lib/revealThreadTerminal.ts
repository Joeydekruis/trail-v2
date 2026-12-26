import type { ScopedThreadRef } from "@t3tools/contracts";

import {
  selectThreadRightPanelState,
  useRightPanelStore,
  withoutConversationSurfaces,
} from "../rightPanelStore";
import { selectThreadTerminalUiState, useTerminalUiStateStore } from "../terminalUiStateStore";
import { isThreadPoppedOut } from "../threadPopoutStore";
import { closeRightPanel } from "./closeRightPanel";
import { readProjectTerminalSessionRef } from "./projectTerminal";
import { focusTerminalOnNavigation } from "./terminalFocus";

/** `sheetLayout`: whether the window that shows the thread draws its panel as a sheet. */
export function revealThreadTerminal(
  threadRef: ScopedThreadRef,
  terminalId: string,
  options: { readonly sheetLayout: boolean },
) {
  const panels = useRightPanelStore.getState();
  const stored = selectThreadRightPanelState(panels.byThreadKey, threadRef);
  const surface = stored.surfaces.find(
    (surface) => surface.kind === "terminal" && surface.terminalIds.includes(terminalId),
  );
  if (surface) {
    panels.activateTerminal(threadRef, surface.id, terminalId);
    panels.activateSurface(threadRef, surface.id);
    focusTerminalOnNavigation(threadRef, terminalId);
    return;
  }
  // TRAIL-PATCH: unknown ids open as local panel terminals; project-drawer ids still reveal the drawer.
  const drawerRef = readProjectTerminalSessionRef(threadRef);
  const drawer = drawerRef
    ? selectThreadTerminalUiState(
        useTerminalUiStateStore.getState().terminalUiStateByThreadKey,
        drawerRef,
      )
    : null;
  if (drawerRef && drawer?.terminalIds.includes(terminalId)) {
    // The drawer is in the chat column: a maximized panel hides it and a sheet covers it. A pop-out
    // draws no conversation tabs, so a stored panel that holds only those is not in the way.
    const shown = isThreadPoppedOut(threadRef) ? withoutConversationSurfaces(stored) : stored;
    if (shown.isOpen) {
      if (options.sheetLayout) {
        closeRightPanel(
          threadRef,
          shown.surfaces.find((candidate) => candidate.id === shown.activeSurfaceId) ?? null,
        );
      } else if (shown.maximized) {
        panels.setMaximized(threadRef, false);
      }
    }
    useTerminalUiStateStore.getState().ensureTerminal(drawerRef, terminalId, {
      open: true,
      active: true,
    });
    focusTerminalOnNavigation(drawerRef, terminalId);
    return;
  }
  panels.openTerminal(threadRef, terminalId);
  focusTerminalOnNavigation(threadRef, terminalId);
}
