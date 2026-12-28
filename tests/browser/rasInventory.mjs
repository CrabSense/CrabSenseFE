import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { createServer } from "vite";
import { mockWebSession } from "./webSession.mjs";

// Run from the FE root. Writes are intercepted and kept in memory.
process.env.VITE_API_BASE_URL = "https://api.crabsense.invalid/api";
const server = await createServer({server: {host: "127.0.0.1", port: 0},
  cacheDir: "node_modules/.vite-ras-inventory", logLevel: "error"});
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1440, height: 980}, reducedMotion: "reduce"});
page.setDefaultTimeout(9500);
const errors = [], writes = [];
page.on("pageerror", error => errors.push(error.message));
page.on("requestfailed", request => {
  const reason = request.failure()?.errorText;
  if (reason !== "net::ERR_ABORTED" && request.url().includes("/api/")) errors.push(reason);
});
const admin = {id: "fa", role: "FarmAdministrator", fullName: "Quản trị trại"};
const area = {id: "demo", name: "Khu nuôi 01", code: "K01", lengthMeters: 5, widthMeters: 3, heightMeters: 3};
const equipment = (code, name, type, speedLevels = null) => ({code, name, type, speedLevels});
const nodes = [
  ["source", "Bể nguồn", "SOURCE_TANK", 200, [equipment("BOM_NGUON", "Bơm cấp nước", "PUMP", 5)]],
  ["crab_boxes", "Hộp nuôi cua", "CULTURE", null, [1,2,3].flatMap(n => [
    equipment("CAP_T" + n, "Van cấp nước tầng " + n, "INLET_VALVE"),
    equipment("XA_T" + n, "Van xả đáy tầng " + n, "DRAIN_VALVE"),
  ])],
  ["drum", "Trống lọc Drum", "FILTER", null, [
    equipment("MOTOR", "Động cơ quay trống", "DRUM_MOTOR"), equipment("BOM_RUA", "Bơm xịt rửa", "WASH_PUMP"),
  ]],
  ["bio", "Bể vi sinh", "BIOFILTER", 200, [equipment("SUI_OXY", "Máy sủi oxy", "AIR_PUMP")]],
  ["skimmer", "Bể tách bọt", "SKIMMER", 200, [
    equipment("BOM_DC9", "Bơm tách bọt DC9", "SKIMMER_PUMP"), equipment("VAN_DC9", "Van xả sang bể lắng", "VALVE"),
  ]],
  ["settling", "Bể lắng", "SETTLING_TANK", 200, [equipment("BOM_LANG", "Bơm sang bể san hô", "PUMP", 5)]],
  ["sand_coral_200", "Bể san hô", "CORAL_TANK", 200, []],
  ["waste_pit", "Hố thu nước thải", "WASTE_PIT", null, []],
].map(([code, name, type, capacity, equipment]) => ({code, name, type, capacity, equipment}));
const template = {nodes, flows: nodes.slice(0,7).map(({code}, i) => ({from: code, to: nodes[(i+1)%7].code}))
  .concat({from: "drum", to: "waste_pit"})};
const diagram = {areaId: area.id, areaName: area.name, nodes: [], flows: [], simulationTemplate: template};
const groupByCode = {
  BOM_NGUON: "SOURCE_PUMP", BOM_LANG: "SETTLING_PUMP", MOTOR: "DRUM", BOM_RUA: "DRUM",
  SUI_OXY: "AERATION", BOM_DC9: "SKIMMER",
};
const boards = [
  { id: "board-1", deviceCode: "RAS-01", name: "Mạch chính",
    outputs: Array.from({length: 5}, (_, i) => ({
      id: "port-" + i, channel: i + 1, code: "OUT" + (i+1), configVersion: 4,
    })) },
  { id: "board-2", deviceCode: "RAS-02", name: "Mạch dự phòng" },
];
let choices = [], controllerReads = 0;
const out = process.env.RAS_SCREENSHOTS;
async function snapshot(file) {
  if (out) {
    await mkdir(out, {recursive: true});
    await page.screenshot({path: out + "/" + file + ".png", animations: "disabled"});
  }
}
const btn = (locator, name) => locator.getByRole("button", {name, exact: true});
const section = page.locator('section[lang="vi"]');
const modal = page.getByRole("dialog");
const save = async action => {
  await btn(modal, action).click();
  await modal.waitFor({state: "hidden"});
};
const path = "/api/areas/demo/ras-flow";
try {
  await page.addInitScript(id => {
    localStorage.setItem("crabsense:selectedFarmingAreaId", id);
    localStorage.setItem("crabsense-settings", JSON.stringify({language: "vi"}));
  }, area.id);
  await page.route("**/api/**", async route => {
    const req = route.request(), url = new URL(req.url()).pathname;
    let data = {"/api/auth/me": admin, "/api/farming-areas": {items: [area]}, "/api/farming-rows": {items: []},
      [path]: diagram}[url] ?? [];
    if (url === path + "/controllers" && req.method() === "GET") {
      controllerReads++;
      data = choices;
    }
    if (req.method() !== "GET") {
      const body = req.postData() ? req.postDataJSON() : {};
      writes.push([url, body]);
      if (url === path + "/nodes") {
        diagram.nodes.push({id: "manual", ...body, equipment: []});
      } else if (url === path + "/template") {
        diagram.nodes = nodes.map((n, index) => ({id: n.code, displayLabel: n.name, nodeCode: n.code, type: n.type,
          capacity: n.capacity, sortOrder: index, equipment: n.equipment.map(item => ({
            id: item.code, rasComponentId: n.code, ...item, controllerGroup: groupByCode[item.code],
          }))}));
        diagram.flows = template.flows.map((f,i) => ({id: i, fromComponentId: f.from, toComponentId: f.to}));
      } else if (url === path + "/controller" && req.method() === "PUT") {
        const targets = diagram.nodes.flatMap(n => n.equipment).filter(e => e.controllerGroup);
        assert.equal(targets.length, 6);
        for (const target of targets) {
          const binding = body.equipment.find(b => b.equipmentId === target.id);
          assert.equal(binding.expectedControllerDeviceId, target.controllerDeviceId ?? null);
          assert.equal(binding.expectedObservationPortId, target.observationPortId ?? null);
          assert.equal(binding.expectedObservationConfigVersion, target.observationConfigVersion ?? null);
          target.observationPortId = binding.observationPortId;
          target.observationConfigVersion = binding.observationConfigVersion;
          target.controllerDeviceId = body.controllerDeviceId;
          target.controller = boards.find(board => board.id === body.controllerDeviceId);
        }
      } else if (url.startsWith(path + "/nodes/manual/equipment")) {
        const items = diagram.nodes[0].equipment;
        if (req.method() === "POST") items.push({id: "device-" + items.length,...body});
        else if (req.method() === "PUT") Object.assign(items.find(e => url.endsWith(e.id)), body);
        else if (req.method() === "DELETE") items.splice(items.findIndex(e => url.endsWith(e.id)), 1);
      } else { errors.push("Unexpected write " + url); }
      data = diagram;
    }
    await route.fulfill({json: {success: true, data}});
  });
  await mockWebSession(page, admin);
  await page.goto(server.resolvedUrls.local[0] + "ras-management");
  await btn(page, "Hệ thống tuần hoàn").click();
  await btn(section, "Tạo nhanh theo mẫu 3D").click();
  await modal.getByText(/13 thiết bị/).waitFor();
  await snapshot("01-mau");
  await save("Hủy");
  assert.equal(writes.length, 0);
  await btn(section, "Thêm thành phần").click();
  await modal.getByLabel("Loại thành phần").selectOption("FILTER");
  await modal.getByLabel("Tên hiển thị").fill("Trống lọc 01");
  await save("Thêm thành phần");
  assert.equal(writes[0][1].type, "FILTER");
  assert.equal(await section.locator("article").count(), 1);
  await btn(section, "Xem mẫu 3D").click();
  assert.equal(await btn(modal, "Tạo theo mẫu").count(), 0);
  await page.keyboard.press("Escape");
  await modal.waitFor({state:"hidden"});
  for (const [type,name] of [["DRUM_MOTOR","Quay trống"],["WASH_PUMP","Bơm rửa"]]) {
    await btn(section, "Thêm thiết bị").click();
    await modal.getByLabel("Loại thiết bị").selectOption(type);
    await modal.getByLabel("Tên thiết bị").fill(name);
    if (type === "WASH_PUMP") {
      await modal.getByLabel("Số cấp tốc độ").fill("0");
      await btn(modal, "Thêm thiết bị").click();
      await modal.getByRole("alert").waitFor();
      await modal.getByLabel("Số cấp tốc độ").fill("5");
    }
    await save("Thêm thiết bị");
  }
  assert.equal(writes[2][1].speedLevels, 5);
  await btn(section, "Sửa Bơm rửa").click();
  await modal.getByLabel("Tên thiết bị").fill("Bơm rửa 2");
  await save("Lưu thay đổi");
  await btn(section, "Làm mới").click();
  await btn(section, "Xóa Bơm rửa 2").waitFor();
  await snapshot("02-thiet-bi");
  page.once("dialog", d => d.accept());
  await btn(section, "Xóa Bơm rửa 2").click();
  await section.getByText("1 thiết bị", {exact: true}).waitFor();
  diagram.nodes = [];
  await btn(section, "Làm mới").click();
  await btn(section, "Tạo nhanh theo mẫu 3D").click();
  await save("Tạo theo mẫu");
  await section.getByText("8 đường nước", {exact:true}).waitFor();
  assert.equal(await section.locator("article").count(), 8);
  assert.equal(await section.getByText("13 thiết bị", {exact: true}).count(), 1);
  assert.equal(writes.filter(([path]) => path.endsWith("/template")).length, 1);
  await snapshot("03-he-tuan-hoan");
  assert.equal(controllerReads, 0);
  await btn(section, "Gắn bộ điều khiển").click();
  await modal.getByText(/Khu này chưa có bộ điều khiển phù hợp/).waitFor();
  assert.equal(await btn(modal, "Gắn bộ điều khiển").isDisabled(), true);
  await save("Hủy");
  choices = boards;
  await btn(section, "Gắn bộ điều khiển").click();
  await modal.getByText("Động cơ quay trống · Bơm xịt rửa").waitFor();
  await modal.getByText("Sủi oxy", {exact: true}).waitFor();
  assert.equal(await modal.getByText(/Van xả/).count(), 0);
  await modal.getByLabel("Bộ điều khiển của khu").selectOption("board-1");
  const outputs = modal.getByRole("combobox", { name: /Cổng theo dõi/ });
  assert.equal(await outputs.count(), 5);
  for (let i = 0; i < 5; i++) await outputs.nth(i).selectOption("port-" + i);
  assert.equal(await outputs.nth(1).locator('option[value="port-0"]').isDisabled(), true);
  await snapshot("05-bo-dieu-khien-chung");
  await save("Gắn bộ điều khiển");
  const linked = writes.at(-1)[1].equipment;
  assert.equal(new Set(linked.map(e => e.observationPortId)).size, 5);
  assert.equal(linked.find(e => e.equipmentId === "MOTOR").observationPortId,
    linked.find(e => e.equipmentId === "BOM_RUA").observationPortId);
  assert.ok(linked.every(e => e.observationConfigVersion === 4));
  await btn(section, "Làm mới").click();
  await btn(section, "Quản lý liên kết").waitFor();
  assert.equal(await section.getByText("Bộ điều khiển chung · RAS-01", {exact: true}).count(), 6);
  await btn(section, "Quản lý liên kết").click();
  await outputs.first().waitFor();
  assert.equal(await outputs.first().inputValue(), "port-0");
  await modal.getByLabel("Bộ điều khiển của khu").selectOption("board-2");
  await save("Đổi bộ điều khiển");
  assert.ok(writes.at(-1)[1].equipment.every(e => e.observationPortId === null && e.observationConfigVersion === null));
  assert.equal(await section.getByText("Bộ điều khiển chung · RAS-02", {exact: true}).count(), 6);
  await btn(section, "Xem thêm 4 thiết bị").click();
  await btn(section, "Sửa Van xả đáy tầng 3").waitFor();
  await btn(section, "Thu gọn").click();
  await page.setViewportSize({width: 390, height: 844});
  await btn(section, "Quản lý liên kết").click();
  await modal.getByLabel("Bộ điều khiển của khu").selectOption("remove");
  assert.equal(await modal.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
  await snapshot("06-go-lien-ket");
  await save("Gỡ liên kết");
  await btn(section, "Gắn bộ điều khiển").waitFor();
  assert.deepEqual(writes.filter(([url]) => url === path + "/controller").map(([,body]) => body.controllerDeviceId),
    ["board-1", "board-2", null]);
  await btn(section.locator("article").first(), "Thêm thiết bị").click();
  await modal.waitFor();
  await snapshot("04-dien-thoai");
  assert.equal(await modal.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
  await save("Hủy");
  assert.equal(await section.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
  diagram.nodes[0].hasRelay = true;
  await btn(section, "Làm mới").click();
  await section.getByText(/Cấu hình cũ có đánh dấu rơ-le/).waitFor();
  const legacy = section.locator("article").first();
  assert.equal(await btn(legacy, "Xóa thành phần").isDisabled(), true);
  assert.equal(await btn(legacy, "Thêm thiết bị").isEnabled(), true);
  assert.deepEqual(errors, []);
  console.log("PASS manual creation, devices, validation, edit, remove, preview, apply, shared controller link, replace, unlink, no hardware writes, mobile.");
} catch (err) {
  console.error(errors, (await page.locator("body").innerText()).slice(-490));
  await snapshot("failed");
  throw err;
} finally {
  await browser.close();
  await server.close();
}
