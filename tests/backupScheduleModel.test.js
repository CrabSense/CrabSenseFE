import { test } from "node:test";
import assert from "node:assert/strict";
import { backupSlots, backupSchedulePayload } from "../src/pages/system/backupScheduleModel.js";
test("six hour slots wrap and preserve minute anchor", () => {
  assert.deepEqual(backupSlots("Every6Hours","00:00"),["00:00","06:00","12:00","18:00"]);
  assert.deepEqual(backupSlots("Every6Hours","20:15"),["02:15","08:15","14:15","20:15"]);
  assert.deepEqual(backupSlots("Weekly","02:00"),["02:00"]);
  assert.deepEqual(backupSlots("Daily","02:00"),["02:00"]);
  assert.deepEqual(backupSlots("Every6Hours","24:00"),[]);
});
test("valid payload preserves enabled and does not send run state",()=>{
  const input={enabled:false,frequency:"Every6Hours",backupTime:"00:00",retentionDays:"30",lastResult:"Succeeded"};
  assert.deepEqual(backupSchedulePayload(input),{enabled:false,frequency:"Every6Hours",backupTime:"00:00",retentionDays:30});
  for (const patch of [{enabled:"false"},{frequency:"Hourly"},{backupTime:"6:00"},{retentionDays:""},{retentionDays:0},{retentionDays:3651},{retentionDays:1.5},{retentionDays:true}])
    assert.throws(()=>backupSchedulePayload({...input,...patch}));
});
