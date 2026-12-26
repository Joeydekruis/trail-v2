import type { EnvironmentId } from "@t3tools/contracts";

import { useEnvironmentQueryData } from "../../state/query";
import { vcsEnvironment } from "../../state/vcs";
import type { TrailIdeWorkspace } from "./trailIdeWorkspace.logic";
import {
  trailExplorerChangedCount,
  type TrailExplorerGitFile,
} from "./trailExplorerGitStatus.logic";

export function useTrailExplorerGitFiles(
  workspace: Pick<TrailIdeWorkspace, "environmentId" | "cwd"> | null,
): ReadonlyArray<TrailExplorerGitFile> {
  const data = useEnvironmentQueryData(
    workspace === null
      ? null
      : vcsEnvironment.status({
          environmentId: workspace.environmentId as EnvironmentId,
          input: { cwd: workspace.cwd, omitWorkingTreeFiles: false },
        }),
  );
  return data?.workingTree.files ?? [];
}

export function useTrailExplorerChangedCount(
  workspace: Pick<TrailIdeWorkspace, "environmentId" | "cwd"> | null,
): number {
  return trailExplorerChangedCount(useTrailExplorerGitFiles(workspace));
}
