import {
  DEFAULT_PROVIDER_INTERACTION_MODE,
  DEFAULT_RUNTIME_MODE,
  type ModelSelection,
  type ProjectId,
  type ProviderInteractionMode,
  type RuntimeMode,
} from "@t3tools/contracts";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";
import { resolveNewThreadModelSelection } from "@t3tools/shared/usageLimits";
import type { ThreadLaunchWorkspaceStrategy } from "../../orchestration-v2/ThreadLaunchService.ts";
import * as Clock from "effect/Clock";
import * as Option from "effect/Option";
import * as Effect from "effect/Effect";

import * as ProjectService from "../../project/ProjectService.ts";
import * as ProviderRegistry from "../../provider/ProviderRegistry.ts";
import * as ServerSettings from "../../serverSettings.ts";
import { TrailPinAccessError } from "@t3tools/trail-contracts";

export interface PinThreadLaunchDefaults {
  readonly modelSelection: ModelSelection;
  readonly runtimeMode: RuntimeMode;
  readonly interactionMode: ProviderInteractionMode;
  readonly workspaceStrategy: ThreadLaunchWorkspaceStrategy;
}

export const resolvePinThreadLaunch = Effect.fn("trail.pins.resolveThreadLaunch")(
  function* (input: {
    readonly projectId: ProjectId;
    readonly workspace: "root" | "worktree";
    readonly modelSelection?: ModelSelection | undefined;
  }) {
    const projects = yield* ProjectService.ProjectService;
    const project = yield* projects.getById(input.projectId).pipe(
      Effect.flatMap(
        Option.match({
          onNone: () => Effect.fail(new TrailPinAccessError({ reason: "project_not_found" })),
          onSome: Effect.succeed,
        }),
      ),
    );
    const settings = yield* ServerSettings.ServerSettingsService.pipe(
      Effect.flatMap((service) => service.getSettings),
    );
    const resolved = resolveProjectSettings(settings, input.projectId, project);
    const providers = yield* ProviderRegistry.ProviderRegistry.pipe(
      Effect.flatMap((registry) => registry.getProviders),
    );
    const picked = resolveNewThreadModelSelection({
      defaultSelection: resolved.settings.defaultModelSelection,
      fallbackSelection: resolved.settings.fallbackModelSelection,
      providers,
      settings: resolved.settings,
      projectId: input.projectId,
      now: yield* Clock.currentTimeMillis,
    });
    const modelSelection = input.modelSelection ?? picked.selection;
    if (modelSelection === null) {
      return yield* new TrailPinAccessError({ reason: "no_model" });
    }
    return {
      modelSelection,
      runtimeMode: resolved.settings.defaultRuntimeMode ?? DEFAULT_RUNTIME_MODE,
      interactionMode: DEFAULT_PROVIDER_INTERACTION_MODE,
      workspaceStrategy:
        input.workspace === "worktree"
          ? ({ type: "worktree", baseRef: "HEAD" } as const)
          : ({ type: "root" } as const),
    } satisfies PinThreadLaunchDefaults;
  },
);
