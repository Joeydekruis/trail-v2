import { StrictMode, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";

import type { PinRecord } from "./types";

function color(status: PinRecord["status"]): string {
  if (status === "done") return "#30d158";
  if (status === "needs_you") return "#ff9f0a";
  if (status === "failed") return "#ff453a";
  if (status === "stopped") return "#8e8e93";
  return "#0a84ff";
}

async function request(payload: Record<string, unknown>) {
  return (await chrome.runtime.sendMessage({ type: "trail-pins:request", ...payload })) as
    | { ok: true; body: unknown }
    | { ok: false; error: string };
}

function Panel() {
  const [paired, setPaired] = useState(false);
  const [serverUrl, setServerUrl] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [origin, setOrigin] = useState<string | null>(null);
  const [path, setPath] = useState("/");
  const [tab, setTab] = useState<"page" | "all">("page");
  const [showResolved, setShowResolved] = useState(false);
  const [pins, setPins] = useState<PinRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reply, setReply] = useState("");

  const selected = pins.find((pin) => pin.id === selectedId) ?? null;
  const visible = useMemo(
    () =>
      pins.filter((pin) => {
        if (pin.resolvedAt !== null && !showResolved) return false;
        if (tab === "page") return pin.path === path;
        return true;
      }),
    [pins, path, showResolved, tab],
  );

  useEffect(() => {
    void chrome.runtime.sendMessage({ type: "trail-pins:status" }).then((status) => {
      setPaired(status?.paired === true);
      setServerUrl(status?.serverUrl ?? null);
    });
    void chrome.tabs.query({ active: true, lastFocusedWindow: true }).then((tabs) => {
      const url = tabs[0]?.url;
      if (!url) return;
      const parsed = new URL(url);
      setOrigin(parsed.origin);
      setPath(`${parsed.pathname}${parsed.search}`);
    });
  }, []);

  useEffect(() => {
    if (!paired || origin === null) return;
    const port = chrome.runtime.connect({ name: "trail-pins" });
    port.postMessage({ type: "trail-pins:watch", origin });
    void request({
      method: "GET",
      path: `/api/trail/pins?origin=${encodeURIComponent(origin)}`,
    }).then((result) => {
      if (result.ok) setPins(((result.body as { pins?: PinRecord[] }).pins ?? []) as PinRecord[]);
    });
    const onMessage = (message: {
      type?: string;
      origin?: string;
      event?: { type?: string; pins?: PinRecord[]; pin?: PinRecord; id?: string };
    }) => {
      if (
        message.type !== "trail-pins:event" ||
        message.origin !== origin ||
        message.event === undefined
      ) {
        return;
      }
      const event = message.event;
      if (event.type === "snapshot" && event.pins) setPins(event.pins);
      if (event.type === "pin" && event.pin) {
        setPins((current) => [...current.filter((pin) => pin.id !== event.pin?.id), event.pin!]);
      }
      if (event.type === "removed" && event.id) {
        setPins((current) => current.filter((pin) => pin.id !== event.id));
      }
    };
    chrome.runtime.onMessage.addListener(onMessage);
    return () => {
      port.disconnect();
      chrome.runtime.onMessage.removeListener(onMessage);
    };
  }, [origin, paired]);

  if (!paired) {
    return (
      <div className="wrap">
        <header>
          <strong>Trail Pins</strong>
        </header>
        <div className="pair">
          <p>Paste a pairing link from Trail → Settings → Connections.</p>
          <input
            value={link}
            onChange={(event) => setLink(event.target.value)}
            placeholder="http://127.0.0.1:…/pair#token=…"
          />
          <button
            className="primary"
            type="button"
            onClick={() => {
              void chrome.runtime.sendMessage({ type: "trail-pins:pair", link }).then((result) => {
                if (!result?.ok) {
                  setError(result?.error ?? "Could not pair.");
                  return;
                }
                setError(null);
                setPaired(true);
                setServerUrl(result.session?.serverUrl ?? null);
              });
            }}
          >
            Pair
          </button>
          {error ? <p className="error">{error}</p> : null}
        </div>
      </div>
    );
  }

  if (selected !== null) {
    return (
      <div className="wrap">
        <header>
          <button className="ghost" type="button" onClick={() => setSelectedId(null)}>
            Back
          </button>
          <strong>{selected.componentName ?? "Pin"}</strong>
          <button
            className="ghost"
            type="button"
            onClick={() => {
              void request({
                method: "PATCH",
                path: `/api/trail/pins/${encodeURIComponent(selected.id)}`,
                body: { resolved: selected.resolvedAt === null },
              });
            }}
          >
            {selected.resolvedAt === null ? "Resolve" : "Reopen"}
          </button>
        </header>
        <div className="thread">
          <div className="bubble">{selected.comment}</div>
          <div className="assistant">{selected.assistantText}</div>
          <div className="actions">
            {selected.status === "working" ? (
              <button
                className="ghost"
                type="button"
                onClick={() => {
                  void request({
                    method: "POST",
                    path: `/api/trail/pins/${encodeURIComponent(selected.id)}/interrupt`,
                  });
                }}
              >
                Stop
              </button>
            ) : null}
            {selected.status === "needs_you" ? <span>Needs you in Trail</span> : null}
            <button
              className="ghost"
              type="button"
              onClick={() => {
                void request({
                  method: "DELETE",
                  path: `/api/trail/pins/${encodeURIComponent(selected.id)}`,
                }).then(() => setSelectedId(null));
              }}
            >
              Remove
            </button>
          </div>
          <textarea
            value={reply}
            placeholder="Reply…"
            onChange={(event) => setReply(event.target.value)}
            onKeyDown={(event) => {
              if (!event.isTrusted || event.key !== "Enter" || event.shiftKey) return;
              event.preventDefault();
              const comment = reply.trim();
              if (comment === "") return;
              void request({
                method: "POST",
                path: `/api/trail/pins/${encodeURIComponent(selected.id)}/messages`,
                body: { comment },
              }).then(() => setReply(""));
            }}
          />
        </div>
      </div>
    );
  }

  const done = visible.filter((pin) => pin.status === "done" && pin.resolvedAt === null);

  return (
    <div className="wrap">
      <header>
        <div className="tabs">
          <button
            type="button"
            className={tab === "page" ? "active" : ""}
            onClick={() => setTab("page")}
          >
            This page
          </button>
          <button
            type="button"
            className={tab === "all" ? "active" : ""}
            onClick={() => setTab("all")}
          >
            All pins
          </button>
        </div>
        <button
          className="ghost"
          type="button"
          onClick={() => {
            void chrome.runtime.sendMessage({ type: "trail-pins:unpair" }).then(() => {
              setPaired(false);
              setPins([]);
            });
          }}
        >
          Unpair
        </button>
      </header>
      <div className="pair">
        <label>
          <input
            type="checkbox"
            checked={showResolved}
            onChange={(event) => setShowResolved(event.target.checked)}
          />{" "}
          Show resolved
        </label>
        {done.length > 0 ? (
          <button
            className="primary"
            type="button"
            onClick={() => {
              void Promise.all(
                done.map((pin) =>
                  request({
                    method: "PATCH",
                    path: `/api/trail/pins/${encodeURIComponent(pin.id)}`,
                    body: { resolved: true },
                  }),
                ),
              );
            }}
          >
            Resolve {done.length} done
          </button>
        ) : null}
        <p style={{ color: "#8e8e93" }}>{serverUrl ?? "Trail"}</p>
      </div>
      <div className="list">
        {visible.map((pin, index) => (
          <div className="row" key={pin.id} onClick={() => setSelectedId(pin.id)}>
            <span className="num" style={{ background: color(pin.status) }}>
              {index + 1}
            </span>
            <div>
              <strong>
                {pin.componentName ?? "Pin"}: {pin.comment}
              </strong>
              <p>
                {pin.status.replace("_", " ")} · {pin.assistantText.slice(0, 140)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const root = document.getElementById("root");
if (root !== null) {
  createRoot(root).render(
    <StrictMode>
      <Panel />
    </StrictMode>,
  );
}
