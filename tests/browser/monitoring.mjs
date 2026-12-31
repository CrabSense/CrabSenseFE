import assert from "node:assert/strict";
import { chromium } from "playwright";
import { mockWebSession } from "./webSession.mjs";

const base = process.env.WB_TEST_BASE || "http://127.0.0.1:5173";
const id = n => "00000000-0000-0000-0000-" + String(n).padStart(12,"0");
const user = { id:id(1), role:"FarmAdministrator", fullName:"Farm Admin" };
const area = { id:id(2), name:"Khu nuôi 1", code:"AREA-A16", isActive:true, status:"Active", boxCount:10 };
const row = { id:id(3), areaId:area.id, code:"R1", name:"Dãy 1" };
const boxes = Array.from({length:10}, (_,i) => ({
  id:id(90+i), boxId:id(90+i), code:"BOX-00"+(90+i), boxCapacity:1, areaId:area.id, rowId:row.id,
  rowName:row.name, state:i ? "available" : "unavailable", reasonCode:i ? null : "maintenance", boxAlertCount:0,
}));
const devices = ["waterbench-master-000000000001","waterbench-slave-000000000002","CAM_WATER_BEND"].map((code,i) =>
  ({id:id(40+i), code, deviceKind:i===2?"camera":"controller", state:"online", areaId:area.id}));
const browser = await chromium.launch({headless:true});
const page = await browser.newPage({viewport:{width:1664,height:1320}});
page.setDefaultTimeout(8000);
const errors=[], requests=[];
let modern=true;
page.on("pageerror", e => errors.push(e.message));
page.on("console", message => {
  if(message.type()==="error" && message.text().startsWith("Warning:")) errors.push(message.text());
});
try {
  await page.addInitScript(({user,area}) => {
    localStorage.setItem("crabsense:selectedFarmingAreaId:"+user.id,area.id);
    localStorage.setItem("crabsense-settings",JSON.stringify({language:"vi",refreshInterval:300,alertsEnabled:true}));
  }, {user,area});
  await page.route("**/api/**", async route => {
    const request=route.request();
    const {pathname,searchParams:q}=new URL(request.url());
    const path=pathname.slice(5);
    const now=Date.now(), at=offset=>new Date(now+offset).toISOString();
    const scope={farmingAreaId:area.id,scopeVersion:"area:"+area.id,asOfUtc:at(0)};
    const incident={areaId:area.id,kind:"verify",count:3,acknowledgedCount:1,acknowledgeableCount:0,severity:"Critical",
      items:[1,2,3].map(i=>({id:id(50+i),farmingAreaId:area.id,severity:"Critical",status:i===1?"Acknowledged":"Open",
        source:{sourceKind:"verify"},createdAt:at(-10000)}))};
    requests.push(path);
    if(request.method()!=="GET" && request.method()!=="OPTIONS") errors.push(request.method()+" "+path);
    if(path.startsWith("monitoring/") && (!modern || q.get("farmingAreaId")!==area.id)) errors.push(path);
    let data=[];
    if(path==="auth/me") data=user;
    if(path==="notifications/unread/count") data={unreadCount:0};
    if(path==="farming-areas") data=[area];
    if(path==="areas/"+area.id+"/water-bench/station") return route.fulfill({json:{success:true}});
    if(path==="dashboard/area-scope") data={areas:[area],totalAreas:1,totalBoxes:10,scopeVersion:"all:ci",
      asOfUtc:at(0),supportsFarmMonitoring:modern};
    if(["monitoring/overview","dashboard/overview"].includes(path)) data={...scope,totalBoxes:10,occupiedBoxes:0,
      availableBoxes:9,operationalOpenAlerts:3,acknowledgeableAlerts:0,acknowledgedAlerts:1,unverifiedSourceAlerts:3,
      alertGroups:[incident],...(modern?{maintenanceBoxes:1,maintenanceCode:boxes[0].code,totalKiosks:1,onlineKiosks:1,offlineKiosks:0}:{})};
    if(["monitoring/devices","dashboard/cards/devices"].includes(path)) data={...scope,page:1,pageSize:10,
      hasMore:false,items:devices,deviceTotals:{totalDevices:3,onlineDevices:3,offlineDevices:0,unknownDevices:0,
        errorDevices:0,maintenanceDevices:0,iotOnlinePercentage:100}};
    if(path.startsWith("monitoring/devices/")) data={...scope,item:devices.find(d=>path.endsWith(d.id)),relatedAlertIds:[]};
    if(path==="dashboard/ras-equipment") data={...scope,hasRasSystem:false,equipment:[],summary:{totalGroups:0,configuredGroups:0}};
    if(["monitoring/water","dashboard/water-quality"].includes(path)){
      const range=q.get("range")||"1h";
      data={...scope,range,stationStatus:"connected",freshUntilUtc:at(12000),fromUtc:at(-parseInt(range)*3600000),toUtc:at(0),
        metrics:["temperature","ph","tds"].map((kind,i)=>{
          const current=[29.9,7.46,0][i];
          return {kind,current,unit:["°C","pH","ppm"][i],source:"waterbench",sourceId:id(20),status:"live",
            measuredAt:at(-1000),points:[{at:at(-1000),value:current}]};
        }),samples:path==="monitoring/water"?[]:["NO2","NO3","NH3"].map(analyte=>({analyte,status:"missing"}))};
    }
    if(["monitoring/boxes","dashboard/cards/boxes"].includes(path)){
      const pageNumber=Number(q.get("page")), size=modern?5:10;
      const match=boxes.filter(b=>(!q.get("state")||[b.state,b.reasonCode].includes(q.get("state"))) &&
        (!q.get("search")||b.code.includes(q.get("search"))));
      data={...scope,items:match.slice((pageNumber-1)*size,pageNumber*size),page:pageNumber,pageSize:size,
        totalCount:match.length,hasMore:match.length>pageNumber*size,rowOptions:[row]};
    }
    if(path.startsWith("monitoring/boxes/")) data={...scope,item:boxes.find(b=>path.endsWith(b.id)),relatedAlertIds:[]};
    await route.fulfill({json:{success:true,data,...(path==="notifications/me" ? {unreadCount:0,hasMore:false} : {})}});
  });
  await mockWebSession(page,user);
  const main=page.locator(".farm-monitor");
  const rows=main.locator("tbody tr");
  const capture=async()=>{if(process.env.MONITOR_CAPTURE) await page.screenshot({path:process.env.MONITOR_CAPTURE});};
  await page.goto(base+"/monitoring");
  await rows.nth(4).waitFor();
  await main.locator(".device").nth(2).waitFor();
  await main.locator(".sensor").nth(2).waitFor();
  await main.locator(".incident").waitFor();
  assert.equal(await main.locator(".kpi").count(),4);
  assert.match(await main.locator(".gateway").innerText(),/Đã kết nối/);
  assert.match(await main.locator(".sensor").last().innerText(),/0\s*ppm/);
  await page.waitForTimeout(450);
  await capture();
  for(const [selector,label] of [[".sensor","Thông tin cảm biến"],[".device","Thông tin thiết bị"],
      ["tbody button","Thông tin hộp"],[".incident","Cần xác minh nguồn"]]){
    await main.locator(selector).first().click();
    const dialog=page.getByRole("dialog");
    await dialog.getByText(label,{exact:true}).first().waitFor();
    if(selector===".incident"){
      const href=await dialog.getByRole("link",{name:"Xem cảnh báo"}).getAttribute("href");
      assert.equal(new URL(href,base).searchParams.get("from"),"monitoring");
      assert.equal(await dialog.getByText("Tiếp nhận cảnh báo").count(),0);
    }
    await page.keyboard.press("Escape");
    await dialog.waitFor({state:"hidden"});
  }
  await main.getByRole("button",{name:"Trang sau"}).click();
  await main.getByText("BOX-0099",{exact:true}).waitFor();
  await main.getByRole("searchbox").fill("0097");
  await main.getByText("BOX-0099",{exact:true}).waitFor({state:"hidden"});
  await rows.filter({hasText:"0097"}).waitFor();
  assert.equal(await rows.count(),1);
  await main.locator(".kpi").nth(2).click();
  await rows.filter({hasText:"0090"}).waitFor();
  assert.equal(await main.getByRole("searchbox").inputValue(),"");
  assert.equal(await rows.count(),1);
  await page.setViewportSize({width:390,height:844});
  // Wait for the app shell to finish collapsing the desktop sidebar.
  await page.waitForFunction(()=>document.querySelector(".farm-monitor")?.getBoundingClientRect().left<24);
  assert.ok(await main.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"Page overflows on mobile");
  console.log("PASS live summary, four drawers, pagination, search reset and mobile layout");
  modern=false;
  await page.setViewportSize({width:1440,height:990});
  await page.reload();
  await rows.nth(4).waitFor();
  await main.getByRole("button",{name:"Trang sau"}).click();
  await rows.filter({hasText:"0099"}).waitFor();
  await main.locator(".device").nth(2).waitFor();
  assert.ok(requests.includes("dashboard/cards/boxes"));
  assert.ok(requests.includes("monitoring/boxes"));
  await main.locator(".sensor").first().click();
  await page.getByRole("link",{name:"Xem lịch sử tại Phân tích nước"}).click();
  const history=page.getByRole("region",{name:"Lịch sử cảm biến"});
  await history.locator('[data-kind="temperature"]').waitFor();
  await history.getByRole("button",{name:"6 giờ"}).click();
  await history.locator('[data-kind="temperature"]').waitFor();
  assert.deepEqual(errors,[]);
  console.log("PASS previous Cloud API compatibility and read-only requests");
} catch(e) {
  console.error(errors,requests.slice(-16),(await page.locator("body").innerText()).slice(-1150));
  if(process.env.MONITOR_CAPTURE) await page.screenshot({path:process.env.MONITOR_CAPTURE.replace(".png","-failure.png")});
  throw e;
} finally {await browser.close();}
