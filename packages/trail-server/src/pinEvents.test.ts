import { describe, expect, it } from "@effect/vitest";
import { MessageId, ProjectId, ThreadId } from "@t3tools/contracts";
import type { TrailPin } from "@t3tools/trail-contracts";

import {
  makePinWatchMemory,
  nextPinWatchEvents,
  rememberPinSnapshot,
  TRAIL_PIN_ASSISTANT_TEXT_INTERVAL_MS,
} from "./pinEvents.ts";

const pin = (overrides: Partial<TrailPin> = {}): TrailPin => ({
  id: "pin-1",
  clientPinId: "client-1",
  origin: "http://localhost:5173",
  path: "/",
  pageUrl: "http://localhost:5173/",
  pageTitle: "App",
  selector: "#save",
  comment: "Make this blue",
  componentName: "Button",
  projectId: ProjectId.make("project-a"),
  threadId: ThreadId.make("thread-a"),
  lastMessageId: MessageId.make("message-a"),
  createdAt: "2026-12-26T00:00:00.000Z",
  resolvedAt: null,
  status: "working",
  assistantText: "",
  threadTitle: "Pin: App",
  runId: "run-a",
  ...overrides,
});

describe("nextPinWatchEvents", () => {
  it("emits pin updates and removals after the connect snapshot", () => {
    const memory = makePinWatchMemory();
    const first = pin();
    rememberPinSnapshot(memory, [first], 1_000);
    expect(nextPinWatchEvents(memory, [pin({ status: "done" })], 1_100)).toEqual([
      { type: "pin", pin: pin({ status: "done" }) },
    ]);
    expect(nextPinWatchEvents(memory, [], 1_200)).toEqual([{ type: "removed", id: "pin-1" }]);
  });

  it("throttles assistant text to four updates a second", () => {
    const memory = makePinWatchMemory();
    rememberPinSnapshot(memory, [pin({ assistantText: "Hi" })], 1_000);
    expect(nextPinWatchEvents(memory, [pin({ assistantText: "Hi there" })], 1_000 + 100)).toEqual(
      [],
    );
    expect(
      nextPinWatchEvents(
        memory,
        [pin({ assistantText: "Hi there" })],
        1_000 + TRAIL_PIN_ASSISTANT_TEXT_INTERVAL_MS,
      ),
    ).toEqual([{ type: "pin", pin: pin({ assistantText: "Hi there" }) }]);
  });
});
