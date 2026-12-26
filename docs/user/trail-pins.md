# Trail Pins

Trail Pins is a Chrome extension. Click an element on a running app, type what should change, and a Trail thread does the work. The pin shows working, needs you, done, or failed.

## Install

1. From this repo, run `vp run --filter @t3tools/trail-extension build`.
2. Open `chrome://extensions`, turn on Developer mode, and load `apps/trail-extension/dist`.
3. Keep Trail open. After a reboot, turn on **Open Trail at login** in **Settings → Connections**.

## Pair

1. In Trail, open **Settings → Connections** and create a pairing link.
2. Open the Trail Pins side panel, or the overlay settings, and paste the link.
3. On a local app, press the toolbar icon or `Alt+Shift+C`, click an element, type the change, and press Enter.

The extension stores its own token. Approvals are answered in Trail. Unpair from the panel when you want to forget the session.

## Pins

Numbered markers sit on the elements you commented on. Open a pin to read the reply, send a follow-up, stop the run, or resolve it. If the element is gone after a reload, the inbox marks it as not found.

On a published site, comments default to a GitHub issue so a page cannot start an agent without that choice.
