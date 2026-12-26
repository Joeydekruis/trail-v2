import type { EnvironmentId } from "@t3tools/contracts";

import { runAtomCommand } from "@t3tools/client-runtime/state/runtime";

import { appAtomRegistry } from "../../rpc/atomRegistry";
import { projectEnvironment } from "../../state/projects";

export async function writeTrailWorkspaceFile(input: {
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
  readonly relativePath: string;
  readonly contents?: string;
}): Promise<boolean> {
  const result = await runAtomCommand(
    appAtomRegistry,
    projectEnvironment.writeFile,
    {
      environmentId: input.environmentId,
      input: {
        cwd: input.cwd,
        relativePath: input.relativePath,
        contents: input.contents ?? "",
      },
    },
    { label: "Create workspace file", reportFailure: true },
  );
  return result._tag === "Success";
}

export async function createTrailWorkspaceDirectory(input: {
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
  readonly relativePath: string;
}): Promise<boolean> {
  const result = await runAtomCommand(
    appAtomRegistry,
    projectEnvironment.createDirectory,
    {
      environmentId: input.environmentId,
      input: { cwd: input.cwd, relativePath: input.relativePath },
    },
    { label: "Create workspace folder", reportFailure: true },
  );
  return result._tag === "Success";
}
