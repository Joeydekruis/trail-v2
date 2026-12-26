import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import {
  activateTrailIdeFileTab,
  closeTrailIdeFileTab,
  deleteTrailIdeFileTabsUnder,
  EMPTY_TRAIL_IDE_FILE_TABS,
  openTrailIdeFileTab,
  renameTrailIdeFileTabs,
  type TrailIdeFileTabsState,
} from "./trailIdeFileTabs.logic";

type Store = {
  readonly byWorkspaceKey: Readonly<Record<string, TrailIdeFileTabsState>>;
  readonly pathRevisionByWorkspaceKey: Readonly<Record<string, number>>;
  openFile: (workspaceKey: string, relativePath: string, line?: number) => void;
  openDiff: (workspaceKey: string, relativePath: string) => void;
  activate: (workspaceKey: string, relativePath: string) => void;
  close: (workspaceKey: string, relativePath: string) => void;
  renamePath: (workspaceKey: string, from: string, to: string) => void;
  deletePath: (workspaceKey: string, relativePath: string) => void;
  read: (workspaceKey: string) => TrailIdeFileTabsState;
};

function nextPathRevision(
  revisions: Readonly<Record<string, number>>,
  workspaceKey: string,
): Record<string, number> {
  return { ...revisions, [workspaceKey]: (revisions[workspaceKey] ?? 0) + 1 };
}

const TRAIL_IDE_FILE_TABS_STORAGE_KEY = "trail.ideFileTabs";

export const useTrailIdeFileTabsStore = create<Store>()(
  persist(
    (set, get) => ({
      byWorkspaceKey: {},
      pathRevisionByWorkspaceKey: {},
      read: (workspaceKey) => get().byWorkspaceKey[workspaceKey] ?? EMPTY_TRAIL_IDE_FILE_TABS,
      openFile: (workspaceKey, relativePath, line) => {
        const current = get().byWorkspaceKey[workspaceKey];
        const next = openTrailIdeFileTab(current, relativePath, line, "file");
        set({ byWorkspaceKey: { ...get().byWorkspaceKey, [workspaceKey]: next } });
      },
      openDiff: (workspaceKey, relativePath) => {
        const current = get().byWorkspaceKey[workspaceKey];
        const next = openTrailIdeFileTab(current, relativePath, undefined, "diff");
        set({ byWorkspaceKey: { ...get().byWorkspaceKey, [workspaceKey]: next } });
      },
      activate: (workspaceKey, relativePath) => {
        const current = get().byWorkspaceKey[workspaceKey];
        set({
          byWorkspaceKey: {
            ...get().byWorkspaceKey,
            [workspaceKey]: activateTrailIdeFileTab(current, relativePath),
          },
        });
      },
      close: (workspaceKey, relativePath) => {
        const current = get().byWorkspaceKey[workspaceKey];
        if (!current || current.tabs.length === 0) return;
        set({
          byWorkspaceKey: {
            ...get().byWorkspaceKey,
            [workspaceKey]: closeTrailIdeFileTab(current, relativePath),
          },
        });
      },
      renamePath: (workspaceKey, from, to) => {
        const current = get().byWorkspaceKey[workspaceKey];
        set({
          byWorkspaceKey:
            current && current.tabs.length > 0
              ? {
                  ...get().byWorkspaceKey,
                  [workspaceKey]: renameTrailIdeFileTabs(current, from, to),
                }
              : get().byWorkspaceKey,
          pathRevisionByWorkspaceKey: nextPathRevision(
            get().pathRevisionByWorkspaceKey,
            workspaceKey,
          ),
        });
      },
      deletePath: (workspaceKey, relativePath) => {
        const current = get().byWorkspaceKey[workspaceKey];
        set({
          byWorkspaceKey:
            current && current.tabs.length > 0
              ? {
                  ...get().byWorkspaceKey,
                  [workspaceKey]: deleteTrailIdeFileTabsUnder(current, relativePath),
                }
              : get().byWorkspaceKey,
          pathRevisionByWorkspaceKey: nextPathRevision(
            get().pathRevisionByWorkspaceKey,
            workspaceKey,
          ),
        });
      },
    }),
    {
      name: TRAIL_IDE_FILE_TABS_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ byWorkspaceKey: state.byWorkspaceKey }),
    },
  ),
);
