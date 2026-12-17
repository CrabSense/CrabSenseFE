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
