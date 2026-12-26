import type { ScopedThreadRef } from "@t3tools/contracts";
import { T, useGT } from "gt-react";
import { ChevronDownIcon, PanelRightIcon, PlusIcon } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";

import { threadRuntimeIsActive } from "@t3tools/client-runtime/state/models";

import { useNewThreadHandler } from "../../hooks/useHandleNewThread";
import { useWorktreeRepositoryChoices } from "../../hooks/useWorktreeRepositoryChoices";
import { useProject, useVisibleThreadShells } from "../../state/entities";
import { buildThreadRouteParams } from "../../threadRoutes";
import { Button } from "../../components/ui/button";

import { TrailIdeGitCard } from "./TrailIdeGitCard";
import { TrailIdeLocalTerminalToggle } from "./TrailIdeLocalTerminalToggle";
import { TrailIdeTerminalToggle } from "./TrailIdeTerminalToggle";
import { useTrailIdeWorkspace } from "./useTrailIdeWorkspace";
import { useTrailIdeChatColumnOpen } from "./useTrailIdeChatColumnOpen";
import { useTrailUiModeStore } from "./trailUiModeStore";

export function TrailIdeChatColumn({
  children,
  threadRef,
}: {
  readonly children: ReactNode;
  readonly threadRef: ScopedThreadRef | null;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  const handleNewThread = useNewThreadHandler();
  const { project, workspace } = useTrailIdeWorkspace();
  const setIdeFolderOverride = useTrailUiModeStore((store) => store.setIdeFolderOverride);
  const projectRecord = useProject(project?.projectRef ?? null);
  const repositoryChoices = useWorktreeRepositoryChoices(projectRecord);
  const threads = useVisibleThreadShells();
  const [menuOpen, setMenuOpen] = useState(false);
  const { open: chatColumnOpen, toggle: toggleChatColumn } = useTrailIdeChatColumnOpen();
  const projectThreads = threads.filter(
    (thread) =>
      project !== null &&
      thread.environmentId === project.environmentId &&
      thread.projectId === project.projectId,
  );
  const activeTitle =
    projectThreads.find(
      (thread) =>
        threadRef !== null &&
        thread.environmentId === threadRef.environmentId &&
        thread.id === threadRef.threadId,
    )?.title ?? gt`New chat`;

  return (
    <aside
      aria-label={gt`Chat`}
      className={
        chatColumnOpen ? "flex w-110 shrink-0 flex-col border-l border-border/70" : "hidden"
      }
      data-trail-ide-chat-column=""
    >
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-border/60 px-2">
        <button
          aria-expanded={menuOpen}
          className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-sm font-medium"
          onClick={() => setMenuOpen((open) => !open)}
          type="button"
        >
          <span className="min-w-0 flex-1 truncate text-left" dir="auto">
            {activeTitle}
          </span>
          <ChevronDownIcon aria-hidden className="size-3.5 text-muted-foreground" />
        </button>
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
        <TrailIdeTerminalToggle
          environmentId={project?.environmentId ?? null}
          project={projectRecord}
          projectId={project?.projectId ?? null}
        />
        <TrailIdeLocalTerminalToggle threadRef={threadRef} />
        <Button
          aria-label={gt`Hide chat`}
          aria-pressed={chatColumnOpen}
          onClick={toggleChatColumn}
          size="icon-xs"
          type="button"
          variant="ghost"
        >
          <PanelRightIcon />
        </Button>
      </div>
      {menuOpen ? (
        <div className="mx-3 mt-1.5 flex flex-col rounded-lg border border-border/70 bg-popover p-1">
          {projectThreads.length === 0 ? (
            <p className="px-2 py-1.5 text-xs text-muted-foreground">
              <T>No chats in this project</T>
            </p>
          ) : (
            projectThreads.map((thread) => (
              <button
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/60"
                key={`${thread.environmentId}:${thread.id}`}
                onClick={() => {
                  setMenuOpen(false);
                  void navigate({
                    to: "/$environmentId/$threadId",
                    params: buildThreadRouteParams({
                      environmentId: thread.environmentId,
                      threadId: thread.id,
                    }),
                  });
                }}
                type="button"
              >
                <span className="min-w-0 flex-1 truncate" dir="auto">
                  {thread.title}
                </span>
                {threadRuntimeIsActive(thread.runtime) ? (
                  <span className="text-xs text-info">
                    <T>Working</T>
                  </span>
                ) : null}
              </button>
            ))
          )}
        </div>
      ) : null}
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
