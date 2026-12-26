import { describe, expect, it } from "vite-plus/test";

import {
  closeTrailIdeFileTab,
  deleteTrailIdeFileTabsUnder,
  openTrailIdeFileTab,
  renameTrailIdeFileTabs,
  trailIdeFileTabLabel,
} from "./trailIdeFileTabs.logic";

describe("trailIdeFileTabs.logic", () => {
  it("labels a tab from the final path segment", () => {
    expect(trailIdeFileTabLabel("apps/web/src/main.ts")).toBe("main.ts");
  });

  it("opens a file without a chat tab", () => {
    const next = openTrailIdeFileTab(undefined, "README.md");
    expect(next.active).toBe("README.md");
    expect(next.tabs).toHaveLength(1);
  });

  it("clears the editor when the last tab closes", () => {
    const open = openTrailIdeFileTab(undefined, "a.ts");
    expect(closeTrailIdeFileTab(open, "a.ts")).toEqual({ active: null, tabs: [] });
  });

  it("rewrites open tabs when a file or folder is renamed", () => {
    const open = openTrailIdeFileTab(openTrailIdeFileTab(undefined, "src/a.ts"), "src/b.ts");
    const renamed = renameTrailIdeFileTabs(open, "src", "lib");
    expect(renamed.tabs.map((tab) => tab.relativePath)).toEqual(["lib/a.ts", "lib/b.ts"]);
    expect(renamed.active).toBe("lib/b.ts");
  });

  it("closes tabs under a deleted folder", () => {
    const open = openTrailIdeFileTab(openTrailIdeFileTab(undefined, "src/a.ts"), "README.md");
    expect(deleteTrailIdeFileTabsUnder(open, "src").tabs.map((tab) => tab.relativePath)).toEqual([
      "README.md",
    ]);
  });
});
