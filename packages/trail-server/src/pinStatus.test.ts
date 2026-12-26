import { describe, expect, it } from "@effect/vitest";

import { isLoopbackPageUrl, mapPinStatus } from "./pinStatus.ts";

describe("mapPinStatus", () => {
  it("lets a pending runtime request win over every run status", () => {
    expect(mapPinStatus({ pendingRuntimeRequest: true, runStatus: "completed" })).toBe("needs_you");
    expect(mapPinStatus({ pendingRuntimeRequest: true, runStatus: "running" })).toBe("needs_you");
  });

  it("maps in-flight run statuses to working", () => {
    for (const runStatus of ["preparing", "queued", "starting", "running", "waiting"] as const) {
      expect(mapPinStatus({ pendingRuntimeRequest: false, runStatus })).toBe("working");
    }
  });

  it("maps terminal run statuses", () => {
    expect(mapPinStatus({ pendingRuntimeRequest: false, runStatus: "completed" })).toBe("done");
    expect(mapPinStatus({ pendingRuntimeRequest: false, runStatus: "failed" })).toBe("failed");
    expect(mapPinStatus({ pendingRuntimeRequest: false, runStatus: "interrupted" })).toBe(
      "stopped",
    );
    expect(mapPinStatus({ pendingRuntimeRequest: false, runStatus: "cancelled" })).toBe("stopped");
    expect(mapPinStatus({ pendingRuntimeRequest: false, runStatus: "rolled_back" })).toBe(
      "stopped",
    );
  });
});

describe("isLoopbackPageUrl", () => {
  it("treats localhost hosts as loopback", () => {
    expect(isLoopbackPageUrl("http://localhost:5173/app")).toBe(true);
    expect(isLoopbackPageUrl("http://127.0.0.1:3000")).toBe(true);
    expect(isLoopbackPageUrl("http://app.localhost:5173")).toBe(true);
    expect(isLoopbackPageUrl("https://example.com")).toBe(false);
  });
});
