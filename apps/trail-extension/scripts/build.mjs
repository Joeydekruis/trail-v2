import * as esbuild from "esbuild";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

const root = NodePath.dirname(import.meta.dirname);
const dist = NodePath.join(root, "dist");

NodeFS.mkdirSync(dist, { recursive: true });

const shared = {
  bundle: true,
  platform: "browser",
  target: "chrome120",
  logLevel: "info",
  jsx: "automatic",
};

await esbuild.build({
  ...shared,
  entryPoints: [NodePath.join(root, "src/content.ts")],
  outfile: NodePath.join(dist, "content.js"),
  format: "iife",
});

await esbuild.build({
  ...shared,
  entryPoints: [NodePath.join(root, "src/page.ts")],
  outfile: NodePath.join(dist, "page.js"),
  format: "iife",
});

await esbuild.build({
  ...shared,
  entryPoints: [NodePath.join(root, "src/background.ts")],
  outfile: NodePath.join(dist, "background.js"),
  format: "iife",
});

await esbuild.build({
  ...shared,
  entryPoints: [NodePath.join(root, "src/panel.tsx")],
  outfile: NodePath.join(dist, "panel.js"),
  format: "iife",
});

NodeFS.copyFileSync(NodePath.join(root, "manifest.json"), NodePath.join(dist, "manifest.json"));
NodeFS.copyFileSync(NodePath.join(root, "src/panel.html"), NodePath.join(dist, "panel.html"));
NodeFS.copyFileSync(NodePath.join(root, "src/panel.css"), NodePath.join(dist, "panel.css"));

console.info("Built Trail Pins → dist/");
