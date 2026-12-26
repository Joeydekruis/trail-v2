import { AuthOrchestrationOperateScope, AuthOrchestrationReadScope } from "@t3tools/contracts";
import {
  TRAIL_PINS_MAX_SCREENSHOT_BYTES,
  TRAIL_PINS_ROUTE_PREFIX,
  TrailPinAccessError,
  TrailPinContextQuery,
  TrailPinContextResult,
  TrailPinCreateManifest,
  TrailPinCreateResult,
  TrailPinEvent,
  TrailPinHistoryResult,
  TrailPinListResult,
  TrailPinPatch,
  TrailPinReplyManifest,
} from "@t3tools/trail-contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import {
  HttpRouter,
  HttpServerRequest,
  HttpServerRespondable,
  HttpServerResponse,
  Multipart,
} from "effect/http";

import * as EnvironmentAuth from "../../auth/EnvironmentAuth.ts";
import {
  failEnvironmentAuthInvalid,
  failEnvironmentInternal,
  failEnvironmentScopeRequired,
} from "../../auth/http.ts";
import { PinService } from "./PinService.ts";
import type { PinScreenshotUpload } from "./PinService.ts";

const NO_STORE = { "cache-control": "no-store" };
const MANIFEST_MAX_BYTES = 256 * 1024;

const decodeCreate = Schema.decodeUnknownEffect(Schema.fromJsonString(TrailPinCreateManifest));
const decodeReplyJson = Schema.decodeUnknownEffect(Schema.fromJsonString(TrailPinReplyManifest));
const decodeReplyUnknown = Schema.decodeUnknownEffect(TrailPinReplyManifest);
const decodePatch = Schema.decodeUnknownEffect(TrailPinPatch);
const decodeContextQuery = Schema.decodeUnknownEffect(TrailPinContextQuery);
const encodePin = Schema.encodeEffect(Schema.toCodecJson(TrailPinCreateResult));
const encodeContext = Schema.encodeEffect(Schema.toCodecJson(TrailPinContextResult));
const encodeList = Schema.encodeEffect(Schema.toCodecJson(TrailPinListResult));
const encodeHistory = Schema.encodeEffect(Schema.toCodecJson(TrailPinHistoryResult));
const encodeEventLine = Schema.encodeEffect(Schema.fromJsonString(TrailPinEvent));
const encodeOnePin = Schema.encodeEffect(
  Schema.toCodecJson(Schema.Struct({ pin: TrailPinCreateResult.fields.pin })),
);

const errorResponse = (error: TrailPinAccessError) =>
  HttpServerResponse.json(
    { reason: error.reason, message: error.message },
    {
      status:
        error.reason === "unauthorized"
          ? 401
          : error.reason === "thread_not_found" ||
              error.reason === "project_not_found" ||
              error.reason === "pin_not_found"
            ? 404
            : error.reason === "rejected"
              ? 409
              : 400,
      headers: NO_STORE,
    },
  );

const badRequest = HttpServerResponse.json(
  { reason: "invalid", message: "The request was not valid." },
  { status: 400, headers: NO_STORE },
);

const authenticate = Effect.fn("TrailPinsHttp.authenticate")(function* (
  scope: typeof AuthOrchestrationOperateScope | typeof AuthOrchestrationReadScope,
) {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const serverAuth = yield* EnvironmentAuth.EnvironmentAuth;
  const session = yield* serverAuth.authenticateHttpRequest(request).pipe(
    Effect.catchIf(EnvironmentAuth.isServerAuthCredentialError, (error) =>
      failEnvironmentAuthInvalid(
        EnvironmentAuth.serverAuthCredentialReason(error),
        EnvironmentAuth.serverAuthDpopFailureReason(error),
      ),
    ),
    Effect.catchIf(EnvironmentAuth.isServerAuthInternalError, (error) =>
      failEnvironmentInternal("internal_error", error),
    ),
  );
  const allowed =
    scope === AuthOrchestrationReadScope
      ? session.scopes.includes(AuthOrchestrationReadScope) ||
        session.scopes.includes(AuthOrchestrationOperateScope)
      : session.scopes.includes(AuthOrchestrationOperateScope);
  if (!allowed) return yield* failEnvironmentScopeRequired(scope);
});

const requestUrl = (request: HttpServerRequest.HttpServerRequest) =>
  new URL(request.url, "http://trail.local");

const UPLOAD_LIMITS = Multipart.limitsServices({
  maxParts: 4,
  maxFileSize: TRAIL_PINS_MAX_SCREENSHOT_BYTES,
  maxTotalSize: TRAIL_PINS_MAX_SCREENSHOT_BYTES + MANIFEST_MAX_BYTES,
  fieldMimeTypes: ["application/json", "text/plain"],
});

const readCreate = Effect.gen(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest;
  if (!request.headers["content-type"]?.startsWith("multipart/form-data")) {
    return null;
  }
  const parts = yield* request.multipart.pipe(
    Effect.provideContext(UPLOAD_LIMITS),
    Effect.mapError(
      (error) =>
        new TrailPinAccessError({
          reason: error.reason._tag === "Parse" ? "rejected" : "too_large",
          cause: error,
        }),
    ),
  );
  const manifestRaw = parts.manifest;
  if (typeof manifestRaw !== "string") return null;
  const manifest = yield* decodeCreate(manifestRaw).pipe(Effect.option);
  if (manifest._tag === "None") return null;

  const fileEntries = parts.screenshot ?? parts.file;
  const file = Array.isArray(fileEntries)
    ? fileEntries.find(Multipart.isPersistedFile)
    : fileEntries && Multipart.isPersistedFile(fileEntries)
      ? fileEntries
      : null;
  const screenshot: PinScreenshotUpload | null =
    file === null || file === undefined
      ? null
      : { upload: { name: file.name, contentType: file.contentType, path: file.path } };
  return { manifest: manifest.value, screenshot };
});

const handler = Effect.gen(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const url = requestUrl(request);
  const pins = yield* PinService;
  const path = url.pathname;

  if (request.method === "GET" && path === `${TRAIL_PINS_ROUTE_PREFIX}/context`) {
    yield* authenticate(AuthOrchestrationReadScope);
    const pageUrl = url.searchParams.get("pageUrl");
    const query = yield* decodeContextQuery(pageUrl === null ? {} : { pageUrl }).pipe(
      Effect.mapError((cause) => new TrailPinAccessError({ reason: "invalid", cause })),
    );
    const body = yield* encodeContext(yield* pins.context(query));
    return HttpServerResponse.jsonUnsafe(body, { status: 200, headers: NO_STORE });
  }

  if (request.method === "GET" && path === TRAIL_PINS_ROUTE_PREFIX) {
    yield* authenticate(AuthOrchestrationReadScope);
    const origin = url.searchParams.get("origin");
    if (origin === null || origin.trim() === "") return yield* badRequest;
    const body = yield* encodeList({ pins: [...(yield* pins.list(origin))] });
    return HttpServerResponse.jsonUnsafe(body, { status: 200, headers: NO_STORE });
  }

  if (request.method === "GET" && path === `${TRAIL_PINS_ROUTE_PREFIX}/events`) {
    yield* authenticate(AuthOrchestrationReadScope);
    const origin = url.searchParams.get("origin");
    if (origin === null || origin.trim() === "") return yield* badRequest;
    const events = pins.watch(origin).pipe(
      Stream.mapEffect((event) => encodeEventLine(event)),
      Stream.map((line) => `${line}\n`),
      Stream.encodeText,
    );
    return HttpServerResponse.stream(events, {
      contentType: "application/x-ndjson",
      headers: { ...NO_STORE, "x-accel-buffering": "no" },
    });
  }

  if (request.method === "POST" && path === TRAIL_PINS_ROUTE_PREFIX) {
    yield* authenticate(AuthOrchestrationOperateScope);
    const submission = yield* readCreate;
    if (submission === null) return yield* badRequest;
    const result = yield* pins.create(submission.manifest, submission.screenshot);
    const body = yield* encodePin(result);
    return HttpServerResponse.jsonUnsafe(body, { status: 202, headers: NO_STORE });
  }

  const historyMatch = path.match(new RegExp(`^${TRAIL_PINS_ROUTE_PREFIX}/([^/]+)/history$`));
  if (request.method === "GET" && historyMatch?.[1]) {
    yield* authenticate(AuthOrchestrationReadScope);
    const body = yield* encodeHistory(yield* pins.history(decodeURIComponent(historyMatch[1])));
    return HttpServerResponse.jsonUnsafe(body, { status: 200, headers: NO_STORE });
  }

  const messageMatch = path.match(new RegExp(`^${TRAIL_PINS_ROUTE_PREFIX}/([^/]+)/messages$`));
  if (request.method === "POST" && messageMatch?.[1]) {
    yield* authenticate(AuthOrchestrationOperateScope);
    const raw = yield* request.json.pipe(Effect.option);
    if (raw._tag === "None") return yield* badRequest;
    const manifest = yield* (
      typeof raw.value === "string" ? decodeReplyJson(raw.value) : decodeReplyUnknown(raw.value)
    ).pipe(Effect.option);
    if (manifest._tag === "None") return yield* badRequest;
    const pin = yield* pins.reply(decodeURIComponent(messageMatch[1]), manifest.value);
    const body = yield* encodeOnePin({ pin });
    return HttpServerResponse.jsonUnsafe(body, { status: 200, headers: NO_STORE });
  }

  const interruptMatch = path.match(new RegExp(`^${TRAIL_PINS_ROUTE_PREFIX}/([^/]+)/interrupt$`));
  if (request.method === "POST" && interruptMatch?.[1]) {
    yield* authenticate(AuthOrchestrationOperateScope);
    const pin = yield* pins.interrupt(decodeURIComponent(interruptMatch[1]));
    const body = yield* encodeOnePin({ pin });
    return HttpServerResponse.jsonUnsafe(body, { status: 200, headers: NO_STORE });
  }

  const pinMatch = path.match(new RegExp(`^${TRAIL_PINS_ROUTE_PREFIX}/([^/]+)$`));
  if (pinMatch?.[1] && pinMatch[1] !== "context" && pinMatch[1] !== "events") {
    const pinId = decodeURIComponent(pinMatch[1]);
    if (request.method === "PATCH") {
      yield* authenticate(AuthOrchestrationOperateScope);
      const raw = yield* request.json.pipe(Effect.option);
      if (raw._tag === "None") return yield* badRequest;
      const patch = yield* decodePatch(raw.value).pipe(Effect.option);
      if (patch._tag === "None") return yield* badRequest;
      const pin = yield* pins.setResolved(pinId, patch.value.resolved);
      const body = yield* encodeOnePin({ pin });
      return HttpServerResponse.jsonUnsafe(body, { status: 200, headers: NO_STORE });
    }
    if (request.method === "DELETE") {
      yield* authenticate(AuthOrchestrationOperateScope);
      yield* pins.remove(pinId);
      return HttpServerResponse.empty({ status: 204, headers: NO_STORE });
    }
  }

  return HttpServerResponse.empty({ status: 404, headers: NO_STORE });
}).pipe(
  Effect.catchTags({
    TrailPinAccessError: errorResponse,
    EnvironmentAuthInvalidError: HttpServerRespondable.toResponse,
    EnvironmentInternalError: HttpServerRespondable.toResponse,
    EnvironmentScopeRequiredError: HttpServerRespondable.toResponse,
  }),
  Effect.scoped,
);

export const layer = Layer.mergeAll(
  HttpRouter.add("*", TRAIL_PINS_ROUTE_PREFIX, handler),
  HttpRouter.add("*", `${TRAIL_PINS_ROUTE_PREFIX}/*`, handler),
);
