import { AuthTerminalOperateScope, type ScopedThreadRef } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { TerminalIcon } from "lucide-react";

import { Button } from "../../components/ui/button";
import { useThreadTerminalActions } from "../../components/terminal/useThreadTerminalActions";
import { focusTerminal } from "../../lib/terminalFocus";
import {
  isRightPanelOpen,
  selectThreadRightPanelState,
  useRightPanelStore,
} from "../../rightPanelStore";
import { readEnvironmentScope } from "../../state/session";

export function TrailIdeLocalTerminalToggle({
  threadRef,
}: {
  readonly threadRef: ScopedThreadRef | null;
}) {
  const gt = useGT();
  const terminalActions = useThreadTerminalActions(threadRef);
  const panelHasTerminal = useRightPanelStore((state) =>
    threadRef
      ? selectThreadRightPanelState(state.byThreadKey, threadRef).surfaces.some(
          (surface) => surface.kind === "terminal",
        )
      : false,
  );
  const rightPanelOpen = useRightPanelStore((state) =>
    threadRef ? selectThreadRightPanelState(state.byThreadKey, threadRef).isOpen : false,
  );
  const localOpen = panelHasTerminal && rightPanelOpen;

  const toggle = () => {
    if (!threadRef) return;
    const panel = selectThreadRightPanelState(useRightPanelStore.getState().byThreadKey, threadRef);
    const surface = panel.surfaces.find((entry) => entry.kind === "terminal");
    if (surface && panel.isOpen && panel.activeSurfaceId === surface.id) {
      useRightPanelStore.getState().toggleVisibility(threadRef);
      return;
    }
    if (surface) {
      useRightPanelStore.getState().activateSurface(threadRef, surface.id);
      if (!isRightPanelOpen(threadRef)) {
        useRightPanelStore.getState().toggleVisibility(threadRef);
      }
      focusTerminal(threadRef, surface.activeTerminalId);
      return;
    }
    if (!readEnvironmentScope(threadRef.environmentId, AuthTerminalOperateScope)) return;
    const launched = terminalActions.launchTerminal({
      place: (terminalId) => useRightPanelStore.getState().openTerminal(threadRef, terminalId),
    });
    if (!launched) return;
    focusTerminal(threadRef, launched.terminalId);
    void launched.result;
  };

  return (
    <Button
      aria-label={gt`Toggle local terminal`}
      aria-pressed={localOpen}
      disabled={threadRef === null}
      onClick={toggle}
      size="icon-xs"
      type="button"
      variant="ghost"
    >
      <TerminalIcon />
    </Button>
  );
}
