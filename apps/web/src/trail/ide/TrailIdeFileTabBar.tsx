import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import type { EnvironmentId } from "@t3tools/contracts";
import { useGT, useMessages } from "gt-react";
import { XIcon } from "lucide-react";
import { useState } from "react";

import { FileBrowserPathDialog } from "../../components/files/FileBrowserPathDialog";
import {
  deleteFileBrowserPath,
  renameFileBrowserPath,
} from "../../components/files/fileBrowserPathMutations";
import { joinHostPath } from "../../components/files/filePath";
import { toastManager } from "../../components/ui/toast";
import { contextMenuSourceOf } from "../../contextMenuSource";
import { writeTextToClipboard } from "../../hooks/useCopyToClipboard";
import { readLocalApi } from "../../localApi";
import { trailIdeFileTabLabel, trailIdeTabFilePath } from "./trailIdeFileTabs.logic";
import { useTrailIdeFileTabsStore } from "./trailIdeFileTabsStore";

export function TrailIdeFileTabBar({
  cwd,
  environmentId,
  workspaceKey,
}: {
  readonly cwd: string;
  readonly environmentId: EnvironmentId;
  readonly workspaceKey: string;
}) {
  const gt = useGT();
  const messages = useMessages();
  const state = useTrailIdeFileTabsStore((store) => store.byWorkspaceKey[workspaceKey]);
  const activate = useTrailIdeFileTabsStore((store) => store.activate);
  const close = useTrailIdeFileTabsStore((store) => store.close);
  const renameOpenTabs = useTrailIdeFileTabsStore((store) => store.renamePath);
  const deleteOpenTabs = useTrailIdeFileTabsStore((store) => store.deletePath);
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const tabs = state?.tabs ?? [];
  const active = state?.active ?? null;
  if (tabs.length === 0) return null;

  const copyPath = async (value: string, failedTitle: string) => {
    try {
      await writeTextToClipboard(value);
    } catch (error) {
      toastManager.add({
        type: "error",
        title: failedTitle,
        description: thrownErrorMessage(error, messages) ?? gt`An error occurred.`,
      });
    }
  };

  return (
    <div
      aria-label={gt`Open files`}
      className="flex h-10 min-h-10 shrink-0 items-stretch overflow-x-auto border-b border-border/60"
      data-trail-ide-file-tabs=""
      role="tablist"
    >
      {tabs.map((tab) => {
        const selected = active === tab.relativePath;
        const filePath = trailIdeTabFilePath(tab);
        const label =
          tab.kind === "diff"
            ? `${trailIdeFileTabLabel(filePath)} diff`
            : trailIdeFileTabLabel(filePath);
        return (
          <div
            className="flex shrink-0 items-stretch border-r border-border/60 first:border-l"
            key={tab.relativePath}
          >
            <button
              aria-selected={selected}
              className="flex cursor-pointer items-center gap-2 px-3 text-sm data-[active=true]:bg-muted/40"
              data-active={selected ? "true" : "false"}
              data-trail-ide-file-tab=""
              onClick={() => activate(workspaceKey, tab.relativePath)}
              onContextMenu={(event) => {
                event.preventDefault();
                event.stopPropagation();
                const api = readLocalApi();
                if (!api) return;
                void api.contextMenu
                  .show(
                    [
                      { id: "copy-path", label: gt`Copy path` },
                      { id: "copy-relative-path", label: gt`Copy relative path` },
                      ...(tab.kind === "file"
                        ? [
                            { id: "rename", label: gt`Rename`, separatorBefore: true },
                            {
                              id: "delete",
                              label: gt`Delete`,
                              destructive: true,
                              separatorBefore: true,
                            },
                          ]
                        : []),
                    ],
                    { x: event.clientX, y: event.clientY },
                    contextMenuSourceOf(event.nativeEvent),
                    { minWidth: 200 },
                  )
                  .then(async (clicked) => {
                    if (clicked === "copy-path") {
                      await copyPath(joinHostPath(cwd, filePath), gt`Failed to copy path`);
                      return;
                    }
                    if (clicked === "copy-relative-path") {
                      await copyPath(filePath, gt`Failed to copy relative path`);
                      return;
                    }
                    if (clicked === "rename") {
                      setRenameTarget(filePath);
                      return;
                    }
                    if (clicked !== "delete") return;
                    const confirmed = await api.dialogs.confirm(gt`Delete ${{ path: filePath }}?`, {
                      variant: "destructive",
                    });
                    if (!confirmed) return;
                    const deleted = await deleteFileBrowserPath({
                      environmentId,
                      cwd,
                      relativePath: filePath,
                    });
                    if (deleted) deleteOpenTabs(workspaceKey, filePath);
                  });
              }}
              role="tab"
              type="button"
            >
              <span className="truncate" dir="auto">
                {label}
              </span>
            </button>
            <button
              aria-label={gt`Close ${{ name: label }}`}
              className="flex w-7 cursor-pointer items-center justify-center text-muted-foreground"
              onClick={(event) => {
                event.stopPropagation();
                close(workspaceKey, tab.relativePath);
              }}
              type="button"
            >
              <XIcon aria-hidden className="size-3" />
            </button>
          </div>
        );
      })}
      <FileBrowserPathDialog
        confirmLabel={gt`Rename`}
        description={gt`Rename this file or folder.`}
        initialValue={renameTarget ?? ""}
        key={renameTarget ?? "rename"}
        onConfirm={(nextRelativePath) => {
          if (!renameTarget || nextRelativePath === renameTarget) return;
          void renameFileBrowserPath({
            environmentId,
            cwd,
            relativePath: renameTarget,
            nextRelativePath,
          }).then((renamed) => {
            if (renamed) renameOpenTabs(workspaceKey, renameTarget, nextRelativePath);
          });
        }}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null);
        }}
        open={renameTarget !== null}
        title={gt`Rename`}
      />
    </div>
  );
}
