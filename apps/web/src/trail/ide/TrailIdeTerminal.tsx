import type { EnvironmentProject } from "@t3tools/client-runtime/state/models";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts";
import { useAtomValue } from "@effect/atom-react";

import { ChatTerminalDrawers } from "../../components/chat/ChatTerminalDrawers";
import { shortcutLabelForCommand } from "../../keybindings";
import { projectTerminalSessionRef } from "../../lib/projectTerminal";
import { primaryServerKeybindingsAtom } from "../../state/server";
import { selectThreadTerminalUiState, useTerminalUiStateStore } from "../../terminalUiStateStore";

import type { TrailIdeWorkspace } from "./trailIdeWorkspace.logic";

export function TrailIdeTerminal({
  environmentId,
  projectId,
  project,
  workspace,
}: {
  readonly environmentId: EnvironmentId | null;
  readonly projectId: ProjectId | null;
  readonly project: EnvironmentProject | null;
  readonly workspace: TrailIdeWorkspace | null;
}) {
  const keybindings = useAtomValue(primaryServerKeybindingsAtom);
  const drawerRef =
    environmentId !== null && projectId !== null
      ? projectTerminalSessionRef(environmentId, projectId)
      : null;
  const terminalOpen = useTerminalUiStateStore((store) =>
    drawerRef
      ? Boolean(
          selectThreadTerminalUiState(store.terminalUiStateByThreadKey, drawerRef).terminalOpen,
        )
      : false,
  );
  const setTerminalOpen = useTerminalUiStateStore((store) => store.setTerminalOpen);

  if (!drawerRef || workspace === null || project === null) return null;

  return (
    <ChatTerminalDrawers
      drawerRef={drawerRef}
      project={project}
      activeTerminalOpen={terminalOpen}
      composerHeight={0}
      launchContext={null}
      newShortcutLabel={shortcutLabelForCommand(keybindings, "terminal.new") ?? undefined}
      closeShortcutLabel={shortcutLabelForCommand(keybindings, "terminal.close") ?? undefined}
      onAddTerminalContext={() => {}}
      onTerminalOpenChange={(open) => setTerminalOpen(drawerRef, open)}
      splitShortcutLabel={shortcutLabelForCommand(keybindings, "terminal.split") ?? undefined}
      splitVerticalShortcutLabel={
        shortcutLabelForCommand(keybindings, "terminal.splitVertical") ?? undefined
      }
      toggleShortcutLabel={shortcutLabelForCommand(keybindings, "terminal.toggle") ?? undefined}
      keybindings={keybindings}
    />
  );
}
