import type { EnvironmentId, ProjectId, ScopedThreadRef } from "@t3tools/contracts";
import { useAtomValue } from "@effect/atom-react";
import { T } from "gt-react";
import { ChevronDownIcon, GitBranchIcon } from "lucide-react";

import { GitActionsControl } from "../../components/GitActionsControl";
import { OpenInPicker } from "../../components/chat/OpenInPicker";
import { Popover, PopoverPopup, PopoverTrigger } from "../../components/ui/popover";
import { environmentCatalog } from "../../connection/catalog";
import { useDiffPanelStore } from "../../diffPanelStore";
import { shortcutLabelForCommand } from "../../keybindings";
import { primaryServerKeybindingsAtom } from "../../state/server";
import { useEnvironmentPresentation } from "../../state/presentation";
import { useEnvironmentQueryData } from "../../state/query";
import { vcsEnvironment } from "../../state/vcs";

import { openTrailIdeDiff } from "./openTrailIdeFile";
import { useTrailExplorerGitFiles } from "./useTrailExplorerGitStatus";
import { useTrailIdeWorkspace } from "./useTrailIdeWorkspace";

export function TrailIdeGitCard({
  cwd,
  environmentId,
  projectId,
  projectName,
  threadRef,
  repositoryChoices,
  onRepositoryChange,
}: {
  readonly cwd: string;
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly projectName: string;
  readonly threadRef: ScopedThreadRef | null;
  readonly repositoryChoices?: ReadonlyArray<{ readonly cwd: string; readonly label: string }>;
  readonly onRepositoryChange?: (cwd: string) => void;
}) {
  const { workspaceKey } = useTrailIdeWorkspace();
  const gitFiles = useTrailExplorerGitFiles({ environmentId, cwd });
  const keybindings = useAtomValue(primaryServerKeybindingsAtom);
  const { presentation } = useEnvironmentPresentation(environmentId);
  const availableEditors = presentation?.serverConfig?.availableEditors ?? [];
  const machineLabel = useAtomValue(
    environmentCatalog.catalogValueAtom,
    (catalog) => catalog.entries.get(environmentId)?.target.label ?? null,
  );
  const status = useEnvironmentQueryData(
    vcsEnvironment.status({ environmentId, input: { cwd, omitWorkingTreeFiles: false } }),
  );
  const insertions = status?.workingTree.insertions ?? 0;
  const deletions = status?.workingTree.deletions ?? 0;
  const hasRepositoryChoices = repositoryChoices !== undefined && repositoryChoices.length > 1;

  return (
    <div
      className="mx-2 mt-1.5 flex h-8 shrink-0 items-center gap-1 rounded-lg border border-border/70 bg-card pl-1 pr-1 text-xs"
      data-trail-ide-git-card=""
    >
      <Popover>
        <PopoverTrigger className="min-w-0 flex-1 text-left">
          <span className="flex h-7 min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-1.5 hover:bg-muted/60">
            <GitBranchIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate font-medium" dir="ltr">
              {status?.refName ?? projectName}
            </span>
            <span className="shrink-0 font-mono text-2xs tabular-nums">
              <span className="text-diff-addition-foreground">+{insertions}</span>{" "}
              <span className="text-diff-deletion-foreground">−{deletions}</span>
            </span>
            <ChevronDownIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
          </span>
        </PopoverTrigger>
        <PopoverPopup align="start" className="w-72" padding="compact">
          <div className="flex flex-col gap-1">
            {machineLabel ? (
              <p className="px-2 py-1 text-xs text-muted-foreground" dir="auto">
                {machineLabel}
              </p>
            ) : null}
            {hasRepositoryChoices ? (
              <label className="flex items-center gap-2 px-2 py-1 text-xs">
                <span className="shrink-0 text-muted-foreground">
                  <T>Repository</T>
                </span>
                <select
                  className="min-w-0 flex-1 bg-transparent text-xs"
                  onChange={(event) => onRepositoryChange?.(event.target.value)}
                  value={cwd}
                >
                  {repositoryChoices.map((choice) => (
                    <option key={choice.cwd} value={choice.cwd}>
                      {choice.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <OpenInPicker
              availableEditors={availableEditors}
              compact
              displayMode="panel"
              enableShortcut={false}
              environmentId={environmentId}
              openFavoriteEditorShortcutLabel={shortcutLabelForCommand(
                keybindings,
                "editor.openFavorite",
              )}
              openInCwd={cwd}
            />
            <GitActionsControl
              hideMenu
              hidePrimary
              onOpenChanges={() => {
                const first = gitFiles[0]?.path;
                if (threadRef) useDiffPanelStore.getState().selectGitScope(threadRef, "unstaged");
                if (first && workspaceKey) openTrailIdeDiff(workspaceKey, first);
              }}
              owner={{ projectId, ...(threadRef ? { threadId: threadRef.threadId } : {}) }}
              showChanges
              target={{ key: cwd, cwd, name: projectName }}
              threadRef={threadRef}
            />
          </div>
          <p className="sr-only">
            <T>Machine, editor, actions and changes</T>
          </p>
        </PopoverPopup>
      </Popover>
      <div className="shrink-0">
        <GitActionsControl
          compact
          hideMenu
          keepCompactActions
          owner={{ projectId, ...(threadRef ? { threadId: threadRef.threadId } : {}) }}
          showActions
          showChanges={false}
          target={{ key: cwd, cwd, name: projectName }}
          threadRef={threadRef}
        />
      </div>
    </div>
  );
}
