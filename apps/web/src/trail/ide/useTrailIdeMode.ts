import { useMediaQuery } from "../../hooks/useMediaQuery";

import { useTrailUiModeStore } from "./trailUiModeStore";

/** IDE mode is a wide-screen layout; mobile web stays in Agent mode. */
export function useTrailIdeModeActive(): boolean {
  const isMobile = useMediaQuery("max-md");
  const mode = useTrailUiModeStore((store) => store.mode);
  return !isMobile && mode === "ide";
}
