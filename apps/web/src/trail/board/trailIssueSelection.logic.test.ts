import { describe, expect, it } from "vite-plus/test";

import { trailIssueSelectionFromSearch } from "./trailIssueSelection.logic";

describe("trailIssueSelectionFromSearch", () => {
  it("returns null until an issue is selected", () => {
    expect(trailIssueSelectionFromSearch({ status: "open", who: "all" })).toBeNull();
  });
});
