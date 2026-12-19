import { build } from "vite";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

// Both viewers embed the model and leave out the web app's API client and settings.
export async function buildViewer(local=false) {
  const entry = resolve(root, "src/WaterBenchOffline.jsx").replaceAll("\\", "/");
  const offline = {
    name: "waterbench-offline",
    enforce: "pre",
    resolveId(id, importer) {
      if (id.replaceAll("\\", "/") === entry) return entry;
      if (!importer?.endsWith("/twin/WaterBenchTwin.jsx")) return;
      if (id === "./useTwinStream" || id === "../../../hooks/useSelectedArea") {
        return "\0offline-disabled";
      }
    },
    load(id) {
      if (id === "\0offline-disabled") return "export default () => ({state:'waiting'})";
      if (id !== entry) return;
      return [
        'import { createRoot } from "react-dom/client";',
        'import { MemoryRouter } from "react-router-dom";',
        'import SettingsProvider from "./context/SettingsContext";',
        'import "./styles/globals.css";',
        local ? 'import WaterBenchTwin from "./pages/waterBench/twin/LocalWaterBench";'
          : 'import WaterBenchTwin from "./pages/waterBench/twin/WaterBenchTwin";',
        'createRoot(document.getElementById("root")).render(',
        `  <MemoryRouter><SettingsProvider><WaterBenchTwin ${local?'':'demoOnly manualAtStart'} /></SettingsProvider></MemoryRouter>`,
        ');',
      ].join("\n");
    },
  };
  const result = await build({
    root, envDir: false, base: "./", plugins: [offline],
    define: { "process.env.NODE_ENV": '"production"' },
    build: {
      write: false, cssCodeSplit: false, assetsInlineLimit: 20000000,
      lib: { entry, name: "WaterBenchDemo", formats: ["iife"] },
    },
  });
  const outputs = [result].flat().flatMap(r => r.output);
  const script = outputs.find(x => x.type === "chunk" && x.isEntry);
  const css = outputs.find(x => x.fileName.endsWith(".css"));
  if (outputs.length !== 2 || !script || !css || !script.code.includes(";base64,")) {
    throw new Error("The viewer must contain a single script with the embedded model and a stylesheet.");
  }
  const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; " +
    `img-src data: blob:; font-src data:; connect-src ${local?"'self' ":""}data: blob:; worker-src blob:; base-uri 'none'; form-action 'none'`;
  return [
    '<!doctype html><html lang="vi"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta http-equiv="Content-Security-Policy" content="' + policy + '">',
    local?'<title>WaterBench 3D · Kiosk</title>':'<title>WaterBench · Mô phỏng 3D</title>',
    '<style>', css.source, '</style></head><body><div id="root"></div>',
    '<script>', script.code.replace(/<\/script/gi, "<\\/script"), '</script></body></html>',
  ].join("\n");
}
