import { OVERLAY_CSS } from "./overlay.css";
import type { PinContext, PinModel, PinRecord, PinTarget, PickedElementWire } from "./types";

const HOST_ID = "trail-pins-host";

interface PageContextResult {
  readonly selector: string;
  readonly htmlPreview: string;
  readonly componentName: string | null;
  readonly styles: string;
  readonly source: PickedElementWire["source"];
  readonly stack: PickedElementWire["stack"];
}

if (document.getElementById(HOST_ID) === null) {
  void boot();
}

async function boot(): Promise<void> {
  const host = document.createElement("div");
  host.id = HOST_ID;
  const shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = OVERLAY_CSS;
  const root = document.createElement("div");
  shadow.append(style, root);
  document.documentElement.append(host);

  const state = {
    overlayHidden: false,
    picking: false,
    composerOpen: false,
    inboxOpen: false,
    settingsOpen: false,
    statusOpen: false,
    showResolved: false,
    inboxTab: "page" as "page" | "all",
    selectedPinId: null as string | null,
    pins: [] as PinRecord[],
    context: null as PinContext | null,
    paired: false,
    serverUrl: null as string | null,
    picked: null as { element: Element; wire: PickedElementWire } | null,
    comment: "",
    model: null as PinModel | null,
    targetValue: "",
    error: null as string | null,
    modelsOpen: false,
    includeScreenshot: true,
  };

  const port = chrome.runtime.connect({ name: "trail-pins" });
  port.postMessage({ type: "trail-pins:watch", origin: location.origin });

  const request = async (payload: Record<string, unknown>) =>
    (await chrome.runtime.sendMessage({ type: "trail-pins:request", ...payload })) as
      | { ok: true; body: unknown }
      | { ok: false; error: string };

  const refreshStatus = async () => {
    const status = (await chrome.runtime.sendMessage({ type: "trail-pins:status" })) as {
      paired?: boolean;
      serverUrl?: string | null;
    };
    state.paired = status.paired === true;
    state.serverUrl = status.serverUrl ?? null;
  };

  const refreshContext = async () => {
    if (!state.paired) return;
    const result = await request({
      method: "GET",
      path: `/api/trail/pins/context?pageUrl=${encodeURIComponent(location.href)}`,
    });
    if (!result.ok) {
      state.error = result.error;
      return;
    }
    state.context = result.body as PinContext;
    const projectId =
      state.context.suggestedTarget.kind === "ask"
        ? (state.context.rememberedProjectId ?? state.context.projects[0]?.id ?? "")
        : state.context.suggestedTarget.kind === "issue"
          ? (state.context.suggestedTarget.projectId ?? "")
          : state.context.suggestedTarget.projectId;
    const remembered = (await chrome.runtime.sendMessage({
      type: "trail-pins:last-model",
      projectId,
    })) as { model?: PinModel | null };
    const stored = remembered.model ?? null;
    const preferred =
      stored === null
        ? null
        : (state.context.models.find(
            (model) => model.instanceId === stored.instanceId && model.model === stored.model,
          ) ?? null);
    const fallback =
      state.context.defaultModel === null
        ? null
        : (state.context.models.find(
            (model) =>
              model.instanceId === state.context?.defaultModel?.instanceId &&
              model.model === state.context.defaultModel.model,
          ) ?? null);
    state.model = preferred ?? fallback ?? state.context.models[0] ?? null;
    state.targetValue = defaultTargetValue(state.context);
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

  const setPicking = (next: boolean) => {
    state.picking = next;
    state.composerOpen = next ? false : state.composerOpen;
    if (!next) highlight.hidden = true;
    render();
  };

  const startComment = async () => {
    await refreshStatus();
    if (!state.paired) {
      state.settingsOpen = true;
      render();
      return;
    }
    await refreshContext();
    setPicking(true);
  };

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "trail-pins:toggle") void startComment();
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
    }
  });

  const highlight = document.createElement("div");
  highlight.className = "highlight hidden";
  root.append(highlight);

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

  window.addEventListener("keydown", (event) => {
    if (!event.isTrusted) return;
    if (event.key === "Escape") {
      state.picking = false;
      state.composerOpen = false;
      state.modelsOpen = false;
      highlight.classList.add("hidden");
      render();
    }
    if (event.altKey && !event.shiftKey && event.key.toLowerCase() === "t") {
      state.overlayHidden = !state.overlayHidden;
      render();
    }
  });

  window.addEventListener("scroll", () => renderPins(), true);
  window.addEventListener("resize", () => renderPins());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void refreshPins();
  });

  async function pick(element: Element): Promise<void> {
    const wire = await elementWire(element);
    state.picked = { element, wire };
    state.picking = false;
    state.composerOpen = true;
    state.comment = "";
    highlight.classList.add("hidden");
    render();
    const textarea = shadow.querySelector("textarea");
    if (textarea instanceof HTMLTextAreaElement) textarea.focus();
  }

  async function sendComment(): Promise<void> {
    if (state.picked === null || state.comment.trim() === "") return;
    const target = parseTarget(state.targetValue, state.context);
    if (target === null) {
      state.error = "Choose a project for this site.";
      render();
      return;
    }
    if (
      state.context !== null &&
      !state.context.loopback &&
      target.mode !== "issue" &&
      target.mode !== "thread"
    ) {
      state.error = "On a published site, file an issue first.";
      render();
      return;
    }
    const screenshot = state.includeScreenshot
      ? await cropScreenshot(state.picked.element, host)
      : null;
    const clientPinId = `pin_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
    const result = await request({
      kind: "create",
      manifest: {
        clientPinId,
        pageUrl: location.href,
        pageTitle: document.title || null,
        comment: state.comment.trim(),
        element: state.picked.wire,
        target,
        ...(state.model === null
          ? {}
          : { modelSelection: { instanceId: state.model.instanceId, model: state.model.model } }),
      },
      screenshotBase64: screenshot,
    });
    if (!result.ok) {
      state.error = result.error;
      render();
      return;
    }
    if (state.model !== null && target.mode !== "thread") {
      await chrome.runtime.sendMessage({
        type: "trail-pins:remember-model",
        projectId: target.projectId,
        model: state.model,
      });
    } else if (state.model !== null && state.context?.rememberedProjectId) {
      await chrome.runtime.sendMessage({
        type: "trail-pins:remember-model",
        projectId: state.context.rememberedProjectId,
        model: state.model,
      });
    }
    state.composerOpen = false;
    state.picked = null;
    state.comment = "";
    state.error = null;
    await refreshPins();
  }

  function render(): void {
    root
      .querySelectorAll(".dock, .panel, .thread, .composer, .settings, .status-pop, .pin")
      .forEach((node) => node.remove());
    if (state.overlayHidden) return;
    renderPins();
    root.append(dock());
    if (state.composerOpen && state.picked !== null) root.append(composer());
    if (state.inboxOpen) root.append(inbox());
    if (state.selectedPinId !== null) {
      const pin = state.pins.find((entry) => entry.id === state.selectedPinId);
      if (pin !== undefined) root.append(threadPanel(pin));
    }
    if (state.settingsOpen) root.append(settingsPanel());
    if (state.statusOpen) root.append(statusPanel());
  }

  function renderPins(): void {
    root.querySelectorAll(".pin").forEach((node) => node.remove());
    if (state.overlayHidden) return;
    visiblePins().forEach((pin, index) => {
      if (pin.selector === null) return;
      const element = document.querySelector(pin.selector);
      if (!(element instanceof Element)) return;
      const rect = element.getBoundingClientRect();
      const button = document.createElement("button");
      button.className = `pin ${pin.status}`;
      button.textContent = String(index + 1);
      button.style.left = `${Math.min(window.innerWidth - 24, rect.right - 8)}px`;
      button.style.top = `${Math.max(8, rect.top - 10)}px`;
      button.addEventListener("click", (event) => {
        if (!event.isTrusted) return;
        state.selectedPinId = pin.id;
        state.inboxOpen = false;
        render();
      });
      root.append(button);
    });
  }

  function visiblePins(): PinRecord[] {
    return state.pins.filter((pin) => {
      if (pin.resolvedAt !== null && !state.showResolved) return false;
      if (state.inboxTab === "page") return pin.path === pagePath();
      return true;
    });
  }

  function dock(): HTMLElement {
    const bar = document.createElement("div");
    bar.className = "dock";
    const openCount = state.pins.filter((pin) => pin.resolvedAt === null).length;
    bar.innerHTML = `
      <button type="button" data-action="status" title="Trail"><span class="status ${state.paired ? "" : "off"}"></span></button>
      <button type="button" class="comment-btn" data-action="comment">＋ Comment <span class="kbd">C</span></button>
      <span class="inbox-wrap"><button type="button" data-action="inbox" title="Pins">☰</button>${
        openCount > 0 ? `<span class="badge">${openCount}</span>` : ""
      }</span>
      <button type="button" data-action="hide" title="Hide">👁</button>
      <button type="button" data-action="settings" title="Settings">⚙</button>
    `;
    bar.addEventListener("click", (event) => {
      if (!event.isTrusted) return;
      const action = (event.target as HTMLElement).closest("button")?.dataset.action;
      if (action === "comment") void startComment();
      if (action === "inbox") {
        state.inboxOpen = !state.inboxOpen;
        state.selectedPinId = null;
        render();
      }
      if (action === "hide") {
        state.overlayHidden = true;
        render();
      }
      if (action === "settings") {
        state.settingsOpen = !state.settingsOpen;
        render();
      }
      if (action === "status") {
        state.statusOpen = !state.statusOpen;
        render();
      }
    });
    return bar;
  }

  function composer(): HTMLElement {
    const box = document.createElement("div");
    box.className = "composer";
    const rect = state.picked?.element.getBoundingClientRect();
    const left = Math.min(window.innerWidth - 436, Math.max(16, (rect?.right ?? 16) + 12));
    const top = Math.min(window.innerHeight - 240, Math.max(16, rect?.top ?? 16));
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
    const chip = state.picked?.wire.componentName ?? state.picked?.wire.tagName ?? "element";
    const tag = state.picked?.wire.tagName ?? "";
    box.innerHTML = `
      <div class="chip-row">
        <button type="button" class="chip">${escapeHtml(chip)} <em>· ${escapeHtml(tag)}</em></button>
        <select class="target">${targetOptions(state.context, state.targetValue)}</select>
      </div>
      <textarea placeholder="What should change?"></textarea>
      <div class="composer-bar">
        <div>
          <button type="button" class="icon-btn" data-action="shot" title="Screenshot">${state.includeScreenshot ? "📷" : "🚫"}</button>
          <button type="button" class="icon-btn" data-action="model">${escapeHtml(state.model?.name ?? "Model")} ▾</button>
        </div>
        <button type="button" class="send" data-action="send">↑</button>
      </div>
      ${state.modelsOpen ? modelMenu() : ""}
      ${state.error ? `<div class="error">${escapeHtml(state.error)}</div>` : ""}
    `;
    const textarea = box.querySelector("textarea");
    if (textarea instanceof HTMLTextAreaElement) {
      textarea.value = state.comment;
      textarea.addEventListener("input", () => {
        state.comment = textarea.value;
      });
      textarea.addEventListener("keydown", (event) => {
        if (!event.isTrusted || event.key !== "Enter" || event.shiftKey) return;
        event.preventDefault();
        void sendComment();
      });
    }
    box.querySelector(".target")?.addEventListener("change", (event) => {
      state.targetValue = (event.target as HTMLSelectElement).value;
    });
    box.addEventListener("click", (event) => {
      if (!event.isTrusted) return;
      const action = (event.target as HTMLElement).closest("button")?.dataset.action;
      if (action === "send") void sendComment();
      if (action === "shot") {
        state.includeScreenshot = !state.includeScreenshot;
        render();
      }
      if (action === "model") {
        state.modelsOpen = !state.modelsOpen;
        render();
      }
      const modelKey = (event.target as HTMLElement).closest("button")?.dataset.model;
      if (modelKey) {
        const [instanceId, model] = modelKey.split("::");
        const found = state.context?.models.find(
          (entry) => entry.instanceId === instanceId && entry.model === model,
        );
        if (found !== undefined) state.model = found;
        state.modelsOpen = false;
        render();
      }
    });
    return box;
  }

  function modelMenu(): string {
    const groups = new Map<string, PinModel[]>();
    for (const model of state.context?.models ?? []) {
      const list = groups.get(model.providerName) ?? [];
      list.push(model);
      groups.set(model.providerName, list);
    }
    let html = `<div class="models">`;
    for (const [provider, models] of groups) {
      html += `<h4>${escapeHtml(provider)}</h4>`;
      for (const model of models) {
        const active =
          state.model?.instanceId === model.instanceId && state.model.model === model.model;
        html += `<button type="button" data-model="${escapeHtml(model.instanceId)}::${escapeHtml(model.model)}" class="${active ? "active" : ""}">${escapeHtml(model.name)}</button>`;
      }
    }
    html += `</div>`;
    return html;
  }

  function inbox(): HTMLElement {
    const panel = document.createElement("div");
    panel.className = "panel";
    const pins = visiblePins();
    const done = pins.filter((pin) => pin.status === "done" && pin.resolvedAt === null);
    panel.innerHTML = `
      <header>
        <div class="tabs">
          <button type="button" data-tab="page" class="${state.inboxTab === "page" ? "active" : ""}">This page</button>
          <button type="button" data-tab="all" class="${state.inboxTab === "all" ? "active" : ""}">All pins</button>
        </div>
        <button type="button" class="icon-btn" data-action="close">×</button>
      </header>
      <div class="chip-row" style="padding:8px 14px 0">
        <label><input type="checkbox" data-action="resolved" ${state.showResolved ? "checked" : ""}/> Show resolved</label>
        ${done.length > 0 ? `<button type="button" class="row-action" data-action="resolve-done">Resolve ${done.length} done</button>` : ""}
      </div>
      <div class="list">
        ${pins
          .map((pin, index) => {
            const missing =
              pin.selector !== null && document.querySelector(pin.selector) === null
                ? `<div class="missing">element not found</div>`
                : "";
            return `<div class="row" data-id="${escapeHtml(pin.id)}">
              <span class="num" style="background:${pinColor(pin.status)}">${index + 1}</span>
              <div><strong>${escapeHtml(pin.componentName ?? "Pin")}: ${escapeHtml(pin.comment)}</strong>
              <p>${escapeHtml(statusLabel(pin.status))} · ${escapeHtml(pin.assistantText.slice(0, 140))}</p>${missing}</div>
            </div>`;
          })
          .join("")}
      </div>
    `;
    panel.addEventListener("click", (event) => {
      if (!event.isTrusted) return;
      const target = event.target as HTMLElement;
      if (target.dataset.action === "close") {
        state.inboxOpen = false;
        render();
      }
      const tab = target.closest("button")?.dataset.tab;
      if (tab === "page" || tab === "all") {
        state.inboxTab = tab;
        render();
      }
      if (target.dataset.action === "resolve-done") {
        void Promise.all(
          done.map((pin) =>
            request({
              method: "PATCH",
              path: `/api/trail/pins/${encodeURIComponent(pin.id)}`,
              body: { resolved: true },
            }),
          ),
        ).then(() => refreshPins());
      }
      const id = target.closest(".row")?.getAttribute("data-id");
      if (id) {
        state.selectedPinId = id;
        render();
      }
    });
    panel.querySelector("[data-action=resolved]")?.addEventListener("change", (event) => {
      state.showResolved = (event.target as HTMLInputElement).checked;
      render();
    });
    return panel;
  }

  function threadPanel(pin: PinRecord): HTMLElement {
    const panel = document.createElement("div");
    panel.className = "thread";
    const rect =
      pin.selector === null ? null : document.querySelector(pin.selector)?.getBoundingClientRect();
    panel.style.left = `${Math.min(window.innerWidth - 416, Math.max(16, (rect?.right ?? 80) + 16))}px`;
    panel.style.top = `${Math.min(window.innerHeight - 360, Math.max(16, rect?.top ?? 80))}px`;
    const index = visiblePins().findIndex((entry) => entry.id === pin.id) + 1;
    panel.innerHTML = `
      <header>
        <div class="chip-row" style="margin:0;width:100%">
          <span>#${index}</span>
          <button type="button" class="chip">${escapeHtml(pin.componentName ?? "element")}</button>
          <span style="margin-left:auto;display:flex;gap:4px">
            <button type="button" class="icon-btn" data-action="resolve" title="Resolve">✓</button>
            <button type="button" class="icon-btn" data-action="remove" title="Remove">🗑</button>
            <button type="button" class="icon-btn" data-action="close">×</button>
          </span>
        </div>
      </header>
      <div class="body">
        <div class="bubble">${escapeHtml(pin.comment)}</div>
        <div class="assistant">${escapeHtml(pin.assistantText || "")}</div>
        ${
          pin.status === "working"
            ? `<div class="working-line">Working… <button type="button" class="row-action" data-action="stop">Stop</button></div>`
            : pin.status === "needs_you"
              ? `<div class="working-line">Needs you in Trail</div>`
              : ""
        }
        ${state.error ? `<div class="error">${escapeHtml(state.error)}</div>` : ""}
      </div>
      <div style="padding:10px 12px 12px">
        <textarea class="reply-box" placeholder="Reply…" style="width:100%;min-height:64px;border-radius:14px;border:1px solid #3a3a3c;background:#2c2c2e;color:#f5f5f7;padding:10px"></textarea>
      </div>
    `;
    panel.addEventListener("click", (event) => {
      if (!event.isTrusted) return;
      const action = (event.target as HTMLElement).closest("button")?.dataset.action;
      if (action === "close") {
        state.selectedPinId = null;
        render();
      }
      if (action === "stop") {
        void request({
          method: "POST",
          path: `/api/trail/pins/${encodeURIComponent(pin.id)}/interrupt`,
        }).then(() => refreshPins());
      }
      if (action === "resolve") {
        void request({
          method: "PATCH",
          path: `/api/trail/pins/${encodeURIComponent(pin.id)}`,
          body: { resolved: pin.resolvedAt === null },
        }).then(() => refreshPins());
      }
      if (action === "remove") {
        void request({
          method: "DELETE",
          path: `/api/trail/pins/${encodeURIComponent(pin.id)}`,
        }).then(() => {
          state.selectedPinId = null;
          return refreshPins();
        });
      }
    });
    const reply = panel.querySelector(".reply-box");
    if (reply instanceof HTMLTextAreaElement) {
      reply.addEventListener("keydown", (event) => {
        if (!event.isTrusted || event.key !== "Enter" || event.shiftKey) return;
        event.preventDefault();
        const comment = reply.value.trim();
        if (comment === "") return;
        const thread = state.context?.threads.find((entry) => entry.id === pin.threadId);
        const replyModel =
          thread?.instanceId === undefined
            ? state.model
            : (state.context?.models.find(
                (model) =>
                  model.instanceId === thread.instanceId &&
                  (state.model === null || model.model === state.model.model),
              ) ??
              state.context?.models.find((model) => model.instanceId === thread.instanceId) ??
              null);
        void request({
          method: "POST",
          path: `/api/trail/pins/${encodeURIComponent(pin.id)}/messages`,
          body: {
            comment,
            ...(replyModel === null
              ? {}
              : {
                  modelSelection: { instanceId: replyModel.instanceId, model: replyModel.model },
                }),
          },
        }).then((result) => {
          if (!result.ok) state.error = result.error;
          return refreshPins();
        });
      });
    }
    return panel;
  }

  function settingsPanel(): HTMLElement {
    const panel = document.createElement("div");
    panel.className = "settings";
    panel.style.right = "16px";
    panel.style.bottom = "72px";
    panel.innerHTML = `
      <header><strong>Settings</strong><button type="button" class="icon-btn" data-action="close">×</button></header>
      <div class="body">
        <div>${state.paired ? `Paired with ${escapeHtml(state.serverUrl ?? "Trail")}` : "Paste a pairing link from Trail → Settings → Connections."}</div>
        <input data-pair placeholder="http://127.0.0.1:…/pair#token=…" />
        <button type="button" class="primary" data-action="pair">Pair</button>
        ${state.paired ? `<button type="button" class="row-action" data-action="unpair" style="margin-left:8px;background:#3a3a3c">Unpair</button>` : ""}
        ${state.error ? `<div class="error">${escapeHtml(state.error)}</div>` : ""}
        <p>Approvals stay in Trail. Press Alt+T to hide or show this overlay.</p>
      </div>
    `;
    panel.addEventListener("click", (event) => {
      if (!event.isTrusted) return;
      const action = (event.target as HTMLElement).closest("button")?.dataset.action;
      if (action === "close") {
        state.settingsOpen = false;
        render();
      }
      if (action === "pair") {
        const input = panel.querySelector("[data-pair]");
        const link = input instanceof HTMLInputElement ? input.value : "";
        void chrome.runtime.sendMessage({ type: "trail-pins:pair", link }).then(async (result) => {
          if (!result?.ok) {
            state.error = result?.error ?? "Could not pair.";
          } else {
            state.error = null;
            await refreshStatus();
            await refreshContext();
            await refreshPins();
          }
          render();
        });
      }
      if (action === "unpair") {
        void chrome.runtime.sendMessage({ type: "trail-pins:unpair" }).then(async () => {
          await refreshStatus();
          state.pins = [];
          render();
        });
      }
    });
    return panel;
  }

  function statusPanel(): HTMLElement {
    const panel = document.createElement("div");
    panel.className = "status-pop";
    panel.style.left = "50%";
    panel.style.bottom = "72px";
    panel.style.transform = "translateX(-50%)";
    panel.innerHTML = `
      <header><strong>Trail Pins</strong><span>v0.1.0</span></header>
      <div class="body">
        <div>Trail · ${state.paired ? "Connected" : "Not paired"}</div>
        <div>Address · ${escapeHtml(state.serverUrl ?? "none")}</div>
        <div>Project · ${escapeHtml(state.context?.projects.find((project) => project.id === state.context?.rememberedProjectId)?.title ?? "none")}</div>
        <div>Page · ${escapeHtml(location.host)}</div>
      </div>
    `;
    return panel;
  }

  await refreshStatus();
  if (state.paired) {
    await refreshContext();
    await refreshPins();
  }
  render();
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
  if (suggested.kind === "new") return `new:${suggested.projectId}:${suggested.workspace}`;
  if (suggested.kind === "issue" && suggested.projectId !== null)
    return `issue:${suggested.projectId}`;
  if (!context.loopback) {
    if (context.rememberedProjectId !== null) return `issue:${context.rememberedProjectId}`;
    if (context.projects[0] !== undefined) return `issue:${context.projects[0].id}`;
    return "";
  }
  if (context.rememberedProjectId !== null) return `new:${context.rememberedProjectId}:root`;
  return "";
}

function targetOptions(context: PinContext | null, selected: string): string {
  if (context === null) return `<option value="">Choose a target</option>`;
  const options: string[] = [];
  for (const project of context.projects) {
    options.push(
      `<option value="new:${project.id}:root">New thread · ${escapeHtml(project.title)}</option>`,
    );
    options.push(
      `<option value="new:${project.id}:worktree">New worktree thread · ${escapeHtml(project.title)}</option>`,
    );
    if (!context.loopback) {
      options.push(
        `<option value="issue:${project.id}">GitHub issue · ${escapeHtml(project.title)}</option>`,
      );
      options.push(
        `<option value="issue-thread:${project.id}">Issue and start thread · ${escapeHtml(project.title)}</option>`,
      );
    }
  }
  for (const thread of context.threads) {
    options.push(
      `<option value="thread:${thread.id}">${escapeHtml(thread.title || "Untitled")}</option>`,
    );
  }
  return options
    .map((option) => option.replace(`value="${selected}"`, `value="${selected}" selected`))
    .join("");
}

function parseTarget(value: string, context: PinContext | null): PinTarget | null {
  if (value.startsWith("thread:")) return { mode: "thread", threadId: value.slice(7) };
  const created = /^new:([^:]+):(root|worktree)$/.exec(value);
  if (created?.[1] && (created[2] === "root" || created[2] === "worktree")) {
    return { mode: "new", projectId: created[1], workspace: created[2] };
  }
  if (value.startsWith("issue-thread:"))
    return { mode: "issue", projectId: value.slice(13), startThread: true };
  if (value.startsWith("issue:")) return { mode: "issue", projectId: value.slice(6) };
  if (context?.suggestedTarget.kind === "issue" && context.suggestedTarget.projectId !== null) {
    return { mode: "issue", projectId: context.suggestedTarget.projectId };
  }
  return null;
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
  await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  const dataUrl = (await chrome.runtime.sendMessage({ type: "trail-pins:capture" })) as
    | string
    | null;
  host.style.visibility = "";
  if (typeof dataUrl !== "string") return null;
  const rect = element.getBoundingClientRect();
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Screenshot decode failed"));
    img.src = dataUrl;
  });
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
  if (status === "done") return "#30d158";
  if (status === "needs_you") return "#ff9f0a";
  if (status === "failed") return "#ff453a";
  if (status === "stopped") return "#8e8e93";
  return "#0a84ff";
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
