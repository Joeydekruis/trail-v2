import type { EnvironmentId, ProjectId, ScopedThreadRef } from "@t3tools/contracts";
import { T } from "gt-react";

import type { DraftId } from "../../composerDraftStore";
import { Button } from "../../components/ui/button";
import { useDiffPanelStore } from "../../diffPanelStore";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "../../components/ui/empty";
import { openCommandPalette } from "../../commandPaletteBus";

import { openTrailIdeDiff, openTrailIdeFile } from "./openTrailIdeFile";
import { TrailIdeFilePreview } from "./TrailIdeFilePreview";
import { TrailIdeFileTabBar } from "./TrailIdeFileTabBar";
import { trailIdeTabFilePath } from "./trailIdeFileTabs.logic";
import { useTrailIdeFileTabsStore } from "./trailIdeFileTabsStore";
import { trailExplorerPathIsChanged } from "./trailExplorerGitStatus.logic";
import { useTrailExplorerGitFiles } from "./useTrailExplorerGitStatus";
import type { TrailIdeWorkspace } from "./trailIdeWorkspace.logic";

export function TrailIdeStage({
  workspace,
  workspaceKey,
  threadRef,
  composerDraftTarget,
  draftId,
  hasProject,
}: {
  readonly workspace: TrailIdeWorkspace | null;
  readonly workspaceKey: string | null;
  readonly threadRef: ScopedThreadRef | null;
  readonly composerDraftTarget: ScopedThreadRef | DraftId | null;
  readonly draftId: DraftId | null;
  readonly hasProject: boolean;
}) {
  const fileState = useTrailIdeFileTabsStore((store) =>
    workspaceKey ? store.byWorkspaceKey[workspaceKey] : undefined,
  );
  const gitFiles = useTrailExplorerGitFiles(workspace);

  if (!hasProject || workspace === null || workspaceKey === null) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <Empty>
          <EmptyHeader>
            <EmptyTitle>
              <T>No project selected</T>
            </EmptyTitle>
            <EmptyDescription>
              <T>Add a project to open files in IDE mode.</T>
            </EmptyDescription>
          </EmptyHeader>
          <Button
            className="mt-4"
            onClick={() => openCommandPalette({ open: "add-project" })}
            size="sm"
          >
            <T>Add project</T>
          </Button>
        </Empty>
      </div>
    );
  }

  const active = fileState?.active ?? null;
  const activeTab = fileState?.tabs.find((tab) => tab.relativePath === active);
  const filePath = activeTab ? trailIdeTabFilePath(activeTab) : null;
  const changed = filePath ? trailExplorerPathIsChanged(filePath, gitFiles) : false;
  const previewTarget =
    activeTab?.kind === "diff" && draftId ? draftId : (composerDraftTarget ?? threadRef ?? draftId);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden" data-trail-ide-stage="">
      {fileState && fileState.tabs.length > 0 ? (
        <div className="flex min-h-10 shrink-0 items-stretch">
          <div className="min-w-0 flex-1">
            <TrailIdeFileTabBar
              cwd={workspace.cwd}
              environmentId={workspace.environmentId as EnvironmentId}
              workspaceKey={workspaceKey}
            />
          </div>
          {changed && filePath && activeTab?.kind !== "diff" ? (
            <Button
              className="m-1.5"
              onClick={() => {
                if (threadRef) useDiffPanelStore.getState().selectGitScope(threadRef, "unstaged");
                openTrailIdeDiff(workspaceKey, filePath);
              }}
              size="xs"
              type="button"
              variant="ghost"
            >
              <T>Open diff</T>
            </Button>
          ) : null}
        </div>
      ) : null}
      {activeTab && filePath && previewTarget ? (
        <TrailIdeFilePreview
          composerDraftTarget={previewTarget}
          environmentId={workspace.environmentId as EnvironmentId}
          kind={activeTab.kind}
          onOpenFile={(path) => openTrailIdeFile(workspaceKey, path)}
          projectId={workspace.projectId as ProjectId}
          projectName={workspace.projectName}
          relativePath={filePath}
          revealLine={activeTab.revealLine}
          revealRequestId={activeTab.revealRequestId}
          threadRef={threadRef}
          workspaceMutationId={gitFiles
            .map((file) => `${file.path}:${file.insertions}:${file.deletions}`)
            .join("|")}
          workspaceRoot={workspace.cwd}
        />
      ) : (
        <div className="flex min-h-0 flex-1 items-center justify-center text-sm text-muted-foreground">
          <T>Pick a file on the left</T>
        </div>
      )}
    </div>
  );
}
