import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { createServer } from "vite";
import { mockWebSession } from "./webSession.mjs";

// Run from the FE root. No account, camera or production farm is involved.
process.env.VITE_API_BASE_URL = "https://api.crabsense.invalid/api";
const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error",
  cacheDir: "node_modules/.vite-ras-scene-test" });
await server.listen();
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1450, height: 968 }, reducedMotion: "reduce" });
const errors = [];
page.on("pageerror", err => errors.push(err.message));
page.on("requestfailed", req => {
  const reason = req.failure()?.errorText;
  if (reason !== "net::ERR_ABORTED" && req.url().includes("/api/")) errors.push(reason + " " + new URL(req.url()).pathname);
});
page.on("console", msg => {
  if (/THREE.WebGLProgram|WebGL: INVALID|API request failed network/.test(msg.text())) errors.push(msg.text());
});
const area = { id: "area-1", name: "Khu nuôi 01", lengthMeters: 5.5, widthMeters: 3.6, heightMeters: 3 };
const row = { id: "rack-1", farmingAreaId: area.id, name: "Dãy 01", code: "D01", tierCount: 3, columnCount: 5 };
const user = { id: "demo", role: "FarmAdministrator", fullName: "Farm Admin" };
const boxes = Array.from({ length: 15 }, (_, i) => ({
  id: "box-" + (i + 1), code: "H" + String(i + 1).padStart(2, "0"),
  farmingAreaId: area.id, farmingRowId: row.id, tierNumber: 1 + Math.floor(i / 5), columnNumber: 1 + i % 5,
  crabCount: 0, crabId: null, crabTag: "CUA-" + (i + 1), status: "empty",
  hasMoltAlert: false,
}));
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
const out = process.env.RAS_SCREENSHOTS;
const snap = async name => {
  if (out) {
    await mkdir(out, { recursive: true });
    await page.locator('section[aria-label="Khu nuôi 01"]').screenshot({ path: out + "/" + name + ".png" });
  }
};
const signal = () => page.evaluate(id => import("/src/lib/rackEvents.js").then(m => m.notifyRasChange(id)),area.id);
const stable = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))));
let reads = 0;
const other = {...area,id:"area-2",name:"Khu thử 02"};
const allAreas = [area, other, ...Array.from({length:5}, (_,i) => ({...area, id:"area-"+(i+3), name:"Khu thử 0"+(i+3)}))];
let overview=false;
let delayedBoxes;
const scopedReads = [];
const lists = ["/api/farming-rows", "/api/boxes", "/api/rails/layouts", "/api/settings"];
function checkOverviewPage(areas) {
  const ids = areas.map(a=>a.id);
  for (const path of lists) {
    const requests = scopedReads.filter(r=>r.path===path);
    assert.ok(requests.length>0, path);
    for (const request of requests) assert.deepEqual(request.ids, ids);
  }
  assert.deepEqual([...new Set(scopedReads.filter(r=>r.path.endsWith("/ras-flow")).map(r=>r.id))].sort(),ids);
}
function checkSelectedArea(id) {
  const expected = [...lists, "/api/areas/" + id + "/ras-flow"];
  assert.deepEqual([...new Set(scopedReads.map(r => r.path))].sort(), expected.sort());
  assert.ok(scopedReads.every(r => r.id === id && !r.ids?.length), JSON.stringify(scopedReads));
  if (id === area.id) {
    const pages=scopedReads.filter(r=>r.path==="/api/boxes").map(r=>r.page);
    assert.deepEqual([...new Set(pages)], [1,2,3]);
  }
}
try {
  await page.addInitScript(id => {
    if (!sessionStorage.getItem("overview")) localStorage.setItem("crabsense:selectedFarmingAreaId", id);
    localStorage.setItem("crabsense-settings", JSON.stringify({ language: "vi" }));
  }, area.id);
  await page.route("**/api/**", async route => {
    const req = route.request();
    const { pathname: path, searchParams } = new URL(req.url());
    const areaId = searchParams.get("farmingAreaId");
    const ids = searchParams.getAll("farmingAreaIds");
    const pageNumber = Number(searchParams.get("page"));
    if (lists.includes(path) && (path !== "/api/settings" || searchParams.get("category") === "ras-layout")) {
      scopedReads.push({path, id:areaId, ids, page:pageNumber});
      if (path!=="/api/settings" && (!pageNumber || !Number(searchParams.get("pageSize")))) errors.push("missing pagination "+path);
    } else if (path.endsWith("/ras-flow")) {
      scopedReads.push({path, id:path.split("/")[3]});
    }
    if (req.method() !== "GET") errors.push(req.method() + " " + path);
    let data = [];
    if (path.endsWith("/ras-flow")) data={areaId:path.split("/")[3],nodes:[],flows:[]};
    if (path === "/api/areas/"+area.id+"/ras-flow") { data=diagram; reads++; }
    if (path === "/api/auth/me") data = user;
    if (path === "/api/farming-areas") data = { items: overview ? allAreas : [area] };
    if (path === "/api/areas/area-2/ras-flow") data = { areaId:other.id, nodes:[
      {id:"another", displayLabel:"Lọc riêng khu 2", type:"BIOFILTER", equipment:[]}
    ], flows:[], simulationTemplate:template };
    if (path === "/api/boxes" && areaId===other.id && delayedBoxes) await delayedBoxes;
    if (lists.includes(path) && path!=="/api/settings") {
      const included = areaId===area.id || ids.includes(area.id);
      const values = included && path==="/api/boxes" ? boxes : included && path==="/api/farming-rows" ? [row] : [];
      // Emulate a server-side cap lower than the client's page size.
      const pageSize=7;
      data={items:values.slice((pageNumber-1)*pageSize,pageNumber*pageSize), page:pageNumber, pageSize,
        totalCount:values.length, totalPages:Math.ceil(values.length/pageSize), hasNext:pageNumber*pageSize<values.length};
    }
    await route.fulfill({ json: { success: true, data } });
  });
  await mockWebSession(page, user);
  // A stale dev module should leave the Farm Admin shell usable. Retrying
  // reloads the module graph, including fresh URLs for the Three.js addons.
  await page.route("**/src/pages/simulation/AreaSimulation.jsx*", route =>
    route.fulfill({ status: 504, body: "Outdated Optimize Dep" }), { times: 1 });
  await page.goto(server.resolvedUrls.local[0] + "simulation-3d");
  page.setDefaultTimeout(16000);
  const failedLoad = page.getByRole("alert").filter({ hasText: "Chưa tải được mô phỏng 3D." });
  await failedLoad.getByRole("button", { name: "Thử lại" }).click();
  const open=page.locator("[data-open-ras]");
  await page.locator('section[aria-label="Khu nuôi 01"] canvas').waitFor();
  await stable();
  assert.ok(reads>0);
  checkSelectedArea(area.id);
  assert.equal(await open.count(),0,"a preview template must not create a circuit");

  // IDs and custom names differ from every model code in the sample.
  diagram.nodes=nodes.map((n,i)=>({
    id:"station-"+i, displayLabel:n.name, nodeCode:"AREA1-"+i, type:n.type, capacity:n.capacity,
    sortOrder:i, equipment:n.equipment.map(e=>({...e,id:"device-"+e.code,rasComponentId:"station-"+i}))
  }));
  const idOf=code=>diagram.nodes[nodes.findIndex(n=>n.code===code)].id;
  diagram.flows=template.flows.map((f,i)=>({id:"flow-"+i,fromComponentId:idOf(f.from),toComponentId:idOf(f.to)}));
  await signal();
  await open.waitFor();
  await stable();
  await snap("01-room");
  await open.click();
  await page.locator("[data-ras-panel]").waitFor();
  assert.equal(await page.locator("[data-ras-node]").count(),8);
  assert.equal(await page.locator("[data-ras-device]").count(),13);
  await stable();
  await snap("02-treatment");

  // Exercise the Three.js scene graph too. Assert the device counts and path
  // matrices, independently of the React list and reduced-motion screenshots.
  // Validate the actual original pipework. In the second pass a valve, the
  // DC9 discharge and 14 boxes are absent. A missing box must not get a jet.
  const assemblies=await page.evaluate(async ({diagram,area,row,boxes})=>{
    const {buildRas}=await import("/src/pages/simulation/ras/scene.js");
    const {readDiagram}=await import("/src/pages/simulation/ras/diagram.js");
    const {roomLayout}=await import("/src/pages/simulation/room.js");
    const {loadBoxModel}=await import("/src/pages/simulation/crabBoxes.js");
    const vertices=await loadBoxModel();
    function inspect(data,boxes,rows=[row],saved=null,measured=area) {
      const layout=roomLayout(measured,rows,saved,{vertices,boxes});
      const model=buildRas({add(){}},readDiagram(data,area.id),layout,1.05/400);
      model.update(.1);
      model.update(.3);
      model.root.updateMatrixWorld(true);
      const {bounds,direction}=model.overview();
      if (!bounds.containsBox(model.focus({}).bounds)) throw Error("RAS cropped from the home view");
      if (measured.code==="AREA-A27") {
        const size=bounds.getSize(direction.clone());
        if (size.x>=layout.deck.width/2 || size.z>=layout.deck.depth/2)
          throw Error("CrabSense home view still frames the entire room");
        for (const p of layout.racks.places) {
          const corner=direction.clone().set(p.x+p.frame.length/2,p.frame.height,p.z+p.frame.depth/2);
          if(!bounds.containsPoint(corner.multiplyScalar(1.05/400))) throw Error("Missing rack in home view");
        }
      }
      const visible={}, devices=[];
      model.root.traverseVisible(obj=>{
        if(obj.name) visible[obj.name]=(visible[obj.name]??0)+1;
        if(obj.userData.equipmentId) devices.push(obj.userData.equipmentId);
        if(!obj.matrixWorld.elements.every(Number.isFinite)) throw Error("transform "+obj.name);
        const pos=obj.geometry?.attributes.position;
        if(pos && !pos.array.every(Number.isFinite)) throw Error("vertices "+obj.name);
        if(obj.name==="overflow-lip" && !pos.count) throw Error("Missing STL grille");
      });
      return {jets:visible["water-jet"],drains:visible["standpipe-27"],
        feed:visible["feed-pipe-27"],returns:visible["drum-wye-60-34"],
        clean:visible["clean-wye-60-90"],valves:visible["drain-valve-34"],
        pit:visible["recessed-waste-pit"],dc9:visible["dc9-outlet"]??0,
        holes:model.openings.length,devices:devices.sort()};
    }
    const full=inspect(diagram,boxes);
    const rows=[row,{...row,id:"rowB"}].map(r=>({...r,columnCount:3}));
    const saved={version:1,mode:"horizontal",items:[
      {id:row.id,x:11801,z:1375,angle:0},{id:"rowB",x:13199,z:1375,angle:0},
      {id:"ras",x:12500,z:400,angle:0,width:4100,depth:800}]};
    const actual=boxes.slice(0,9).map((b,i)=>({...b,farmingRowId:i===8?"rowB":row.id,
      tierNumber:i===8?1:Math.floor(i/3)+1,columnNumber:1+i%3}));
    const pair=inspect(diagram,actual,rows,saved,{...area,code:"AREA-A27",lengthMeters:25,widthMeters:12,heightMeters:5});
    diagram.nodes[1].equipment=diagram.nodes[1].equipment.filter(e=>e.code!=="XA_T2");
    diagram.flows=diagram.flows.filter(f=>f.id!=="flow-4");
    return [full,pair,inspect(diagram,boxes.slice(7,8))];
  },{diagram,area,row,boxes});
  const full={jets:15,drains:15,feed:3,returns:1,clean:1,valves:3,pit:1,dc9:1,holes:2,
    devices:diagram.nodes.flatMap(n=>n.equipment.map(e=>e.id)).sort()};
  assert.deepEqual(assemblies,[full,{...full,jets:9,drains:9},{...full,jets:1,drains:1,valves:2,dc9:0,
    devices:full.devices.filter(id=>id!=="device-XA_T2")}]);

  const graph = await page.evaluate(async ({diagram,rows})=>{
    const {buildRas}=await import("/src/pages/simulation/ras/scene.js");
    const {readDiagram}=await import("/src/pages/simulation/ras/diagram.js");
    const {roomLayout}=await import("/src/pages/simulation/room.js");
    const layout=roomLayout({id:diagram.areaId,lengthMeters:6,widthMeters:5,heightMeters:3},rows);
    const model=buildRas({add(){}},readDiagram(diagram,diagram.areaId),layout,1.05/400);
    const devices=[], links=new Set(), ids=new Set();
    function movingMeshes(){
      const values=[];
      model.root.traverse(child=>{
        if(child.isInstancedMesh && child.geometry.type==="ConeGeometry") {
          values.push(...child.instanceMatrix.array);
        }
      });
      return values;
    }
    const before=movingMeshes();
    model.update(1.25);
    model.root.updateMatrixWorld(true);
    model.root.traverse(child=>{
      if(!child.matrixWorld.elements.every(Number.isFinite)) throw new Error(child.name+" transform");
      if(child.geometry && !child.geometry.attributes.position.array.every(Number.isFinite)) throw new Error(child.name+" path");
      if(child.userData.equipmentId) devices.push(child.userData.equipmentId);
      if(child.userData.flowId) links.add(child.userData.flowId);
      if(child.userData.componentId) ids.add(child.userData.componentId);
    });
    return {devices:devices.sort(),flows:links.size, components:ids.size,
      moving:movingMeshes().some((v,i)=>v!==before[i]), racks:layout.racks.places.length};
  },{diagram,rows:[row,{...row,id:"row2"}]});
  assert.deepEqual(graph,{devices:diagram.nodes.flatMap(n=>n.equipment.map(e=>e.id)).sort(),
    flows:8,components:8,moving:true,racks:2});
  for(const n of [2,3,4,0,1]) {
    await page.locator('[data-ras-node="station-'+n+'"]').click();
    await stable();
    await snap("03-part-"+n);
  }
  await page.locator('[data-ras-tab="flows"]').click();
  assert.equal(await page.locator("[data-ras-flow]").count(),8);
  await page.locator('[data-ras-flow="flow-2"]').click();
  await stable();
  await snap("04-y");
  await page.locator('[data-ras-flow="flow-0"]').click();
  await stable();
  await snap("05-source");
  diagram.flows.splice(2,1);
  diagram.nodes[0].equipment=[];
  diagram.nodes[4].equipment.push({id:"uv",code:"custom",name:"Đèn UV bổ sung",type:"UV"});
  await signal();
  await page.locator('[data-ras-flow="flow-2"]').waitFor({state:"detached"});
  assert.equal(await page.locator("[data-ras-flow]").count(),7);
  await page.locator('[data-ras-tab="nodes"]').click();
  assert.equal(await page.locator('[data-ras-device="device-BOM_NGUON"]').count(),0);
  await page.locator('[data-ras-device="uv"]').waitFor();
  await page.setViewportSize({width:390,height:844});
  await page.locator('[data-ras-node="station-4"]').click();
  await stable();
  await snap("06-phone");
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.locator("[data-close-ras]").click();
  diagram.nodes=[];
  diagram.flows=[];
  await signal();
  await open.waitFor({state:"detached"});
  await stable();
  overview=true;
  await page.evaluate(()=>{
    sessionStorage.setItem("overview","true");
    localStorage.removeItem("crabsense:selectedFarmingAreaId");
  });
  await page.setViewportSize({width:1450,height:968});
  scopedReads.length=0;
  await page.reload();
  const card=page.getByRole("button",{name:/Khu thử 02.*RAS/});
  await card.waitFor();
  checkOverviewPage(allAreas.slice(0,6));
  const pager=page.getByRole("navigation",{name:"Phân trang khu"});
  scopedReads.length=0;
  await pager.getByRole("button",{name:"Trang sau"}).click();
  await page.getByRole("button",{name:/Khu thử 07.*m²/}).waitFor();
  assert.equal(await card.count(),0);
  checkOverviewPage(allAreas.slice(6));
  scopedReads.length=0;
  await pager.getByRole("button",{name:"Trang trước"}).click();
  await card.waitFor();
  checkOverviewPage(allAreas.slice(0,6));
  scopedReads.length=0;
  await card.click();
  await open.click();
  await page.getByText("Lọc riêng khu 2",{exact:true}).waitFor();
  assert.equal(await page.locator("[data-ras-node]").count(),1);
  assert.equal(await page.locator("[data-ras-device]").count(),0);
  checkSelectedArea(other.id);
  scopedReads.length=0;
  await Promise.all([
    page.waitForResponse(r=>new URL(r.url()).pathname==="/api/boxes"),
    page.waitForResponse(r=>new URL(r.url()).pathname==="/api/rails/layouts"),
    page.waitForResponse(r=>new URL(r.url()).pathname==="/api/areas/"+other.id+"/ras-flow"),
    page.evaluate(()=>window.dispatchEvent(new Event("focus"))),
  ]);
  await stable();
  assert.ok(scopedReads.some(r=>r.path==="/api/rails/layouts"));
  assert.ok(scopedReads.every(r=>r.id===other.id), JSON.stringify(scopedReads));

  // Keep the old area's refresh in flight while switching back to area 1.
  let release;
  delayedBoxes = new Promise(resolve => { release=resolve; });
  await Promise.all([
    page.waitForRequest(r=>new URL(r.url()).pathname==="/api/boxes" && new URL(r.url()).searchParams.get("farmingAreaId")===other.id),
    page.evaluate(()=>window.dispatchEvent(new Event("focus"))),
  ]);
  await page.locator('header button[aria-haspopup="true"]').click();
  scopedReads.length=0;
  await page.locator('header button').filter({hasText:area.name}).last().click();
  await page.locator('section[aria-label="Khu nuôi 01"] canvas').waitFor();
  release();
  await stable();
  checkSelectedArea(area.id);
  assert.equal(await page.locator("[data-ras-panel]").count(),0);
  assert.deepEqual(errors,[]);
  console.log("PASS: scoped 3D, 7 areas over 2 pages, 15 boxes over 3 pages, refresh and late response, RAS, mobile, no writes.");
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(-480));
  throw error;
} finally {
  await browser.close();
  await server.close();
}
