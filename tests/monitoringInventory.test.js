import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {deviceInventory,validCount,validDevicePage} from "../src/services/monitoringInventory.js";
import { boxStatus, gateway, sensorState, splitLegacyPage, validateBoxes, validateOverview } from "../src/services/monitoringModel.js";
const inventory = (totalCount, onlineCount, offlineCount) => ({
  totalCount, onlineCount, offlineCount, isOnline: onlineCount > 0,
  unknownCount: totalCount - onlineCount - offlineCount, maintenanceCount: 0, errorCount: 0,
});
test("device inventory distinguishes empty, offline, partial and online",()=>{
  assert.equal(deviceInventory({totalCount:0,onlineCount:0,isOnline:false}).kind,"empty");
  assert.equal(deviceInventory({totalCount:0,onlineCount:0,isOnline:false}).isOnline,null);
  assert.equal(deviceInventory(inventory(2,0,2)).kind,"offline");
  assert.equal(deviceInventory(inventory(2,0,2)).percentage,0);
  assert.equal(deviceInventory(inventory(2,1,1)).percentage,50);
  assert.equal(deviceInventory(inventory(2,2,0)).kind,"normal");
});
test("invalid inventory and absent KPI never become a real zero",()=>{
  for(const v of [null,undefined,"",false,"0",NaN,-1,1.5])assert.equal(validCount(v),false);
  assert.equal(validCount(0),true);
  for(const d of [null,{}, {totalCount:2,onlineCount:null,isOnline:false},
    {totalCount:0,onlineCount:0,isOnline:true},{totalCount:1,onlineCount:2,isOnline:true},
    {totalCount:2,onlineCount:1,isOnline:false}])assert.equal(deviceInventory(d).kind,"unknown");
});
test("box pages enforce scope and one occupant, including review and maintenance",()=>{
  const box={id:"1",boxId:"1",areaId:"a",code:"B",state:"available",boxCapacity:1,boxAlertCount:0};
  const page={farmingAreaId:"a",page:1,pageSize:5,totalCount:1,rowOptions:[],items:[box]};
  const check=row=>validateBoxes({...page,items:[row]},[{id:"a"},{id:"b"}],1,true);
  assert.equal(check(box).items[0],box);
  for(const invalid of [{areaId:"b"},{boxCapacity:2},{state:"occupied"},{currentCrab:{}},{boxAlertCount:null}])
    assert.throws(()=>check({...box,...invalid}));
  assert.equal(boxStatus(check({...box,state:"occupied",reviewReason:"duplicate"}).items[0]),"review");
  assert.equal(boxStatus({...box,state:"unavailable",reasonCode:"maintenance"}),"maintenance");
});
test("existing ten-row pages split consistently and preserve the final row",()=>{
  const page={page:1,pageSize:10,totalCount:6,items:[1,2,3,4,5,6]};
  assert.equal(splitLegacyPage(page,1).hasMore,true);
  assert.deepEqual(splitLegacyPage(page,2).items,[6]);
  assert.equal(splitLegacyPage(page,2).hasMore,false);
  assert.throws(()=>splitLegacyPage(page,3));
});
test("summary rejects impossible totals and missing data never implies a healthy gateway",()=>{
  const totals={totalBoxes:10,occupiedBoxes:0,availableBoxes:9,maintenanceBoxes:1,operationalOpenAlerts:0,
    acknowledgedAlerts:0,acknowledgeableAlerts:0,alertGroups:[]};
  assert.equal(validateOverview(totals),totals);
  assert.throws(()=>validateOverview({...totals,occupiedBoxes:2}));
  assert.throws(()=>validateOverview({...totals,acknowledgeableAlerts:1}));
  const tr=vi=>vi;
  assert.equal(gateway(totals,tr)[1],"unknown");
  assert.equal(gateway({totalKiosks:1,onlineKiosks:0,offlineKiosks:1},tr)[1],"bad");
  assert.equal(sensorState({current:0,assessment:"below"},tr)[1],"bad");
  assert.equal(sensorState({current:null,status:"stale"},tr)[1],"hold");
});

import {operationalBoxStatus,hasRecordedAlerts,offlineBoxCount} from "../src/services/monitoringAssessment.js";
test("legacy and nullable assessments never determine operational status or offline count",()=>{
  assert.equal(operationalBoxStatus({health:{score:99,statusLevel:"healthy"},healthStatus:"healthy"}),"unknown");
  assert.equal(operationalBoxStatus({status:"maintenance",health:null}),"operationalMaintenance");
  assert.equal(hasRecordedAlerts({alertCount:null}),false);
  assert.equal(hasRecordedAlerts({alertCount:1}),true);
  const offline={devices:inventory(1,0,1)};
  const online={devices:inventory(1,1,0)};
  const unknown={devices:{totalCount:0,onlineCount:0,isOnline:false}};
  assert.equal(offlineBoxCount([offline,online],true,2),1);
  assert.equal(offlineBoxCount([online],true,1),0);
  assert.equal(offlineBoxCount([offline,unknown],true,2),null);
  assert.equal(offlineBoxCount([offline],false,1),null);
  assert.equal(offlineBoxCount([offline],true,2),null);
});
test("mixed evidence, error and maintenance do not prove a whole-area outage", () => {
  const devices = inventory(4, 0, 3);
  const area = deviceInventory(devices);
  assert.equal(area.offline, 3);
  assert.equal(area.unknown, 1);
  assert.equal(area.percentage, 0);
  assert.equal(area.isOnline, null);
  assert.equal(offlineBoxCount([{ devices }], true, 1), null);
  for (const field of ["errorCount", "maintenanceCount"]) {
    assert.equal(deviceInventory({ ...devices, [field]: 1, unknownCount: 0 }).isOnline, null);
  }
  assert.equal(deviceInventory({ totalCount: 4, onlineCount: 0, isOnline: false }).isOnline, null);
  assert.equal(deviceInventory({ ...devices, offlineCount: 4 }).kind, "unknown");
  assert.equal(deviceInventory(inventory(3, 1, 2)).percentage, 33.3);
});

test("a filtered IoT page must match area, totals and status", () => {
  const page = { asOfUtc: new Date().toISOString(), page: 1, hasMore: false,
    deviceTotals: { totalDevices: 4, onlineDevices: 0, offlineDevices: 3, unknownDevices: 1,
      errorDevices: 0, maintenanceDevices: 0, iotOnlinePercentage: 0 },
    items: [{ id: "camera", areaId: "a", code: "cam", state: "unknown" }] };
  assert.equal(validDevicePage(page, "a", 1, "unknown"), true);
  assert.equal(validDevicePage(page, "b", 1, "unknown"), false);
  assert.equal(validDevicePage(page, "a", 1, "offline"), false);
  assert.equal(validDevicePage(page, "a", 1, ""), false);
  assert.equal(validDevicePage({ ...page, hasMore: true }, "a", 1, "unknown"), false);
});
test("monitoring no longer renders legacy score or uses assessment filters",()=>{
  const src=p=>readFileSync(new URL(p,import.meta.url),"utf8");
  assert.doesNotMatch(src("../src/components/monitoring/boxes/BoxMonitoringSection.jsx"),/columnScore|box\.health|box\.devices|\/100/);
  assert.doesNotMatch(src("../src/components/monitoring/LiveOverview.jsx"),/summary\.(healthy|warning|critical|offline)/);
});
