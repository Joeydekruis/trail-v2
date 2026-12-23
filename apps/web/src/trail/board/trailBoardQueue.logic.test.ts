import type { EnvironmentIssueEntry } from "@t3tools/client-runtime/issue-list";
import { describe, expect, it } from "vite-plus/test";

import {
  applyOptimisticColumnMoves,
  hasInProgressMutex,
  issueEntryIdentityKey,
  issueLabelSignature,
  pickNextOpenTodo,
  projectIssueBoardRows,
} from "./trailBoardQueue.logic";

const open = { category: "open" as const };

function row(
  key: string,
  labels: ReadonlyArray<string>,
  environmentId = "env",
): EnvironmentIssueEntry {
  return {
    environmentId,
    projectId: "proj",
    tracker: "github",
    host: "",
    scope: "o/r",
    key,
    displayKey: key,
    title: key,
    url: "",
    labels: labels.map((name) => ({ name })),
    state: open,
  } as unknown as EnvironmentIssueEntry;
}

describe("trailBoardQueue", () => {
  it("picks the next Todo using projected review state before GitHub refresh", () => {
    const first = row("1", ["status:in-progress"]);
    const second = row("2", ["status:todo"]);
    const projected = projectIssueBoardRows([first, second], first, "review");
    expect(hasInProgressMutex(projected)).toBe(false);
    expect(pickNextOpenTodo(projected)?.key).toBe("2");
  });

  it("shows a pending move only while the row still matches the one it was made from", () => {
    const backlog = row("1", []);
    const moves = new Map([
      [
        issueEntryIdentityKey(backlog),
        { column: "todo" as const, baseSignature: issueLabelSignature(backlog) },
      ],
    ]);
    const [moved] = applyOptimisticColumnMoves([backlog], moves);
    expect(moved!.labels.map((label) => label.name)).toEqual(["status:todo"]);

    const refreshed = row("1", ["status:review"]);
    expect(applyOptimisticColumnMoves([refreshed], moves)).toEqual([refreshed]);
  });

  it("keeps the mutex while in-progress is not released", () => {
    const first = row("1", ["status:in-progress"]);
    const second = row("2", ["status:todo"]);
    expect(hasInProgressMutex([first, second])).toBe(true);
    expect(hasInProgressMutex([first, second], first)).toBe(false);
  });
});
