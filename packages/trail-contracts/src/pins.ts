import * as Schema from "effect/Schema";

import {
  MessageId,
  ModelSelection,
  PickedElementPayloadSchema,
  ProjectId,
  ThreadId,
  TrimmedNonEmptyString,
  TrimmedString,
} from "@t3tools/contracts";

export const TRAIL_PINS_ROUTE_PREFIX = "/api/trail/pins";
export const TRAIL_PINS_MAX_COMMENT_CHARS = 8_000;
export const TRAIL_PINS_MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
export const TRAIL_PINS_CLIENT_LABEL = "Trail Pins (Chrome)";

export const TrailPinStatus = Schema.Literals([
  "working",
  "needs_you",
  "done",
  "failed",
  "stopped",
]);
export type TrailPinStatus = typeof TrailPinStatus.Type;

export const TrailPinThreadTarget = Schema.Struct({
  mode: Schema.Literal("thread"),
  threadId: ThreadId,
});
export type TrailPinThreadTarget = typeof TrailPinThreadTarget.Type;

export const TrailPinNewThreadTarget = Schema.Struct({
  mode: Schema.Literal("new"),
  projectId: ProjectId,
  workspace: Schema.Literals(["root", "worktree"]),
});
export type TrailPinNewThreadTarget = typeof TrailPinNewThreadTarget.Type;

export const TrailPinIssueTarget = Schema.Struct({
  mode: Schema.Literal("issue"),
  projectId: ProjectId,
  startThread: Schema.optional(Schema.Boolean),
});
export type TrailPinIssueTarget = typeof TrailPinIssueTarget.Type;

export const TrailPinTarget = Schema.Union([
  TrailPinThreadTarget,
  TrailPinNewThreadTarget,
  TrailPinIssueTarget,
]);
export type TrailPinTarget = typeof TrailPinTarget.Type;

export const TrailPinCreateManifest = Schema.Struct({
  clientPinId: TrimmedNonEmptyString.check(Schema.isMaxLength(128)),
  pageUrl: TrimmedNonEmptyString.check(Schema.isMaxLength(2048)),
  pageTitle: Schema.NullOr(TrimmedString.check(Schema.isMaxLength(512))),
  comment: TrimmedNonEmptyString.check(Schema.isMaxLength(TRAIL_PINS_MAX_COMMENT_CHARS)),
  element: PickedElementPayloadSchema,
  target: TrailPinTarget,
  modelSelection: Schema.optionalKey(ModelSelection),
});
export type TrailPinCreateManifest = typeof TrailPinCreateManifest.Type;

export const TrailPinReplyManifest = Schema.Struct({
  comment: TrimmedNonEmptyString.check(Schema.isMaxLength(TRAIL_PINS_MAX_COMMENT_CHARS)),
  modelSelection: Schema.optionalKey(ModelSelection),
});
export type TrailPinReplyManifest = typeof TrailPinReplyManifest.Type;

export const TrailPinPatch = Schema.Struct({
  resolved: Schema.Boolean,
});
export type TrailPinPatch = typeof TrailPinPatch.Type;

export const TrailPin = Schema.Struct({
  id: TrimmedNonEmptyString,
  clientPinId: TrimmedNonEmptyString,
  origin: TrimmedNonEmptyString,
  path: TrimmedString,
  pageUrl: TrimmedNonEmptyString,
  pageTitle: Schema.NullOr(TrimmedString),
  selector: Schema.NullOr(TrimmedString),
  comment: TrimmedString,
  componentName: Schema.NullOr(TrimmedString),
  projectId: ProjectId,
  threadId: Schema.NullOr(ThreadId),
  lastMessageId: Schema.NullOr(MessageId),
  createdAt: TrimmedNonEmptyString,
  resolvedAt: Schema.NullOr(TrimmedNonEmptyString),
  status: TrailPinStatus,
  assistantText: TrimmedString,
  threadTitle: TrimmedString,
  runId: Schema.NullOr(TrimmedNonEmptyString),
});
export type TrailPin = typeof TrailPin.Type;

export const TrailPinListResult = Schema.Struct({
  pins: Schema.Array(TrailPin),
});
export type TrailPinListResult = typeof TrailPinListResult.Type;

export const TrailPinMessage = Schema.Struct({
  id: TrimmedNonEmptyString,
  role: Schema.Literals(["user", "assistant"]),
  text: TrimmedString,
  createdAt: TrimmedNonEmptyString,
});
export type TrailPinMessage = typeof TrailPinMessage.Type;

export const TrailPinHistoryResult = Schema.Struct({
  messages: Schema.Array(TrailPinMessage),
});
export type TrailPinHistoryResult = typeof TrailPinHistoryResult.Type;

export const TrailPinCreateResult = Schema.Struct({
  pin: TrailPin,
  created: Schema.Boolean,
  issue: Schema.optional(
    Schema.Struct({
      key: TrimmedNonEmptyString,
      displayKey: TrimmedNonEmptyString,
      url: TrimmedNonEmptyString,
    }),
  ),
});
export type TrailPinCreateResult = typeof TrailPinCreateResult.Type;

export const TrailPinContextQuery = Schema.Struct({
  pageUrl: Schema.optional(TrimmedNonEmptyString.check(Schema.isMaxLength(2048))),
});
export type TrailPinContextQuery = typeof TrailPinContextQuery.Type;

export const TrailPinContextModel = Schema.Struct({
  instanceId: TrimmedNonEmptyString,
  model: TrimmedNonEmptyString,
  name: TrimmedNonEmptyString,
  providerName: TrimmedNonEmptyString,
});
export type TrailPinContextModel = typeof TrailPinContextModel.Type;

export const TrailPinContextProject = Schema.Struct({
  id: ProjectId,
  title: TrimmedNonEmptyString,
});
export type TrailPinContextProject = typeof TrailPinContextProject.Type;

export const TrailPinContextThread = Schema.Struct({
  id: ThreadId,
  projectId: ProjectId,
  title: TrimmedString.check(Schema.isMaxLength(512)),
  instanceId: Schema.optional(TrimmedNonEmptyString),
});
export type TrailPinContextThread = typeof TrailPinContextThread.Type;

export const TrailPinSuggestedTarget = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("thread"),
    threadId: ThreadId,
    projectId: ProjectId,
  }),
  Schema.Struct({
    kind: Schema.Literal("new"),
    projectId: ProjectId,
    workspace: Schema.Literals(["root", "worktree"]),
  }),
  Schema.Struct({
    kind: Schema.Literal("issue"),
    projectId: Schema.NullOr(ProjectId),
  }),
  Schema.Struct({
    kind: Schema.Literal("ask"),
  }),
]);
export type TrailPinSuggestedTarget = typeof TrailPinSuggestedTarget.Type;

export const TrailPinContextResult = Schema.Struct({
  environmentId: TrimmedNonEmptyString,
  loopback: Schema.Boolean,
  projects: Schema.Array(TrailPinContextProject),
  threads: Schema.Array(TrailPinContextThread),
  models: Schema.Array(TrailPinContextModel),
  defaultModel: Schema.NullOr(ModelSelection),
  lastModel: Schema.NullOr(ModelSelection),
  suggestedTarget: TrailPinSuggestedTarget,
  rememberedProjectId: Schema.NullOr(ProjectId),
});
export type TrailPinContextResult = typeof TrailPinContextResult.Type;

export const TrailPinEvent = Schema.Union([
  Schema.Struct({
    type: Schema.Literal("snapshot"),
    pins: Schema.Array(TrailPin),
  }),
  Schema.Struct({
    type: Schema.Literal("pin"),
    pin: TrailPin,
  }),
  Schema.Struct({
    type: Schema.Literal("removed"),
    id: TrimmedNonEmptyString,
  }),
  Schema.Struct({
    type: Schema.Literal("ping"),
  }),
]);
export type TrailPinEvent = typeof TrailPinEvent.Type;

export const TRAIL_PIN_FAILURE_REASONS = [
  "invalid",
  "unauthorized",
  "too_large",
  "unsupported_file",
  "rejected",
  "thread_not_found",
  "project_not_found",
  "pin_not_found",
  "issue_unavailable",
  "no_model",
  "empty",
  "needs_project",
] as const;

export class TrailPinAccessError extends Schema.TaggedError<TrailPinAccessError>()(
  "TrailPinAccessError",
  {
    reason: Schema.Literals(TRAIL_PIN_FAILURE_REASONS),
    message: Schema.optional(Schema.String),
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    switch (this.reason) {
      case "invalid":
        return "The pin request was not valid.";
      case "unauthorized":
        return "Pair with Trail before sending a pin.";
      case "too_large":
        return "The screenshot exceeds the size limit.";
      case "unsupported_file":
        return "Only PNG, JPEG, GIF, or WebP screenshots are supported.";
      case "rejected":
        return "The pin request was rejected.";
      case "thread_not_found":
        return "That thread was not found.";
      case "project_not_found":
        return "That project was not found.";
      case "pin_not_found":
        return "That pin was not found.";
      case "issue_unavailable":
        return "This project cannot file issues right now.";
      case "no_model":
        return "Choose a model before starting a thread.";
      case "empty":
        return "Add a comment.";
      case "needs_project":
        return "Choose a project for this site.";
      default:
        return "Could not update the pin.";
    }
  }
}
