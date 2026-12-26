import type { EnvironmentId } from "@t3tools/contracts";
import { runAtomCommand } from "@t3tools/client-runtime/state/runtime";

import { appAtomRegistry } from "~/rpc/atomRegistry";
import { projectEnvironment } from "~/state/projects";

export async function renameFileBrowserPath(input: {
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
  readonly relativePath: string;
  readonly nextRelativePath: string;
}): Promise<boolean> {
  const result = await runAtomCommand(
    appAtomRegistry,
    projectEnvironment.renamePath,
    {
      environmentId: input.environmentId,
      input: {
        cwd: input.cwd,
        relativePath: input.relativePath,
        nextRelativePath: input.nextRelativePath,
      },
    },
    { label: "Rename workspace path", reportFailure: true },
  );
  return result._tag === "Success";
}

export async function deleteFileBrowserPath(input: {
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
  readonly relativePath: string;
}): Promise<boolean> {
  const result = await runAtomCommand(
    appAtomRegistry,
    projectEnvironment.deletePath,
    {
      environmentId: input.environmentId,
      input: { cwd: input.cwd, relativePath: input.relativePath },
    },
    { label: "Delete workspace path", reportFailure: true },
  );
  return result._tag === "Success";
}
