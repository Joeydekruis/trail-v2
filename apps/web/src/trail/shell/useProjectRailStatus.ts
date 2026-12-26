import { filterVisibleThreadListThreads } from "@t3tools/client-runtime/state/thread-list";
import type { ScopedProjectRef } from "@t3tools/contracts";

import { useDelegatedUnderParent, useQuietThreadShells } from "../../state/entities";
import { useUiStateStore } from "../../uiStateStore";

import {
  summarizeProjectRailStatus,
  type ProjectRailStatusSummary,
} from "./projectRailStatus.logic";

export function useProjectRailStatus(
  memberProjectRefs: ReadonlyArray<ScopedProjectRef>,
): ProjectRailStatusSummary {
  const threads = useQuietThreadShells();
  const delegatedUnderParent = useDelegatedUnderParent();
  const lastVisitedAtByThreadKey = useUiStateStore((store) => store.threadLastVisitedAtById);
  return summarizeProjectRailStatus({
    threads: filterVisibleThreadListThreads(threads, { delegatedUnderParent }),
    memberProjectRefs,
    lastVisitedAtByThreadKey,
  });
}
