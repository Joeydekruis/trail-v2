import type { ReactNode } from "react";
import { useEffect } from "react";
import { T, useGT } from "gt-react";
import { PanelRightIcon } from "lucide-react";
import { useLocation, useNavigate } from "@tanstack/react-router";

import { useComposerDraftStore } from "../../composerDraftStore";
import { useNewThreadHandler } from "../../hooks/useHandleNewThread";
import { Button } from "../../components/ui/button";
import { SidebarInset } from "../../components/ui/sidebar";
import { WorkspacePageHeader } from "../../components/WorkspacePageHeader";
import { isElectron } from "../../env";
import { useProject, useQuietThreadShell, useVisibleThreadShells } from "../../state/entities";
import { buildThreadRouteParams, type ThreadRouteTarget } from "../../threadRoutes";

import { TrailIdeChatColumn } from "./TrailIdeChatColumn";
import { TrailIdeChatColumnProvider } from "./trailIdeChatColumnContext";
import { TrailIdeLocalTerminalToggle } from "./TrailIdeLocalTerminalToggle";
import { TrailIdeStage } from "./TrailIdeStage";
import { TrailIdeTerminal } from "./TrailIdeTerminal";
import { TrailIdeTerminalToggle } from "./TrailIdeTerminalToggle";
import { pickLastChatInProject } from "./trailIdeWorkspace.logic";
import { useTrailIdeChatColumnOpen } from "./useTrailIdeChatColumnOpen";
import { useTrailIdeWorkspace } from "./useTrailIdeWorkspace";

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
  const projectRecord = useProject(project?.projectRef ?? null);
  const handleNewThread = useNewThreadHandler();
  const { open: chatColumnOpen, toggle: toggleChatColumn } = useTrailIdeChatColumnOpen();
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
  const composerDraftTarget = openThreadRef ?? draftId;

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

  return (
    <SidebarInset className="h-svh min-h-0 overflow-hidden overscroll-y-none md:h-dvh">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col" data-trail-ide-layout="">
        {isElectron ? <WorkspacePageHeader electron /> : null}
        {chatColumnOpen ? null : (
          <div className="flex h-10 shrink-0 items-center justify-end gap-1 border-b border-border/60 px-2">
            <TrailIdeTerminalToggle
              environmentId={project?.environmentId ?? null}
              project={projectRecord}
              projectId={project?.projectId ?? null}
            />
            <TrailIdeLocalTerminalToggle threadRef={openThreadRef} />
            <Button
              aria-label={gt`Show chat`}
              aria-pressed={false}
              onClick={toggleChatColumn}
              size="icon-xs"
              type="button"
              variant="ghost"
            >
              <PanelRightIcon />
            </Button>
          </div>
        )}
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
            <TrailIdeChatColumn threadRef={openThreadRef}>{children}</TrailIdeChatColumn>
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
