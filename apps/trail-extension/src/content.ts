import { OVERLAY_CSS } from "./overlay.css";
import type { PickedElementWire, PinContext, PinModel, PinRecord, PinTarget } from "./types";

const HOST_ID = "trail-pins-host";
const DOCK_KEY = "trailPinsDockTop";
const FAV_KEY = "trailPinsModelFavourites";
const REPO_KEY = "trailPinsRepoByHost";
const FALLBACK_MODEL = "claude-haiku-5-5";
const MODEL_KEY = "trailPinsModelByHost";
const PINS_VISIBLE_KEY = "trailPinsVisible";

interface PageContextResult {
  readonly selector: string;
  readonly htmlPreview: string;
  readonly componentName: string | null;
  readonly styles: string;
  readonly source: PickedElementWire["source"];
  readonly stack: PickedElementWire["stack"];
}

type Drawer = "list" | "chat" | "settings" | "repo";
type PinMessage = { id: string; role: "user" | "assistant"; text: string; createdAt: string };
type Menu = "thread" | "model" | "checkout";
type Tool = "box" | "arrow" | "pen" | "text" | "blur";
type Ink = "red" | "blue" | "dark";
type Op = (
  | { t: "box" | "blur"; x: number; y: number; w: number; h: number }
  | { t: "arrow"; x: number; y: number; w: number; h: number }
  | { t: "pen"; pts: Array<[number, number]> }
  | { t: "text"; x: number; y: number; text: string }
) & { ink: Ink };

interface Annotate {
  readonly src: string;
  ops: Op[];
  tool: Tool;
  ink: Ink;
  draft: Op | null;
  textAt: { x: number; y: number } | null;
}

interface QueueItem {
  readonly manifest: Record<string, unknown>;
  readonly screenshotBase64: string | null;
}

const INK: Record<Ink, string> = { red: "#e11d48", blue: "#2563eb", dark: "#111216" };

const HINTS: Record<Tool, string> = {
  box: "Drag to frame what you mean.",
  arrow: "Drag from your note to the thing it is about.",
  pen: "Draw freely.",
  text: "Click and type a short note.",
  blur: "Drag over private data to hide it.",
};

interface Picked {
  readonly element: Element;
  readonly wire: PickedElementWire;
}

const ICONS: Record<string, string> = {
  comment: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  shot: '<rect x="3" y="6" width="18" height="13" rx="2"/><circle cx="12" cy="12.5" r="3"/><path d="M8.5 6l1.5-2h4l1.5 2"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:
    '<path d="M3 3l18 18"/><path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6C3.9 8.3 2 12 2 12s3.5 7 10 7a9.8 9.8 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  repo: '<circle cx="6" cy="5.5" r="2"/><circle cx="6" cy="18.5" r="2"/><circle cx="18" cy="6.5" r="2"/><path d="M6 7.5v9M18 8.5c0 5-6 4-12 8.5"/>',
  settings:
    '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  collapse: '<path d="M9 6l6 6-6 6"/>',
  grip: '<circle cx="9" cy="8" r="1.5"/><circle cx="15" cy="8" r="1.5"/><circle cx="9" cy="16" r="1.5"/><circle cx="15" cy="16" r="1.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  send: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5 9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  box: '<rect x="4" y="5" width="16" height="14" rx="2"/>',
  arrow: '<path d="M5 19L19 5M9 5h10v10"/>',
  pen: '<path d="M4 20l4-1 11-11-3-3L5 16l-1 4z"/>',
  text: '<path d="M5 6h14M12 6v13M9 19h6"/>',
  blur: '<rect x="4" y="4" width="16" height="16" rx="3" stroke-dasharray="2 3"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
};

function svg(name: string, size = 18): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ""}</svg>`;
}

function logoSvg(size: number, active = true): string {
  return `<svg width="${size}" height="${size}" viewBox="40 40 944 944" aria-hidden="true"><rect x="40" y="40" width="944" height="944" rx="260" fill="${active ? "#4af7a3" : "transparent"}"/><g transform="translate(149.4 113.3) scale(24.5)"><path d="M5 27H24.5A3 3 0 0 0 24.5 21H10.5A3 3 0 0 1 10.5 15H20" stroke="#101513" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="15.5" cy="8" r="3.4" fill="#101513"/></g></svg>`;
}

function providerIcon(provider: string): string {
  if (/anthropic|claude/i.test(provider)) {
    return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#d97757" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 2.5v19M2.5 12h19M5.3 5.3l13.4 13.4M18.7 5.3L5.3 18.7"/></svg>`;
  }
  if (/openai/i.test(provider)) {
    return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#111216" stroke-width="1.8" aria-hidden="true"><rect x="8" y="2.5" width="8" height="19" rx="4"/><rect x="8" y="2.5" width="8" height="19" rx="4" transform="rotate(60 12 12)"/><rect x="8" y="2.5" width="8" height="19" rx="4" transform="rotate(120 12 12)"/></svg>`;
  }
  if (/cursor/i.test(provider)) {
    return `<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7z" fill="#111216"/><path d="M3 7h18l-9 15v-10z" fill="#fff"/></svg>`;
  }
  return `<span style="width:8px;height:8px;border-radius:8px;background:#9a9aa3;flex:none"></span>`;
}

if (document.getElementById(HOST_ID) === null) {
  void boot();
}

async function boot(): Promise<void> {
  const host = document.createElement("div");
  host.id = HOST_ID;
  // Above page stacking contexts; the host has no size, so clicks still reach the page.
  host.style.cssText =
    "position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483647;";
  const shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = OVERLAY_CSS;
  const highlight = document.createElement("div");
  highlight.className = "highlight hidden";
  const root = document.createElement("div");
  shadow.append(style, highlight, root);
  document.documentElement.append(host);

  const state = {
    paired: false,
    serverUrl: null as string | null,
    context: null as PinContext | null,
    working: false,
    pins: [] as PinRecord[],
    error: null as string | null,
    overlayHidden: false,
    pinsHidden: true,
    dockTop: null as number | null,
    picking: false,
    picked: null as Picked | null,
    shot: null as string | null,
    includeShot: false,
    comment: "",
    reply: "",
    history: [] as PinMessage[],
    targetValue: "new",
    checkout: "Current checkout" as "Current checkout" | "New worktree",
    model: null as PinModel | null,
    modelEffort: null as string | null,
    modelMap: {} as Record<string, { instanceId: string; model: string }>,
    favourites: [] as string[],
    menu: null as Menu | null,
    drawer: null as Drawer | null,
    scope: "page" as "page" | "all",
    tab: "open" as "open" | "res",
    selectedPinId: null as string | null,
    hoverPinId: null as string | null,
    annotate: null as Annotate | null,
    focusComposer: false,
    repoId: null as string | null,
    repoMap: {} as Record<string, string>,
    pairLink: "",
    pairAddress: "",
    batch: false,
    queue: [] as QueueItem[],
    marks: 0,
  };

  let annotImg: HTMLImageElement | null = null;
  let annotSrc = "";
  let drag: { offsetY: number } | null = null;

  const port = chrome.runtime.connect({ name: "trail-pins" });
  port.postMessage({ type: "trail-pins:watch", origin: location.origin });

  const request = async (payload: Record<string, unknown>) =>
    (await chrome.runtime.sendMessage({ type: "trail-pins:request", ...payload })) as
      | { ok: true; body: unknown }
      | { ok: false; error: string };

  // The background keeps preferences; the page cannot read chrome.storage itself.
  const savePrefs = (values: Record<string, unknown>) => {
    void chrome.runtime.sendMessage({ type: "trail-pins:prefs-set", values }).catch(() => null);
  };

  const refreshStatus = async () => {
    const status = (await chrome.runtime.sendMessage({ type: "trail-pins:status" })) as {
      paired?: boolean;
      serverUrl?: string | null;
    };
    state.paired = status.paired === true;
    state.serverUrl = status.serverUrl ?? null;
  };

  // The toolbar badge shows ON only while this page is paired, Trail answers, and a repo is picked.
  const reportBadge = () => {
    const on = state.paired && state.working && projectId() !== null;
    void chrome.runtime.sendMessage({ type: "trail-pins:badge", on }).catch(() => null);
  };

  const refreshContext = async () => {
    if (!state.paired) {
      state.working = false;
      return;
    }
    const result = await request({
      method: "GET",
      path: `/api/trail/pins/context?pageUrl=${encodeURIComponent(location.href)}`,
    });
    if (!result.ok) {
      state.error = result.error;
      state.working = false;
      reportBadge();
      return;
    }
    state.context = result.body as PinContext;
    state.working = true;
    const models = state.context.models;
    const projectDefault = state.context.defaultModel;
    const fromDefault = models.find(
      (model) =>
        model.instanceId === projectDefault?.instanceId && model.model === projectDefault?.model,
    );
    const remembered = state.modelMap[location.host];
    const fromRemembered =
      remembered === undefined
        ? undefined
        : models.find(
            (model) =>
              model.instanceId === remembered.instanceId && model.model === remembered.model,
          );
    const favourite = models.find((model) =>
      state.favourites.includes(`${model.instanceId}::${model.model}`),
    );
    const haiku = models.find((model) => model.model === FALLBACK_MODEL);
    const picked = fromRemembered ?? fromDefault ?? favourite ?? haiku;
    state.model = picked ?? models[0] ?? null;
    // Haiku is only the last resort, so it runs at medium effort; any other choice keeps its own settings.
    state.modelEffort =
      picked !== undefined &&
      picked === haiku &&
      fromRemembered === undefined &&
      fromDefault === undefined &&
      favourite === undefined
        ? "medium"
        : null;
    state.targetValue = defaultTargetValue(state.context);
    reportBadge();
  };

  // The full conversation of the selected pin; the pin record only carries the latest reply.
  const refreshHistory = async (pinId: string) => {
    const result = await request({
      method: "GET",
      path: `/api/trail/pins/${encodeURIComponent(pinId)}/history`,
    });
    if (!result.ok || state.selectedPinId !== pinId) return;
    state.history = (result.body as { messages?: PinMessage[] }).messages ?? [];
    render();
  };

  const refreshPins = async () => {
    if (!state.paired) return;
    const result = await request({
      method: "GET",
      path: `/api/trail/pins?origin=${encodeURIComponent(location.origin)}`,
    });
    if (!result.ok) return;
    const body = result.body as { pins?: PinRecord[] };
    state.pins = body.pins ?? [];
    render();
  };

  const projectId = (): string | null => {
    const projects = state.context?.projects ?? [];
    if (state.repoId !== null && projects.some((p) => p.id === state.repoId)) return state.repoId;
    return state.context?.rememberedProjectId ?? projects[0]?.id ?? null;
  };

  const workspace = (): "root" | "worktree" =>
    state.checkout === "New worktree" ? "worktree" : "root";

  const repoTitle = (): string => {
    const id = projectId();
    return state.context?.projects.find((project) => project.id === id)?.title ?? "No repo";
  };

  const numberOf = (pin: PinRecord): number => state.pins.indexOf(pin) + 1;

  const pinsOnPage = (): PinRecord[] =>
    state.pins.filter((pin) => pin.path === pagePath() && pin.resolvedAt === null);

  const startComment = async (): Promise<void> => {
    await refreshStatus();
    state.overlayHidden = false;
    if (!state.paired) {
      state.drawer = "settings";
      render();
      return;
    }
    await refreshContext();
    if (state.repoId === null) {
      state.drawer = "repo";
      render();
      return;
    }
    state.drawer = null;
    state.menu = null;
    state.picked = null;
    state.shot = null;
    state.picking = true;
    render();
  };

  // The shortcut starts commenting and, while commenting, stops it again.
  const stopCommenting = () => {
    state.picking = false;
    state.picked = null;
    state.shot = null;
    state.annotate = null;
    highlight.classList.add("hidden");
    render();
  };

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "trail-pins:toggle") {
      const commenting = state.picking || state.picked !== null || state.annotate !== null;
      if (commenting) stopCommenting();
      else void startComment();
    }
    if (message?.type === "trail-pins:event" && message.origin === location.origin) {
      const event = message.event as {
        type?: string;
        pins?: PinRecord[];
        pin?: PinRecord;
        id?: string;
      };
      if (event.type === "snapshot" && Array.isArray(event.pins)) state.pins = event.pins;
      if (event.type === "pin" && event.pin) {
        state.pins = [...state.pins.filter((pin) => pin.id !== event.pin?.id), event.pin];
      }
      if (event.type === "removed" && typeof event.id === "string") {
        state.pins = state.pins.filter((pin) => pin.id !== event.id);
      }
      render();
      if (state.drawer === "chat" && state.selectedPinId !== null) {
        void refreshHistory(state.selectedPinId);
      }
    }
  });

  document.addEventListener(
    "mousemove",
    (event) => {
      if (!state.picking) return;
      const target = elementFromPage(event.clientX, event.clientY, host);
      if (target === null) {
        highlight.classList.add("hidden");
        return;
      }
      const rect = target.getBoundingClientRect();
      highlight.classList.remove("hidden");
      highlight.style.left = `${rect.left}px`;
      highlight.style.top = `${rect.top}px`;
      highlight.style.width = `${rect.width}px`;
      highlight.style.height = `${rect.height}px`;
    },
    true,
  );

  document.addEventListener(
    "click",
    (event) => {
      if (!state.picking || !event.isTrusted) return;
      const target = elementFromPage(event.clientX, event.clientY, host);
      if (target === null) return;
      event.preventDefault();
      event.stopPropagation();
      void pick(target);
    },
    true,
  );

  // A press outside the comments or chat drawer closes it. The dock and pins are excluded, since
  // they have their own actions and the pin press still has to open its chat.
  window.addEventListener(
    "pointerdown",
    (event) => {
      if (state.drawer !== "list" && state.drawer !== "chat") return;
      const hit = (selector: string) =>
        [...root.querySelectorAll(selector)].some((element) => {
          const rect = element.getBoundingClientRect();
          return (
            event.clientX >= rect.left &&
            event.clientX <= rect.right &&
            event.clientY >= rect.top &&
            event.clientY <= rect.bottom
          );
        });
      if (hit(".drawer") || hit("[data-dock]") || hit(".pin")) return;
      state.drawer = null;
      state.menu = null;
      render();
    },
    true,
  );

  window.addEventListener("keydown", (event) => {
    if (!event.isTrusted) return;
    if (event.altKey && !event.shiftKey && event.code === "KeyT") {
      event.preventDefault();
      state.overlayHidden = !state.overlayHidden;
      render();
      return;
    }
    if (event.key !== "Escape") return;
    if (state.annotate?.textAt) state.annotate.textAt = null;
    else if (state.annotate) state.annotate = null;
    else if (state.menu) state.menu = null;
    else if (state.picking) {
      state.picking = false;
      highlight.classList.add("hidden");
    } else if (state.picked) {
      state.picked = null;
      state.shot = null;
      state.comment = "";
      state.error = null;
    } else if (state.drawer) state.drawer = null;
    else return;
    render();
  });

  window.addEventListener("scroll", () => renderPins(), true);
  window.addEventListener("resize", () => render());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void refreshPins();
  });

  async function pick(element: Element): Promise<void> {
    state.picking = false;
    highlight.classList.add("hidden");
    const wire = await elementWire(element);
    const shot = state.includeShot ? await cropScreenshot(element, host) : null;
    state.picked = { element, wire };
    state.shot = shot;
    state.comment = "";
    state.error = null;
    state.menu = null;
    state.focusComposer = true;
    render();
  }

  function buildPayload(picked: Picked): QueueItem | null {
    const pid = projectId();
    const target = parseTarget(state.targetValue, pid, workspace());
    if (target === null) {
      state.error = "Choose a project for this site.";
      return null;
    }
    if (
      state.context !== null &&
      !state.context.loopback &&
      target.mode !== "issue" &&
      target.mode !== "thread"
    ) {
      state.error = "On a published site, file an issue first.";
      return null;
    }
    const clientPinId = `pin_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
    const model = state.model;
    return {
      manifest: {
        clientPinId,
        pageUrl: location.href,
        pageTitle: document.title || null,
        comment: state.comment.trim(),
        element: picked.wire,
        target,
        ...(model === null
          ? {}
          : {
              modelSelection: {
                instanceId: model.instanceId,
                model: model.model,
                ...(state.modelEffort === null
                  ? {}
                  : { options: [{ id: "effort", value: state.modelEffort }] }),
              },
            }),
      },
      screenshotBase64: state.includeShot ? state.shot : null,
    };
  }

  async function sendComment(): Promise<void> {
    const picked = state.picked;
    if (picked === null || state.comment.trim() === "") return;
    const payload = buildPayload(picked);
    if (payload === null) {
      render();
      return;
    }
    if (state.batch) {
      state.queue = [...state.queue, payload];
      state.picked = null;
      state.shot = null;
      state.comment = "";
      state.error = null;
      state.marks = 0;
      state.picking = true;
      render();
      return;
    }
    const result = await request({
      kind: "create",
      manifest: payload.manifest,
      screenshotBase64: payload.screenshotBase64,
    });
    if (!result.ok) {
      state.error = result.error;
      render();
      return;
    }
    state.picked = null;
    state.shot = null;
    state.comment = "";
    state.error = null;
    state.marks = 0;
    state.drawer = "list";
    await refreshPins();
  }

  async function sendBatch(): Promise<void> {
    for (const item of state.queue) {
      const result = await request({
        kind: "create",
        manifest: item.manifest,
        screenshotBase64: item.screenshotBase64,
      });
      if (!result.ok) {
        state.error = result.error;
        render();
        return;
      }
    }
    state.queue = [];
    state.error = null;
    state.drawer = "list";
    await refreshPins();
  }

  async function sendReply(): Promise<void> {
    const pin = state.pins.find((entry) => entry.id === state.selectedPinId);
    const comment = state.reply.trim();
    if (pin === undefined || comment === "") return;
    const thread = state.context?.threads.find((entry) => entry.id === pin.threadId);
    const replyModel = modelFor(thread?.instanceId);
    const result = await request({
      method: "POST",
      path: `/api/trail/pins/${encodeURIComponent(pin.id)}/messages`,
      body: {
        comment,
        ...(replyModel === null
          ? {}
          : { modelSelection: { instanceId: replyModel.instanceId, model: replyModel.model } }),
      },
    });
    if (result.ok) {
      state.reply = "";
      state.error = null;
    } else {
      state.error = result.error;
    }
    await refreshPins();
    if (state.selectedPinId !== null) await refreshHistory(state.selectedPinId);
  }

  function modelFor(instanceId: string | undefined): PinModel | null {
    const models = state.context?.models ?? [];
    if (instanceId === undefined) return state.model;
    return (
      models.find(
        (model) =>
          model.instanceId === instanceId &&
          (state.model === null || model.model === state.model.model),
      ) ??
      models.find((model) => model.instanceId === instanceId) ??
      null
    );
  }

  async function attachAnnotation(): Promise<void> {
    const a = state.annotate;
    if (a === null) return;
    const img = await loadImage(`data:image/png;base64,${a.src}`);
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (ctx === null) return;
    drawAll(ctx, img, a.ops, null);
    const url = canvas.toDataURL("image/png");
    state.annotate = null;
    state.includeShot = true;
    state.shot = url.slice(url.indexOf(",") + 1);
    state.marks = a.ops.length;
    state.error = null;
    state.focusComposer = true;
    render();
  }

  async function act(action: string, value: string): Promise<void> {
    switch (action) {
      case "comment":
        if (state.picking || state.picked !== null || state.annotate !== null) {
          state.picking = false;
          state.picked = null;
          state.shot = null;
          state.comment = "";
          state.marks = 0;
          state.error = null;
          highlight.classList.add("hidden");
        } else {
          await startComment();
        }
        break;
      case "drawer": {
        const next = value as Drawer;
        state.drawer = state.drawer === next ? null : next;
        state.menu = null;
        state.overlayHidden = false;
        if (state.drawer === "settings" || state.drawer === "repo") await refreshStatus();
        break;
      }
      case "toggle-pins":
        state.pinsHidden = !state.pinsHidden;
        savePrefs({ [PINS_VISIBLE_KEY]: !state.pinsHidden });
        break;
      case "collapse":
        state.overlayHidden = true;
        state.drawer = null;
        break;
      case "expand":
        state.overlayHidden = false;
        break;
      case "close":
        state.drawer = null;
        break;
      case "back":
        state.drawer = "list";
        break;
      case "scope":
        state.scope = state.scope === "page" ? "all" : "page";
        break;
      case "tab":
        state.tab = value === "res" ? "res" : "open";
        break;
      case "open-pin":
        state.selectedPinId = value;
        state.drawer = "chat";
        state.history = [];
        void refreshHistory(value);
        break;
      case "resolve": {
        const pin = state.pins.find((entry) => entry.id === value);
        if (pin === undefined) return;
        await request({
          method: "PATCH",
          path: `/api/trail/pins/${encodeURIComponent(pin.id)}`,
          body: { resolved: pin.resolvedAt === null },
        });
        await refreshPins();
        return;
      }
      case "remove": {
        await request({ method: "DELETE", path: `/api/trail/pins/${encodeURIComponent(value)}` });
        state.selectedPinId = null;
        state.drawer = "list";
        await refreshPins();
        return;
      }
      case "stop":
        await request({
          method: "POST",
          path: `/api/trail/pins/${encodeURIComponent(value)}/interrupt`,
        });
        await refreshPins();
        return;
      case "resolve-done": {
        const done = state.pins.filter((pin) => pin.status === "done" && pin.resolvedAt === null);
        await Promise.all(
          done.map((pin) =>
            request({
              method: "PATCH",
              path: `/api/trail/pins/${encodeURIComponent(pin.id)}`,
              body: { resolved: true },
            }),
          ),
        );
        await refreshPins();
        return;
      }
      case "reply":
        await sendReply();
        return;
      case "open-trail":
        if (state.serverUrl !== null) window.open(state.serverUrl, "_blank", "noopener");
        break;
      case "menu":
        state.menu = state.menu === value ? null : (value as Menu);
        break;
      case "pick-thread":
        state.targetValue = value;
        state.menu = null;
        break;
      case "pick-model": {
        const found = (state.context?.models ?? []).find(
          (model) => `${model.instanceId}::${model.model}` === value,
        );
        if (found !== undefined) {
          state.model = found;
          state.modelEffort = null;
          state.modelMap = {
            ...state.modelMap,
            [location.host]: { instanceId: found.instanceId, model: found.model },
          };
          savePrefs({ [MODEL_KEY]: state.modelMap });
        }
        state.menu = null;
        break;
      }
      case "fav":
        state.favourites = state.favourites.includes(value)
          ? state.favourites.filter((key) => key !== value)
          : [...state.favourites, value];
        savePrefs({ [FAV_KEY]: state.favourites });
        break;
      case "pick-checkout":
        state.checkout = value === "New worktree" ? "New worktree" : "Current checkout";
        state.menu = null;
        break;
      case "pick-repo":
        state.repoId = value;
        state.repoMap = { ...state.repoMap, [location.host]: value };
        savePrefs({ [REPO_KEY]: state.repoMap });
        break;
      case "disconnect-repo": {
        const next = { ...state.repoMap };
        delete next[location.host];
        state.repoMap = next;
        state.repoId = null;
        savePrefs({ [REPO_KEY]: next });
        break;
      }
      case "send":
        await sendComment();
        return;
      case "cancel":
        state.picked = null;
        state.shot = null;
        state.comment = "";
        state.error = null;
        state.menu = null;
        break;
      case "toggle-shot":
        if (state.includeShot) {
          state.includeShot = false;
          state.shot = null;
        } else {
          state.includeShot = true;
          if (state.picked !== null) {
            state.shot = await cropScreenshot(state.picked.element, host);
          }
        }
        break;
      case "annotate":
        if (state.shot !== null) {
          state.annotate = {
            src: state.shot,
            ops: [],
            tool: "box",
            ink: "red",
            draft: null,
            textAt: null,
          };
        }
        break;
      case "annot-tool":
        if (state.annotate !== null) {
          state.annotate.tool = value as Tool;
          state.annotate.textAt = null;
        }
        break;
      case "annot-ink":
        if (state.annotate !== null) state.annotate.ink = value as Ink;
        break;
      case "annot-clear":
        if (state.annotate !== null) state.annotate.ops = [];
        break;
      case "annot-undo":
        state.annotate?.ops.pop();
        break;
      case "toggle-batch":
        state.batch = !state.batch;
        break;
      case "send-batch":
        await sendBatch();
        return;
      case "annot-cancel":
        state.annotate = null;
        break;
      case "annot-attach":
        await attachAnnotation();
        return;
      case "pair":
        await pair();
        return;
      case "unpair":
        await chrome.runtime.sendMessage({ type: "trail-pins:unpair" });
        await refreshStatus();
        state.pins = [];
        state.context = null;
        state.error = null;
        break;
      default:
        return;
    }
    reportBadge();
    render();
  }

  async function pair(): Promise<void> {
    const link = state.pairLink.trim();
    if (link === "") return;
    const result = (await chrome.runtime.sendMessage({
      type: "trail-pins:pair",
      link,
      address: state.pairAddress.trim(),
    })) as { ok?: boolean; error?: string } | undefined;
    if (result?.ok !== true) {
      state.error = result?.error ?? "Could not pair.";
      render();
      return;
    }
    state.error = null;
    state.pairLink = "";
    await refreshStatus();
    await refreshContext();
    await refreshPins();
    render();
  }

  root.addEventListener("click", (event) => {
    if (!event.isTrusted) return;
    const el = (event.target as Element).closest<HTMLElement>("[data-a]");
    if (el === null) return;
    void act(el.dataset.a ?? "", el.dataset.v ?? "");
  });

  root.addEventListener("input", (event) => {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement;
    const field = target.dataset.i;
    if (field === "comment") {
      state.comment = target.value;
      root.querySelector("[data-a=send]")?.classList.toggle("ready", target.value.trim() !== "");
    }
    if (field === "reply") {
      state.reply = target.value;
      root.querySelector("[data-a=reply]")?.classList.toggle("ready", target.value.trim() !== "");
    }
    if (field === "pair") state.pairLink = target.value;
    if (field === "address") state.pairAddress = target.value;
  });

  root.addEventListener("keydown", (event) => {
    if (!event.isTrusted) return;
    const target = event.target as HTMLElement;
    if (target.matches("[data-a=grip]") && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault();
      const dock = root.querySelector<HTMLElement>("[data-dock]");
      if (dock === null) return;
      const top = dock.getBoundingClientRect().top + (event.key === "ArrowUp" ? -24 : 24);
      setDockTop(dock, clamp(top, 8, innerHeight - dock.offsetHeight - 8));
      savePrefs({ [DOCK_KEY]: state.dockTop });
      return;
    }
    if (event.key !== "Enter" || event.shiftKey) return;
    if (target.matches("[data-k=send]")) {
      event.preventDefault();
      void act("send", "");
    } else if (target.matches("[data-k=reply]")) {
      event.preventDefault();
      void act("reply", "");
    } else if (target.matches("[data-k=annot-text]")) {
      event.preventDefault();
      const a = state.annotate;
      const text = (target as HTMLInputElement).value.trim();
      if (a?.textAt && text !== "") {
        a.ops.push({ t: "text", x: a.textAt.x, y: a.textAt.y, text, ink: a.ink });
      }
      if (a) a.textAt = null;
      render();
    } else if (target.matches("[data-k=pair]")) {
      event.preventDefault();
      void pair();
    }
  });

  root.addEventListener("pointerdown", (event) => {
    const target = event.target as Element;
    const grip = target.closest("[data-a=grip]");
    if (grip !== null) {
      const dock = root.querySelector<HTMLElement>("[data-dock]");
      if (dock === null) return;
      drag = { offsetY: event.clientY - dock.getBoundingClientRect().top };
      grip.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }
    if (state.menu !== null && target.closest("[data-menu-root]") === null) {
      state.menu = null;
      render();
    }
  });

  root.addEventListener("pointermove", (event) => {
    if (drag !== null) {
      const dock = root.querySelector<HTMLElement>("[data-dock]");
      if (dock === null) return;
      setDockTop(dock, clamp(event.clientY - drag.offsetY, 8, innerHeight - dock.offsetHeight - 8));
      return;
    }
    const pin = (event.target as Element).closest<HTMLElement>("[data-hover]");
    const id = pin?.dataset.hover ?? null;
    if (id !== state.hoverPinId) {
      state.hoverPinId = id;
      renderPins();
    }
  });

  root.addEventListener("pointerup", () => {
    if (drag === null) return;
    drag = null;
    savePrefs({ [DOCK_KEY]: state.dockTop });
  });

  function setDockTop(dock: HTMLElement, top: number): void {
    dock.style.top = `${top}px`;
    dock.style.transform = "none";
    state.dockTop = top;
  }

  function mountAnnotate(): void {
    const a = state.annotate;
    if (a === null) return;
    const canvas = root.querySelector<HTMLCanvasElement>("[data-canvas]");
    if (canvas === null) return;
    root.querySelector<HTMLInputElement>("[data-k=annot-text]")?.focus();
    const ready =
      annotSrc === a.src && annotImg !== null
        ? Promise.resolve(annotImg)
        : loadImage(`data:image/png;base64,${a.src}`).then((img) => {
            annotImg = img;
            annotSrc = a.src;
            return img;
          });
    void ready.then((img) => {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (ctx === null) return;
      const paint = () => drawAll(ctx, img, a.ops, a.draft);
      paint();
      const point = (event: PointerEvent) => {
        const rect = canvas.getBoundingClientRect();
        return {
          x: ((event.clientX - rect.left) * canvas.width) / rect.width,
          y: ((event.clientY - rect.top) * canvas.height) / rect.height,
        };
      };
      canvas.addEventListener("pointerdown", (event) => {
        const p = point(event);
        if (a.tool === "text") {
          a.textAt = p;
          render();
          return;
        }
        if (a.tool === "pen") a.draft = { t: "pen", pts: [[p.x, p.y]], ink: a.ink };
        else a.draft = { t: a.tool, x: p.x, y: p.y, w: 0, h: 0, ink: a.ink };
        canvas.setPointerCapture(event.pointerId);
        paint();
      });
      canvas.addEventListener("pointermove", (event) => {
        const d = a.draft;
        if (d === null) return;
        const p = point(event);
        if (d.t === "pen") d.pts.push([p.x, p.y]);
        else if (d.t !== "text") {
          d.w = p.x - d.x;
          d.h = p.y - d.y;
        }
        paint();
      });
      canvas.addEventListener("pointerup", () => {
        const d = a.draft;
        a.draft = null;
        if (d === null) return;
        if (d.t === "pen") {
          if (d.pts.length > 1) a.ops.push(d);
        } else if (d.t === "box" || d.t === "blur") {
          const x = d.w < 0 ? d.x + d.w : d.x;
          const y = d.h < 0 ? d.y + d.h : d.y;
          const w = Math.abs(d.w);
          const h = Math.abs(d.h);
          if (w > 3 && h > 3) a.ops.push({ t: d.t, x, y, w, h, ink: d.ink });
        } else if (d.t === "arrow") {
          if (Math.hypot(d.w, d.h) > 6) a.ops.push(d);
        }
        paint();
      });
    });
  }

  // A menu opens toward the side with room and never extends past the viewport edge.
  function fitMenus(): void {
    for (const menu of root.querySelectorAll<HTMLElement>(".menu")) {
      const anchor = menu.parentElement?.getBoundingClientRect();
      if (anchor === undefined) continue;
      const above = anchor.top - 8;
      const below = innerHeight - anchor.bottom - 8;
      const up =
        menu.dataset.dir === "up" ? above >= 240 || above >= below : below < 240 && above > below;
      menu.style.top = up ? "auto" : "34px";
      menu.style.bottom = up ? "34px" : "auto";
      menu.style.maxHeight = `${Math.max(120, Math.min(340, up ? above : below))}px`;
    }
  }

  function render(): void {
    const open = state.pins.filter((pin) => pin.resolvedAt === null).length;
    root.innerHTML = [
      `<div class="pins">${pinsHtml()}</div>`,
      state.overlayHidden ? collapsedHtml(open) : dockHtml(open),
      state.picking
        ? `<div class="hint surface">Click an element to comment · <kbd>Esc</kbd> to cancel</div>`
        : "",
      state.picked !== null ? composerHtml(state.picked) : "",
      drawerHtml(),
      annotateHtml(),
    ].join("");
    fitMenus();
    const dock = root.querySelector<HTMLElement>("[data-dock]");
    if (dock !== null && state.dockTop !== null) setDockTop(dock, state.dockTop);
    if (state.focusComposer) {
      state.focusComposer = false;
      root.querySelector<HTMLTextAreaElement>("[data-i=comment]")?.focus();
    }
    mountAnnotate();
  }

  function renderPins(): void {
    const layer = root.querySelector(".pins");
    if (layer !== null) layer.innerHTML = pinsHtml();
  }

  function pinsHtml(): string {
    if (state.overlayHidden || state.pinsHidden) return "";
    return pinsOnPage()
      .map((pin) => {
        if (pin.selector === null) return "";
        const element = document.querySelector(pin.selector);
        if (!(element instanceof Element)) return "";
        const rect = element.getBoundingClientRect();
        const left = clamp(rect.right - 12, 8, innerWidth - 34);
        const top = clamp(rect.top - 12, 8, innerHeight - 34);
        const preview =
          state.hoverPinId === pin.id
            ? `<div class="pin-preview surface" style="left:${left + 300 + 42 < innerWidth - 80 ? left + 40 : Math.max(8, left - 310)}px;top:${clamp(top - 6, 8, innerHeight - 200)}px"><span class="pill ${statusClass(pin.status)}">${statusLabel(pin.status)}</span> <span class="muted small">${escapeHtml(timeAgo(pin.createdAt))}</span><div style="font-size:13px;font-weight:600;margin-top:8px">${escapeHtml(pin.comment)}</div><div class="muted small" style="margin-top:4px">${escapeHtml(pin.assistantText.slice(0, 140))}</div></div>`
            : "";
        return `<button class="pin" data-a="open-pin" data-v="${escapeHtml(pin.id)}" data-hover="${escapeHtml(pin.id)}" aria-label="Comment ${numberOf(pin)}" style="left:${left}px;top:${top}px;background:${pinColor(pin.status)}">${numberOf(pin)}</button>${preview}`;
      })
      .join("");
  }

  function collapsedHtml(open: number): string {
    return `<button class="tab surface" data-a="expand" aria-label="Open Trail Pins">${logoSvg(18)}<span>Trail${open > 0 ? ` · ${open}` : ""}</span></button>`;
  }

  function dockHtml(open: number): string {
    const on = (drawer: Drawer) => (state.drawer === drawer ? " on" : "");
    const commenting = state.picking || state.picked !== null || state.annotate !== null;
    const settingsOn = state.drawer === "settings" || state.drawer === "repo";
    const status = !state.paired
      ? '<span class="sdot" style="background:#ef4444"></span>'
      : state.repoId === null
        ? '<span class="sdot" style="background:#f59e0b"></span>'
        : "";
    const settingsTip = state.paired ? "Settings" : "Trail not connected";
    return `<div class="dock surface" data-dock>
      <button class="db grip" data-a="grip" aria-label="Drag to move the bar, or use the up and down arrow keys">${svg("grip", 18)}<span class="tip">Drag to move</span></button>
      <button class="db logo${commenting ? " on" : ""}" data-a="comment" aria-label="Comment" aria-pressed="${commenting}">${logoSvg(24, false)}<span class="dot" style="background:${state.paired ? "#4ade80" : "#f87171"}"></span><span class="tip">${commenting ? "Stop commenting<kbd>⌥⇧C</kbd>" : "Comment<kbd>⌥⇧C</kbd>"}</span></button>
      <div class="hr"></div>
      <button class="db${on("list")}" data-a="drawer" data-v="list" aria-label="Comments">${svg("list", 20)}${open > 0 ? `<span class="badge">${open}</span>` : ""}<span class="tip">Comments</span></button>
      <button class="db${state.pinsHidden ? "" : " on"}" data-a="toggle-pins" aria-pressed="${!state.pinsHidden}" aria-label="${state.pinsHidden ? "Show pins" : "Hide pins"}">${svg(state.pinsHidden ? "eyeOff" : "eye", 20)}<span class="tip">${state.pinsHidden ? "Show pins" : "Hide pins"}</span></button>
      <div class="hr"></div>
      <button class="db${settingsOn ? " on" : ""}" data-a="drawer" data-v="settings" aria-label="${settingsTip}">${svg("settings", 20)}${status}<span class="tip">${settingsTip}</span></button>
      <div class="hr"></div>
      <button class="db" data-a="collapse" aria-label="Collapse">${svg("collapse", 20)}<span class="tip">Collapse<kbd>⌥T</kbd></span></button>
    </div>`;
  }

  function composerHtml(picked: Picked): string {
    const rect = picked.element.getBoundingClientRect();
    const left = clamp(rect.right + 14, 16, innerWidth - 440 - 90);
    const top = clamp(rect.top, 16, innerHeight - 300);
    const name = picked.wire.componentName ?? picked.wire.tagName;
    const model = state.model;
    const thumb =
      state.includeShot && state.shot !== null
        ? `<span class="rel"><button class="thumb" data-a="annotate" aria-label="Annotate screenshot"><img src="data:image/png;base64,${state.shot}" alt=""/></button>${state.marks > 0 ? `<span class="badge" style="top:-6px;right:-6px">${state.marks}</span>` : ""}</span>`
        : "";
    return `<div class="composer surface" style="left:${left}px;top:${top}px">
      <div class="crow">
        <span class="el" title="${escapeHtml(picked.wire.selector ?? "")}">${svg("code", 13)}${escapeHtml(name)} · ${escapeHtml(picked.wire.tagName)}</span>
        <span class="grow"></span>
        <div class="rel" data-menu-root>
          <button class="chip" data-a="menu" data-v="thread" aria-expanded="${state.menu === "thread"}">${svg("arrowRight", 14)}${escapeHtml(threadLabel())}${svg("chevron", 12)}</button>
          ${state.menu === "thread" ? threadMenu() : ""}
        </div>
        <button class="ib" data-a="cancel" aria-label="Close">${svg("close", 16)}</button>
      </div>
      <div class="field">
        <textarea data-i="comment" data-k="send" rows="3" aria-label="What should change here?" placeholder="What should change here?">${escapeHtml(state.comment)}</textarea>
        <div class="fbar">
          <button class="ib${state.batch ? " on" : ""}" data-a="toggle-batch" aria-label="Add to batch" aria-pressed="${state.batch}" title="Add to batch, send all at once">${svg("layers", 18)}</button>
          <button class="ib${state.includeShot ? " on" : ""}" data-a="toggle-shot" aria-label="Attach screenshot" aria-pressed="${state.includeShot}" title="Attach screenshot">${svg("shot", 18)}</button>
          ${thumb}
          <span class="grow"></span>
          <div class="rel" data-menu-root>
            <button class="chip" data-a="menu" data-v="model" aria-expanded="${state.menu === "model"}">${providerIcon(model?.providerName ?? "")}${escapeHtml(model?.name ?? "Model")}${svg("chevron", 12)}</button>
            ${state.menu === "model" ? modelMenu() : ""}
          </div>
          <button class="send${state.comment.trim() !== "" ? " ready" : ""}" data-a="send" aria-label="Send">${svg("send", 18)}</button>
        </div>
      </div>
      <div class="crow" style="justify-content:flex-end">
        <div class="rel" data-menu-root>
          <button class="chip" data-a="menu" data-v="checkout" aria-expanded="${state.menu === "checkout"}">${svg("folder", 15)}${escapeHtml(state.checkout)}${svg("chevron", 12)}</button>
          ${state.menu === "checkout" ? checkoutMenu() : ""}
        </div>
      </div>
      ${state.error ? `<div class="err">${escapeHtml(state.error)}</div>` : ""}
    </div>`;
  }

  function threadLabel(): string {
    const value = state.targetValue;
    if (value.startsWith("thread:")) {
      return (
        state.context?.threads.find((thread) => thread.id === value.slice(7))?.title || "Thread"
      );
    }
    if (value === "issue-thread") return "Issue + thread";
    if (value === "issue") return "GitHub issue";
    return state.checkout === "New worktree" ? "New worktree thread" : "New thread";
  }

  function menuItem(action: string, value: string, label: string, active: boolean): string {
    return `<button class="mi${active ? " on" : ""}" data-a="${action}" data-v="${escapeHtml(value)}" title="${escapeHtml(label)}"><span class="mlabel">${escapeHtml(label)}</span><span class="grow"></span>${active ? '<span class="ck">✓</span>' : ""}</button>`;
  }

  function threadMenu(): string {
    const loopback = state.context?.loopback !== false;
    const items: string[] = [`<div class="gh">In ${escapeHtml(repoTitle())}</div>`];
    if (loopback)
      items.push(menuItem("pick-thread", "new", "New thread", state.targetValue === "new"));
    else {
      items.push(menuItem("pick-thread", "issue", "GitHub issue", state.targetValue === "issue"));
      items.push(
        menuItem(
          "pick-thread",
          "issue-thread",
          "Issue and start thread",
          state.targetValue === "issue-thread",
        ),
      );
    }
    for (const thread of state.context?.threads ?? []) {
      items.push(
        menuItem(
          "pick-thread",
          `thread:${thread.id}`,
          thread.title || "Untitled",
          state.targetValue === `thread:${thread.id}`,
        ),
      );
    }
    return `<div class="menu" data-dir="down" style="left:0;top:34px;width:320px">${items.join("")}</div>`;
  }

  function checkoutMenu(): string {
    return `<div class="menu" data-dir="up" style="left:0;bottom:34px;width:220px"><div class="gh">Work in</div>${[
      "Current checkout",
      "New worktree",
    ]
      .map((name) => menuItem("pick-checkout", name, name, state.checkout === name))
      .join("")}</div>`;
  }

  function modelMenu(): string {
    const models = state.context?.models ?? [];
    const keyOf = (model: PinModel) => `${model.instanceId}::${model.model}`;
    const row = (model: PinModel) => {
      const key = keyOf(model);
      const active = state.model !== null && keyOf(state.model) === key;
      const fav = state.favourites.includes(key);
      return `<div style="display:flex;align-items:center"><button class="mi${active ? " on" : ""}" data-a="pick-model" data-v="${escapeHtml(key)}" style="flex:1">${providerIcon(model.providerName)}<span class="grow">${escapeHtml(model.name)}</span>${active ? '<span class="ck">✓</span>' : ""}</button><button class="ib" data-a="fav" data-v="${escapeHtml(key)}" aria-label="${fav ? "Remove from favourites" : "Add to favourites"}" aria-pressed="${fav}" style="color:${fav ? "#f59e0b" : "#9a9aa3"}">${svg("star", 15)}</button></div>`;
    };
    const favourites = models.filter((model) => state.favourites.includes(keyOf(model)));
    let html = "";
    if (favourites.length > 0)
      html += `<div class="gh">Favourites</div>${favourites.map(row).join("")}`;
    const groups = new Map<string, PinModel[]>();
    for (const model of models) {
      const list = groups.get(model.providerName) ?? [];
      list.push(model);
      groups.set(model.providerName, list);
    }
    for (const [provider, list] of groups) {
      html += `<div class="gh">${escapeHtml(provider)}</div>${list.map(row).join("")}`;
    }
    return `<div class="menu" data-dir="up" style="right:0;bottom:34px;width:280px">${html || '<div class="gh">No models</div>'}</div>`;
  }

  // Drawers slide in from the right and back out. The last shown drawer stays mounted while it
  // slides out, so the animation can finish before the DOM is replaced.
  const DRAWER_CLASS = 'class="drawer surface"';
  let shownKey: string | null = null;
  let shownHtml = "";
  let closingHtml = "";
  let closeTimer = 0;

  function drawerHtml(): string {
    const key =
      state.drawer === null || state.overlayHidden
        ? null
        : `${state.drawer}|${state.selectedPinId ?? ""}`;
    if (key === null) {
      if (shownKey !== null) {
        closingHtml = shownHtml.replace(DRAWER_CLASS, 'class="drawer surface closing"');
        window.clearTimeout(closeTimer);
        closeTimer = window.setTimeout(() => {
          closingHtml = "";
          render();
        }, 200);
      }
      shownKey = null;
      shownHtml = "";
      return closingHtml;
    }
    window.clearTimeout(closeTimer);
    closingHtml = "";
    const enter = key !== shownKey;
    shownKey = key;
    shownHtml = openDrawerHtml();
    return shownHtml.replace(DRAWER_CLASS, enter ? 'class="drawer surface enter"' : DRAWER_CLASS);
  }

  function openDrawerHtml(): string {
    if (state.drawer === "settings") return settingsDrawer();
    if (state.drawer === "repo") return repoDrawer();
    if (state.drawer === "chat") {
      const pin = state.pins.find((entry) => entry.id === state.selectedPinId);
      if (pin !== undefined) return chatDrawer(pin);
    }
    return listDrawer();
  }

  function listDrawer(): string {
    const scoped = state.pins.filter((pin) => state.scope === "all" || pin.path === pagePath());
    const open = scoped.filter((pin) => pin.resolvedAt === null);
    const resolved = scoped.filter((pin) => pin.resolvedAt !== null);
    const shown = state.tab === "res" ? resolved : open;
    const done = open.filter((pin) => pin.status === "done");
    const rows = shown
      .map(
        (pin) => `<button class="row" data-a="open-pin" data-v="${escapeHtml(pin.id)}">
          <span class="num" style="background:${pinColor(pin.status)}">${numberOf(pin)}</span>
          <span class="grow"><span class="ttl">${escapeHtml(pin.comment)}</span><span class="meta">${escapeHtml(pin.componentName ?? pin.selector ?? "element")} · ${escapeHtml(timeAgo(pin.createdAt))}</span><span class="pill ${statusClass(pin.status)}">${statusLabel(pin.status)}</span></span>
        </button>`,
      )
      .join("");
    return `<aside class="drawer surface" role="dialog" aria-label="Comments">
      <div class="hd"><h2>Comments</h2><button class="ib" data-a="close" aria-label="Close">${svg("close", 16)}</button></div>
      <div class="seg">
        <button class="${state.tab === "open" ? "on" : ""}" data-a="tab" data-v="open">Open · ${open.length}</button>
        <button class="${state.tab === "res" ? "on" : ""}" data-a="tab" data-v="res">Resolved · ${resolved.length}</button>
      </div>
      <div class="scope"><span><button data-a="drawer" data-v="repo" style="color:#1f2024;font-weight:600">${escapeHtml(repoTitle())} ▾</button> · ${state.scope === "page" ? "this page" : "all pages"}</span><button data-a="scope">${state.scope === "page" ? "All pages" : "This page"}</button></div>
      <div class="list">${rows || `<div class="muted" style="padding:24px 14px;text-align:center">${state.tab === "res" ? "Nothing resolved yet." : "No comments for this repo yet."}</div>`}</div>
      ${state.queue.length > 0 ? `<div class="foot"><button class="btn wide" data-a="send-batch">Send ${state.queue.length} batched comment${state.queue.length === 1 ? "" : "s"}</button></div>` : ""}
      ${state.tab === "open" && done.length > 0 ? `<div class="foot"><button class="btn ghost wide" data-a="resolve-done">Resolve ${done.length} done</button></div>` : ""}
    </aside>`;
  }

  function historyHtml(message: PinMessage): string {
    return message.role === "user"
      ? `<div class="bubble" style="margin-top:14px">${escapeHtml(message.text)}</div>`
      : `<div class="asst">${mdLite(message.text)}</div>`;
  }

  function chatDrawer(pin: PinRecord): string {
    const working = pin.status === "working";
    return `<aside class="drawer surface" role="dialog" aria-label="Comment">
      <div class="hd">
        <button class="ib" data-a="back" aria-label="Back to comments">${svg("back", 18)}</button>
        <h2>Comment ${numberOf(pin)}</h2>
        <button class="ib" data-a="resolve" data-v="${escapeHtml(pin.id)}" aria-label="${pin.resolvedAt === null ? "Resolve" : "Reopen"}">${svg("check", 16)}</button>
        <button class="ib" data-a="remove" data-v="${escapeHtml(pin.id)}" aria-label="Remove">${svg("trash", 16)}</button>
        <button class="ib" data-a="close" aria-label="Close">${svg("close", 16)}</button>
      </div>
      <div class="body">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="pill ${statusClass(pin.status)}">${statusLabel(pin.status)}</span><span class="el">${escapeHtml(pin.componentName ?? pin.selector ?? "element")}</span></div>
        <div class="bubble" style="margin-top:14px">${escapeHtml(pin.comment)}</div>
        ${state.history.length > 0 ? state.history.map(historyHtml).join("") : pin.assistantText ? `<div class="asst">${mdLite(pin.assistantText)}</div>` : ""}
        ${working ? `<div class="working"><span class="spin"></span>Working…<span class="grow"></span><button class="btn ghost" data-a="stop" data-v="${escapeHtml(pin.id)}">Stop</button></div>` : ""}
        ${pin.status === "needs_you" ? `<div class="needs"><strong style="font-size:13px">The agent needs your approval</strong><p class="muted small" style="margin:4px 0 10px">Approvals are answered in Trail.</p><button class="btn" data-a="open-trail">Open in Trail</button></div>` : ""}
        ${state.error ? `<div class="err">${escapeHtml(state.error)}</div>` : ""}
      </div>
      <div class="reply">
        <div class="field">
          <textarea data-i="reply" data-k="reply" rows="2" aria-label="Reply" placeholder="Reply…">${escapeHtml(state.reply)}</textarea>
          <div class="fbar"><span class="grow"></span><button class="send${state.reply.trim() !== "" ? " ready" : ""}" data-a="reply" aria-label="Send reply">${svg("send", 18)}</button></div>
        </div>
      </div>
    </aside>`;
  }

  function repoDrawer(): string {
    const projects = state.context?.projects ?? [];
    const current = projects.find((project) => project.id === state.repoId);
    const rows = projects
      .map((project) =>
        menuItem("pick-repo", project.id, project.title, project.id === state.repoId),
      )
      .join("");
    return `<aside class="drawer surface" role="dialog" aria-label="Repository">
      <div class="hd"><button class="ib" data-a="drawer" data-v="settings" aria-label="Back to settings">${svg("back", 18)}</button><h2>Repository</h2><button class="ib" data-a="close" aria-label="Close">${svg("close", 16)}</button></div>
      <div class="body">
        <div class="muted small">This domain</div>
        <div style="font-size:15px;font-weight:600;margin-top:4px">${escapeHtml(location.host)}</div>
        <div style="margin-top:8px"><span class="pill ${current ? "p-done" : "p-need"}">${current ? `Connected to ${escapeHtml(current.title)}` : "Domain not recognised"}</span></div>
        <p class="muted small" style="margin:8px 0 0">${current ? "New comments on this site go to this repo." : "Connect it yourself, for example a production domain. Pick the repo it belongs to."}</p>
        <div class="muted small" style="margin:20px 0 6px">Repos in Trail</div>
        ${rows || '<div class="muted small">No repos yet. Pair with Trail first.</div>'}
      </div>
      ${current ? `<div class="foot"><button class="btn ghost wide" data-a="disconnect-repo">Disconnect domain</button></div>` : ""}
    </aside>`;
  }

  function settingsDrawer(): string {
    const repo =
      state.context?.projects.find((project) => project.id === state.repoId)?.title ?? "none";
    const kv = (key: string, value: string) =>
      `<div class="kv"><span>${escapeHtml(key)}</span><span>${escapeHtml(value)}</span></div>`;
    const body = state.paired
      ? `<span class="pill p-done">Connected to Trail</span>
         <div style="margin-top:14px">${kv("Address", state.serverUrl ?? "none")}<button class="kv" data-a="drawer" data-v="repo" style="width:100%;text-align:left;background:none;border-left:0;border-right:0;border-top:0"><span>Repo</span><span>${escapeHtml(repo)} ›</span></button>${kv("Domain", location.host)}${kv("Comment", "⌥⇧C")}${kv("Hide widget", "⌥T")}</div>
         <button class="btn ghost" style="margin-top:16px" data-a="unpair">Disconnect</button>`
      : `<h3 style="margin:0;font-size:15px;font-weight:600">Connect to Trail</h3>
         <p class="muted small" style="margin:6px 0 0">In Trail, open Settings → Connections and create a pairing link. Paste it here.</p>
         <input class="input" data-i="pair" placeholder="Pairing code or link" value="${escapeHtml(state.pairLink)}" />
         <input class="input" data-i="address" placeholder="Address (default 127.0.0.1:3773)" value="${escapeHtml(state.pairAddress)}" />
         <button class="btn wide" style="margin-top:12px" data-a="pair">Connect</button>`;
    return `<aside class="drawer surface" role="dialog" aria-label="Settings">
      <div class="hd"><h2>Settings</h2><button class="ib" data-a="close" aria-label="Close">${svg("close", 16)}</button></div>
      <div class="body">${body}${state.error ? `<div class="err">${escapeHtml(state.error)}</div>` : ""}</div>
      <div class="foot small muted">Trail Pins 0.1.3</div>
    </aside>`;
  }

  function annotateHtml(): string {
    const a = state.annotate;
    if (a === null) return "";
    const img = annotImg;
    const tools: Tool[] = ["box", "arrow", "pen", "text", "blur"];
    const labels: Record<Tool, string> = {
      box: "Box",
      arrow: "Arrow",
      pen: "Pen",
      text: "Text",
      blur: "Blur",
    };
    const inks: Ink[] = ["red", "blue", "dark"];
    const names: Record<Ink, string> = { red: "Red", blue: "Blue", dark: "Black" };
    const textInput =
      a.textAt !== null && img !== null
        ? `<input class="tin" data-k="annot-text" placeholder="Type a note" style="left:${(a.textAt.x / img.naturalWidth) * 100}%;top:${(a.textAt.y / img.naturalHeight) * 100}%" />`
        : "";
    return `<div class="scrim"></div>
      <div class="modal surface" role="dialog" aria-label="Annotate screenshot">
        <div class="hd"><h2>Annotate screenshot</h2><button class="ib" data-a="annot-cancel" aria-label="Close">${svg("close", 16)}</button></div>
        <div class="muted small" style="padding:10px 16px 0">${HINTS[a.tool]} The marked-up image goes to the agent with your comment.</div>
        <div class="stage"><div class="canvas-wrap"><canvas data-canvas></canvas>${textInput}</div></div>
        <div class="tools">
          ${tools.map((tool) => `<button class="tool${a.tool === tool ? " on" : ""}" data-a="annot-tool" data-v="${tool}">${labels[tool]}</button>`).join("")}
          <span style="width:1px;height:24px;background:#e4e4e8;margin:0 6px"></span>
          ${inks.map((c) => `<button class="ink" data-a="annot-ink" data-v="${c}" aria-label="${names[c]}" aria-pressed="${a.ink === c}" title="${names[c]}" style="background:${INK[c]};box-shadow:0 0 0 2px ${a.ink === c ? INK[c] : "transparent"}"></button>`).join("")}
          <button class="tool" data-a="annot-clear">Clear</button>
          <button class="ib" data-a="annot-undo" aria-label="Undo">${svg("undo", 16)}</button>
          <span class="grow"></span>
          <button class="btn ghost" data-a="annot-cancel">Cancel</button>
          <button class="btn" data-a="annot-attach">Attach to comment</button>
        </div>
      </div>`;
  }

  await refreshStatus();
  const saved = ((await chrome.runtime
    .sendMessage({
      type: "trail-pins:prefs-get",
      keys: [DOCK_KEY, FAV_KEY, REPO_KEY, MODEL_KEY, PINS_VISIBLE_KEY],
    })
    .catch(() => null)) ?? {}) as Record<string, unknown>;
  if (typeof saved[DOCK_KEY] === "number") state.dockTop = saved[DOCK_KEY] as number;
  if (Array.isArray(saved[FAV_KEY])) state.favourites = saved[FAV_KEY] as string[];
  if (saved[REPO_KEY] && typeof saved[REPO_KEY] === "object") {
    state.repoMap = saved[REPO_KEY] as Record<string, string>;
    state.repoId = state.repoMap[location.host] ?? null;
  }
  if (saved[MODEL_KEY] && typeof saved[MODEL_KEY] === "object") {
    state.modelMap = saved[MODEL_KEY] as typeof state.modelMap;
  }
  if (typeof saved[PINS_VISIBLE_KEY] === "boolean") state.pinsHidden = !saved[PINS_VISIBLE_KEY];
  if (state.paired) {
    await refreshContext();
    await refreshPins();
  }
  reportBadge();
  render();
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function elementFromPage(x: number, y: number, host: HTMLElement): Element | null {
  const stack = document.elementsFromPoint(x, y);
  return (
    stack.find(
      (node) => node !== host && !host.contains(node) && node !== document.documentElement,
    ) ?? null
  );
}

function pagePath(): string {
  return `${location.pathname}${location.search}`;
}

function defaultTargetValue(context: PinContext): string {
  const suggested = context.suggestedTarget;
  if (suggested.kind === "thread") return `thread:${suggested.threadId}`;
  if (suggested.kind === "issue") return "issue";
  if (!context.loopback) return "issue";
  return "new";
}

function parseTarget(
  value: string,
  projectId: string | null,
  workspace: "root" | "worktree",
): PinTarget | null {
  if (value.startsWith("thread:")) return { mode: "thread", threadId: value.slice(7) };
  if (projectId === null) return null;
  if (value === "issue-thread") return { mode: "issue", projectId, startThread: true };
  if (value === "issue") return { mode: "issue", projectId };
  return { mode: "new", projectId, workspace };
}

function statusClass(status: PinRecord["status"]): string {
  if (status === "done") return "p-done";
  if (status === "needs_you") return "p-need";
  if (status === "working") return "p-work";
  if (status === "failed") return "p-fail";
  return "p-stop";
}

function timeAgo(iso: string): string {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours} h ago` : `${Math.round(hours / 24)} d ago`;
}

function mdLite(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split("\n").filter((line) => line.trim() !== "");
      if (lines.length > 0 && lines.every((line) => /^\s*[-*] /.test(line))) {
        return `<ul>${lines.map((line) => `<li>${mdInline(line.replace(/^\s*[-*] /, ""))}</li>`).join("")}</ul>`;
      }
      return `<p>${lines.map(mdInline).join("<br>")}</p>`;
    })
    .join("");
}

function mdInline(text: string): string {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image decode failed"));
    img.src = src;
  });
}

function drawAll(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  ops: Op[],
  draft: Op | null,
): void {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const lw = Math.max(3, Math.round(w / 320));
  const fs = Math.max(14, Math.round(w / 60));
  for (const op of draft === null ? ops : [...ops, draft]) {
    ctx.save();
    ctx.lineWidth = lw;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = INK[op.ink];
    ctx.fillStyle = INK[op.ink];
    if (op.t === "box") ctx.strokeRect(op.x, op.y, op.w, op.h);
    if (op.t === "arrow") drawArrow(ctx, op.x, op.y, op.x + op.w, op.y + op.h, lw * 3);
    if (op.t === "pen") {
      ctx.beginPath();
      op.pts.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
    }
    if (op.t === "text") {
      ctx.font = `600 ${fs}px ui-sans-serif, system-ui, sans-serif`;
      const pad = Math.round(fs / 3);
      const tw = ctx.measureText(op.text).width;
      ctx.fillRect(op.x - pad, op.y - fs, tw + pad * 2, fs * 1.35);
      ctx.fillStyle = "#fff";
      ctx.fillText(op.text, op.x, op.y);
    }
    if (op.t === "blur") pixelate(ctx, img, op.x, op.y, op.w, op.h);
    ctx.restore();
  }
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  head: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - 0.45), y2 - head * Math.sin(angle - 0.45));
  ctx.lineTo(x2 - head * Math.cos(angle + 0.45), y2 - head * Math.sin(angle + 0.45));
  ctx.closePath();
  ctx.fill();
}

function pixelate(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  if (w < 1 || h < 1) return;
  const size = Math.max(6, Math.round(Math.min(w, h) / 8));
  const tiny = document.createElement("canvas");
  tiny.width = Math.max(1, Math.round(w / size));
  tiny.height = Math.max(1, Math.round(h / size));
  const tctx = tiny.getContext("2d");
  if (tctx === null) return;
  tctx.drawImage(img, x, y, w, h, 0, 0, tiny.width, tiny.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tiny, 0, 0, tiny.width, tiny.height, x, y, w, h);
  ctx.imageSmoothingEnabled = true;
}

async function elementWire(element: Element): Promise<PickedElementWire> {
  const fallbackSelector = buildSelector(element);
  const context = await requestPageContext(fallbackSelector);
  return {
    pageUrl: location.href,
    pageTitle: document.title || null,
    tagName: element.tagName.toLowerCase(),
    selector: context?.selector ?? fallbackSelector,
    htmlPreview: (context?.htmlPreview ?? (element as HTMLElement).outerHTML ?? "").slice(0, 4000),
    componentName: context?.componentName ?? null,
    source: context?.source ?? null,
    stack: context?.stack ?? [],
    styles: (context?.styles ?? "").slice(0, 2000),
    pickedAt: new Date().toISOString(),
  };
}

function requestPageContext(selector: string | null): Promise<PageContextResult | null> {
  if (selector === null) return Promise.resolve(null);
  const id = crypto.randomUUID();
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      window.removeEventListener("message", onMessage);
      resolve(null);
    }, 800);
    const onMessage = (event: MessageEvent) => {
      const data = event.data as {
        source?: unknown;
        type?: unknown;
        id?: unknown;
        context?: PageContextResult | null;
      };
      if (data?.source !== "trail-pins-page" || data.type !== "context-result" || data.id !== id) {
        return;
      }
      window.clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      resolve(validateContext(data.context));
    };
    window.addEventListener("message", onMessage);
    window.postMessage({ source: "trail-pins-content", type: "context", id, selector }, "*");
  });
}

function validateContext(value: PageContextResult | null | undefined): PageContextResult | null {
  if (value === null || value === undefined) return null;
  if (typeof value.selector !== "string" || typeof value.htmlPreview !== "string") return null;
  return {
    selector: value.selector.slice(0, 512),
    htmlPreview: value.htmlPreview.slice(0, 4000),
    componentName:
      typeof value.componentName === "string" ? value.componentName.slice(0, 200) : null,
    styles: typeof value.styles === "string" ? value.styles.slice(0, 2000) : "",
    source: validateFrame(value.source),
    stack: Array.isArray(value.stack)
      ? value.stack.slice(0, 12).flatMap((frame) => {
          const parsed = validateFrame(frame);
          return parsed === null ? [] : [parsed];
        })
      : [],
  };
}

function validateFrame(value: unknown): PickedElementWire["source"] {
  if (value === null || value === undefined) return null;
  if (typeof value !== "object") return null;
  const frame = value as Record<string, unknown>;
  return {
    functionName: typeof frame.functionName === "string" ? frame.functionName.slice(0, 200) : null,
    fileName: typeof frame.fileName === "string" ? frame.fileName.slice(0, 512) : null,
    lineNumber: typeof frame.lineNumber === "number" ? frame.lineNumber : null,
    columnNumber: typeof frame.columnNumber === "number" ? frame.columnNumber : null,
  };
}

function buildSelector(element: Element): string | null {
  if (element.id) return `#${CSS.escape(element.id)}`;
  const tag = element.tagName.toLowerCase();
  if (element.classList.length > 0) {
    return `${tag}.${Array.from(element.classList).slice(0, 3).map(CSS.escape).join(".")}`;
  }
  return tag;
}

async function cropScreenshot(element: Element, host: HTMLElement): Promise<string | null> {
  element.scrollIntoView({ block: "center", inline: "nearest" });
  host.style.visibility = "hidden";
  // One rAF runs before the frame with the hidden overlay is painted; two make captureVisibleTab see it.
  await new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))),
  );
  const dataUrl = (await chrome.runtime.sendMessage({ type: "trail-pins:capture" })) as
    | string
    | null;
  host.style.visibility = "";
  if (typeof dataUrl !== "string") return null;
  const rect = element.getBoundingClientRect();
  const image = await loadImage(dataUrl);
  const dpr = window.devicePixelRatio || 1;
  const canvas = document.createElement("canvas");
  const padding = 8;
  const sx = Math.max(0, (rect.left - padding) * dpr);
  const sy = Math.max(0, (rect.top - padding) * dpr);
  const sw = Math.min(image.width - sx, (rect.width + padding * 2) * dpr);
  const sh = Math.min(image.height - sy, (rect.height + padding * 2) * dpr);
  canvas.width = Math.max(1, Math.round(sw));
  canvas.height = Math.max(1, Math.round(sh));
  const ctx = canvas.getContext("2d");
  if (ctx === null) return null;
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((value) => resolve(value), "image/png"),
  );
  if (blob === null) return null;
  const buffer = await blob.arrayBuffer();
  let binary = "";
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function pinColor(status: PinRecord["status"]): string {
  if (status === "done") return "#86efac";
  if (status === "needs_you") return "#fcd34d";
  if (status === "failed") return "#fca5a5";
  if (status === "stopped") return "#d4d4d8";
  return "#93c5fd";
}

function statusLabel(status: PinRecord["status"]): string {
  if (status === "needs_you") return "Needs you";
  if (status === "working") return "Working";
  if (status === "done") return "Done";
  if (status === "failed") return "Failed";
  return "Stopped";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
