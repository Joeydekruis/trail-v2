import type { EnvironmentId } from "@t3tools/contracts";
import { T, useGT } from "gt-react";
import {
  ChevronsDownUpIcon,
  FilePlusIcon,
  FolderPlusIcon,
  RefreshCwIcon,
  SearchIcon,
} from "lucide-react";
import { useState } from "react";

import FileBrowserPanel from "../../components/files/FileBrowserPanel";
import { Button } from "../../components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "../../components/ui/empty";
import { Input } from "../../components/ui/input";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../components/ui/tooltip";
import { openCommandPalette } from "../../commandPaletteBus";

import { openTrailIdeFile } from "./openTrailIdeFile";
import { TrailIdePathDialog } from "./TrailIdePathDialog";
import { createTrailWorkspaceDirectory, writeTrailWorkspaceFile } from "./trailWorkspaceMutations";
import { useTrailExplorerGitFiles } from "./useTrailExplorerGitStatus";
import { useTrailIdeFileTabsStore } from "./trailIdeFileTabsStore";
import { useTrailIdeWorkspace } from "./useTrailIdeWorkspace";

export function TrailIdeExplorer() {
  const gt = useGT();
  const { project, workspace, workspaceKey } = useTrailIdeWorkspace();
  const gitFiles = useTrailExplorerGitFiles(workspace);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [collapseNonce, setCollapseNonce] = useState(0);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [dialog, setDialog] = useState<"file" | "folder" | null>(null);
  const renameOpenTabs = useTrailIdeFileTabsStore((store) => store.renamePath);
  const deleteOpenTabs = useTrailIdeFileTabsStore((store) => store.deletePath);
  const pathRevision = useTrailIdeFileTabsStore((store) =>
    workspaceKey ? ((store.pathRevisionByWorkspaceKey ?? {})[workspaceKey] ?? 0) : 0,
  );
  const activePath = useTrailIdeFileTabsStore((store) =>
    workspaceKey ? (store.byWorkspaceKey[workspaceKey]?.active ?? null) : null,
  );

  if (project === null || workspace === null || workspaceKey === null) {
    return (
      <div className="px-3 py-6">
        <Empty>
          <EmptyHeader>
            <EmptyTitle>
              <T>No project selected</T>
            </EmptyTitle>
            <EmptyDescription>
              <T>Add a project to browse its files in IDE mode.</T>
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

  const selectedFile = activePath && !activePath.startsWith("diff:") ? activePath : null;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden" data-trail-ide-explorer="">
      <div className="flex h-8 shrink-0 items-center gap-0.5 px-2 pl-3.5">
        <div className="flex min-w-0 flex-1 items-baseline gap-2">
          <b className="truncate text-2xs font-bold tracking-wide uppercase">
            {workspace.projectName}
          </b>
          {workspace.branch ? (
            <span className="truncate text-2xs text-muted-foreground">{workspace.branch}</span>
          ) : null}
        </div>
        <ExplorerIconButton
          label={gt`Search files`}
          onClick={() => setSearchOpen((open) => !open)}
          pressed={searchOpen}
        >
          <SearchIcon />
        </ExplorerIconButton>
        <ExplorerIconButton label={gt`New file`} onClick={() => setDialog("file")}>
          <FilePlusIcon />
        </ExplorerIconButton>
        <ExplorerIconButton label={gt`New folder`} onClick={() => setDialog("folder")}>
          <FolderPlusIcon />
        </ExplorerIconButton>
        <ExplorerIconButton
          label={gt`Refresh`}
          onClick={() => setRefreshNonce((value) => value + 1)}
        >
          <RefreshCwIcon />
        </ExplorerIconButton>
        <ExplorerIconButton
          label={gt`Collapse all folders`}
          onClick={() => setCollapseNonce((value) => value + 1)}
        >
          <ChevronsDownUpIcon />
        </ExplorerIconButton>
      </div>
      {searchOpen ? (
        <div className="px-2.5 pb-1.5">
          <Input
            aria-label={gt`Search files`}
            dir="ltr"
            onChange={(event) => setQuery(event.target.value)}
            placeholder={gt`Search files`}
            size="sm"
            value={query}
          />
        </div>
      ) : null}
      <FileBrowserPanel
        key={`${workspace.environmentId}:${workspace.cwd}:${refreshNonce}`}
        changedFiles={gitFiles}
        collapseAllNonce={collapseNonce}
        cwd={workspace.cwd}
        embeddedInSidebar
        environmentId={workspace.environmentId as EnvironmentId}
        hideChrome
        ideExplorer
        onOpenFile={(relativePath) => openTrailIdeFile(workspaceKey, relativePath)}
        onPathDeleted={(relativePath) => deleteOpenTabs(workspaceKey, relativePath)}
        onPathRenamed={(from, to) => renameOpenTabs(workspaceKey, from, to)}
        projectName={workspace.projectName}
        searchQuery={searchOpen ? query : ""}
        selectedPath={selectedFile}
        selectedPathRevealId={0}
        workspaceMutationId={`${refreshNonce}:${pathRevision}`}
      />
      <TrailIdePathDialog
        confirmLabel={gt`Create`}
        description={
          dialog === "folder"
            ? gt`Create a folder in this workspace.`
            : gt`Create a file in this workspace.`
        }
        onConfirm={(value) => {
          const environmentId = workspace.environmentId as EnvironmentId;
          if (dialog === "file") {
            void writeTrailWorkspaceFile({
              environmentId,
              cwd: workspace.cwd,
              relativePath: value,
            }).then((ok) => {
              if (!ok) return;
              setRefreshNonce((current) => current + 1);
              openTrailIdeFile(workspaceKey, value);
            });
            return;
          }
          if (dialog === "folder") {
            void createTrailWorkspaceDirectory({
              environmentId,
              cwd: workspace.cwd,
              relativePath: value,
            }).then((ok) => {
              if (ok) setRefreshNonce((current) => current + 1);
            });
          }
        }}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
        open={dialog !== null}
        title={dialog === "folder" ? gt`New folder` : gt`New file`}
      />
    </div>
  );
}

function ExplorerIconButton({
  label,
  onClick,
  pressed,
  children,
}: {
  readonly label: string;
  readonly onClick: () => void;
  readonly pressed?: boolean;
  readonly children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label={label}
            aria-pressed={pressed}
            onClick={onClick}
            size="icon-xs"
            type="button"
            variant="ghost"
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipPopup side="bottom">{label}</TooltipPopup>
    </Tooltip>
  );
}
