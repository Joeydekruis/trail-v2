import { pathIsAtOrUnder, rewritePathPrefix } from "../../components/files/filePath";

export type TrailIdeFileTab = {
  readonly relativePath: string;
  readonly revealLine: number | null;
  readonly revealRequestId: number;
  readonly kind: "file" | "diff";
};

export type TrailIdeFileTabsState = {
  readonly active: string | null;
  readonly tabs: readonly TrailIdeFileTab[];
};

export const EMPTY_TRAIL_IDE_FILE_TABS: TrailIdeFileTabsState = { active: null, tabs: [] };

export function trailIdeFileTabLabel(relativePath: string): string {
  const segments = relativePath.split("/");
  return segments[segments.length - 1] || relativePath;
}

function trailIdeDiffTabPath(relativePath: string): string {
  return `diff:${relativePath}`;
}

export function openTrailIdeFileTab(
  state: TrailIdeFileTabsState | undefined,
  relativePath: string,
  revealLine?: number,
  kind: TrailIdeFileTab["kind"] = "file",
): TrailIdeFileTabsState {
  const trimmed = relativePath.trim();
  if (!trimmed) {
    return state ?? EMPTY_TRAIL_IDE_FILE_TABS;
  }
  const tabPath = kind === "diff" ? trailIdeDiffTabPath(trimmed) : trimmed;
  const current = state ?? EMPTY_TRAIL_IDE_FILE_TABS;
  const existing = current.tabs.find((tab) => tab.relativePath === tabPath);
  const revealRequestId = (existing?.revealRequestId ?? 0) + (revealLine !== undefined ? 1 : 0);
  const nextTab: TrailIdeFileTab = {
    relativePath: tabPath,
    revealLine: revealLine ?? existing?.revealLine ?? null,
    revealRequestId: revealLine !== undefined ? revealRequestId : (existing?.revealRequestId ?? 0),
    kind,
  };
  const tabs = existing
    ? current.tabs.map((tab) => (tab.relativePath === tabPath ? nextTab : tab))
    : [...current.tabs, nextTab];
  return { active: tabPath, tabs };
}

export function closeTrailIdeFileTab(
  state: TrailIdeFileTabsState,
  relativePath: string,
): TrailIdeFileTabsState {
  const tabs = state.tabs.filter((tab) => tab.relativePath !== relativePath);
  if (tabs.length === 0) {
    return EMPTY_TRAIL_IDE_FILE_TABS;
  }
  if (state.active !== relativePath) {
    return { ...state, tabs };
  }
  const closedIndex = state.tabs.findIndex((tab) => tab.relativePath === relativePath);
  const next =
    tabs[Math.min(closedIndex, tabs.length - 1)]?.relativePath ??
    tabs[tabs.length - 1]?.relativePath ??
    null;
  return { active: next, tabs };
}

export function activateTrailIdeFileTab(
  state: TrailIdeFileTabsState | undefined,
  relativePath: string,
): TrailIdeFileTabsState {
  const current = state ?? EMPTY_TRAIL_IDE_FILE_TABS;
  if (!current.tabs.some((tab) => tab.relativePath === relativePath)) {
    return current;
  }
  return { ...current, active: relativePath };
}

export function trailIdeTabFilePath(tab: TrailIdeFileTab): string {
  return tab.kind === "diff" && tab.relativePath.startsWith("diff:")
    ? tab.relativePath.slice("diff:".length)
    : tab.relativePath;
}

function rewriteTrailIdeTabPath(tabPath: string, from: string, to: string): string {
  if (tabPath.startsWith("diff:")) {
    return `diff:${rewritePathPrefix(tabPath.slice("diff:".length), from, to)}`;
  }
  return rewritePathPrefix(tabPath, from, to);
}

export function renameTrailIdeFileTabs(
  state: TrailIdeFileTabsState,
  from: string,
  to: string,
): TrailIdeFileTabsState {
  const tabs = state.tabs.map((tab) => ({
    ...tab,
    relativePath: rewriteTrailIdeTabPath(tab.relativePath, from, to),
  }));
  return {
    active: state.active === null ? null : rewriteTrailIdeTabPath(state.active, from, to),
    tabs,
  };
}

export function deleteTrailIdeFileTabsUnder(
  state: TrailIdeFileTabsState,
  relativePath: string,
): TrailIdeFileTabsState {
  let next = state;
  for (const tab of state.tabs) {
    if (pathIsAtOrUnder(trailIdeTabFilePath(tab), relativePath)) {
      next = closeTrailIdeFileTab(next, tab.relativePath);
    }
  }
  return next;
}
