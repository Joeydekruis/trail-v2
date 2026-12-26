import { authorizedFetch, clearSession, pairingLinkFor, pairWithLink, readSession } from "./auth";
import { isMessageType } from "./types";

// Page preferences live here, not in the page: content scripts cannot read chrome.storage.local.
const PREF_KEYS = new Set([
  "trailPinsDockTop",
  "trailPinsModelFavourites",
  "trailPinsRepoByHost",
  "trailPinsModelByHost",
  "trailPinsVisible",
]);

const ports = new Set<chrome.runtime.Port>();
let streamAbort: AbortController | null = null;
let streamOrigin: string | null = null;

function notify(message: unknown): void {
  for (const port of ports) {
    try {
      port.postMessage(message);
    } catch {
      ports.delete(port);
    }
  }
  void chrome.runtime.sendMessage(message).catch(() => null);
}

async function jsonRequest(input: {
  readonly method: string;
  readonly path: string;
  readonly body?: unknown;
}): Promise<{ ok: true; status: number; body: unknown } | { ok: false; error: string }> {
  try {
    const init: RequestInit & { method: string } = { method: input.method };
    if (input.body !== undefined) {
      init.headers = { "content-type": "application/json" };
      init.body = JSON.stringify(input.body);
    }
    const response = await authorizedFetch(input.path, init);
    if (response.status === 204) return { ok: true, status: 204, body: null };
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const message =
        typeof body === "object" && body !== null && "message" in body
          ? String((body as { message: unknown }).message)
          : "Trail could not complete that request.";
      return { ok: false, error: message };
    }
    return { ok: true, status: response.status, body };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Trail is not reachable." };
  }
}

async function createPin(input: {
  readonly manifest: unknown;
  readonly screenshotBase64: string | null;
}): Promise<{ ok: true; body: unknown } | { ok: false; error: string }> {
  try {
    const form = new FormData();
    form.set("manifest", JSON.stringify(input.manifest));
    if (input.screenshotBase64 !== null) {
      const bytes = Uint8Array.from(atob(input.screenshotBase64), (char) => char.charCodeAt(0));
      form.set("screenshot", new Blob([bytes], { type: "image/png" }), "pin.png");
    }
    const response = await authorizedFetch("/api/trail/pins", { method: "POST", body: form });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const message =
        typeof body === "object" && body !== null && "message" in body
          ? String((body as { message: unknown }).message)
          : "Could not create the pin.";
      return { ok: false, error: message };
    }
    return { ok: true, body };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Trail is not reachable." };
  }
}

async function startStream(origin: string): Promise<void> {
  if (streamOrigin === origin && streamAbort !== null) return;
  streamAbort?.abort();
  const abort = new AbortController();
  streamAbort = abort;
  streamOrigin = origin;
  try {
    const response = await authorizedFetch(
      `/api/trail/pins/events?origin=${encodeURIComponent(origin)}`,
      { method: "GET", signal: abort.signal },
    );
    if (!response.ok || response.body === null) return;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (!abort.signal.aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (line.trim() === "") continue;
        try {
          notify({ type: "trail-pins:event", origin, event: JSON.parse(line) });
        } catch {
          // Skip a malformed line; the next snapshot repairs the list.
        }
      }
    }
  } catch {
    // The page reconnects on the next focus.
  } finally {
    if (streamAbort === abort) {
      streamAbort = null;
      streamOrigin = null;
    }
  }
}

async function inject(tabId: number): Promise<void> {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["page.js"],
    world: "MAIN",
  });
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"],
  });
}

async function currentTab(): Promise<chrome.tabs.Tab | null> {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tabs[0] ?? null;
}

async function activate(): Promise<void> {
  const tab = await currentTab();
  if (tab?.id === undefined) return;
  const url = tab.url ?? "";
  if (!url.startsWith("http://") && !url.startsWith("https://")) return;
  const origin = new URL(url).origin;
  const loopback = /^https?:\/\/(localhost|127\.0\.0\.1|.*\.localhost)(:\d+)?$/i.test(origin);
  if (!loopback) {
    const granted = await chrome.permissions.request({ origins: [`${origin}/*`] });
    if (!granted) return;
  }
  await inject(tab.id);
  await chrome.tabs.sendMessage(tab.id, { type: "trail-pins:toggle" }).catch(() => null);
}

chrome.runtime.onInstalled.addListener(() => {
  void chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
});
void chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });

chrome.action.setBadgeBackgroundColor({ color: "#16a34a" });

// A badge belongs to the page that set it; clear it when that tab starts loading another page.
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status === "loading") void chrome.action.setBadgeText({ tabId, text: "" });
});

chrome.action.onClicked.addListener(() => {
  void activate();
});

chrome.commands.onCommand.addListener((command) => {
  if (command === "toggle-comment") void activate();
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "trail-pins") return;
  ports.add(port);
  port.onDisconnect.addListener(() => ports.delete(port));
  port.onMessage.addListener((message) => {
    if (message?.type === "trail-pins:watch" && typeof message.origin === "string") {
      void startStream(message.origin);
    }
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!isMessageType(message?.type)) return;
  void (async () => {
    if (message.type === "trail-pins:pair") {
      try {
        const session = await pairWithLink(
          pairingLinkFor(String(message.link ?? ""), String(message.address ?? "")),
        );
        sendResponse({ ok: true, session: { serverUrl: session.serverUrl } });
      } catch (error) {
        sendResponse({
          ok: false,
          error: error instanceof Error ? error.message : "Could not pair.",
        });
      }
      return;
    }
    if (message.type === "trail-pins:unpair") {
      await clearSession();
      sendResponse({ ok: true });
      return;
    }
    if (message.type === "trail-pins:status") {
      const session = await readSession();
      sendResponse({
        ok: true,
        paired: session !== null,
        serverUrl: session?.serverUrl ?? null,
      });
      return;
    }
    if (message.type === "trail-pins:capture") {
      const windowId = sender.tab?.windowId;
      const dataUrl =
        windowId === undefined
          ? await chrome.tabs.captureVisibleTab({ format: "png" })
          : await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
      sendResponse(dataUrl);
      return;
    }
    if (message.type === "trail-pins:request") {
      const path = String(message.path ?? "");
      if (
        message.kind !== "create" &&
        path !== "/api/trail/pins" &&
        !path.startsWith("/api/trail/pins?") &&
        !path.startsWith("/api/trail/pins/")
      ) {
        sendResponse({ ok: false, error: "That request is not allowed." });
        return;
      }
      if (message.kind === "create") {
        sendResponse(
          await createPin({
            manifest: message.manifest,
            screenshotBase64:
              typeof message.screenshotBase64 === "string" ? message.screenshotBase64 : null,
          }),
        );
        return;
      }
      sendResponse(
        await jsonRequest({
          method: String(message.method ?? "GET"),
          path: String(message.path ?? ""),
          body: message.body,
        }),
      );
      return;
    }
    if (message.type === "trail-pins:ensure-site") {
      sendResponse({ ok: true });
      return;
    }
    if (message.type === "trail-pins:prefs-get") {
      const keys = Array.isArray(message.keys)
        ? message.keys.map(String).filter((key: string) => PREF_KEYS.has(key))
        : [];
      sendResponse(keys.length === 0 ? {} : await chrome.storage.local.get(keys));
      return;
    }
    if (message.type === "trail-pins:prefs-set") {
      const values =
        typeof message.values === "object" && message.values !== null
          ? Object.fromEntries(
              Object.entries(message.values as Record<string, unknown>).filter(([key]) =>
                PREF_KEYS.has(key),
              ),
            )
          : {};
      await chrome.storage.local.set(values);
      sendResponse({ ok: true });
      return;
    }
    if (message.type === "trail-pins:badge") {
      const tabId = sender.tab?.id;
      if (tabId !== undefined) {
        await chrome.action.setBadgeText({ tabId, text: message.on === true ? "ON" : "" });
      }
      sendResponse({ ok: true });
      return;
    }
    sendResponse({ ok: true });
  })();
  return true;
});
