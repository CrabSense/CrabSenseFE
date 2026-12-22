import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { createServer } from "vite";
import { mockWebSession } from "./webSession.mjs";

// Run from the FE root. No account, camera or production farm is involved.
process.env.VITE_API_BASE_URL = "https://api.crabsense.invalid/api";
const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error",
  cacheDir: "node_modules/.vite-molt-test" });
await server.listen();
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1450, height: 968 }, reducedMotion: "reduce" });
const errors = [];
page.on("pageerror", err => errors.push(err.message));
page.on("requestfailed", req => {
  const reason = req.failure()?.errorText;
  if (reason !== "net::ERR_ABORTED" && req.url().includes("/api/")) errors.push(reason + " " + new URL(req.url()).pathname);
});
page.on("console", msg => { if (/THREE.WebGLProgram|WebGL: INVALID/.test(msg.text())) errors.push(msg.text()); });
const area = { id: "area-1", name: "Khu nuôi 01", lengthMeters: 3.6, widthMeters: 2.8, heightMeters: 3 };
const row = { id: "rack-1", farmingAreaId: area.id, name: "Dãy 01", code: "D01", tierCount: 3, columnCount: 5 };
const user = { id: "demo", role: "FarmAdministrator", fullName: "Farm Admin" };
const boxes = Array.from({ length: 15 }, (_, i) => ({
  id: "box-" + (i + 1), code: "H" + String(i + 1).padStart(2, "0"),
  farmingAreaId: area.id, farmingRowId: row.id, tierNumber: 1 + Math.floor(i / 5), columnNumber: 1 + i % 5,
  crabCount: 1, crabId: "crab-" + i, crabTag: "CUA-" + (i + 1), status: "occupied",
  hasMoltAlert: [2, 7, 13].includes(i),
}));
const out = process.env.MOLT_SCREENSHOTS;
const snap = async name => {
  if (out) {
    await mkdir(out, { recursive: true });
    await page.locator('section[aria-label="Khu nuôi 01"]').screenshot({ path: out + "/" + name + ".png" });
  }
};
const signal = () => page.evaluate(() => import("/src/lib/rackEvents.js").then(m => m.notifyStockChange()));
try {
  await page.addInitScript(id => {
    localStorage.setItem("crabsense:selectedFarmingAreaId", id);
    localStorage.setItem("crabsense-settings", JSON.stringify({ language: "vi" }));
  }, area.id);
  await page.route("**/api/**", async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (req.method() !== "GET") errors.push(req.method() + " " + path);
    let data = [];
    if (path === "/api/auth/me") data = user;
    if (path === "/api/farming-areas") data = { items: [area] };
    if (path === "/api/farming-rows") data = { items: [row] };
    if (path === "/api/boxes") data = { items: boxes };
    await route.fulfill({ json: { success: true, data } });
  });
  await mockWebSession(page, user);
  await page.goto(server.resolvedUrls.local[0] + "simulation-3d");
  page.setDefaultTimeout(16000);
  const chip = i => page.locator('[data-molt-box="box-' + i + '"]');
  const stage = s => page.locator('[data-molt-stage="' + s + '"]').waitFor();
  await chip(8).waitFor();
  assert.equal(await page.locator("[data-molt-box]").count(), 3);
  await snap("01-day-hop");
  await chip(8).click();
  await stage("pair");
  await snap("02-cua-va-vo");
  await page.setViewportSize({ width: 390, height: 844 });
  await snap("05-dien-thoai");
  await page.setViewportSize({ width: 1450, height: 968 });
  await page.locator('[data-harvest-step="harvest"]').click();
  await stage("shell");
  await snap("03-con-vo");
  await page.locator('[data-harvest-step="clean"]').click();
  await stage("empty");
  await snap("04-hop-trong");
  await page.locator("[data-return-rack]").click();
  assert.match(await chip(8).innerText(), /Trống|Empty/);
  assert.match(await page.locator("[data-inspect=first]").innerText(), /14/);
  await chip(3).click();
  await stage("pair");
  await page.locator('[data-harvest-step="harvest"]').click();
  await stage("shell");
  await page.getByRole("button", { name: /Về dữ liệu thực|Restore actual stock/ }).click();
  await stage("pair");
  await page.locator("[data-return-rack]").click();
  Object.assign(boxes[7], { crabId: "replacement", hasMoltAlert: false });
  Object.assign(boxes[2], { crabCount: 0, crabId: null });
  boxes[11].hasMoltAlert = true;
  await signal();
  await chip(12).waitFor();
  assert.equal(await chip(3).count(), 0);
  assert.equal(await chip(8).count(), 0);
  await chip(12).click();
  await stage("pair");
  boxes[11].hasMoltAlert = false;
  await signal();
  await page.locator("[data-molt-stage]").waitFor({ state: "detached" });
  assert.ok(await page.locator('[data-crab-box="box-12"]').count());
  assert.deepEqual(errors, []);
  console.log("PASS: 15 boxes, simultaneous alerts, harvest, shell cleanup, restock and dismissal");
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(-480));
  throw error;
} finally {
  await browser.close();
  await server.close();
}
