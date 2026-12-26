import { useNavigate } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { PlusIcon, SettingsIcon } from "lucide-react";

import { openCommandPalette } from "../../commandPaletteBus";
import {
  PreviewCard,
  PreviewCardPopup,
  PreviewCardTrigger,
} from "../../components/ui/preview-card";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../components/ui/tooltip";
import { useSidebarProjectGroups } from "../../hooks/useSidebarProjectGroups";
import { useUiStateStore } from "../../uiStateStore";
import { buildThreadRouteParams } from "../../threadRoutes";

import { useTrailProjectScopeSync } from "../useTrailProjectScopeSync";
import { ProjectRailHoverCard, ProjectRailStatusBadges } from "./ProjectRailHoverCard";
import { TrailProjectRailFavicon } from "./TrailProjectRailFavicon";
import { switchTrailProjectScope } from "./switchTrailProject";
import { useProjectRailStatus } from "./useProjectRailStatus";
import type { ProjectRailChatRow } from "./projectRailStatus.logic";

function ProjectRailSettingsButton() {
  const gt = useGT();
  const navigate = useNavigate();

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={gt`Settings`}
            data-trail-settings-chip=""
            onClick={() => void navigate({ to: "/settings" })}
          />
        }
      >
        <SettingsIcon aria-hidden className="size-4" />
      </TooltipTrigger>
      <TooltipPopup side="right">{gt`Settings`}</TooltipPopup>
    </Tooltip>
  );
}

function ProjectRailChip({
  group,
  selected,
}: {
  readonly group: ReturnType<typeof useSidebarProjectGroups>[number];
  readonly selected: boolean;
}) {
  const navigate = useNavigate();
  const status = useProjectRailStatus(group.memberProjectRefs);

  const openChat = (row: ProjectRailChatRow) => {
    const threadPath = `/${row.environmentId}/${row.threadId}`;
    if (!selected) {
      switchTrailProjectScope(group.projectKey, threadPath);
    }
    void navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams({
        environmentId: row.environmentId,
        threadId: row.threadId,
      }),
    });
  };

  return (
    <div data-trail-project-chip-wrap="">
      <PreviewCard>
        <PreviewCardTrigger
          closeDelay={120}
          delay={200}
          render={
            <button
              type="button"
              aria-label={group.displayName}
              aria-pressed={selected}
              data-trail-project-chip=""
              onClick={() => {
                if (selected) return;
                switchTrailProjectScope(group.projectKey);
                void navigate({ to: "/dashboard" });
              }}
            />
          }
        >
          <TrailProjectRailFavicon
            project={{
              environmentId: group.environmentId,
              workspaceRoot: group.workspaceRoot,
              title: group.title,
              faviconPath: group.faviconPath,
              projectIcon: group.projectIcon,
            }}
          />
        </PreviewCardTrigger>
        <PreviewCardPopup align="start" className="w-[300px]" side="right" sideOffset={8}>
          <ProjectRailHoverCard
            onOpenChat={openChat}
            projectName={group.displayName}
            status={status}
          />
        </PreviewCardPopup>
      </PreviewCard>
      <ProjectRailStatusBadges done={status.done} working={status.working} />
    </div>
  );
}

export function ProjectRail() {
  useTrailProjectScopeSync();
  const gt = useGT();
  const groups = useSidebarProjectGroups().filter((group) => !group.archived);
  const scopeKeys = useUiStateStore((store) => store.sidebarProjectScopeKeys);

  const activeKey = scopeKeys.length === 1 ? scopeKeys[0]! : null;

  return (
    <nav
      aria-label={gt({ context: "Trail project rail" })`Projects`}
      className="surface-grain"
      data-trail-project-rail=""
    >
      <div data-trail-project-rail-projects="">
        {groups.map((group) => (
          <ProjectRailChip
            group={group}
            key={group.projectKey}
            selected={activeKey === group.projectKey}
          />
        ))}
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                aria-label={gt({ context: "Trail project rail" })`Add project`}
                data-trail-project-add=""
                onClick={() => openCommandPalette({ open: "add-project" })}
              />
            }
          >
            <PlusIcon aria-hidden className="size-4" />
          </TooltipTrigger>
          <TooltipPopup side="right">
            {gt({ context: "Trail project rail" })`Add project`}
          </TooltipPopup>
        </Tooltip>
      </div>
      <div data-trail-project-rail-footer="">
        <ProjectRailSettingsButton />
      </div>
    </nav>
  );
}
