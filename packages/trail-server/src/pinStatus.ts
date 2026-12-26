import type { OrchestrationV2RunStatus } from "@t3tools/contracts";
import type { TrailPinStatus } from "@t3tools/trail-contracts";

const WORKING: ReadonlySet<string> = new Set([
  "preparing",
  "queued",
  "starting",
  "running",
  "waiting",
]);

const STOPPED: ReadonlySet<string> = new Set(["interrupted", "cancelled", "rolled_back"]);

export function mapPinStatus(input: {
  readonly pendingRuntimeRequest: boolean;
  readonly runStatus: OrchestrationV2RunStatus | "idle" | null;
}): TrailPinStatus {
  if (input.pendingRuntimeRequest) return "needs_you";
  const status = input.runStatus;
  if (status === null || status === "idle") return "working";
  if (WORKING.has(status)) return "working";
  if (status === "completed") return "done";
  if (status === "failed") return "failed";
  if (STOPPED.has(status)) return "stopped";
  return "working";
}

export function isLoopbackPageUrl(pageUrl: string): boolean {
  try {
    const hostname = new URL(pageUrl).hostname.toLowerCase();
    return (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "[::1]" ||
      hostname === "::1" ||
      hostname.endsWith(".localhost")
    );
  } catch {
    return false;
  }
}

export function originFromPageUrl(pageUrl: string): string | null {
  try {
    return new URL(pageUrl).origin;
  } catch {
    return null;
  }
}

export function pathFromPageUrl(pageUrl: string): string {
  try {
    const url = new URL(pageUrl);
    return `${url.pathname}${url.search}`;
  } catch {
    return "/";
  }
}
