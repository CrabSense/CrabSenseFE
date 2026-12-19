import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { argv } from "node:process";
import { buildViewer } from "./waterbench-html.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const destination = resolve(argv[2] || resolve(root, "dist/WaterBench-Demo.html"));
const html = await buildViewer();
await mkdir(dirname(destination), { recursive: true });
await writeFile(destination, html);
console.log(destination);
