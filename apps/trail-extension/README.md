# Trail Pins

Chrome extension for click-to-comment feedback. Pair it with Trail, then press `Alt+Shift+C` or the toolbar icon on a local app.

## Load unpacked

```sh
vp run --filter @t3tools/trail-extension build
```

Open `chrome://extensions`, enable Developer mode, and load `apps/trail-extension/dist`.

## Pair

1. In Trail, open **Settings → Connections** and create a pairing link.
2. On the page, open Trail Pins **Settings** and paste the link into the Connect form.
3. Click an element, type the change, and press Enter.

The token stays in the extension. Approvals are answered in Trail.
