export type TrailExplorerGitKind = "added" | "modified" | "deleted";

export type TrailExplorerGitFile = {
  readonly path: string;
  readonly insertions: number;
  readonly deletions: number;
};

export type TrailExplorerGitEntry = {
  readonly path: string;
  readonly kind: TrailExplorerGitKind;
  readonly badge: "A" | "M" | "D";
};

function trailExplorerGitPath(path: string): string {
  return path.endsWith("/") ? path.slice(0, -1) : path;
}

export function classifyTrailExplorerGitFile(file: TrailExplorerGitFile): TrailExplorerGitKind {
  if (file.deletions > 0 && file.insertions === 0) return "deleted";
  // Untracked files and directories arrive with 0/0 because they have no numstat.
  if (file.deletions === 0) return "added";
  return "modified";
}

export function trailExplorerPathIsChanged(
  filePath: string,
  files: ReadonlyArray<TrailExplorerGitFile>,
): boolean {
  const path = trailExplorerGitPath(filePath);
  return files.some((file) => {
    const changed = trailExplorerGitPath(file.path);
    return path === changed || path.startsWith(`${changed}/`);
  });
}

/** Git lists an untracked folder as one path; colour the files the tree has already loaded. */
export function expandTrailExplorerChangedFiles(
  files: ReadonlyArray<TrailExplorerGitFile>,
  entries: ReadonlyArray<{ readonly path: string; readonly kind: string }>,
): ReadonlyArray<TrailExplorerGitFile> {
  const known = new Set(files.map((file) => trailExplorerGitPath(file.path)));
  const expanded = files.map((file) => ({ ...file, path: trailExplorerGitPath(file.path) }));
  for (const entry of entries) {
    if (entry.kind !== "file" || known.has(entry.path)) continue;
    if (!trailExplorerPathIsChanged(entry.path, files)) continue;
    known.add(entry.path);
    expanded.push({ path: entry.path, insertions: 1, deletions: 0 });
  }
  return expanded;
}

export function trailExplorerGitEntries(
  files: ReadonlyArray<TrailExplorerGitFile>,
): ReadonlyArray<TrailExplorerGitEntry> {
  return files.map((file) => {
    const kind = classifyTrailExplorerGitFile(file);
    return {
      path: trailExplorerGitPath(file.path),
      kind,
      badge: kind === "added" ? "A" : kind === "deleted" ? "D" : "M",
    };
  });
}

export function trailExplorerChangedCount(files: ReadonlyArray<TrailExplorerGitFile>): number {
  return files.length;
}

export function trailExplorerFolderHasChanges(
  folderPath: string,
  files: ReadonlyArray<TrailExplorerGitFile>,
): boolean {
  const folder = trailExplorerGitPath(folderPath);
  const prefix = `${folder}/`;
  return files.some((file) => {
    const path = trailExplorerGitPath(file.path);
    return path === folder || path.startsWith(prefix) || folder.startsWith(`${path}/`);
  });
}
