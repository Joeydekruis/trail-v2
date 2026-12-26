import type { EnvironmentId, ProjectId, ScopedThreadRef } from "@t3tools/contracts";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/models";
import { useGT } from "gt-react";
import { PanelRightIcon } from "lucide-react";

import { Button } from "../../components/ui/button";
import { WorkspacePageHeader } from "../../components/WorkspacePageHeader";
import {
  WorkspaceBreadcrumb,
  WorkspaceBreadcrumbItem,
  WorkspaceBreadcrumbSeparator,
  WorkspaceBreadcrumbText,
} from "../../components/WorkspaceBreadcrumb";
import { isElectron } from "../../env";

import { TrailIdeLocalTerminalToggle } from "./TrailIdeLocalTerminalToggle";
import { TrailIdeTerminalToggle } from "./TrailIdeTerminalToggle";

/** Sits above both columns, so the chat header and the file tabs start on one line below it. */
export function TrailIdeTopBar({
  projectName,
  chatTitle,
  chatColumnOpen,
  onToggleChat,
  environmentId,
  projectId,
  project,
  threadRef,
}: {
  readonly projectName: string | null;
  readonly chatTitle: string;
  readonly chatColumnOpen: boolean;
  readonly onToggleChat: () => void;
  readonly environmentId: EnvironmentId | null;
  readonly projectId: ProjectId | null;
  readonly project: EnvironmentProject | null;
  readonly threadRef: ScopedThreadRef | null;
}) {
  const gt = useGT();
  return (
    <WorkspacePageHeader electron={isElectron} className="gap-3 border-b border-border/60 pr-3">
      <WorkspaceBreadcrumb ariaLabel={gt`Thread breadcrumb`} className="min-w-0 flex-1">
        {projectName !== null ? (
          <>
            <WorkspaceBreadcrumbItem className="shrink">
              <WorkspaceBreadcrumbText>{projectName}</WorkspaceBreadcrumbText>
            </WorkspaceBreadcrumbItem>
            <WorkspaceBreadcrumbSeparator>
              <WorkspaceBreadcrumbText>/</WorkspaceBreadcrumbText>
            </WorkspaceBreadcrumbSeparator>
          </>
        ) : null}
        <WorkspaceBreadcrumbItem current className="min-w-10 flex-1">
          <WorkspaceBreadcrumbText dir="auto">{chatTitle}</WorkspaceBreadcrumbText>
        </WorkspaceBreadcrumbItem>
      </WorkspaceBreadcrumb>
      <div className="flex shrink-0 items-center gap-1 [-webkit-app-region:no-drag]">
        <TrailIdeTerminalToggle
          environmentId={environmentId}
          project={project}
          projectId={projectId}
        />
        <TrailIdeLocalTerminalToggle threadRef={threadRef} />
        <Button
          aria-label={chatColumnOpen ? gt`Hide chat` : gt`Show chat`}
          aria-pressed={chatColumnOpen}
          onClick={onToggleChat}
          size="icon-xs"
          type="button"
          variant="ghost"
        >
          <PanelRightIcon />
        </Button>
      </div>
    </WorkspacePageHeader>
  );
}
