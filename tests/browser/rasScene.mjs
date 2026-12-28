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
let outputReads = 0;
let noSignal = false;
const outputStates = { BOM_NGUON:"on", BOM_LANG:"off", MOTOR:"on", BOM_RUA:"on", SUI_OXY:"on", BOM_DC9:"off" };
const groups = { BOM_NGUON:"SOURCE_PUMP", BOM_LANG:"SETTLING_PUMP", MOTOR:"DRUM", BOM_RUA:"DRUM", SUI_OXY:"AERATION", BOM_DC9:"SKIMMER" };
const channels = { SOURCE_PUMP:1, DRUM:2, AERATION:3, SKIMMER:4, SETTLING_PUMP:5 };
const controlRequests = [];
const lastCommands = {};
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
    if (req.method() === "POST" && path.startsWith("/api/areas/"+area.id+"/ras-flow/equipment/") && path.endsWith("/command")) {
      const code = path.split("/").at(-2).slice("device-".length);
      const body = req.postDataJSON();
      const key = groups[code];
      controlRequests.push({code,body});
      const last = lastCommands[key] = { id:body.requestId, target:body.command, status:"pending", createdAt:new Date().toISOString() };
      return route.fulfill({json: {success:true, data:{...last, command:body.command, channel:String(channels[key])}}});
    }
    if (req.method() !== "GET") errors.push(req.method() + " " + path);
    let data = [];
    if (path.endsWith("/ras-flow")) data={areaId:path.split("/")[3],nodes:[],flows:[]};
    if (path === "/api/areas/"+area.id+"/ras-flow") { data=diagram; reads++; }
    if (path.endsWith("/equipment-status")) {
      outputReads++;
      assert.equal(path, "/api/areas/"+area.id+"/ras-flow/equipment-status");
      assert.equal(searchParams.get("waterSystemId"), "system-1");
      if (noSignal) return route.fulfill({status:503, json:{success:false}});
      data = { areaId: area.id, waterSystemId: "system-1", equipment: Object.entries(outputStates).map(([code, state]) => ({
        equipmentId:"device-"+code, controllerDeviceId:"ctrl-1", portId:"port-"+groups[code],
        configVersion:4, state, validForMs:30000, reportedAt:new Date().toISOString(),
        channel: channels[groups[code]], lastCommand:lastCommands[groups[code]],
        control: lastCommands[groups[code]]?.status === "pending" ? "busy" : "ready",
      })) };
    }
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
        if(obj.name==="feed-handle" || obj.name==="drain-handle"){
          if(obj.matrixWorld.elements[13]<=obj.parent.matrixWorld.elements[13]+1e-8)
            throw Error("Handle must sit above the pipe: "+obj.name);
        }
        if(obj.name==="water-jet" && !(Math.abs(obj.userData.litersPerHour-240)<1e-8))
          throw Error("Default step 3 must deliver 240 L/h to each fitted box");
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
  assert.equal(outputReads,0, "unlinked simulations do not poll controllers");
  diagram.waterSystemId = "system-1";
  diagram.hardwareControlDisabled = true;
  for (const machine of diagram.nodes.flatMap(n=>n.equipment)) {
    if (groups[machine.code]) machine.controllerGroup = groups[machine.code];
  }
  await signal();
  await page.locator('[data-ras-tab="controls"]').click();
  const preview = page.locator('[data-ras-control="SOURCE_PUMP"] [data-preview-step="2"]');
  await preview.click();
  assert.equal(await preview.getAttribute("aria-pressed"),"true");
  assert.equal(await page.locator("[data-preview-step]").count(),10);
  assert.equal(outputReads,0);
  assert.equal(controlRequests.length,0);
  await page.locator('[data-ras-tab="nodes"]').click();
  for (const machine of diagram.nodes.flatMap(n=>n.equipment)) {
    const group = groups[machine.code];
    if (group) Object.assign(machine, { controllerDeviceId:"ctrl-1",
      observationConfigVersion:4, observationPortId:"port-"+group, controller:{deviceCode:"RAS-01"} });
  }
  await signal();
  const indicator = (code,state) => page.locator('[data-ras-device="device-'+code+'"] [data-output="'+state+'"]');
  await indicator("BOM_NGUON","on").waitFor();
  await indicator("BOM_LANG","off").waitFor();
  // Inspect the meshes as well as the React controls. Reuse the same scene
  // through reports, preview speed changes and complete signal loss.
  const animated = await page.evaluate(async ({diagram,area,row,boxes})=>{
    const {buildRas}=await import("/src/pages/simulation/ras/scene.js");
    const {readDiagram}=await import("/src/pages/simulation/ras/diagram.js");
    const {roomLayout}=await import("/src/pages/simulation/room.js");
    const {loadBoxModel}=await import("/src/pages/simulation/crabBoxes.js");
    const vertices=await loadBoxModel();
    const circuit=readDiagram(diagram,area.id);
    const equipment=circuit.nodes.flatMap(n=>n.equipment).filter(e=>e.controllerGroup);
    const reports=(...on)=>new Map(equipment.map(e=>[e.id,{state:on.includes(e.controllerGroup)?"on":"off"}]));
    const layout=roomLayout(area,[row],null,{vertices,boxes});
    const ras=buildRas({add(){}},circuit,layout,1.05/400);
    const first=name=>ras.root.getObjectByName(name);
    const flow=name=>first(name).userData.litersPerHour;
    const meshes=()=>{
      const result=[];
      ras.root.traverseVisible(o=>{if(o.name==="water-jet")result.push(o.userData.litersPerHour);});
      return result;
    };
    const physical=first("feed-pipe-27");
    const waiting=[meshes().length,flow("dc9-flow"),flow("clean-to-bio")];
    const active=reports("SOURCE_PUMP","SETTLING_PUMP","DRUM","AERATION","SKIMMER");
    ras.applyReadings(active,{SOURCE_PUMP:1,SETTLING_PUMP:5});
    const low=[meshes().length,meshes()[0],flow("pump-to-rack"),flow("clean-to-bio"),
      first("riser").getObjectByName("link-flow").userData.litersPerHour];
    const phase=first("clean-to-bio").material.uniforms.phase;
    const before=phase.value;
    for(let i=1;i<=12;i++) ras.update(i*.125);
    const changed=before!==phase.value;
    const spray=first("drum-rinse-flow").visible;
    ras.applyReadings(active,{SOURCE_PUMP:5,SETTLING_PUMP:2});
    const high=[meshes()[0],flow("pump-to-rack"),first("riser").getObjectByName("link-flow").userData.litersPerHour];
    ras.applyReadings(reports("SOURCE_PUMP"));
    const bypass=[flow("dc9-flow"),flow("clean-to-bio")>0,first("skimmer-link").getObjectByName("link-flow").visible];
    ras.applyReadings(new Map());
    const lost=[meshes().length,flow("dc9-flow"),flow("clean-to-bio"),flow("y-to-drum")];
    return {waiting,low,high,changed,spray,bypass,lost,original:first("feed-pipe-27")===physical};
  },{diagram,area,row,boxes});
  assert.deepEqual(animated,{waiting:[0,0,0],low:[15,80,1200,1200,6000],high:[400,6000,2400],
    changed:true,spray:true,bypass:[0,true,true],lost:[0,0,0,0],original:true});

  // Eight boxes on one side, one on the other. Both branch flows must
  // reach the common pump and Drum exactly once, including after a stop.
  const opposing = await page.evaluate(async ({diagram,area,row,boxes})=>{
    const {buildRas}=await import("/src/pages/simulation/ras/scene.js");
    const {readDiagram}=await import("/src/pages/simulation/ras/diagram.js");
    const {roomLayout}=await import("/src/pages/simulation/room.js");
    const {loadBoxModel}=await import("/src/pages/simulation/crabBoxes.js");
    const rows=[row,{...row,id:"rowB"}].map(r=>({...r,columnCount:3}));
    const stock=boxes.slice(0,9).map((b,i)=>({...b,farmingRowId:i===8?"rowB":row.id,
      tierNumber:i===8?1:Math.floor(i/3)+1,columnNumber:1+i%3}));
    const layout=roomLayout({...area,lengthMeters:25,widthMeters:12,heightMeters:5},rows,null,
      {vertices:await loadBoxModel(),boxes:stock});
    const circuit=readDiagram(diagram,area.id);
    const model=buildRas({add(){}},circuit,layout,1.05/400);
    const on=new Map(circuit.nodes.flatMap(n=>n.equipment).map(e=>[e.id,{state:"on"}]));
    function rates(name) {
      const result=[];
      model.root.traverseVisible(o=>{if(o.name===name) result.push(Math.round(o.userData.litersPerHour));});
      return result.sort((a,b)=>a-b);
    }
    model.applyReadings(on,{SOURCE_PUMP:3,SETTLING_PUMP:3});
    model.update(.1);
    // Check the final transformed meshes, including the asymmetric box mask.
    const unit=model.root.scale.x;
    const near=Math.min(...layout.racks.places.map(p=>p.z-p.frame.length/2));
    const mouths=[], caps=[], outlets=[], spans=[], overflow=[], bottom=[], returns=[];
    const column=(x,z)=>[Math.sign(x),z.toFixed(2)].join("/");
    model.root.updateMatrixWorld(true);
    model.root.traverseVisible(o=>{
      const matrix=o.matrixWorld.elements;
      const z=matrix[14]/unit;
      if(o.name==="feed-horizontal-tee-34-27") mouths.push(z);
      if(o.name==="feed-cap-27") caps.push(z);
      if(o.name==="water-jet") outlets.push(column(matrix[12],z));
      if(o.name==="overflow-lip") overflow.push(column(matrix[12],z));
      if(o.name==="drop-pipe-34") bottom.push(column(matrix[12],z));
      if(o.name.endsWith("-drum-tee-34")) returns.push(z);
      if(o.name.startsWith("feed-row-")){
        const path=o.geometry.parameters.path;
        spans.push(o.localToWorld(path.getPoint(1)).z-o.localToWorld(path.getPoint(0)).z);
      }
    });
    if(mouths.length!==2 || mouths.some(z=>z>=near) || caps.length!==6 || caps.some(z=>z<=near))
      throw new Error("Opposing racks must take water from the RAS end and cap the far end");
    if(!spans.length || spans.some(length=>length<=0))
      throw new Error("Water must travel away from the RAS bank on both racks");
    const expected=layout.racks.boxes.map(p=>column(p.x,p.z)).sort();
    if(outlets.sort().join()!==expected.join()) throw new Error("A jet missed its box on an opposing rack");
    const lips=layout.racks.boxes.map(p=>column(p.x,p.z+110.5*Math.sin(p.angle))).sort();
    if(overflow.sort().join()!==lips.join() || bottom.sort().join()!==expected.join())
      throw new Error("The mirrored collector must keep both sockets under each real box");
    if(returns.length!==12 || returns.some(z=>z>=near))
      throw new Error("All overflow and drain tees must be on the RAS end");
    function checkUpright(handle) {
      const h=handle.matrixWorld.elements, base=handle.parent.matrixWorld.elements;
      if(h[13]<=base[13] || Math.hypot(h[12]-base[12],h[14]-base[14])>1e-8)
        throw new Error("Handle must be directly above its spindle: "+handle.name);
    }
    function checkHandles(root) {
      const handles=[];
      const nearBox=Math.min(...layout.racks.boxes.map(p=>p.z));
      root.updateMatrixWorld(true);
      root.traverseVisible(o=>{
        if(o.name!=="feed-handle" && o.name!=="drain-handle")return;
        checkUpright(o);
        const m=o.matrixWorld.elements;
        // On opposing racks the pipes run along world Z. An open handle
        // follows its branch, even on the rack with mirrored plumbing.
        if(m[14]/unit>=nearBox || Math.hypot(m[0],m[1])>1e-8 || Math.abs(m[2])<1e-8)
          throw new Error("Open valve must follow its pipe at the RAS end: "+o.name);
        handles.push(o.name+o.userData.tier);
      });
      if(handles.length!==6 || new Set(handles).size!==6)throw new Error("Unexpected valve count");
    }
    checkHandles(model.root);
    // The same inventory may be mounted on the opposite row after reordering.
    const reversed={...layout.racks,places:[...layout.racks.places].reverse()};
    checkHandles(buildRas({add(){}},circuit,{...layout,racks:reversed},unit).root);
    // Racks with a different tier count use the compact manifold.
    const {rackManifold}=await import("/src/pages/simulation/ras/pipes.js");
    const {rowFrame}=await import("/src/lib/rowFrame.js");
    const culture=circuit.nodes.find(n=>n.type==="CULTURE");
    for(const [tiers,valveSide] of [[1,undefined],[2,-1],[4,1]]){
      const frame=rowFrame({...row,tierCount:tiers});
      const node={...culture,equipment:culture.equipment.slice(0,tiers*2)};
      const rack=model.root.clone(false);
      rack.rotation.y=(valveSide??0)*Math.PI/2;
      rackManifold(rack,{node,frame,row,height:frame.height,primary:true,valveSide},circuit,[]);
      rack.updateMatrixWorld(true);
      const handles=rack.getObjectsByProperty("name","valve-handle");
      if(handles.length!==node.equipment.length)throw new Error("Missing compact handles");
      handles.forEach(checkUpright);
    }
    const {fitFeedValve,fitDrainValve}=await import("/src/pages/simulation/ras/original/feed-valve.js");
    for(const fit of [fitFeedValve,fitDrainValve]){
      const updates=[];
      const {handle,valve}=fit({add(){}},0,fn=>updates.push(fn));
      const ball=valve.getObjectByName("valve-ball");
      for(const opening of [1,.5,0,1]){
        const valves=[{opening}];
        updates.forEach(fn=>fn({feedValves:valves,drainValves:valves}));
        valve.updateMatrixWorld(true);
        checkUpright(handle);
        for(const part of [handle,ball]){
          const local=valve.matrixWorld.clone().invert().multiply(part.matrixWorld);
          const axis=part.position.clone().setFromMatrixColumn(local,0).normalize();
          const cosine=Math.abs(axis.x);
          if(Math.abs(axis.y)>1e-6 || Math.abs(cosine-Math.cos((1-opening)*Math.PI/2))>1e-6)
            throw new Error("Handle or ball misaligned with the valve bore");
        }
      }
    }
    const feed=rates("route-feed"), drain=rates("route-mixed"), jets=rates("water-jet").length;
    model.applyReadings(new Map());
    return {scaled:model.scaled,feed,drain,jets,stopped:rates("route-feed")};
  },{diagram,area,row,boxes});
  assert.deepEqual(opposing,{scaled:false,feed:[240,1920,2160],drain:[1920,2160],jets:9,stopped:[]});
  assert.equal(await page.locator("[data-output]").count(),6);
  await stable();
  await snap("07-dong-bo-3d");
  await page.locator('[data-ras-node="station-2"]').click();
  await stable();
  await snap("08-drum-bat");
  const previousPoll = outputReads;
  outputStates.MOTOR=outputStates.BOM_RUA="off";
  outputStates.BOM_NGUON="off";
  outputStates.BOM_LANG=outputStates.BOM_DC9="on";
  outputStates.SUI_OXY="stale";
  await indicator("MOTOR","off").waitFor();
  await indicator("BOM_RUA","off").waitFor();
  await indicator("BOM_LANG","on").waitFor();
  await indicator("SUI_OXY","stale").waitFor();
  assert.equal(await page.locator('[data-ras-node="station-2"]').getAttribute("aria-pressed"),"true");
  assert.ok(outputReads > previousPoll, "refresh outputs without changing the selection");
  await snap("09-drum-tat");
  noSignal = true;
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await indicator("BOM_LANG","disconnected").waitFor();
  assert.equal(await page.locator('[data-output="disconnected"]').count(),6);
  noSignal = false;
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await indicator("BOM_LANG","on").waitFor();
  await indicator("MOTOR","off").waitFor();
  assert.equal(await page.locator('[data-ras-node="station-2"]').getAttribute("aria-pressed"),"true");
  await page.locator('[data-ras-node="station-2"]').click();
  const controlsTab = page.locator('[data-ras-tab="controls"]');
  const control = group => page.locator('[data-ras-control="'+group+'"]');
  const flowsTab = page.locator('[data-ras-tab="flows"]');
  const flowStates = () => page.locator("[data-flow-state]").evaluateAll(items=>items.map(i=>i.dataset.flowState));
  await flowsTab.click();
  await page.locator("[data-flow-state]").first().waitFor();
  assert.deepEqual(await flowStates(),["stopped","stopped","stopped","stopped","dc9","flowing","flowing","stopped"]);
  await controlsTab.click();
  assert.equal(await page.locator("[data-ras-control]").count(),5);
  assert.equal(await page.locator("[data-power]:disabled").count(),5);
  await page.locator("[data-ras-interlock]").waitFor();
  const pickSpeed = (key,step) => control(key).locator('[data-preview-step="'+step+'"]').click();
  const activeSpeed = key => control(key).locator('[data-preview-step][aria-pressed="true"]').getAttribute("data-preview-step");
  assert.equal(await page.locator("[data-preview-step]").count(),10);
  await pickSpeed("SOURCE_PUMP",1);
  await pickSpeed("SETTLING_PUMP",5);
  assert.equal(await activeSpeed("SOURCE_PUMP"),"1");
  assert.equal(await activeSpeed("SETTLING_PUMP"),"5");
  assert.equal(await control("SOURCE_PUMP").locator("[data-output]").getAttribute("data-output"),"off");
  assert.equal(controlRequests.length,0);
  diagram.hardwareControlDisabled = false;
  await signal();
  await control("DRUM").locator('[data-power="on"]').waitFor();
  assert.ok(await control("AERATION").locator("[data-power]").isDisabled());
  outputStates.SUI_OXY = "on";
  const refresh = () => page.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await refresh();
  await control("AERATION").locator('[data-power="off"]').waitFor();
  await stable();
  await snap("10-dieu-khien-3d");
  assert.equal(await activeSpeed("SOURCE_PUMP"),"1");
  assert.equal(await activeSpeed("SETTLING_PUMP"),"5");
  await control("DRUM").locator("[data-power]").click();
  await stable();
  await snap("11-xac-nhan-drum");
  await page.locator("[data-cancel-command]").click();
  assert.equal(controlRequests.length,0);
  for (const code of ["MOTOR","BOM_LANG","BOM_NGUON","SUI_OXY","BOM_DC9"]) {
    const key = groups[code], card = control(key);
    const previous = outputStates[code];
    const action = previous === "on" ? "off" : "on";
    await card.locator('[data-power="'+action+'"]').click();
    await card.locator("[data-confirm-command]").click();
    await card.locator('[data-command-status="pending"]').waitFor();
    assert.ok(await card.locator("[data-power]").isDisabled());
    assert.equal(await card.locator("[data-output]").getAttribute("data-output"),previous);
    const request = controlRequests.at(-1);
    assert.equal(request.code,code);
    assert.match(request.body.requestId,/^[\da-f-]{36}$/i);
    assert.deepEqual(request.body,{waterSystemId:"system-1",controllerDeviceId:"ctrl-1",
      portId:"port-"+key,configVersion:4,command:action,requestId:request.body.requestId});
    if (key === "DRUM") await snap("12-cho-kiosk");
    for (const device of Object.keys(groups)) if (groups[device] === key) outputStates[device] = action;
    lastCommands[key].status = "confirmed";
    await refresh();
    await card.locator('[data-command-status="confirmed"]').waitFor();
    assert.equal(await card.locator("[data-output]").getAttribute("data-output"),action);
    if (key === "DRUM") { await stable(); await snap("13-drum-da-bat"); }
  }
  assert.equal(controlRequests.length,5);
  assert.equal(new Set(controlRequests.map(r=>r.body.requestId)).size,5);
  for (const code of Object.keys(outputStates)) outputStates[code]="on";
  await refresh();
  await control("SETTLING_PUMP").locator('[data-output="on"]').waitFor();
  await pickSpeed("SOURCE_PUMP",5);
  await pickSpeed("SETTLING_PUMP",2);
  await control("SKIMMER").locator('button[aria-pressed="true"]').click();
  await stable();
  await snap("15-hai-bom-5-cap");
  await flowsTab.click();
  assert.deepEqual(await flowStates(),["flowing","flowing","flowing","flowing","both","flowing","flowing","washing"]);
  await stable();
  await snap("16-tuan-hoan");
  noSignal=true;
  await refresh();
  await page.locator('[data-flow-state="unknown"]').first().waitFor();
  assert.deepEqual(await flowStates(),Array(8).fill("unknown"));
  await stable();
  await snap("17-mat-tin-hieu");
  noSignal=false;
  await refresh();
  await page.locator('[data-flow-state="both"]').waitFor();
  assert.equal(controlRequests.length,5);
  await page.locator('[data-ras-tab="nodes"]').click();
  await indicator("MOTOR","on").waitFor();
  await indicator("BOM_RUA","on").waitFor();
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
  await controlsTab.click();
  await control("DRUM").waitFor();
  await snap("14-dieu-khien-mobile");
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
  // Unmount the single-area view and its periodic reads before measuring the
  // overview. A pending 10 s inventory poll belongs to the previous document.
  const simulationUrl = page.url();
  const transition = new URL("/ras-test-transition", simulationUrl).href;
  await page.route(transition, route => route.fulfill({ contentType:"text/html", body:"<!doctype html>" }));
  await page.goto(transition);
  await page.setViewportSize({width:1450,height:968});
  scopedReads.length=0;
  await page.goto(simulationUrl);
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
  console.log("PASS: scoped 3D, 7 areas over 2 pages, 15 boxes over 3 pages, refresh and late response, RAS, five live signals, recovery, mobile, five confirmed mock commands, independent pump speeds and flow indicators.");
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(-480));
  throw error;
} finally {
  await browser.close();
  await server.close();
}
