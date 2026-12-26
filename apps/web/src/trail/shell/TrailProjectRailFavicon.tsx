import { useAtomValue } from "@effect/atom-react";
import { isProjectFaviconFallbackUrl } from "@t3tools/shared/projectFavicon";
import { useEffect, useState } from "react";

import { ProjectFavicon, type ProjectFaviconProject } from "../../components/ProjectFavicon";
import { projectFaviconUrlAtom, refreshProjectFaviconUrl } from "../../state/assets";

function TrailProjectRailFaviconImage({
  project,
  url,
}: {
  readonly project: ProjectFaviconProject;
  readonly url: string;
}) {
  const [loadFailed, setLoadFailed] = useState(false);
  if (loadFailed) {
    return <ProjectFavicon preferRepoFavicon project={project} className="size-7" />;
  }
  return <img alt="" data-trail-project-favicon="" src={url} onError={() => setLoadFailed(true)} />;
}

export function TrailProjectRailFavicon({ project }: { readonly project: ProjectFaviconProject }) {
  const url = useAtomValue(
    projectFaviconUrlAtom({
      environmentId: project.environmentId,
      cwd: project.workspaceRoot,
      faviconPath: project.faviconPath,
    }),
  );
  const hasIconUrl = url !== null && !isProjectFaviconFallbackUrl(url);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- fetches the project favicon into the asset atom
  useEffect(() => {
    if (hasIconUrl) {
      return;
    }
    refreshProjectFaviconUrl({
      environmentId: project.environmentId,
      cwd: project.workspaceRoot,
      faviconPath: project.faviconPath,
    });
  }, [hasIconUrl, project.environmentId, project.faviconPath, project.workspaceRoot]);

  if (hasIconUrl) {
    return <TrailProjectRailFaviconImage key={url} project={project} url={url} />;
  }

  return <ProjectFavicon preferRepoFavicon project={project} className="size-7" />;
}
