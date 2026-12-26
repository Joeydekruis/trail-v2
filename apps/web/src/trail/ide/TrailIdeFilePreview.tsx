import type { EnvironmentId, ProjectId, ScopedThreadRef } from "@t3tools/contracts";
import { useAtomValue } from "@effect/atom-react";
import { Suspense, lazy } from "react";

import type { DraftId } from "../../composerDraftStore";
import { primaryServerKeybindingsAtom } from "../../state/server";
import { useEnvironmentPresentation } from "../../state/presentation";

const FilePreviewPanel = lazy(() => import("../../components/files/FilePreviewPanel"));
const DiffPanel = lazy(() => import("../../components/DiffPanel"));

export function TrailIdeFilePreview({
  environmentId,
  workspaceRoot,
  projectName,
  projectId,
  threadRef,
  composerDraftTarget,
  relativePath,
  revealLine,
  revealRequestId,
  workspaceMutationId,
  onOpenFile,
  kind,
}: {
  readonly environmentId: EnvironmentId;
  readonly workspaceRoot: string;
  readonly projectName: string;
  readonly projectId: ProjectId | undefined;
  readonly threadRef: ScopedThreadRef | null;
  readonly composerDraftTarget: ScopedThreadRef | DraftId;
  readonly relativePath: string;
  readonly revealLine: number | null;
  readonly revealRequestId: number;
  readonly workspaceMutationId: string | null;
  readonly onOpenFile: (relativePath: string) => void;
  readonly kind: "file" | "diff";
}) {
  const keybindings = useAtomValue(primaryServerKeybindingsAtom);
  const { presentation } = useEnvironmentPresentation(environmentId);
  const availableEditors = presentation?.serverConfig?.availableEditors ?? [];

  if (kind === "diff") {
    return (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <Suspense fallback={null}>
          <DiffPanel
            composerDraftTarget={composerDraftTarget}
            threadRef={typeof composerDraftTarget === "string" ? null : threadRef}
            visible
            workspaceMutationId={workspaceMutationId}
          />
        </Suspense>
      </div>
    );
  }

  if (threadRef === null) return null;

  return (
    <div
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
      data-preview-panel-mode="inline"
      data-trail-chat-file-preview=""
    >
      <Suspense fallback={null}>
        <FilePreviewPanel
          availableEditors={availableEditors}
          composerDraftTarget={composerDraftTarget}
          cwd={workspaceRoot}
          environmentId={environmentId}
          fileExplorerInitiallyOpen={false}
          folderTrail={undefined}
          key={`${environmentId}:${workspaceRoot}:${relativePath}`}
          keybindings={keybindings}
          onNavigateFolder={() => {}}
          onOpenFile={onOpenFile}
          onPendingChange={() => {}}
          openInChromeEnabled
          openInShortcutEnabled
          projectId={projectId}
          projectName={projectName}
          relativePath={relativePath}
          revealLine={revealLine}
          revealRequestId={revealRequestId}
          selectedFilePending={false}
          threadRef={threadRef}
          workspaceMutationId={workspaceMutationId}
        />
      </Suspense>
    </div>
  );
}
