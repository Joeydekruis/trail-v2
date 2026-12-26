# Briefing: Trail Pins (point at your UI, prompt your agent)

Status: proposal · 26 December 2026 · Audience: AI development agent working in `Joeydekruis/trail-v2`

## 1. Goal

A Chrome extension that lets you click any element of a running app, type what should change, pick a model, and have a Trail thread do it, with progress shown on the pin. It replaces Tencil Dev and the current `apps/feedback-extension`. This is a fresh, smaller build, not a fork of Tencil.

**Success means**

- After a reboot, opening Trail is enough. No extra process, no terminal command.
- Comment to running agent in two actions: click element, type and press Enter.
- The pin shows working, needs you, done or failed without switching to Trail.
- A comment on a worktree preview lands in that worktree's thread.

**Not goals:** other agent hosts (stock T3 Code, standalone Claude Code or Codex), a cloud service, Firefox or Safari, a public Web Store release in v1.

## 2. Decisions

| #   | Decision                                                                                                                 | Reason                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| D1  | The Trail server is the bridge. No daemon.                                                                               | It already runs threads, holds auth and knows projects.                   |
| D2  | Thread list and replies live in Chrome's side panel, not injected into the page.                                         | Extension page: no CSP or style clashes, the token never enters the page. |
| D3  | In the page: only picker, pin markers and a small composer.                                                              | Smallest surface to keep working on any site.                             |
| D4  | Plain HTTP plus one streamed response. No WebSocket or RPC client in the extension.                                      | Few endpoints, no Effect runtime in the bundle.                           |
| D5  | Element context comes from `react-grab/primitives`, as in the desktop preview (`apps/desktop/src/preview/PageWorld.ts`). | Already a dependency, already produces `PickedElementPayload`.            |
| D6  | Pairing uses Trail's existing pairing links and token exchange.                                                          | No new credential type.                                                   |
| D7  | Reuse the server's preview-annotation message format.                                                                    | Threads already render it as a rich card in Trail.                        |
| D8  | Approvals are answered in Trail, never in the extension.                                                                 | A web page sits next to the extension UI.                                 |

## 3. Urgent, independent of this feature

`GET /api/trail/feedback/local-bootstrap` (`apps/server/src/trail/feedback/http.ts`) issues a 90-day token with `AuthStandardClientScopes` with no authentication. Its only check is the `Host` header. Non-dev builds answer any web origin (`layerBrowserApiCors` in `http.ts`). Found by reading the code, not exploited or tested.

**Action:** remove the route and `tryLocalBootstrap` in the extension in their own PR, first. Then review and revoke sessions labelled "Trail Feedback (Chrome)".

## 4. Architecture

```
page (MAIN world)          react-grab: element context, on demand
      │
content script             picker · pin markers · composer (closed shadow root)
      │ chrome.runtime
service worker             stateless HTTP proxy · screenshot · opens side panel
      │                                    side panel: pin list · thread · stream
      └───────────── HTTP, 127.0.0.1 ───────────────┘
                          │
Trail server               /api/trail/pins/*  →  PinService
                          │
        ThreadLaunchService · Orchestrator · ProviderRegistry · PortScanner
```

Why the side panel owns the stream: an MV3 service worker is stopped when idle. With the panel closed, markers refresh on page load and tab focus. Submitting still works, because it is a single POST.

## 5. Extension (`apps/trail-extension`)

Replaces `apps/feedback-extension`. Join the pnpm workspace (drop its `package-lock.json`).

| Part                  | Does                                                                          |
| --------------------- | ----------------------------------------------------------------------------- |
| `background.ts`       | Authenticated requests, `captureVisibleTab`, inject scripts, `sidePanel.open` |
| `content/picker.ts`   | Hover highlight, click to pick, `Esc` to cancel                               |
| `content/composer.ts` | Textarea, model select, target select, Enter to send                          |
| `content/markers.ts`  | One dot per open pin, anchored by selector, coloured by status                |
| `page/context.ts`     | MAIN world: `getElementContext(element)`, returns plain fields                |
| `panel/`              | React: pins for this site, thread view, reply, stop, resolve, settings        |

**Manifest**

- `permissions`: `activeTab`, `scripting`, `storage`, `sidePanel`
- `host_permissions`: `http://localhost/*`, `http://127.0.0.1/*`, `http://*.localhost/*`
- `optional_host_permissions`: `https://*/*`, `http://*/*`, requested per site
- Remove `cookies`, `tabs` and the blanket host permissions.

**Interaction**

- Toolbar icon or shortcut (`Alt+Shift+C`) turns comment mode on and opens the panel.
- Composer: model defaults to the last one used for this project, else the project's default.
- Target: "New thread", "New thread in worktree", or an existing thread. Preselected by routing (section 8).
- Each marker: working (spinner), needs you (amber), done (green), failed (red), stopped (grey).

**Screenshot:** capture the visible tab and crop to the element. Reuse `cropScreenshot` from the old `content.ts`. Scroll the element into view first and hide our own UI.

**Re-anchoring:** find by selector; if missing, keep the pin in the panel marked "element not found". No fuzzy matching in v1.

## 6. Server

New code in `apps/server/src/trail/pins/`, contracts in `packages/trail-contracts/src/pins.ts`, pure logic in `packages/trail-server`. The existing seams in `server.ts` and `runtimeLayer.ts` are swapped from feedback to pins, so no new upstream seams are needed for this part.

### 6.1 Endpoints (bearer or DPoP token)

| Method and path                        | Scope   | Purpose                                                          |
| -------------------------------------- | ------- | ---------------------------------------------------------------- |
| `GET /api/trail/pins/context?pageUrl=` | read    | Projects, threads, ready models, default model, suggested target |
| `GET /api/trail/pins?origin=`          | read    | Pins for a site with current status                              |
| `POST /api/trail/pins`                 | operate | Multipart: manifest + screenshot. Creates pin and sends the turn |
| `POST /api/trail/pins/:id/messages`    | operate | Reply, optional model                                            |
| `POST /api/trail/pins/:id/interrupt`   | operate | `run.interrupt` on the active run                                |
| `PATCH /api/trail/pins/:id`            | operate | Resolve or reopen                                                |
| `DELETE /api/trail/pins/:id`           | operate | Remove the pin; the thread stays                                 |
| `GET /api/trail/pins/events?origin=`   | read    | Streamed NDJSON                                                  |

Create manifest:

```ts
{
  clientPinId: string;              // idempotency key: a retry never starts a second thread
  pageUrl: string; pageTitle: string | null;
  comment: string;                  // max 8000
  element: PickedElementPayload;    // from @t3tools/contracts
  target: { mode: "thread", threadId } | { mode: "new", projectId, workspace: "root" | "worktree" };
  modelSelection?: ModelSelection;
}
```

Events: `snapshot` on connect, then `pin` (full pin object, replace by id), `removed`, `ping` every 20 s. Assistant text is cumulative and sent at most 4 times per second per pin, only for pins of the requested origin.

### 6.2 Service

`PinService` methods: `context`, `list`, `create`, `reply`, `interrupt`, `setResolved`, `remove`, `watch`. Transport handlers stay thin (`docs/internals/02_effect-services.md`).

- **New thread:** `ThreadMessageIntake.launchThread`, then `message.dispatch`, as `FeedbackService.launchThreadWithFeedback` does now.
- **Existing thread:** `message.dispatch` with `queue_after_active`.
- **Models:** `ProviderRegistry.getProviders`; default via `resolveNewThreadModelSelection`. New threads offer every ready model. Replies offer only models of the thread's provider instance.
- **Watch:** `streamDomainEvents` filtered to threads that have pins; status from the thread shell.
- **Runtime and interaction mode:** project defaults, as `resolveFeedbackThreadLaunch` does now.
- **Message body:** reuse `buildFeedbackTurnPayload` and `elementContext.ts`.

### 6.3 Status mapping

| Pin       | Source                                                 |
| --------- | ------------------------------------------------------ |
| needs you | `pendingRuntimeRequest` is set (wins over the rest)    |
| working   | run is preparing, queued, starting, running or waiting |
| done      | completed                                              |
| failed    | failed                                                 |
| stopped   | interrupted, cancelled, rolled back                    |

Status follows the run started by the pin's latest message, so later chat in the same thread does not change old pins.

### 6.4 Storage

One table, created by `PinService` with `CREATE TABLE IF NOT EXISTS`, so it takes no upstream migration number:

```
trail_pins(id, client_pin_id UNIQUE, origin, path, selector, comment,
           project_id, thread_id, last_message_id, created_at, resolved_at)
trail_pin_sites(origin PRIMARY KEY, project_id)
```

Messages and replies are not copied; they are read from the thread. A deleted thread removes its pins.

## 7. Pairing and security

1. Trail → Settings → Connections: create a pairing link.
2. Paste it into the panel. The extension reads the server origin from the link, so there is no port scanning.
3. It exchanges the credential at `POST /oauth/token`, requesting only `orchestration:read` and `orchestration:operate`.
4. It binds the token to a non-extractable WebCrypto key (DPoP) and renews before expiry. Sessions default to 30 days and the renew path requires DPoP.
5. Unpair in the panel forgets the key and token. Revoke from Trail works as for any client.

If the stored port stops answering, try the neighbouring ports and accept one only if its environment descriptor has the same environment id.

**Rules**

- Token and key only in extension contexts; `chrome.storage.local.setAccessLevel("TRUSTED_CONTEXTS")`.
- No `externally_connectable`. The service worker accepts a fixed list of message types.
- Everything from the MAIN world is page-controlled: validate with the schema and cap sizes.
- Composer acts only on `isTrusted` events.
- Element HTML and text reach the agent's prompt. On non-local sites, never start an agent without an explicit choice (default to "issue only").

## 8. Routing a page to a thread

First match wins:

1. A target the user picked in the composer.
2. The page's port belongs to a thread's terminal or agent (`DiscoveredLocalServer.terminal.threadId` or `.agent.threadId` from `PortScanner`): that thread. This covers worktree previews.
3. A project script's `previewUrl` matches the port (`projectIdsForPreviewPort`): new thread in that project.
4. The remembered project for this origin (`trail_pin_sites`).
5. Ask once and remember.

Test and production sites (not loopback): default to a GitHub issue through `IssueService.create` (reuse `issueBody.ts`), with an optional "start a thread". An existing open thread linked to the issue is reused, as `continueOnIssue` does now.

## 9. Start at login

Desktop setting "Open Trail at login" using Electron `app.setLoginItemSettings` (macOS and Windows), off by default. This is a new desktop seam: record it in `PATCHES.md`. Desktop only, so no web or mobile counterpart.

## 10. Phases

| Phase | Work                                                           | Done when                                                                        |
| ----- | -------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 0     | Remove `local-bootstrap`                                       | The route returns 404 and the old extension no longer calls it                   |
| 1     | Spike: pairing, `context`, `create`, status                    | A hand-made request starts a thread with the chosen model and returns its status |
| 2     | Extension: picker, composer, screenshot, context               | Click and type on a Vite app starts a thread that edits the right file           |
| 3     | Side panel and stream: replies, stop, resolve, markers         | A full round trip without opening Trail; pins survive reload and restart         |
| 4     | Routing: worktrees, remembered sites, issues                   | A comment on a worktree preview reaches that worktree's thread                   |
| 5     | Open at login, delete old extension and feedback API, user doc | After a reboot, pinning works with only Trail open                               |

One PR per phase, against `Joeydekruis/trail-v2` only.

## 11. Verification

- Follow `AGENTS.md`: `vp run check:changed`, targeted tests only, use the `Replay (dev)` provider. Never run a dev server against `~/.t3/userdata`.
- Tests worth keeping: status mapping, routing order, idempotent create, scope rejection.
- Manual: Vite and Next.js apps, a non-React page, a strict CSP page, a worktree preview, Trail closed then reopened.

## 12. Compared with Tencil

**Kept:** click to comment, element source for React, screenshot, live status, streamed replies, follow-up, stop, resolve, continue an existing thread, model picker, worktree threads.

**Later:** area selection, spacing measurements, pasting extra images, several comments sent as one turn, reasoning effort choice, a script tag for use without the extension.

**Dropped:** daemon and CLI, project codemods, self-update, other providers, cloud relay and accounts, a second copy of the thread inbox (Trail has it).

## 13. To verify during phase 1

- `PortScanner` attributes agent-started dev servers to their thread on Joey's operating system. It does not cover servers started outside Trail.
- `/oauth/token` accepts the narrowed scopes and DPoP from an extension origin against `127.0.0.1`.
- Which port the desktop app takes when 3773 is busy.
- `react-grab` returns file and line for React apps on the target frameworks when bundled outside Electron.
- How to open a specific thread in the desktop app from the panel ("Open in Trail").

## 14. Open questions for Joey

1. Is one thread per pin right, or should pins on one page share a thread by default?
2. Should test and production comments always create an issue, or also allow a direct thread?
3. Is several-comments-in-one-go needed in v1? The current extension has it.
