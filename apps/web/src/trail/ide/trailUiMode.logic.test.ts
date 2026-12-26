import { describe, expect, it } from "vite-plus/test";

import {
  nextTrailUiMode,
  parseTrailIdeWorkspaceKey,
  parseTrailUiMode,
  trailIdeWorkspaceKey,
} from "./trailUiMode.logic";

describe("trailUiMode.logic", () => {
  it("treats unknown stored values as agent mode", () => {
    expect(parseTrailUiMode("ide")).toBe("ide");
    expect(parseTrailUiMode("files")).toBe("agent");
    expect(parseTrailUiMode(undefined)).toBe("agent");
  });

  it("toggles between agent and ide", () => {
    expect(nextTrailUiMode("agent")).toBe("ide");
    expect(nextTrailUiMode("ide")).toBe("agent");
  });

  it("round-trips a workspace key", () => {
    const key = trailIdeWorkspaceKey("env_local", "/repo");
    expect(parseTrailIdeWorkspaceKey(key)).toEqual({ environmentId: "env_local", cwd: "/repo" });
  });
});
