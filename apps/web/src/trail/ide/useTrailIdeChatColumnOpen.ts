import { useEffect } from "react";

import { useMediaQuery } from "../../hooks/useMediaQuery";

import { useTrailUiModeStore } from "./trailUiModeStore";

const NARROW_QUERY = "(max-width: 1099px)";

/** Below ~1100px the chat column starts collapsed; the header toggle can still open it. */
export function useTrailIdeChatColumnOpen(): {
  readonly open: boolean;
  readonly toggle: () => void;
} {
  const storedOpen = useTrailUiModeStore((store) => store.chatColumnOpen);
  const setChatColumnOpen = useTrailUiModeStore((store) => store.setChatColumnOpen);
  const narrowOpen = useTrailUiModeStore((store) => store.narrowChatOpen);
  const setNarrowChatOpen = useTrailUiModeStore((store) => store.setNarrowChatOpen);
  const narrow = useMediaQuery(NARROW_QUERY);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- leaving a narrow window drops the temporary open override
  useEffect(() => {
    if (!narrow) setNarrowChatOpen(false);
  }, [narrow, setNarrowChatOpen]);

  return {
    open: narrow ? narrowOpen : storedOpen,
    toggle: () => {
      if (narrow) {
        setNarrowChatOpen(!narrowOpen);
        return;
      }
      setChatColumnOpen(!storedOpen);
    },
  };
}
