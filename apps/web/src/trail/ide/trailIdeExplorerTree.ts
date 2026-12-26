import type { CSSProperties } from "react";

export { default as TRAIL_IDE_TREE_UNSAFE_CSS } from "./trailIdeExplorerTree.css?inline";

export function trailIdeExplorerTreeStyle(): CSSProperties {
  return {
    ["--trees-font-size-override" as string]: "13px",
    ["--trees-git-modified-color-override" as string]: "var(--warning)",
    ["--trees-git-added-color-override" as string]: "var(--success)",
    ["--trees-git-untracked-color-override" as string]: "var(--success)",
    ["--trees-status-modified-override" as string]: "var(--warning)",
    ["--trees-status-added-override" as string]: "var(--success)",
    ["--trees-status-untracked-override" as string]: "var(--success)",
  };
}
