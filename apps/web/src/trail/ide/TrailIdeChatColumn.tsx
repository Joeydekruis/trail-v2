import type { ScopedThreadRef } from "@t3tools/contracts";
import { T, useGT } from "gt-react";
import { ChevronDownIcon, PlusIcon } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import type { CSSProperties, ReactNode } from "react";

import { threadRuntimeIsActive } from "@t3tools/client-runtime/state/models";

import { useNewThreadHandler } from "../../hooks/useHandleNewThread";
import { useWorktreeRepositoryChoices } from "../../hooks/useWorktreeRepositoryChoices";
import type { PreviewPanelInlineSize } from "../../hooks/usePreviewPanelInlineSize";
import { RESIZABLE_WIDTH_PROPERTY } from "../../hooks/useResizableWidth";
import { RightPanelResizeHandle } from "../../components/preview/RightPanelResizeHandle";
import { useProject, useVisibleThreadShells } from "../../state/entities";
import { buildThreadRouteParams } from "../../threadRoutes";
import { Button } from "../../components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../../components/ui/menu";

import { TrailIdeGitCard } from "./TrailIdeGitCard";
import { useTrailIdeWorkspace } from "./useTrailIdeWorkspace";
import { useTrailIdeChatColumnOpen } from "./useTrailIdeChatColumnOpen";
import { useTrailUiModeStore } from "./trailUiModeStore";

export function TrailIdeChatColumn({
  children,
  inlineSize,
  threadRef,
  title,
}: {
  readonly children: ReactNode;
  readonly inlineSize: PreviewPanelInlineSize;
  readonly threadRef: ScopedThreadRef | null;
  readonly title: string;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  const handleNewThread = useNewThreadHandler();
  const { project, workspace } = useTrailIdeWorkspace();
  const setIdeFolderOverride = useTrailUiModeStore((store) => store.setIdeFolderOverride);
  const projectRecord = useProject(project?.projectRef ?? null);
  const repositoryChoices = useWorktreeRepositoryChoices(projectRecord);
  const threads = useVisibleThreadShells();
  const { open: chatColumnOpen } = useTrailIdeChatColumnOpen();
  const projectThreads = threads.filter(
    (thread) =>
      project !== null &&
      thread.environmentId === project.environmentId &&
      thread.projectId === project.projectId,
  );

  return (
    <aside
      aria-label={gt`Chat`}
      className={
        chatColumnOpen ? "relative flex shrink-0 flex-col border-l border-border/70" : "hidden"
      }
      data-trail-ide-chat-column=""
      ref={inlineSize.observeRow}
      style={
        {
          [RESIZABLE_WIDTH_PROPERTY]: `${inlineSize.width}px`,
          width: `var(${RESIZABLE_WIDTH_PROPERTY})`,
        } as CSSProperties
      }
    >
      {chatColumnOpen ? (
        <RightPanelResizeHandle handlers={inlineSize.handlers} label={gt`Resize chat column`} />
      ) : null}
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-border/60 px-2">
        <Menu>
          <MenuTrigger
            render={
              <button
                className="flex h-8 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm font-medium hover:bg-muted/60"
                type="button"
              />
            }
          >
            <span className="min-w-0 flex-1 truncate text-left" dir="auto">
              {title}
            </span>
            <ChevronDownIcon aria-hidden className="size-3.5 text-muted-foreground" />
          </MenuTrigger>
          <MenuPopup align="start" className="w-(--anchor-width) max-w-(--available-width)">
            {projectThreads.length === 0 ? (
              <p className="px-2 py-1.5 text-xs text-muted-foreground">
                <T>No chats in this project</T>
              </p>
            ) : (
              projectThreads.map((thread) => (
                <MenuItem
                  key={`${thread.environmentId}:${thread.id}`}
                  onClick={() => {
                    void navigate({
                      to: "/$environmentId/$threadId",
                      params: buildThreadRouteParams({
                        environmentId: thread.environmentId,
                        threadId: thread.id,
                      }),
                    });
                  }}
                >
                  <span className="min-w-0 flex-1 truncate" dir="auto">
                    {thread.title}
                  </span>
                  {threadRuntimeIsActive(thread.runtime) ? (
                    <span className="text-xs text-info">
                      <T>Working</T>
                    </span>
                  ) : null}
                </MenuItem>
              ))
            )}
          </MenuPopup>
        </Menu>
        <Button
          aria-label={gt`New chat`}
          onClick={() => {
            if (project) void handleNewThread(project.projectRef);
          }}
          size="icon-xs"
          type="button"
          variant="ghost"
        >
          <PlusIcon />
        </Button>
      </div>
      {workspace && project ? (
        <TrailIdeGitCard
          cwd={workspace.cwd}
          environmentId={project.environmentId}
          onRepositoryChange={(cwd) => setIdeFolderOverride(cwd)}
          projectId={project.projectId}
          projectName={project.projectName}
          {...(repositoryChoices.choices
            ? {
                repositoryChoices: repositoryChoices.choices.map((choice) => ({
                  cwd: choice.repositoryPath,
                  label: choice.name,
                })),
              }
            : {})}
          threadRef={threadRef}
        />
      ) : null}
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {children}
      </div>
    </aside>
  );
}
