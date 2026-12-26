import type { EnvironmentProject } from "@t3tools/client-runtime/state/models";
import type { ResolvedKeybindingsConfig, ScopedThreadRef } from "@t3tools/contracts";
import { scopedThreadKey } from "@t3tools/client-runtime/environment";

import type { TerminalContextSelection } from "../../lib/terminalContext";
import { usePanelAnimationSettings, usePanelPresence } from "../../panelAnimations";
import {
  PersistentThreadTerminalDrawer,
  type PersistentTerminalLaunchContext,
} from "../PersistentThreadTerminals";

interface ChatTerminalDrawersProps {
  readonly drawerRef: ScopedThreadRef | null;
  readonly project: EnvironmentProject | null;
  readonly activeTerminalOpen: boolean;
  readonly composerHeight: number;
  readonly launchContext: PersistentTerminalLaunchContext | null;
  readonly onTerminalOpenChange: (open: boolean) => void;
  readonly toggleShortcutLabel: string | undefined;
  readonly splitShortcutLabel: string | undefined;
  readonly splitVerticalShortcutLabel: string | undefined;
  readonly newShortcutLabel: string | undefined;
  readonly closeShortcutLabel: string | undefined;
  readonly keybindings: ResolvedKeybindingsConfig;
  readonly onAddTerminalContext: (selection: TerminalContextSelection) => void;
}

// TRAIL-PATCH: the bottom drawer is project-owned.
/** The bottom drawer is the project's terminal, shared by every chat in that project. */
export function ChatTerminalDrawers(props: ChatTerminalDrawersProps) {
  const { drawerRef, project } = props;
  const drawerKey = drawerRef ? scopedThreadKey(drawerRef) : null;
  const { active: panelAnimationsActive, durationMs: panelAnimationDurationMs } =
    usePanelAnimationSettings();
  const activeTerminalDrawerPresence = usePanelPresence(
    Boolean(drawerRef && props.activeTerminalOpen),
    true,
    panelAnimationsActive,
    drawerKey,
    panelAnimationDurationMs,
  );

  if (!drawerRef || !project || !activeTerminalDrawerPresence.present) return null;

  return (
    <PersistentThreadTerminalDrawer
      threadRef={drawerRef}
      threadId={drawerRef.threadId}
      project={project}
      projectOwned
      active
      composerHeight={props.composerHeight}
      launchContext={props.launchContext}
      onTerminalOpenChange={props.onTerminalOpenChange}
      toggleShortcutLabel={props.toggleShortcutLabel}
      splitShortcutLabel={props.splitShortcutLabel}
      splitVerticalShortcutLabel={props.splitVerticalShortcutLabel}
      newShortcutLabel={props.newShortcutLabel}
      closeShortcutLabel={props.closeShortcutLabel}
      keybindings={props.keybindings}
      onAddTerminalContext={props.onAddTerminalContext}
    />
  );
}
