import { describe, expect, it } from "vite-plus/test";

import { pickLastChatInProject, resolveTrailIdeWorkspace } from "./trailIdeWorkspace.logic";

const project = {
  environmentId: "env_local",
  projectId: "proj_1",
  projectName: "trail-v2",
  workspaceRoot: "/repo",
};

describe("resolveTrailIdeWorkspace", () => {
  it("prefers the open chat worktree", () => {
    expect(
      resolveTrailIdeWorkspace({
        selectedProject: project,
        openChat: {
          environmentId: "env_local",
          projectId: "proj_1",
          worktreePath: "/wt/task",
          branch: "task",
        },
        lastChatInProject: {
          environmentId: "env_local",
          projectId: "proj_1",
          worktreePath: "/wt/old",
          branch: "old",
        },
      }),
    ).toEqual({
      environmentId: "env_local",
      projectId: "proj_1",
      projectName: "trail-v2",
      cwd: "/wt/task",
      worktreePath: "/wt/task",
      branch: "task",
    });
  });

  it("uses the last chat in the selected project when no chat is open", () => {
    expect(
      resolveTrailIdeWorkspace({
        selectedProject: project,
        openChat: null,
        lastChatInProject: {
          environmentId: "env_local",
          projectId: "proj_1",
          worktreePath: "/wt/last",
          branch: "last",
        },
      })?.cwd,
    ).toBe("/wt/last");
  });

  it("falls back to the project root", () => {
    expect(
      resolveTrailIdeWorkspace({
        selectedProject: project,
        openChat: {
          environmentId: "env_other",
          projectId: "proj_2",
          worktreePath: "/other",
          branch: "other",
        },
        lastChatInProject: null,
      })?.cwd,
    ).toBe("/repo");
  });

  it("returns null with no project", () => {
    expect(
      resolveTrailIdeWorkspace({
        selectedProject: null,
        openChat: null,
        lastChatInProject: null,
      }),
    ).toBeNull();
  });
});

describe("pickLastChatInProject", () => {
  it("picks the newest thread in the project", () => {
    expect(
      pickLastChatInProject(
        [
          {
            environmentId: "env_local",
            projectId: "proj_1",
            updatedAt: "2026-01-01T00:00:00.000Z",
            id: "a",
          },
          {
            environmentId: "env_local",
            projectId: "proj_1",
            updatedAt: "2026-02-01T00:00:00.000Z",
            id: "b",
          },
        ],
        "env_local",
        "proj_1",
      )?.id,
    ).toBe("b");
  });
});
