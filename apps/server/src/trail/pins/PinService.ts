import {
  ChatAttachmentId,
  CommandId,
  MessageId,
  ProjectId,
  RunId,
  ThreadId,
  type ChatImageAttachment,
  type ModelSelection,
  type OrchestrationV2Run,
  type OrchestrationV2ThreadProjection,
  type ThreadIssueKey,
} from "@t3tools/contracts";
import {
  TrailPinAccessError,
  type TrailPin,
  type TrailPinContextQuery,
  type TrailPinContextResult,
  type TrailPinCreateManifest,
  type TrailPinCreateResult,
  type TrailPinEvent,
  type TrailPinHistoryResult,
  type TrailPinReplyManifest,
} from "@t3tools/trail-contracts";
import {
  buildFeedbackIssueBody,
  buildFeedbackTurnPayload,
  isLoopbackPageUrl,
  makePinWatchMemory,
  mapPinStatus,
  nextPinWatchEvents,
  originFromPageUrl,
  pathFromPageUrl,
  rememberPinSnapshot,
  suggestPinTarget,
  wireAnnotationToPreviewPayload,
} from "@t3tools/trail-server";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as SqlClient from "effect/sql/SqlClient";
import * as SqlSchema from "effect/sql/SqlSchema";

import {
  attachmentFileExtension,
  createAttachmentId,
  resolveAttachmentPath,
} from "../../attachmentStore.ts";
import * as ServerConfig from "../../config.ts";
import * as ServerEnvironment from "../../environment/ServerEnvironment.ts";
import {
  classifyGuestUploads,
  type GuestUpload,
  GUEST_UPLOAD_HEADER_BYTES,
  type InspectedGuestUpload,
} from "../../guest/guestAttachments.ts";
import * as IssueService from "../../issue/IssueService.ts";
import * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import { ProjectionStoreV2 } from "../../orchestration-v2/ProjectionStore.ts";
import { ProjectStoreV2 } from "../../orchestration-v2/ProjectStore.ts";
import * as ThreadIssueService from "../../orchestration-v2/ThreadIssueService.ts";
import * as ThreadLaunch from "../../orchestration-v2/ThreadLaunchService.ts";
import * as ThreadManagement from "../../orchestration-v2/ThreadManagementService.ts";
import * as ThreadMessageIntake from "../../orchestration-v2/ThreadMessageIntake.ts";
import * as PortScanner from "../../preview/PortScanner.ts";
import * as DocumentText from "../../provider/DocumentText.ts";
import * as ProviderRegistry from "../../provider/ProviderRegistry.ts";
import * as ProjectService from "../../project/ProjectService.ts";
import * as ServerSettings from "../../serverSettings.ts";
import { resolvePinThreadLaunch } from "./pinThreadLaunch.ts";

export interface PinScreenshotUpload {
  readonly upload: GuestUpload;
}

const PinRow = Schema.Struct({
  id: Schema.String,
  clientPinId: Schema.String,
  origin: Schema.String,
  path: Schema.String,
  pageUrl: Schema.String,
  pageTitle: Schema.NullOr(Schema.String),
  selector: Schema.NullOr(Schema.String),
  comment: Schema.String,
  componentName: Schema.NullOr(Schema.String),
  projectId: Schema.String,
  threadId: Schema.NullOr(Schema.String),
  lastMessageId: Schema.NullOr(Schema.String),
  createdAt: Schema.String,
  resolvedAt: Schema.NullOr(Schema.String),
});

const SiteRow = Schema.Struct({
  origin: Schema.String,
  projectId: Schema.String,
});

const isTrailPinAccessError = Schema.is(TrailPinAccessError);

const rejected = (cause: unknown) => new TrailPinAccessError({ reason: "rejected", cause });

const asPinError = (cause: unknown) => (isTrailPinAccessError(cause) ? cause : rejected(cause));

const mapRejected = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  effect.pipe(Effect.mapError(rejected));

export class PinService extends Context.Service<
  PinService,
  {
    readonly context: (
      query: TrailPinContextQuery,
    ) => Effect.Effect<TrailPinContextResult, TrailPinAccessError>;
    readonly list: (origin: string) => Effect.Effect<ReadonlyArray<TrailPin>, TrailPinAccessError>;
    readonly history: (pinId: string) => Effect.Effect<TrailPinHistoryResult, TrailPinAccessError>;
    readonly create: (
      manifest: TrailPinCreateManifest,
      screenshot: PinScreenshotUpload | null,
    ) => Effect.Effect<TrailPinCreateResult, TrailPinAccessError>;
    readonly reply: (
      pinId: string,
      manifest: TrailPinReplyManifest,
    ) => Effect.Effect<TrailPin, TrailPinAccessError>;
    readonly interrupt: (pinId: string) => Effect.Effect<TrailPin, TrailPinAccessError>;
    readonly setResolved: (
      pinId: string,
      resolved: boolean,
    ) => Effect.Effect<TrailPin, TrailPinAccessError>;
    readonly remove: (pinId: string) => Effect.Effect<void, TrailPinAccessError>;
    readonly watch: (origin: string) => Stream.Stream<TrailPinEvent, TrailPinAccessError>;
  }
>()("t3/trail/pins/PinService") {}

const make = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const projections = yield* ProjectionStoreV2;
  const projectStore = yield* ProjectStoreV2;
  const threadManagement = yield* ThreadManagement.ThreadManagementService;
  const fileSystem = yield* FileSystem.FileSystem;
  const config = yield* ServerConfig.ServerConfig;
  const documents = yield* DocumentText.DocumentText;
  const random = yield* SecureRandom.SecureRandom;
  const issues = yield* IssueService.IssueService;
  const threadIssues = yield* ThreadIssueService.ThreadIssueService;
  const projects = yield* ProjectService.ProjectService;
  const settings = yield* ServerSettings.ServerSettingsService;
  const providers = yield* ProviderRegistry.ProviderRegistry;
  const launches = yield* ThreadLaunch.ThreadLaunchService;
  const ports = yield* PortScanner.PortDiscovery;
  const environment = yield* ServerEnvironment.ServerEnvironment;

  yield* sql`
    CREATE TABLE IF NOT EXISTS trail_pins (
      id TEXT PRIMARY KEY,
      client_pin_id TEXT NOT NULL UNIQUE,
      origin TEXT NOT NULL,
      path TEXT NOT NULL,
      page_url TEXT NOT NULL,
      page_title TEXT,
      selector TEXT,
      comment TEXT NOT NULL,
      component_name TEXT,
      project_id TEXT NOT NULL,
      thread_id TEXT,
      last_message_id TEXT,
      created_at TEXT NOT NULL,
      resolved_at TEXT
    )
  `.pipe(Effect.mapError(rejected));
  yield* sql`
    CREATE TABLE IF NOT EXISTS trail_pin_sites (
      origin TEXT PRIMARY KEY,
      project_id TEXT NOT NULL
    )
  `.pipe(Effect.mapError(rejected));

  const selectPinColumns = sql`
    id,
    client_pin_id AS "clientPinId",
    origin,
    path,
    page_url AS "pageUrl",
    page_title AS "pageTitle",
    selector,
    comment,
    component_name AS "componentName",
    project_id AS "projectId",
    thread_id AS "threadId",
    last_message_id AS "lastMessageId",
    created_at AS "createdAt",
    resolved_at AS "resolvedAt"
  `;

  const listPinRows = SqlSchema.findAll({
    Request: Schema.String,
    Result: PinRow,
    execute: (origin) =>
      sql`SELECT ${selectPinColumns} FROM trail_pins WHERE origin = ${origin} ORDER BY created_at ASC`,
  });
  const findPinById = SqlSchema.findAll({
    Request: Schema.String,
    Result: PinRow,
    execute: (id) => sql`SELECT ${selectPinColumns} FROM trail_pins WHERE id = ${id} LIMIT 1`,
  });
  const findPinByClientId = SqlSchema.findAll({
    Request: Schema.String,
    Result: PinRow,
    execute: (clientPinId) =>
      sql`SELECT ${selectPinColumns} FROM trail_pins WHERE client_pin_id = ${clientPinId} LIMIT 1`,
  });
  const findSite = SqlSchema.findAll({
    Request: Schema.String,
    Result: SiteRow,
    execute: (origin) =>
      sql`SELECT origin, project_id AS "projectId" FROM trail_pin_sites WHERE origin = ${origin} LIMIT 1`,
  });

  const commandId = Effect.fnUntraced(function* (label: string) {
    return CommandId.make(`server:trail-pins:${label}:${yield* random.uuidV4()}`);
  });

  const inspectUpload = Effect.fn("PinService.inspectUpload")(function* (upload: GuestUpload) {
    const info = yield* fileSystem.stat(upload.path);
    const file = yield* fileSystem.open(upload.path, { flag: "r" });
    const header = yield* file
      .readAlloc(GUEST_UPLOAD_HEADER_BYTES)
      .pipe(Effect.map((chunk) => (chunk._tag === "Some" ? chunk.value : new Uint8Array())));
    return {
      ...upload,
      sizeBytes: Number(info.size),
      header,
    } satisfies InspectedGuestUpload;
  });

  const storeScreenshot = Effect.fn("PinService.storeScreenshot")(function* (
    threadId: ThreadId,
    screenshot: PinScreenshotUpload,
  ) {
    const inspected = yield* inspectUpload(screenshot.upload).pipe(Effect.scoped);
    const classified = classifyGuestUploads([inspected]);
    if (!classified.ok) {
      return yield* new TrailPinAccessError({
        reason: classified.reason === "too_many_files" ? "rejected" : classified.reason,
      });
    }
    const draft = classified.attachments[0];
    if (draft === undefined) return yield* rejected("missing screenshot");
    const id = createAttachmentId(
      threadId,
      draft.type === "file" ? attachmentFileExtension(draft.name) : undefined,
    );
    if (id === null) return yield* rejected("invalid attachment id");
    const attachment: ChatImageAttachment = {
      type: "image",
      id: ChatAttachmentId.make(id),
      name: draft.name,
      mimeType: draft.mimeType,
      sizeBytes: draft.sizeBytes,
    };
    const path = resolveAttachmentPath({ attachmentsDir: config.attachmentsDir, attachment });
    if (path === null) return yield* rejected("invalid attachment path");
    yield* fileSystem.makeDirectory(config.attachmentsDir, { recursive: true });
    yield* fileSystem.copyFile(screenshot.upload.path, path);
    yield* documents.ensure(path);
    return attachment;
  });

  const pinRun = (
    projection: OrchestrationV2ThreadProjection,
    lastMessageId: string | null,
  ): OrchestrationV2Run | null => {
    if (lastMessageId === null) return projection.runs.at(-1) ?? null;
    return (
      projection.runs.find((run) => String(run.userMessageId) === lastMessageId) ??
      projection.runs.at(-1) ??
      null
    );
  };

  const hydrate = Effect.fn("PinService.hydrate")(function* (row: typeof PinRow.Type) {
    let status = mapPinStatus({ pendingRuntimeRequest: false, runStatus: null });
    let assistantText = "";
    let threadTitle = "";
    let runId: string | null = null;
    if (row.threadId !== null) {
      const projection = yield* projections
        .getThreadProjection(ThreadId.make(row.threadId))
        .pipe(Effect.option);
      if (projection._tag === "Some") {
        const thread = projection.value.thread;
        if (thread.deletedAt !== null) {
          yield* sql`DELETE FROM trail_pins WHERE id = ${row.id}`;
          return null;
        }
        threadTitle = thread.title;
        const run = pinRun(projection.value, row.lastMessageId);
        runId = run === null ? null : String(run.id);
        const pending = projection.value.runtimeRequests.some(
          (request) => request.status === "pending",
        );
        status = mapPinStatus({
          pendingRuntimeRequest: pending,
          runStatus: run?.status ?? null,
        });
        const assistant = [...projection.value.messages]
          .reverse()
          .find(
            (message) =>
              message.role === "assistant" &&
              (run === null || message.runId === run.id) &&
              message.text.trim().length > 0,
          );
        assistantText = assistant?.text ?? "";
      }
    }
    return {
      id: row.id,
      clientPinId: row.clientPinId,
      origin: row.origin,
      path: row.path,
      pageUrl: row.pageUrl,
      pageTitle: row.pageTitle,
      selector: row.selector,
      comment: row.comment,
      componentName: row.componentName,
      projectId: ProjectId.make(row.projectId),
      threadId: row.threadId === null ? null : ThreadId.make(row.threadId),
      lastMessageId: row.lastMessageId === null ? null : MessageId.make(row.lastMessageId),
      createdAt: row.createdAt,
      resolvedAt: row.resolvedAt,
      status,
      assistantText,
      threadTitle,
      runId,
    } satisfies TrailPin;
  });

  const requirePin = Effect.fn("PinService.requirePin")(function* (pinId: string) {
    const rows = yield* mapRejected(findPinById(pinId));
    const row = rows[0];
    if (row === undefined) return yield* new TrailPinAccessError({ reason: "pin_not_found" });
    const pin = yield* mapRejected(hydrate(row));
    if (pin === null) return yield* new TrailPinAccessError({ reason: "pin_not_found" });
    return { row, pin };
  });

  const list = Effect.fn("PinService.list")(function* (origin: string) {
    const rows = yield* mapRejected(listPinRows(origin));
    const pins: TrailPin[] = [];
    for (const row of rows) {
      const pin = yield* mapRejected(hydrate(row));
      if (pin !== null) pins.push(pin);
    }
    return pins;
  });

  const history = Effect.fn("PinService.history")(function* (pinId: string) {
    const { row } = yield* requirePin(pinId);
    if (row.threadId === null) return { messages: [] };
    const projection = yield* projections
      .getThreadProjection(ThreadId.make(row.threadId))
      .pipe(Effect.option);
    if (projection._tag === "None") return { messages: [] };
    const since = Date.parse(row.createdAt);
    const conversation = projection.value.messages.filter(
      (message) =>
        (message.role === "user" || message.role === "assistant") &&
        message.text.trim() !== "" &&
        DateTime.toEpochMillis(message.createdAt) >= since,
    );
    // The first user message is the pin's comment, which the client already shows.
    const firstUser = conversation.findIndex((message) => message.role === "user");
    return {
      messages: conversation
        .filter((_, index) => index !== firstUser)
        .map((message) => ({
          id: String(message.id),
          role: message.role === "user" ? ("user" as const) : ("assistant" as const),
          text: message.text,
          createdAt: DateTime.formatIso(message.createdAt),
        })),
    };
  });

  const rememberSite = (origin: string, projectId: ProjectId) =>
    sql`
      INSERT INTO trail_pin_sites (origin, project_id)
      VALUES (${origin}, ${projectId})
      ON CONFLICT(origin) DO UPDATE SET project_id = excluded.project_id
    `.pipe(Effect.mapError(rejected));

  const dispatchTurn = Effect.fn("PinService.dispatchTurn")(function* (input: {
    readonly threadId: ThreadId;
    readonly annotationId: string;
    readonly pageUrl: string;
    readonly pageTitle: string | null;
    readonly comment: string;
    readonly element: TrailPinCreateManifest["element"];
    readonly screenshot: PinScreenshotUpload | null;
    readonly modelSelection?: ModelSelection | undefined;
  }) {
    const screenshotAttachments = new Map<string, ChatImageAttachment>();
    if (input.screenshot !== null) {
      screenshotAttachments.set(
        input.annotationId,
        yield* storeScreenshot(input.threadId, input.screenshot).pipe(Effect.mapError(asPinError)),
      );
    }
    const pickedAt = DateTime.formatIso(yield* DateTime.now);
    const annotation = wireAnnotationToPreviewPayload(
      {
        id: input.annotationId,
        pageUrl: input.pageUrl,
        pageTitle: input.pageTitle,
        comment: input.comment,
        element: input.element,
      },
      pickedAt,
    );
    const turn = buildFeedbackTurnPayload({
      manifest: {
        destination: { mode: "thread", threadId: input.threadId },
        annotations: [
          {
            id: input.annotationId,
            pageUrl: input.pageUrl,
            pageTitle: input.pageTitle,
            comment: input.comment,
            element: input.element,
          },
        ],
        intro: input.comment,
      },
      annotations: [annotation],
      screenshotAttachments,
    });
    const messageId = MessageId.make(yield* random.uuidV4());
    yield* orchestrator
      .dispatch({
        type: "message.dispatch",
        commandId: yield* commandId("dispatch"),
        threadId: input.threadId,
        messageId,
        text: turn.text,
        attachments: [...turn.attachments],
        context: turn.context,
        dispatchMode: { type: "queue_after_active" },
        createdBy: "user",
        creationSource: "server",
        ...(input.modelSelection === undefined ? {} : { modelSelection: input.modelSelection }),
      })
      .pipe(Effect.mapError(rejected));
    return messageId;
  });

  const launchThread = Effect.fn("PinService.launchThread")(function* (input: {
    readonly projectId: ProjectId;
    readonly title: string;
    readonly workspace: "root" | "worktree";
    readonly modelSelection?: ModelSelection | undefined;
  }) {
    const defaults = yield* resolvePinThreadLaunch({
      projectId: input.projectId,
      workspace: input.workspace,
      modelSelection: input.modelSelection,
    });
    const launched = yield* ThreadMessageIntake.launchThread({
      commandId: yield* commandId("launch"),
      projectId: input.projectId,
      title: input.title,
      titleRenamed: true,
      generateTitle: false,
      modelSelection: defaults.modelSelection,
      runtimeMode: defaults.runtimeMode,
      interactionMode: defaults.interactionMode,
      workspaceStrategy: defaults.workspaceStrategy,
      createdBy: "user",
      creationSource: "server",
    }).pipe(Effect.mapError(rejected));
    return launched.threadId;
  });

  const context = Effect.fn("PinService.context")(function* (query: TrailPinContextQuery) {
    const descriptor = yield* environment.getDescriptor;
    const projectShells = yield* mapRejected(projectStore.listShells());
    const snapshot = yield* yield* threadManagement
      .readShellSnapshot({ location: "active" })
      .pipe(Effect.mapError(rejected));
    const threads = snapshot.threads.filter(
      (thread) => thread.deletedAt === null && thread.archivedAt === null,
    );
    const providerList = yield* providers.getProviders;
    const models = providerList.flatMap((provider) => {
      if (provider.status !== "ready" && provider.status !== "warning") return [];
      return provider.models.map((model) => ({
        instanceId: String(provider.instanceId),
        model: model.slug,
        name: model.name,
        providerName: provider.displayName ?? String(provider.instanceId),
      }));
    });

    let rememberedProjectId = null;
    let suggestedTarget: TrailPinContextResult["suggestedTarget"] = { kind: "ask" };
    const pageUrl = query.pageUrl;
    if (pageUrl !== undefined) {
      const origin = originFromPageUrl(pageUrl);
      if (origin !== null) {
        const sites = yield* mapRejected(findSite(origin));
        if (sites[0] !== undefined) rememberedProjectId = ProjectId.make(sites[0].projectId);
      }
      const servers = yield* ports.scan();
      const threadProjects = new Map(
        threads.map((thread) => [String(thread.id), thread.projectId]),
      );
      suggestedTarget = suggestPinTarget({
        pageUrl,
        servers,
        projects: projectShells,
        rememberedProjectId,
        threadProjectId: (threadId) => threadProjects.get(String(threadId)) ?? null,
      });
    }

    const defaultProjectId =
      suggestedTarget.kind === "ask"
        ? rememberedProjectId
        : suggestedTarget.kind === "issue"
          ? suggestedTarget.projectId
          : suggestedTarget.projectId;
    let defaultModel: ModelSelection | null = null;
    if (defaultProjectId !== null) {
      const launch = yield* resolvePinThreadLaunch({
        projectId: defaultProjectId,
        workspace: "root",
      }).pipe(Effect.option);
      if (launch._tag === "Some") defaultModel = launch.value.modelSelection;
    } else {
      defaultModel = (yield* settings.getSettings).defaultModelSelection;
    }

    return {
      environmentId: String(descriptor.environmentId),
      loopback: pageUrl === undefined ? true : isLoopbackPageUrl(pageUrl),
      projects: projectShells.map((project) => ({ id: project.id, title: project.title })),
      threads: threads.slice(0, 120).map((thread) => ({
        id: thread.id,
        projectId: thread.projectId,
        title: thread.title,
        instanceId: String(thread.providerInstanceId),
      })),
      models,
      defaultModel,
      lastModel: defaultModel,
      suggestedTarget,
      rememberedProjectId,
    } satisfies TrailPinContextResult;
  });

  const create = Effect.fn("PinService.create")(function* (
    manifest: TrailPinCreateManifest,
    screenshot: PinScreenshotUpload | null,
  ) {
    const existing = yield* mapRejected(findPinByClientId(manifest.clientPinId));
    if (existing[0] !== undefined) {
      const pin = yield* mapRejected(hydrate(existing[0]));
      if (pin === null) return yield* new TrailPinAccessError({ reason: "rejected" });
      return { pin, created: false } satisfies TrailPinCreateResult;
    }

    const origin = originFromPageUrl(manifest.pageUrl);
    if (origin === null) return yield* new TrailPinAccessError({ reason: "invalid" });
    const annotationId = manifest.clientPinId;
    const title = `Pin: ${manifest.pageTitle?.trim() || manifest.pageUrl}`;

    let threadId: ThreadId | null = null;
    let projectId: ProjectId;
    let issue: TrailPinCreateResult["issue"] | undefined;
    let lastMessageId: MessageId | null = null;

    const target = manifest.target;
    if (target.mode === "thread") {
      const projection = yield* projections.getThreadProjection(target.threadId).pipe(
        Effect.catchTags({
          ProjectionStoreThreadNotFoundError: (cause) =>
            Effect.fail(new TrailPinAccessError({ reason: "thread_not_found", cause })),
        }),
        Effect.mapError(asPinError),
      );
      threadId = target.threadId;
      projectId = projection.thread.projectId;
      lastMessageId = yield* dispatchTurn({
        threadId,
        annotationId,
        pageUrl: manifest.pageUrl,
        pageTitle: manifest.pageTitle,
        comment: manifest.comment,
        element: manifest.element,
        screenshot,
        modelSelection: manifest.modelSelection,
      });
    } else if (target.mode === "new") {
      projectId = target.projectId;
      threadId = yield* launchThread({
        projectId,
        title,
        workspace: target.workspace,
        modelSelection: manifest.modelSelection,
      });
      lastMessageId = yield* dispatchTurn({
        threadId,
        annotationId,
        pageUrl: manifest.pageUrl,
        pageTitle: manifest.pageTitle,
        comment: manifest.comment,
        element: manifest.element,
        screenshot,
      });
    } else {
      projectId = target.projectId;
      const scope = yield* issues
        .projectScope(projectId)
        .pipe(
          Effect.mapError(
            (cause) => new TrailPinAccessError({ reason: "issue_unavailable", cause }),
          ),
        );
      const createdIssue = yield* issues
        .create({
          ...scope,
          title,
          body: buildFeedbackIssueBody({
            annotations: [
              {
                id: annotationId,
                pageUrl: manifest.pageUrl,
                pageTitle: manifest.pageTitle,
                comment: manifest.comment,
                element: manifest.element,
              },
            ],
          }),
          labels: [],
          assignees: [],
        })
        .pipe(
          Effect.mapError(
            (cause) => new TrailPinAccessError({ reason: "issue_unavailable", cause }),
          ),
        );
      issue = {
        key: createdIssue.key,
        displayKey: createdIssue.displayKey,
        url: createdIssue.url,
      };
      if (target.startThread === true) {
        if (scope.host === undefined || scope.host.trim() === "") {
          return yield* new TrailPinAccessError({ reason: "issue_unavailable" });
        }
        const issueKey: ThreadIssueKey = {
          tracker: scope.tracker,
          host: scope.host,
          scope: scope.scope,
          key: createdIssue.key,
        };
        const linked = yield* threadIssues
          .linkedThreads(issueKey)
          .pipe(
            Effect.mapError(
              (cause) => new TrailPinAccessError({ reason: "issue_unavailable", cause }),
            ),
          );
        const open = linked.threads.find((thread) => !thread.settled && thread.archivedAt === null);
        threadId =
          open?.id ??
          (yield* launchThread({
            projectId,
            title,
            workspace: "root",
            modelSelection: manifest.modelSelection,
          }));
        lastMessageId = yield* dispatchTurn({
          threadId,
          annotationId,
          pageUrl: manifest.pageUrl,
          pageTitle: manifest.pageTitle,
          comment: manifest.comment,
          element: manifest.element,
          screenshot,
        });
        if (open === undefined) {
          yield* threadIssues
            .link({
              threadId,
              ref: {
                projectId,
                tracker: issueKey.tracker,
                host: issueKey.host,
                scope: issueKey.scope,
                key: issueKey.key,
              },
              url: createdIssue.url,
              displayKey: createdIssue.displayKey,
              title,
              source: "manual",
            })
            .pipe(Effect.mapError(rejected));
        }
      }
    }

    yield* rememberSite(origin, projectId);
    const id = `pin_${(yield* random.uuidV4()).replaceAll("-", "").slice(0, 16)}`;
    const createdAt = DateTime.formatIso(yield* DateTime.now);
    yield* sql`
      INSERT INTO trail_pins (
        id, client_pin_id, origin, path, page_url, page_title, selector, comment,
        component_name, project_id, thread_id, last_message_id, created_at, resolved_at
      ) VALUES (
        ${id}, ${manifest.clientPinId}, ${origin}, ${pathFromPageUrl(manifest.pageUrl)},
        ${manifest.pageUrl}, ${manifest.pageTitle}, ${manifest.element.selector},
        ${manifest.comment}, ${manifest.element.componentName}, ${projectId},
        ${threadId}, ${lastMessageId}, ${createdAt}, NULL
      )
    `.pipe(Effect.mapError(rejected));

    const pin = yield* requirePin(id);
    return {
      pin: pin.pin,
      created: true,
      ...(issue === undefined ? {} : { issue }),
    } satisfies TrailPinCreateResult;
  });

  const reply = Effect.fn("PinService.reply")(function* (
    pinId: string,
    manifest: TrailPinReplyManifest,
  ) {
    const current = yield* requirePin(pinId);
    if (current.pin.threadId === null) {
      return yield* new TrailPinAccessError({ reason: "thread_not_found" });
    }
    const lastMessageId = yield* dispatchTurn({
      threadId: current.pin.threadId,
      annotationId: current.pin.clientPinId,
      pageUrl: current.pin.pageUrl,
      pageTitle: current.pin.pageTitle,
      comment: manifest.comment,
      element: {
        pageUrl: current.pin.pageUrl,
        pageTitle: current.pin.pageTitle,
        tagName: "div",
        selector: current.pin.selector,
        htmlPreview: "",
        componentName: current.pin.componentName,
        source: null,
        stack: [],
        styles: "",
        pickedAt: current.pin.createdAt,
      },
      screenshot: null,
      modelSelection: manifest.modelSelection,
    });
    yield* sql`
      UPDATE trail_pins
      SET last_message_id = ${lastMessageId}, comment = ${manifest.comment}, resolved_at = NULL
      WHERE id = ${pinId}
    `.pipe(Effect.mapError(rejected));
    return (yield* requirePin(pinId)).pin;
  });

  const interrupt = Effect.fn("PinService.interrupt")(function* (pinId: string) {
    const current = yield* requirePin(pinId);
    if (current.pin.threadId === null || current.pin.runId === null) {
      return current.pin;
    }
    yield* orchestrator
      .dispatch({
        type: "run.interrupt",
        commandId: yield* commandId("interrupt"),
        threadId: current.pin.threadId,
        runId: RunId.make(current.pin.runId),
      })
      .pipe(Effect.mapError(rejected));
    return (yield* requirePin(pinId)).pin;
  });

  const setResolved = Effect.fn("PinService.setResolved")(function* (
    pinId: string,
    resolved: boolean,
  ) {
    const { row } = yield* requirePin(pinId);
    const now = yield* DateTime.now;
    const resolvedAt = resolved ? DateTime.formatIso(now) : null;
    // Resolving a pin settles its Trail thread at the resolve time, so reopening can tell whether
    // this pin was the one that settled it.
    if (row.threadId !== null) {
      const threadId = ThreadId.make(row.threadId);
      if (resolved) {
        yield* orchestrator
          .dispatch({
            type: "thread.settle",
            commandId: yield* commandId("settle"),
            threadId,
            settledAt: now,
          })
          .pipe(Effect.mapError(rejected));
      } else if (row.resolvedAt !== null) {
        const projection = yield* projections.getThreadProjection(threadId).pipe(Effect.option);
        const thread = projection._tag === "Some" ? projection.value.thread : null;
        const settledByThisPin =
          thread !== null &&
          thread.settledOverride === "settled" &&
          thread.settledAt !== null &&
          DateTime.toEpochMillis(thread.settledAt) === Date.parse(row.resolvedAt);
        if (settledByThisPin) {
          yield* orchestrator
            .dispatch({
              type: "thread.unsettle",
              commandId: yield* commandId("unsettle"),
              threadId,
              reason: "user",
            })
            .pipe(Effect.mapError(rejected));
        }
      }
    }
    yield* sql`UPDATE trail_pins SET resolved_at = ${resolvedAt} WHERE id = ${pinId}`.pipe(
      Effect.mapError(rejected),
    );
    return (yield* requirePin(pinId)).pin;
  });

  const remove = Effect.fn("PinService.remove")(function* (pinId: string) {
    yield* requirePin(pinId);
    yield* sql`DELETE FROM trail_pins WHERE id = ${pinId}`.pipe(Effect.mapError(rejected));
  });

  const watch = (origin: string) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const memory = makePinWatchMemory();
        const snapshot = yield* list(origin);
        rememberPinSnapshot(memory, snapshot, yield* Clock.currentTimeMillis);
        const refresh = Stream.mapEffect(
          Stream.merge(orchestrator.streamDomainEvents, Stream.tick(Duration.millis(250))),
          () =>
            Effect.gen(function* () {
              const pins = yield* list(origin);
              return nextPinWatchEvents(memory, pins, yield* Clock.currentTimeMillis);
            }),
        ).pipe(Stream.flattenIterable);
        const pings = Stream.tick(Duration.seconds(20)).pipe(
          Stream.map(() => ({ type: "ping" as const })),
        );
        return Stream.concat(
          Stream.make({ type: "snapshot" as const, pins: snapshot }),
          Stream.merge(refresh, pings),
        );
      }),
    ).pipe(Stream.mapError(asPinError));

  const provideLaunch = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    effect.pipe(
      Effect.provideService(DocumentText.DocumentText, documents),
      Effect.provideService(FileSystem.FileSystem, fileSystem),
      Effect.provideService(ServerConfig.ServerConfig, config),
      Effect.provideService(ProjectService.ProjectService, projects),
      Effect.provideService(ServerSettings.ServerSettingsService, settings),
      Effect.provideService(ProviderRegistry.ProviderRegistry, providers),
      Effect.provideService(ThreadLaunch.ThreadLaunchService, launches),
    );

  return PinService.of({
    context: Effect.fn("PinService.contextProvided")(function* (query: TrailPinContextQuery) {
      return yield* provideLaunch(context(query)).pipe(Effect.mapError(asPinError));
    }),
    list,
    history,
    create: Effect.fn("PinService.createProvided")(function* (
      manifest: TrailPinCreateManifest,
      screenshot: PinScreenshotUpload | null,
    ) {
      return yield* provideLaunch(create(manifest, screenshot)).pipe(Effect.mapError(asPinError));
    }),
    reply: Effect.fn("PinService.replyProvided")(function* (
      pinId: string,
      manifest: TrailPinReplyManifest,
    ) {
      return yield* provideLaunch(reply(pinId, manifest)).pipe(Effect.mapError(asPinError));
    }),
    interrupt,
    setResolved,
    remove,
    watch,
  });
});

export const layer = Layer.effect(PinService, make);
