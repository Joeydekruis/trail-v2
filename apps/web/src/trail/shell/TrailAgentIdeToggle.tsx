import { Code2Icon, MessagesSquareIcon } from "lucide-react";
import { T, useGT } from "gt-react";
import { useRouter } from "@tanstack/react-router";

import { TrailSegmentedToggle, TrailSegmentedToggleItem } from "./TrailSegmentedToggle";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { useVisibleThreadShells } from "../../state/entities";
import { threadRuntimeIsActive } from "@t3tools/client-runtime/state/models";

import { switchTrailUiMode } from "../ide/trailIdeSwitch";
import { useTrailUiModeStore } from "../ide/trailUiModeStore";
import { useTrailIdeWorkspace } from "../ide/useTrailIdeWorkspace";
import { useTrailExplorerChangedCount } from "../ide/useTrailExplorerGitStatus";

export function TrailAgentIdeToggle() {
  const gt = useGT();
  const isMobile = useMediaQuery("max-md");
  const router = useRouter();
  const mode = useTrailUiModeStore((store) => store.mode);
  const threads = useVisibleThreadShells();
  const { workspace } = useTrailIdeWorkspace();
  const changedCount = useTrailExplorerChangedCount(workspace);
  const agentWorking = threads.some((thread) => threadRuntimeIsActive(thread.runtime));

  if (isMobile) return null;

  return (
    <div
      className="flex h-[38px] min-w-0 flex-1 items-center [-webkit-app-region:no-drag]"
      data-trail-agent-ide-toggle=""
    >
      <TrailSegmentedToggle
        aria-label={gt`Agent or IDE mode`}
        onValueChange={(values) => {
          const next = values[0];
          if (next === "agent" || next === "ide") {
            switchTrailUiMode(router, next);
          }
        }}
        value={[mode]}
      >
        <TrailSegmentedToggleItem value="agent">
          <MessagesSquareIcon />
          <T context="sidebar mode">Agent</T>
          {agentWorking ? (
            <span
              aria-hidden
              className="size-1.5 rounded-full bg-info"
              data-trail-agent-working=""
            />
          ) : null}
        </TrailSegmentedToggleItem>
        <TrailSegmentedToggleItem value="ide">
          <Code2Icon />
          <T context="sidebar mode">IDE</T>
          {changedCount > 0 ? (
            <span
              className="min-w-4.5 rounded-md bg-warning-surface px-1 text-2xs font-semibold leading-4.5 text-warning"
              data-trail-ide-changed-count=""
            >
              {changedCount}
            </span>
          ) : null}
        </TrailSegmentedToggleItem>
      </TrailSegmentedToggle>
    </div>
  );
}

export function useTrailSidebarListsFiles(): boolean {
  const isMobile = useMediaQuery("max-md");
  const mode = useTrailUiModeStore((store) => store.mode);
  return !isMobile && mode === "ide";
}
