import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { parseTrailUiMode, type TrailUiMode } from "./trailUiMode.logic";

type TrailUiModeState = {
  mode: TrailUiMode;
  lastAgentPath: string;
  chatColumnOpen: boolean;
  narrowChatOpen: boolean;
  ideFolderOverride: string | null;
  setMode: (mode: TrailUiMode) => void;
  setLastAgentPath: (path: string) => void;
  setChatColumnOpen: (open: boolean) => void;
  setNarrowChatOpen: (open: boolean) => void;
  setIdeFolderOverride: (cwd: string | null) => void;
};

const TRAIL_UI_MODE_STORAGE_KEY = "trail.uiMode";

export const useTrailUiModeStore = create<TrailUiModeState>()(
  persist(
    (set) => ({
      mode: "agent",
      lastAgentPath: "/dashboard",
      chatColumnOpen: true,
      narrowChatOpen: false,
      ideFolderOverride: null,
      setMode: (mode) => set({ mode }),
      setLastAgentPath: (lastAgentPath) => set({ lastAgentPath }),
      setChatColumnOpen: (chatColumnOpen) => set({ chatColumnOpen }),
      setNarrowChatOpen: (narrowChatOpen) => set({ narrowChatOpen }),
      setIdeFolderOverride: (ideFolderOverride) => set({ ideFolderOverride }),
    }),
    {
      name: TRAIL_UI_MODE_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        mode: state.mode,
        lastAgentPath: state.lastAgentPath,
        chatColumnOpen: state.chatColumnOpen,
        ideFolderOverride: state.ideFolderOverride,
      }),
      merge: (persisted, current) => {
        const stored = persisted as Partial<TrailUiModeState> | undefined;
        return {
          ...current,
          mode: parseTrailUiMode(stored?.mode),
          lastAgentPath:
            typeof stored?.lastAgentPath === "string" && stored.lastAgentPath.length > 0
              ? stored.lastAgentPath
              : current.lastAgentPath,
          chatColumnOpen: stored?.chatColumnOpen !== false,
          ideFolderOverride:
            typeof stored?.ideFolderOverride === "string" && stored.ideFolderOverride.length > 0
              ? stored.ideFolderOverride
              : null,
        };
      },
    },
  ),
);
