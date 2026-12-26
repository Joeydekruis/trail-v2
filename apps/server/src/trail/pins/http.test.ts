import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import {
  AuthOrchestrationOperateScope,
  AuthOrchestrationReadScope,
  type AuthEnvironmentScope,
} from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";
import * as Etag from "effect/http/Etag";
import * as HttpPlatform from "effect/http/HttpPlatform";
import * as HttpRouter from "effect/http/HttpRouter";

import * as EnvironmentAuth from "../../auth/EnvironmentAuth.ts";
import * as ServerSecretStore from "../../auth/ServerSecretStore.ts";
import * as ServerConfig from "../../config.ts";
import * as ServerEnvironment from "../../environment/ServerEnvironment.ts";
import * as SqlitePersistence from "../../persistence/Sqlite.ts";
import * as ManagedPolicy from "../../policy/ManagedPolicy.ts";
import { TrailPinAccessError } from "@t3tools/trail-contracts";

import * as TrailPinsHttp from "./http.ts";
import { PinService } from "./PinService.ts";

const unexpected = Effect.die("unexpected pin operation");

const pinService = PinService.of({
  context: () => unexpected,
  list: () => Effect.succeed([]),
  history: () => unexpected,
  create: () => unexpected,
  reply: () => unexpected,
  interrupt: () => Effect.fail(new TrailPinAccessError({ reason: "pin_not_found" })),
  setResolved: () => unexpected,
  remove: () => unexpected,
  watch: () => Stream.empty,
});

const layerAuth = EnvironmentAuth.layer.pipe(
  Layer.provideMerge(SqlitePersistence.layerMemory),
  Layer.provide(ManagedPolicy.layerTest()),
  Layer.provide(ServerSecretStore.layer),
  Layer.provide(ServerEnvironment.layerIdentity),
  Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "trail-pins-http-" })),
  Layer.provide(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);

it.live("rejects pin writes without operate scope and reads without a token", () =>
  Effect.gen(function* () {
    const auth = yield* EnvironmentAuth.EnvironmentAuth;
    const issue = (scopes: ReadonlyArray<AuthEnvironmentScope>) => auth.issueSession({ scopes });
    const readOnly = yield* issue([AuthOrchestrationReadScope]);
    const operate = yield* issue([AuthOrchestrationOperateScope]);
    const routes = TrailPinsHttp.layer.pipe(
      Layer.provide(Layer.succeed(PinService, pinService)),
      Layer.provide(Layer.succeed(EnvironmentAuth.EnvironmentAuth, auth)),
      Layer.provide(
        HttpPlatform.layer.pipe(
          Layer.provideMerge(NodeServices.layer),
          Layer.provideMerge(Etag.layerWeak),
        ),
      ),
    );
    const { handler, dispose } = HttpRouter.toWebHandler(routes, { disableLogger: true });
    yield* Effect.addFinalizer(() => Effect.promise(dispose));
    const context = yield* Layer.build(
      Layer.mergeAll(
        NodeServices.layer,
        Layer.succeed(PinService, pinService),
        Layer.succeed(EnvironmentAuth.EnvironmentAuth, auth),
      ),
    );

    const request = (input: {
      readonly method: string;
      readonly path: string;
      readonly token?: string;
      readonly body?: string;
    }) =>
      Effect.promise(() =>
        handler(
          new Request(`http://127.0.0.1${input.path}`, {
            method: input.method,
            headers: {
              ...(input.token === undefined ? {} : { authorization: `Bearer ${input.token}` }),
              ...(input.body === undefined ? {} : { "content-type": "application/json" }),
            },
            ...(input.body === undefined ? {} : { body: input.body }),
          }),
          context,
        ),
      );

    expect(
      (yield* request({ method: "GET", path: "/api/trail/pins?origin=http://localhost:5173" }))
        .status,
    ).toBe(401);
    expect(
      (yield* request({
        method: "GET",
        path: "/api/trail/pins?origin=http://localhost:5173",
        token: readOnly.token,
      })).status,
    ).toBe(200);
    expect(
      (yield* request({
        method: "POST",
        path: "/api/trail/pins/pin-1/interrupt",
        token: readOnly.token,
      })).status,
    ).toBe(403);
    expect(
      (yield* request({
        method: "POST",
        path: "/api/trail/pins/pin-1/interrupt",
        token: operate.token,
      })).status,
    ).toBe(404);
  }).pipe(Effect.provide(layerAuth), Effect.scoped),
);
