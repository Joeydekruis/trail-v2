import type { ReactNode } from "react";
import { useEffect } from "react";
import { T, useGT } from "gt-react";
import { useLocation, useNavigate } from "@tanstack/react-router";

import { useComposerDraftStore } from "../../composerDraftStore";
import { useNewThreadHandler } from "../../hooks/useHandleNewThread";
import { usePreviewPanelInlineSize } from "../../hooks/usePreviewPanelInlineSize";
import { SidebarInset } from "../../components/ui/sidebar";
import { useProject, useQuietThreadShell, useVisibleThreadShells } from "../../state/entities";
import { buildThreadRouteParams, type ThreadRouteTarget } from "../../threadRoutes";

import { TrailIdeChatColumn } from "./TrailIdeChatColumn";
import { TrailIdeChatColumnProvider } from "./trailIdeChatColumnContext";
import { TrailIdeStage } from "./TrailIdeStage";
import { TrailIdeTerminal } from "./TrailIdeTerminal";
import { TrailIdeTopBar } from "./TrailIdeTopBar";
import { pickLastChatInProject } from "./trailIdeWorkspace.logic";
import { useTrailIdeChatColumnOpen } from "./useTrailIdeChatColumnOpen";
import { useTrailIdeWorkspace } from "./useTrailIdeWorkspace";

const TRAIL_IDE_CHAT_WIDTH_STORAGE_KEY = "trail.ide.chatColumnWidth";
const TRAIL_IDE_CHAT_DEFAULT_WIDTH = 440;

export function TrailIdeLayout({
  children,
  shownTarget,
}: {
  readonly children: ReactNode;
  readonly shownTarget: ThreadRouteTarget | null;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const { project, workspace, workspaceKey, openThreadRef } = useTrailIdeWorkspace();
  const handleNewThread = useNewThreadHandler();
  const { open: chatColumnOpen, toggle: toggleChatColumn } = useTrailIdeChatColumnOpen();
  const chatWidth = usePreviewPanelInlineSize({
    widthStorageKey: TRAIL_IDE_CHAT_WIDTH_STORAGE_KEY,
    defaultWidth: TRAIL_IDE_CHAT_DEFAULT_WIDTH,
  });
  const threads = useVisibleThreadShells();
  const draftSession = useComposerDraftStore((store) =>
    shownTarget?.kind === "draft" ? store.getDraftSession(shownTarget.draftId) : null,
  );
  const serverThread = useQuietThreadShell(
    shownTarget?.kind === "server" ? shownTarget.threadRef : null,
  );
  const openProjectId = serverThread?.projectId ?? draftSession?.projectId ?? null;
  const openEnvironmentId = serverThread?.environmentId ?? draftSession?.environmentId ?? null;
  const draftId = shownTarget?.kind === "draft" ? shownTarget.draftId : null;
  // A draft's file previews resolve against its workspace, since the thread is not saved yet.
  const composerDraftTarget = draftId ?? openThreadRef;
  const openThreadTitle =
    openThreadRef === null
      ? null
      : (threads.find(
          (thread) =>
            thread.environmentId === openThreadRef.environmentId &&
            thread.id === openThreadRef.threadId,
        )?.title ?? null);
  const chatTitle = openThreadTitle ?? gt`New chat`;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- the IDE chat column stays on the selected project's chat, or dashboard after a repo switch
  useEffect(() => {
    if (project === null) return;
    if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) return;
    const matchesSelected =
      openProjectId === project.projectId && openEnvironmentId === project.environmentId;
    if (shownTarget !== null && matchesSelected) return;
    if (shownTarget?.kind === "draft" && openProjectId === null) return;
    if (shownTarget !== null) {
      void navigate({ to: "/dashboard" });
      return;
    }
    // A thread or draft route can render before shownTarget is populated; do not
    // replace that in-flight navigation with the project's last chat.
    if (pathname.startsWith("/draft/") || pathname.split("/").filter(Boolean).length === 2) {
      return;
    }
    const last = pickLastChatInProject(threads, project.environmentId, project.projectId);
    if (last) {
      void navigate({
        to: "/$environmentId/$threadId",
        params: buildThreadRouteParams({
          environmentId: last.environmentId,
          threadId: last.id,
        }),
      });
      return;
    }
    void handleNewThread(project.projectRef);
  }, [
    handleNewThread,
    navigate,
    openEnvironmentId,
    openProjectId,
    pathname,
    project,
    shownTarget,
    threads,
  ]);

  const projectRecord = useProject(project?.projectRef ?? null);

  return (
    <SidebarInset className="h-svh min-h-0 overflow-hidden overscroll-y-none md:h-dvh">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col" data-trail-ide-layout="">
        <TrailIdeTopBar
          chatColumnOpen={chatColumnOpen}
          chatTitle={chatTitle}
          environmentId={project?.environmentId ?? null}
          onToggleChat={toggleChatColumn}
          project={projectRecord}
          projectId={project?.projectId ?? null}
          projectName={project?.projectName ?? null}
          threadRef={openThreadRef}
        />
        <div className="flex min-h-0 min-w-0 flex-1">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <TrailIdeStage
              composerDraftTarget={composerDraftTarget}
              draftId={draftId}
              hasProject={project !== null}
              threadRef={openThreadRef}
              workspace={workspace}
              workspaceKey={workspaceKey}
            />
            <TrailIdeTerminal
              environmentId={project?.environmentId ?? null}
              project={projectRecord}
              projectId={project?.projectId ?? null}
              workspace={workspace}
            />
          </div>
          <TrailIdeChatColumnProvider>
            <TrailIdeChatColumn inlineSize={chatWidth} threadRef={openThreadRef} title={chatTitle}>
              {children}
            </TrailIdeChatColumn>
          </TrailIdeChatColumnProvider>
        </div>
        {project === null ? (
          <p className="sr-only">
            <T>No project selected</T>
          </p>
        ) : null}
      </div>
    </SidebarInset>
  );
}
