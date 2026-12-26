import { describe, expect, it } from "vite-plus/test";

import {
  classifyTrailExplorerGitFile,
  trailExplorerChangedCount,
  trailExplorerFolderHasChanges,
  trailExplorerGitEntries,
} from "./trailExplorerGitStatus.logic";

describe("trailExplorerGitStatus.logic", () => {
  it("marks insertion-only files as added and the rest as modified", () => {
    expect(classifyTrailExplorerGitFile({ path: "a.ts", insertions: 4, deletions: 0 })).toBe(
      "added",
    );
    expect(classifyTrailExplorerGitFile({ path: "b.ts", insertions: 1, deletions: 2 })).toBe(
      "modified",
    );
    expect(classifyTrailExplorerGitFile({ path: "c.ts", insertions: 0, deletions: 0 })).toBe(
      "added",
    );
  });

  it("counts changed files and folder membership", () => {
    const files = [
      { path: "apps/web/src/main.ts", insertions: 2, deletions: 1 },
      { path: "README.md", insertions: 3, deletions: 0 },
    ];
    expect(trailExplorerChangedCount(files)).toBe(2);
    expect(trailExplorerFolderHasChanges("apps/web", files)).toBe(true);
    expect(trailExplorerFolderHasChanges("docs", files)).toBe(false);
    expect(trailExplorerGitEntries(files)[1]?.badge).toBe("A");
    expect(
      trailExplorerFolderHasChanges("apps/web/src/trail/ide", [
        { path: "apps/web/src/trail/ide/", insertions: 0, deletions: 0 },
      ]),
    ).toBe(true);
  });
});
