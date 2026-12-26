export const OVERLAY_CSS = `
:host { all: initial; }
* { box-sizing: border-box; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; }
.hidden { display: none !important; }
.highlight {
  position: fixed; pointer-events: none; border: 2px solid #4c8dff; border-radius: 6px;
  background: rgba(76, 141, 255, 0.12); z-index: 2;
}
.dock {
  position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%);
  display: flex; align-items: center; gap: 2px; padding: 6px 8px;
  background: #1c1c1e; color: #f5f5f7; border-radius: 999px;
  box-shadow: 0 10px 30px rgba(0,0,0,.28); z-index: 5;
}
.dock button, .icon-btn {
  border: 0; background: transparent; color: #d0d0d5; width: 34px; height: 34px;
  border-radius: 999px; display: grid; place-items: center; cursor: pointer;
}
.dock button:hover, .icon-btn:hover { background: rgba(255,255,255,.08); }
.status { width: 10px; height: 10px; border-radius: 50%; background: #34c759; margin: 0 6px; }
.status.off { background: #ff3b30; }
.comment-btn { width: auto !important; padding: 0 10px; gap: 6px; display: flex; align-items: center; font-size: 13px; }
.kbd { font-size: 11px; color: #8e8e93; }
.badge {
  position: absolute; top: 2px; right: 0; min-width: 16px; height: 16px; padding: 0 4px;
  border-radius: 999px; background: #0a84ff; color: white; font-size: 10px; line-height: 16px;
}
.inbox-wrap { position: relative; }
.pin {
  position: fixed; width: 22px; height: 22px; border-radius: 50%; border: 2px solid white;
  color: white; font-size: 11px; font-weight: 700; display: grid; place-items: center;
  box-shadow: 0 2px 8px rgba(0,0,0,.25); z-index: 4; cursor: pointer; padding: 0;
}
.pin.working { background: #0a84ff; }
.pin.needs_you { background: #ff9f0a; }
.pin.done { background: #30d158; }
.pin.failed { background: #ff453a; }
.pin.stopped { background: #8e8e93; }
.composer, .panel, .thread, .settings, .status-pop {
  position: fixed; background: #1c1c1e; color: #f5f5f7; border-radius: 18px;
  box-shadow: 0 18px 50px rgba(0,0,0,.38); z-index: 6;
}
.composer { width: min(420px, calc(100vw - 32px)); padding: 12px; }
.chip-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
.chip {
  display: inline-flex; align-items: center; gap: 6px; background: #2c2c2e; color: #8eb6ff;
  border-radius: 999px; padding: 4px 10px; font-size: 12px; border: 0; cursor: pointer;
}
.chip em { color: #8e8e93; font-style: normal; }
.target {
  background: transparent; color: #d0d0d5; border: 0; font-size: 12px; max-width: 180px;
}
.composer textarea, .reply textarea {
  width: 100%; min-height: 72px; resize: none; border: 1px solid #3a3a3c; background: #2c2c2e;
  color: #f5f5f7; border-radius: 14px; padding: 10px 12px 42px; font-size: 14px; outline: none;
}
.composer-bar, .reply {
  display: flex; align-items: center; justify-content: space-between; margin-top: -36px; padding: 0 8px 4px;
}
.model, .reply select {
  border: 0; background: transparent; color: #d0d0d5; font-size: 12px;
}
.send {
  width: 32px; height: 32px; border-radius: 50%; border: 0; background: #f5f5f7; color: #1c1c1e;
  display: grid; place-items: center; cursor: pointer;
}
.models {
  position: absolute; left: 12px; right: 12px; bottom: 52px; background: #2c2c2e;
  border-radius: 12px; padding: 8px; max-height: 240px; overflow: auto;
}
.models h4 { margin: 8px 8px 4px; font-size: 11px; color: #8e8e93; font-weight: 600; }
.models button {
  width: 100%; text-align: left; border: 0; background: transparent; color: #f5f5f7;
  padding: 7px 8px; border-radius: 8px; cursor: pointer; font-size: 13px;
}
.models button:hover, .models button.active { background: #3a3a3c; }
.panel {
  top: 16px; right: 16px; width: min(360px, calc(100vw - 32px)); height: calc(100vh - 96px);
  display: flex; flex-direction: column; overflow: hidden;
}
.panel header, .thread header, .settings header {
  display: flex; align-items: center; justify-content: space-between; padding: 12px 14px;
  border-bottom: 1px solid #2c2c2e;
}
.tabs { display: flex; gap: 8px; }
.tabs button { border: 0; background: transparent; color: #8e8e93; cursor: pointer; font-size: 13px; }
.tabs button.active { color: #f5f5f7; background: #2c2c2e; border-radius: 8px; padding: 4px 8px; }
.list { overflow: auto; padding: 8px 0; }
.row { display: flex; gap: 10px; padding: 10px 14px; cursor: pointer; }
.row:hover { background: #2c2c2e; }
.row .num {
  width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center;
  color: white; font-size: 11px; font-weight: 700; flex: none;
}
.row strong { display: block; font-size: 13px; font-weight: 600; }
.row p { margin: 4px 0 0; color: #8e8e93; font-size: 12px; line-height: 1.4; }
.thread { width: min(400px, calc(100vw - 32px)); max-height: min(520px, calc(100vh - 96px)); display: flex; flex-direction: column; }
.thread .body { padding: 12px 14px; overflow: auto; }
.bubble { margin-left: auto; max-width: 86%; background: #2c3a55; border-radius: 16px; padding: 8px 12px; font-size: 13px; }
.assistant { margin-top: 12px; font-size: 13px; line-height: 1.45; white-space: pre-wrap; }
.working-line { color: #8e8e93; font-size: 12px; margin-top: 10px; }
.settings, .status-pop { width: min(320px, calc(100vw - 32px)); padding-bottom: 12px; }
.settings .body, .status-pop .body { padding: 12px 14px; font-size: 13px; color: #d0d0d5; }
.settings input {
  width: 100%; margin: 8px 0; padding: 8px 10px; border-radius: 10px; border: 1px solid #3a3a3c;
  background: #2c2c2e; color: #f5f5f7;
}
.settings button.primary, .row-action {
  border: 0; background: #0a84ff; color: white; border-radius: 10px; padding: 8px 12px; cursor: pointer;
}
.error { color: #ff453a; font-size: 12px; margin-top: 8px; }
.missing { color: #ff9f0a; font-size: 11px; }
`;
