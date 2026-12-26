export type TrailUiMode = "agent" | "ide";

export function parseTrailUiMode(value: unknown): TrailUiMode {
  return value === "ide" ? "ide" : "agent";
}

export function nextTrailUiMode(mode: TrailUiMode): TrailUiMode {
  return mode === "agent" ? "ide" : "agent";
}

export function trailIdeWorkspaceKey(environmentId: string, cwd: string): string {
  return `${environmentId}\0${cwd}`;
}

export function parseTrailIdeWorkspaceKey(
  key: string,
): { readonly environmentId: string; readonly cwd: string } | null {
  const split = key.indexOf("\0");
  if (split <= 0 || split === key.length - 1) return null;
  return { environmentId: key.slice(0, split), cwd: key.slice(split + 1) };
}
