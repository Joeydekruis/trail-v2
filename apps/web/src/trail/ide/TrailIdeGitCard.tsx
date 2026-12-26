import type { EnvironmentId, ProjectId, ScopedThreadRef } from "@t3tools/contracts";
import { useAtomValue } from "@effect/atom-react";
import { T, useGT } from "gt-react";
import { ChevronDownIcon, GitBranchIcon } from "lucide-react";
import { useState } from "react";

import { GitActionsControl } from "../../components/GitActionsControl";
import { OpenInPicker } from "../../components/chat/OpenInPicker";
import { Button } from "../../components/ui/button";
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
  const gt = useGT();
  const [open, setOpen] = useState(false);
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

  return (
    <div
      className="mx-3 mt-2 shrink-0 rounded-xl border border-border/70 bg-card text-sm"
      data-trail-ide-git-card=""
    >
      <div className="flex h-9 items-center gap-2 px-3">
        <GitBranchIcon aria-hidden className="size-3.5 text-muted-foreground" />
        {repositoryChoices && repositoryChoices.length > 1 && onRepositoryChange ? (
          <select
            aria-label={gt`Repository`}
            className="min-w-0 flex-1 bg-transparent text-sm"
            onChange={(event) => onRepositoryChange(event.target.value)}
            value={cwd}
          >
            {repositoryChoices.map((choice) => (
              <option key={choice.cwd} value={choice.cwd}>
                {choice.label}
              </option>
            ))}
          </select>
        ) : (
          <span className="min-w-0 flex-1 truncate" dir="ltr">
            {status?.refName ?? projectName}
          </span>
        )}
        <span className="shrink-0 font-mono text-xs">
          <span className="text-diff-addition-foreground">+{insertions}</span>{" "}
          <span className="text-diff-deletion-foreground">−{deletions}</span>
        </span>
        <div className="min-w-0">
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
        <Button
          aria-expanded={open}
          aria-label={gt`More git actions`}
          onClick={() => setOpen((value) => !value)}
          size="icon-xs"
          type="button"
          variant="ghost"
        >
          <ChevronDownIcon />
        </Button>
      </div>
      {open ? (
        <div className="flex flex-col border-t border-border/60 px-1 py-1">
          {machineLabel ? (
            <p className="px-3 py-1.5 text-xs text-muted-foreground" dir="auto">
              {machineLabel}
            </p>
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
            hidePrimary
            onOpenChanges={() => {
              const first = gitFiles[0]?.path;
              if (threadRef) useDiffPanelStore.getState().selectGitScope(threadRef, "unstaged");
              if (first && workspaceKey) openTrailIdeDiff(workspaceKey, first);
            }}
            owner={{ projectId, ...(threadRef ? { threadId: threadRef.threadId } : {}) }}
            showActions
            showChanges
            target={{ key: cwd, cwd, name: projectName }}
            threadRef={threadRef}
          />
          <p className="sr-only">
            <T>Machine, editor, actions and changes</T>
          </p>
        </div>
      ) : null}
    </div>
  );
}
