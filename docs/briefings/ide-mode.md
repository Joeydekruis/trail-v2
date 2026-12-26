# Briefing: Agent mode, IDE mode and project rail status (desktop and web)

Status: ready to build · 26 December 2026
Audience: AI development agent working in `Joeydekruis/trail-v2`. Follow `AGENTS.md` and `PATCHES.md`.

**Supersedes** section 2 ("Files") of the Option B briefing (Chats | Files sidebar toggle, pinned Chat tab in the middle). The Issues list/board section of that briefing still applies.

## Design

| File                                                                                                                         | What it is                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [`ide.html`](../design/ide-mode/ide.html)                                                                                    | Interactive prototype, starts in IDE mode. Self-contained, open in a browser |
| [`agent.html`](../design/ide-mode/agent.html)                                                                                | Same prototype, starts in Agent mode                                         |
| [`reference/ide.png`](../design/ide-mode/reference/ide.png), [`reference/agent.png`](../design/ide-mode/reference/agent.png) | Screenshots at 1728 × 1086                                                   |
| [`source/T3-Workspaces-Board-C.dc.html`](../design/ide-mode/source/T3-Workspaces-Board-C.dc.html)                            | Claude Design source (option C)                                              |

| [`reference/rail-hover.png`](../design/ide-mode/reference/rail-hover.png) | Project rail with status badges and the hover card |

Data in the prototype is sample data. Use the app's own components, tokens and icons; copy layout, sizes and behaviour.

## Requirements

### R1. The mode switch is always available

A segmented **Agent | IDE** control at the top of the sidebar, on **every** page: chat, draft, new chat, Dashboard, Issues, Design library, and with no chat at all. It replaces the Chats | Files toggle.

- IDE tab: badge with the number of changed files. Agent tab: blue dot while an agent is working.
- The chosen mode and the open tabs survive a reload.
- Switching to Agent returns to the page you came from.
- Add the switch to the command palette and give it a keybinding (`mod+shift+e` is taken).

### R2. Which folder IDE mode shows

First match wins: (1) the worktree of the open chat or draft, (2) the worktree of the last open chat in the selected project, (3) the project root. With no project at all, show an empty state with "Add project". Switching project on the rail switches the folder and its tabs.

### R3. Agent mode

The app as it is today: Dashboard, Issues, chat list, conversation, thread details panel, sidebar footer. No file tree.

### R4. IDE mode layout

- **Sidebar: explorer only.** Header with repo name and branch, then Search, New file, New folder, Refresh, Collapse all. Search field appears only after clicking the icon. No Dashboard/Issues links, no chat list, no "Changes" section, no bottom buttons (settings stays on the rail).
- **Tree density as Cursor:** 22px rows, 13px text, 12px folder arrows, indent guides. Changed files coloured with M or A on the right; folders containing changes get a dot; ignored files dimmed.
- **Middle:** file tabs, breadcrumb path, editor. No Chat tab. Empty state when no file is open.
- **Right: chat column, 440px**, the same conversation and composer as Agent mode (approvals and questions included). On top: chat switcher and New chat. Below that a slim git card: branch, +/−, Commit & push, and a chevron that opens machine, Open in Cursor, Actions and Changes.
- **No chat yet:** the column shows a new draft for the selected project. Sending creates the thread.
- Changing chat in the switcher changes the folder if that chat has its own worktree.

### R5. Project rail shows chat status

Chosen variant: **two dots side by side** at the top right of each project icon (not the progress bar variant). Applies in both modes.

**Sizes** (today → new): rail 52 → 64px, project chip 38 → 50px, favicon 18 → 28px, chip radius 11 → 12px. Give Add project and Settings no new size unless it looks off next to the chips.

**Badges**

- Blue `#93c5fd` = number of chats working. Green `#86efac` = number of chats done. Dark text `#0b1220`, 9px bold.
- 15px high, at least 15px wide, no border, 2px apart, anchored top right of the chip area. Blue left, green right.
- Show a badge only when its count is above 0. No chats working or done: no badges.

**Counting** (per project group, archived chats excluded). Reuse `resolveThreadStatusPill` (`components/Sidebar.logic.ts`) so the rail and the chat list never disagree:

- Working: pill is `Working`, or `Connecting` while a run is preparing, starting or queued.
- Done: pill is `Completed`, meaning finished and not opened since. Pass `lastVisitedAt` through `resolveThreadLastVisitedAt`. Opening the chat lowers the count.
- Needs you: `Pending Approval`, `Needs you` or `Awaiting Input`. Shown in the hover card only, no badge.

**Hover card** (opens on hover and keyboard focus, replaces the name tooltip on project chips)

- 300px, right of the rail. Project name, then a summary line: "2 working · 1 needs you · 3 done", each with its dot, zero counts left out.
- One row per chat in those three states: status dot, title (truncated), then "Approval" or "Input" in amber for needs you, elapsed time for working, time since finishing for done. Order: needs you, working, done.
- Clicking a row switches to that project and opens the chat.
- No such chats: "No active chats".
- The pointer can move from the icon into the card without it closing; Escape closes it.

**Selected project.** `ProjectRail.tsx` draws an accent dot at the top right of the selected chip (`data-trail-project-accent-dot`). It sits where the badges go and reads as a status. Remove it; the lighter chip background already marks the selection.

## Gaps between today's code and this design

| #   | Today                                                                                                                                                                    | Needed                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| G1  | The toggle renders only on thread, `/` and `/draft/` routes (`trail/shell/trailChatRoute.ts`), and `components/Sidebar.tsx` resets the tab to `chats` on any other route | Remove the route condition and the reset (R1)                                                                          |
| G2  | The files folder and project come only from the open thread or draft (`Sidebar.tsx`), so there is nothing to show without one                                            | Resolve a workspace scope as in R2                                                                                     |
| G3  | With no thread, clicking a file only selects it (`TrailWorktreeFilesSidebar.tsx`)                                                                                        | Files must open without a chat                                                                                         |
| G4  | File tabs are keyed by thread (`trailChatFileTabsStore.ts`); the editor renders inside `ChatView` (`TrailChatMainStage`)                                                 | Key tabs by environment + folder; an IDE view that hosts the editor independently of `ChatView`, with chat as a column |
| G5  | Mode and tabs are in-memory stores                                                                                                                                       | Persist them                                                                                                           |
| G6  | The tree's git status only marks ignored files (`FileBrowserPanel.tsx`)                                                                                                  | Feed modified/added status into the tree; folder dots; changed count                                                   |
| G7  | The explorer has no New file or New folder action                                                                                                                        | Add them, with rename and delete. Check which server calls exist first                                                 |
| G8  | Chat links and the Design library open files as a tab in the chat column (`openTrailChatFile`)                                                                           | From Agent mode, opening a file switches to IDE mode with that file                                                    |
| G9  | The rail shows only a name tooltip and an accent dot, no chat status (`ProjectRail.tsx`, sizes in `trail/theme/tokens.css`)                                              | Status counts per project, badges and hover card (R5)                                                                  |

Also check: unsaved or pending edits survive a mode or chat switch, and an open file refreshes when the agent changes it.

## Not in the design: proposed defaults

Build these unless Joey says otherwise.

| Topic                                          | Proposal                                                                                                         |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Terminal                                       | Bottom drawer is the project terminal and stays available in IDE mode; the right panel terminal stays chat-local |
| Diff                                           | Opens as a tab in the middle; a changed file has an "Open diff" button                                           |
| Browser preview and other right-panel surfaces | Temporarily replace the chat column; closing returns to chat                                                     |
| Narrow window                                  | Below about 1100px the chat column collapses behind the header toggle                                            |
| Mobile web                                     | Hide the switch                                                                                                  |
| Projects with several repositories             | Tree shows the project folder; git card has a repository picker                                                  |

## Open questions for Joey

1. **Mobile apps.** `AGENTS.md` asks for every feature on all clients unless platform-bound. Proposal: IDE mode is a wide-screen layout, so web and desktop only. Confirm.
2. Should the last mode be remembered per project or once for the whole app? Proposal: once.

## Phases

1. **Switch everywhere:** R1, R2, G1–G3, G5. Done when you can enter IDE mode from Dashboard with no chat open and open a file.
2. **Layout:** IDE view with chat column and git card (R4, G4, G8).
3. **Explorer:** density, git status, search, file actions (G6, G7).
4. **Proposed defaults** above, then translations (`vp run i18n:generate`, `i18n:check`) if not already done per phase.
5. **Rail status:** R5, G9. Independent of phases 1–4. Unit test the counting. Done when badges and hover card follow real chats in a client.

New code under `apps/web/src/trail/`; mark upstream seams `TRAIL-PATCH` and list them in `PATCHES.md`. Each phase: `vp run check:changed`, targeted tests, one pass in a real client.
