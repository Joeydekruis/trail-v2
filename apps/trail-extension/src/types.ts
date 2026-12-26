export interface PickedElementWire {
  readonly pageUrl: string;
  readonly pageTitle: string | null;
  readonly tagName: string;
  readonly selector: string | null;
  readonly htmlPreview: string;
  readonly componentName: string | null;
  readonly source: {
    readonly functionName: string | null;
    readonly fileName: string | null;
    readonly lineNumber: number | null;
    readonly columnNumber: number | null;
  } | null;
  readonly stack: ReadonlyArray<{
    readonly functionName: string | null;
    readonly fileName: string | null;
    readonly lineNumber: number | null;
    readonly columnNumber: number | null;
  }>;
  readonly styles: string;
  readonly pickedAt: string;
}

export interface PinModel {
  readonly instanceId: string;
  readonly model: string;
  readonly name: string;
  readonly providerName: string;
}

export interface PinRecord {
  readonly id: string;
  readonly clientPinId: string;
  readonly origin: string;
  readonly path: string;
  readonly pageUrl: string;
  readonly pageTitle: string | null;
  readonly selector: string | null;
  readonly comment: string;
  readonly componentName: string | null;
  readonly projectId: string;
  readonly threadId: string | null;
  readonly lastMessageId: string | null;
  readonly createdAt: string;
  readonly resolvedAt: string | null;
  readonly status: "working" | "needs_you" | "done" | "failed" | "stopped";
  readonly assistantText: string;
  readonly threadTitle: string;
  readonly runId: string | null;
}

export interface PinContext {
  readonly environmentId: string;
  readonly loopback: boolean;
  readonly projects: ReadonlyArray<{ readonly id: string; readonly title: string }>;
  readonly threads: ReadonlyArray<{
    readonly id: string;
    readonly projectId: string;
    readonly title: string;
    readonly instanceId?: string;
  }>;
  readonly models: ReadonlyArray<PinModel>;
  readonly defaultModel: { readonly instanceId: string; readonly model: string } | null;
  readonly lastModel: { readonly instanceId: string; readonly model: string } | null;
  readonly suggestedTarget:
    | { readonly kind: "thread"; readonly threadId: string; readonly projectId: string }
    | { readonly kind: "new"; readonly projectId: string; readonly workspace: "root" | "worktree" }
    | { readonly kind: "issue"; readonly projectId: string | null }
    | { readonly kind: "ask" };
  readonly rememberedProjectId: string | null;
}

export type PinTarget =
  | { readonly mode: "thread"; readonly threadId: string }
  | { readonly mode: "new"; readonly projectId: string; readonly workspace: "root" | "worktree" }
  | { readonly mode: "issue"; readonly projectId: string; readonly startThread?: boolean };

export const MESSAGE_TYPES = [
  "trail-pins:toggle",
  "trail-pins:open-panel",
  "trail-pins:capture",
  "trail-pins:request",
  "trail-pins:pair",
  "trail-pins:unpair",
  "trail-pins:status",
  "trail-pins:page",
  "trail-pins:pins",
  "trail-pins:ensure-site",
  "trail-pins:last-model",
  "trail-pins:remember-model",
] as const;

export type MessageType = (typeof MESSAGE_TYPES)[number];

export function isMessageType(value: unknown): value is MessageType {
  return typeof value === "string" && (MESSAGE_TYPES as ReadonlyArray<string>).includes(value);
}
