import test from "node:test";
import assert from "node:assert/strict";
import {canReceive} from "../src/pages/alertPolicy.js";
test("the administrator can only acknowledge new operational incidents",()=>{
 const role="FarmAdministrator", alert={status:"Active"};
 assert.ok(canReceive(role,alert));
 assert.ok(!canReceive(role,{...alert,incidentType:"crab_molting"}));
 assert.ok(!canReceive(role,{status:"InProgress"}));
 assert.ok(!canReceive("SystemAdministrator",alert));
});

test("a verified, eligible source is required even if a dashboard action was previously available", () => {
  const role = "FarmAdministrator";
  const active = { status: "Active", incidentType: "device_disconnect", canAcknowledge: true };
  assert.ok(canReceive(role, active));
  assert.ok(!canReceive(role, { ...active, requiresSourceVerification: true }));
  assert.ok(!canReceive(role, { ...active, canAcknowledge: false }));
  assert.ok(!canReceive(role, { ...active, status: "Acknowledged" }));
  assert.ok(!canReceive(role, { ...active, incidentType: "crab_molting" }));
  assert.ok(!canReceive("FarmStaff", active));
});
