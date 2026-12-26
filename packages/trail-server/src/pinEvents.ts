import type { TrailPin, TrailPinEvent } from "@t3tools/trail-contracts";

export const TRAIL_PIN_ASSISTANT_TEXT_INTERVAL_MS = 250;

export interface PinWatchMemory {
  readonly known: Map<string, TrailPin>;
  readonly lastTextAt: Map<string, number>;
}

export function makePinWatchMemory(): PinWatchMemory {
  return { known: new Map(), lastTextAt: new Map() };
}

export function rememberPinSnapshot(
  memory: PinWatchMemory,
  pins: ReadonlyArray<TrailPin>,
  now: number,
): void {
  memory.known.clear();
  memory.lastTextAt.clear();
  for (const pin of pins) {
    memory.known.set(pin.id, pin);
    memory.lastTextAt.set(pin.id, now);
  }
}

function samePinExceptAssistantText(previous: TrailPin, next: TrailPin): boolean {
  return (
    previous.status === next.status &&
    previous.resolvedAt === next.resolvedAt &&
    previous.runId === next.runId &&
    previous.lastMessageId === next.lastMessageId &&
    previous.comment === next.comment &&
    previous.threadTitle === next.threadTitle &&
    previous.selector === next.selector &&
    previous.componentName === next.componentName
  );
}

export function nextPinWatchEvents(
  memory: PinWatchMemory,
  pins: ReadonlyArray<TrailPin>,
  now: number,
): ReadonlyArray<TrailPinEvent> {
  const events: TrailPinEvent[] = [];
  const nextIds = new Set(pins.map((pin) => pin.id));

  for (const pin of pins) {
    const previous = memory.known.get(pin.id);
    if (previous === undefined) {
      memory.known.set(pin.id, pin);
      memory.lastTextAt.set(pin.id, now);
      events.push({ type: "pin", pin });
      continue;
    }
    if (samePinExceptAssistantText(previous, pin) && previous.assistantText === pin.assistantText) {
      continue;
    }
    const textOnly =
      samePinExceptAssistantText(previous, pin) && previous.assistantText !== pin.assistantText;
    const lastTextAt = memory.lastTextAt.get(pin.id);
    if (
      textOnly &&
      lastTextAt !== undefined &&
      now - lastTextAt < TRAIL_PIN_ASSISTANT_TEXT_INTERVAL_MS
    ) {
      continue;
    }
    memory.known.set(pin.id, pin);
    memory.lastTextAt.set(pin.id, now);
    events.push({ type: "pin", pin });
  }

  for (const id of memory.known.keys()) {
    if (nextIds.has(id)) continue;
    memory.known.delete(id);
    memory.lastTextAt.delete(id);
    events.push({ type: "removed", id });
  }

  return events;
}
