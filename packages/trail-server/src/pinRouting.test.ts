import { describe, expect, it } from "@effect/vitest";
import { ProjectId, ThreadId, type DiscoveredLocalServer } from "@t3tools/contracts";

import { suggestPinTarget } from "./pinRouting.ts";

const projectA = ProjectId.make("project-a");
const projectB = ProjectId.make("project-b");
const threadA = ThreadId.make("thread-a");

const server = (overrides: Partial<DiscoveredLocalServer>): DiscoveredLocalServer => ({
  host: "127.0.0.1",
  port: 5173,
  url: "http://127.0.0.1:5173",
  processName: "node",
  pid: 12,
  terminal: null,
  ...overrides,
});

describe("suggestPinTarget", () => {
  it("prefers a thread that owns the page port", () => {
    const suggested = suggestPinTarget({
      pageUrl: "http://localhost:5173/",
      servers: [server({ terminal: { threadId: threadA, terminalId: "term-1" } })],
      projects: [
        {
          id: projectB,
          scripts: [{ previewUrl: "http://localhost:5173" }],
        },
      ],
      rememberedProjectId: projectB,
      threadProjectId: (id) => (id === threadA ? projectA : null),
    });
    expect(suggested).toEqual({ kind: "thread", threadId: threadA, projectId: projectA });
  });

  it("treats a project terminal port as a project preview", () => {
    const suggested = suggestPinTarget({
      pageUrl: "http://localhost:5173/",
      servers: [
        server({
          terminal: { threadId: ThreadId.make("project:project-a"), terminalId: "term-1" },
        }),
      ],
      projects: [],
      rememberedProjectId: projectB,
      threadProjectId: () => null,
    });
    expect(suggested).toEqual({ kind: "new", projectId: projectA, workspace: "root" });
  });

  it("falls back to a project preview URL, then the remembered site, then ask", () => {
    expect(
      suggestPinTarget({
        pageUrl: "http://localhost:5173/",
        servers: [],
        projects: [{ id: projectA, scripts: [{ previewUrl: "http://localhost:5173" }] }],
        rememberedProjectId: projectB,
        threadProjectId: () => null,
      }),
    ).toEqual({ kind: "new", projectId: projectA, workspace: "root" });

    expect(
      suggestPinTarget({
        pageUrl: "http://localhost:9999/",
        servers: [],
        projects: [{ id: projectA, scripts: [{ previewUrl: "http://localhost:5173" }] }],
        rememberedProjectId: projectB,
        threadProjectId: () => null,
      }),
    ).toEqual({ kind: "new", projectId: projectB, workspace: "root" });

    expect(
      suggestPinTarget({
        pageUrl: "http://localhost:9999/",
        servers: [],
        projects: [],
        rememberedProjectId: null,
        threadProjectId: () => null,
      }),
    ).toEqual({ kind: "ask" });
  });

  it("defaults non-loopback pages to an issue", () => {
    expect(
      suggestPinTarget({
        pageUrl: "https://preview.example.com/",
        servers: [],
        projects: [],
        rememberedProjectId: projectA,
        threadProjectId: () => null,
      }),
    ).toEqual({ kind: "issue", projectId: projectA });
  });
});
