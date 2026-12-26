export const OVERLAY_CSS = `
:host { all: initial; }
*, *::before, *::after { box-sizing: border-box; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; letter-spacing: 0; }
button, input, textarea { font: inherit; color: inherit; }
button { background: none; border: 0; padding: 0; cursor: pointer; }
svg { display: block; flex: none; }
kbd { font-family: inherit; color: #66666f; margin-left: 8px; }
.hidden { display: none !important; }
.grow { flex: 1; min-width: 0; }
.muted { color: #66666f; }
.small { font-size: 12px; }
.surface {
  position: fixed; background: #fff; color: #1f2024; border: 1px solid #e4e4e8;
  box-shadow: 0 16px 44px rgba(20, 20, 40, .14); border-radius: 16px; z-index: 6;
}
.highlight {
  position: fixed; pointer-events: none; border: 2px solid #2563eb; border-radius: 6px;
  background: rgba(37, 99, 235, .08); z-index: 2;
}
.dock {
  position: fixed; right: 12px; top: 50%; transform: translateY(-50%); width: 52px;
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  padding: 6px 6px 8px; border-radius: 16px; z-index: 5;
}
.db {
  position: relative; width: 40px; height: 40px; border-radius: 11px; display: flex;
  align-items: center; justify-content: center; color: #4a4a53; flex: none;
}
.db:hover, .db.on { background: #eef0f4; color: #111216; }
.db.pri { background: #4af7a3; color: #101513; }
.db.pri:hover { background: #3fe897; }
.db.logo { cursor: pointer; }
.db.logo:hover { background: none; }
.db.logo.on, .db.logo.on:hover { background: #4af7a3; }
.db.grip { width: 40px; height: 20px; cursor: grab; color: #9a9aa3; touch-action: none; user-select: none; }
.db.grip:hover { background: none; color: #66666f; }
.db::before { content: ""; position: absolute; top: -2px; bottom: -2px; left: -32px; right: -6px; }
.dot { position: absolute; right: 0; bottom: 0; width: 10px; height: 10px; border-radius: 10px; border: 2px solid #fff; }
.badge {
  position: absolute; top: 2px; right: 1px; min-width: 16px; height: 16px; padding: 0 4px;
  border-radius: 9px; background: #2563eb; color: #fff; font-size: 10px; font-weight: 700;
  line-height: 16px; text-align: center;
}
.hr { width: 24px; height: 1px; background: #e4e4e8; margin: 4px 0; }
.tip {
  position: absolute; right: 50px; top: 50%; transform: translateY(-50%); white-space: nowrap;
  background: #fff; color: #1f2024; box-shadow: 0 6px 18px rgba(20, 20, 40, .12);
  border: 1px solid #e4e4e8; border-radius: 8px; padding: 6px 10px; font-size: 13px; font-weight: 500;
  opacity: 0; pointer-events: none; transition: opacity .08s; z-index: 9;
}
.db:hover > .tip, .db:focus-visible > .tip, .tip.show { opacity: 1; }
.tab {
  position: fixed; right: 0; top: 50%; transform: translateY(-50%); width: 30px; height: 112px;
  border-radius: 12px 0 0 12px; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 8px; padding: 6px 0; z-index: 5;
}
.tab span { writing-mode: vertical-rl; font-size: 12px; font-weight: 600; color: #1f2024; }
.hint { top: 16px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 8px; padding: 9px 14px; font-size: 13px; white-space: nowrap; }
.drawer { top: 16px; bottom: 16px; right: 68px; width: 380px; display: flex; flex-direction: column; overflow: hidden; }
.drawer.enter { animation: drawer-in .22s cubic-bezier(.2, .8, .2, 1) both; }
.drawer.closing { animation: drawer-out .18s ease-in both; pointer-events: none; }
@keyframes drawer-in { from { transform: translateX(calc(100% + 80px)); } to { transform: none; } }
@keyframes drawer-out { from { transform: none; } to { transform: translateX(calc(100% + 80px)); } }
@media (prefers-reduced-motion: reduce) { .drawer.enter, .drawer.closing { animation: none; } }
.hd { display: flex; align-items: center; gap: 8px; padding: 14px 14px 12px; border-bottom: 1px solid #ececf0; }
.hd h2 { margin: 0; font-size: 15px; font-weight: 600; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ib { width: 30px; height: 30px; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #66666f; flex: none; }
.ib:hover, .ib.on { background: #eef0f4; color: #111216; }
.body { flex: 1; overflow: auto; padding: 14px; min-height: 0; }
.foot { padding: 12px 14px; border-top: 1px solid #ececf0; }
.pill { display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: 999px; font-size: 11.5px; font-weight: 600; width: max-content; }
.p-done { background: #e3f6ea; color: #166534; }
.p-work { background: #e8f0ff; color: #1d4ed8; }
.p-need { background: #fff4d6; color: #854d0e; }
.p-fail { background: #fde8e8; color: #991b1b; }
.p-stop { background: #eeeef1; color: #55555e; }
.el {
  display: inline-flex; align-items: center; gap: 6px; max-width: 100%; height: 24px; padding: 0 9px;
  border-radius: 7px; background: #e8f0ff; color: #1d4ed8; font-size: 12px; white-space: nowrap;
  overflow: hidden; text-overflow: ellipsis; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.btn { height: 34px; padding: 0 14px; border-radius: 10px; background: #2563eb; color: #fff; font-size: 13px; font-weight: 600; white-space: nowrap; }
.btn:hover { background: #1d4ed8; }
.btn.ghost { background: #f1f1f4; color: #1f2024; }
.btn.ghost:hover { background: #e6e6ea; }
.btn.wide { width: 100%; }
.seg { display: flex; gap: 2px; padding: 3px; border-radius: 10px; background: #f1f1f4; margin: 12px 14px 0; }
.seg button { flex: 1; height: 30px; border-radius: 8px; font-size: 13px; color: #66666f; }
.seg button.on { background: #fff; color: #111216; box-shadow: 0 1px 2px rgba(0, 0, 0, .08); font-weight: 600; }
.scope { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px 4px; font-size: 12px; color: #66666f; }
.scope button { color: #2563eb; font-weight: 600; }
.list { flex: 1; overflow: auto; padding: 6px 8px; min-height: 0; }
.row { display: flex; gap: 10px; align-items: flex-start; width: 100%; padding: 10px; border-radius: 12px; text-align: left; }
.row:hover { background: #f6f6f8; }
.row .ttl { display: block; font-size: 13.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row .meta { display: block; margin-top: 3px; font-size: 12px; color: #66666f; }
.row .pill { margin-top: 8px; }
.num { width: 22px; height: 22px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; color: #101513; flex: none; }
.bubble { margin-left: auto; max-width: 86%; background: #2563eb; color: #fff; border-radius: 16px 16px 4px 16px; padding: 9px 12px; font-size: 13px; line-height: 1.45; white-space: pre-wrap; width: max-content; }
.asst { margin-top: 14px; font-size: 13px; line-height: 1.55; }
.asst p { margin: 0 0 8px; }
.asst code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; background: #f1f1f4; border-radius: 5px; padding: 1px 4px; }
.asst ul { margin: 0 0 8px; padding-left: 18px; }
.working { display: flex; align-items: center; gap: 8px; margin-top: 14px; font-size: 12.5px; color: #1d4ed8; }
.spin { width: 8px; height: 8px; border-radius: 8px; background: #2563eb; animation: pulse 1.2s infinite; }
@keyframes pulse { 50% { opacity: .25; } }
.needs { margin-top: 14px; padding: 12px; border-radius: 12px; background: #fffaeb; border: 1px solid #e8c468; }
.reply { padding: 12px 14px; border-top: 1px solid #ececf0; }
.field { border: 1px solid #dcdce2; background: #fff; border-radius: 16px; }
.field textarea { display: block; width: 100%; border: 0; background: transparent; color: #1f2024; font-size: 14px; line-height: 1.45; padding: 11px 12px; resize: none; outline: none; }
.fbar { display: flex; align-items: center; gap: 8px; padding: 0 8px 8px; }
.send { width: 36px; height: 36px; border-radius: 999px; display: flex; align-items: center; justify-content: center; background: #e4e4e8; color: #8a8a93; flex: none; }
.send.ready { background: #4af7a3; color: #101513; }
.chip { height: 30px; display: inline-flex; align-items: center; gap: 6px; padding: 0 10px; border-radius: 9px; font-size: 12.5px; color: #1f2024; white-space: nowrap; }
.chip:hover, .chip[aria-expanded="true"] { background: #eef0f4; }
.rel { position: relative; min-width: 0; }
.menu { position: absolute; z-index: 9; background: #fff; border: 1px solid #e4e4e8; box-shadow: 0 14px 36px rgba(20, 20, 40, .16); border-radius: 12px; padding: 5px; min-width: 220px; max-height: 340px; overflow: auto; }
.gh { padding: 6px 8px 2px; font-size: 11.5px; font-weight: 600; color: #66666f; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mi { display: flex; align-items: center; gap: 8px; width: 100%; height: 32px; padding: 0 8px; border-radius: 8px; text-align: left; font-size: 13px; white-space: nowrap; }
.mi .mlabel { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.mi:hover { background: #f1f1f4; }
.mi.on { background: #effcf5; }
.ck { color: #15803d; font-weight: 700; }
.kv { display: flex; justify-content: space-between; gap: 12px; padding: 9px 0; border-bottom: 1px solid #f0f0f3; font-size: 13px; }
.kv span:last-child { color: #4a4a53; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.input { width: 100%; height: 38px; margin-top: 8px; padding: 0 12px; border-radius: 10px; border: 1px solid #dcdce2; background: #fff; font-size: 13px; outline: none; }
.input:focus { border-color: #2563eb; }
.thumb { width: 54px; height: 34px; border-radius: 8px; border: 1px solid #dcdce2; background: #f7f7f9; overflow: hidden; flex: none; display: flex; align-items: center; justify-content: center; }
.thumb img { max-width: 100%; max-height: 100%; object-fit: contain; }
.link { color: #1d4ed8; font-size: 12px; }
.err { margin: 8px 0 0; color: #b91c1c; font-size: 12px; }
.composer { width: 440px; border-radius: 22px; padding: 10px; background: #f3f3f5; display: flex; flex-direction: column; gap: 10px; }
.composer .crow { display: flex; align-items: center; gap: 10px; }
.composer .field { border-radius: 16px; }
.pins { position: fixed; left: 0; top: 0; width: 0; height: 0; }
.pin {
  position: fixed; width: 26px; height: 26px; border-radius: 50%; border: 2px solid #fff; color: #0b0b0d;
  font-size: 11px; font-weight: 700; display: flex; align-items: center; justify-content: center;
  box-shadow: 0 3px 10px rgba(0, 0, 0, .2); z-index: 4;
}
.pin-preview { width: 300px; padding: 12px 14px; border-radius: 14px; z-index: 4; font-size: 13px; }
.scrim { position: fixed; inset: 0; background: rgba(31, 32, 36, .32); z-index: 10; }
.modal { left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(920px, calc(100vw - 32px)); height: min(720px, calc(100vh - 32px)); display: flex; flex-direction: column; overflow: hidden; z-index: 11; border-radius: 18px; }
.stage { flex: 1; min-height: 0; background: #f4f4f6; display: flex; align-items: center; justify-content: center; padding: 20px; overflow: auto; }
.canvas-wrap { position: relative; max-width: 100%; }
.canvas-wrap canvas { display: block; max-width: 100%; max-height: calc(100vh - 220px); width: auto; height: auto; background: #fff; box-shadow: 0 2px 12px rgba(0, 0, 0, .08); border-radius: 6px; cursor: crosshair; touch-action: none; }
.tin { position: absolute; height: 28px; padding: 0 8px; border: 1px solid #2563eb; border-radius: 6px; background: #fff; font-size: 14px; outline: none; min-width: 160px; }
.tools { display: flex; align-items: center; gap: 6px; padding: 10px 14px; border-top: 1px solid #ececf0; }
.tool { height: 30px; padding: 0 10px; border-radius: 8px; font-size: 13px; color: #4a4a53; }
.tool:hover { background: #f1f1f4; }
.tool.on { background: #111216; color: #fff; }
.tool[data-a="annot-clear"] { color: #66666f; }
.sdot { position: absolute; right: 5px; top: 5px; width: 9px; height: 9px; border-radius: 9px; border: 2px solid #fff; }
.ink { width: 22px; height: 22px; border-radius: 99px; border: 2px solid #fff; flex: none; }
`;
