import test from "node:test";
import assert from "node:assert/strict";
import {controllerLinkReason} from "../src/pages/system/controllerLinkReason.js";
test("controller reason describes heartbeat evidence without guessing hardware failure",()=>{
 assert.equal(controllerLinkReason({linkStatus:"Offline",linkReason:"heartbeat_expired"}),"Heartbeat đã quá hạn");
 assert.equal(controllerLinkReason({linkStatus:"Offline",lastSeenAt:"2026-12-06"}),"Không có heartbeat mới; chưa rõ nguyên nhân");
 assert.equal(controllerLinkReason({linkStatus:"Offline"}),"Chưa nhận heartbeat");
 assert.equal(controllerLinkReason({linkStatus:"Online"}),"Đã nhận heartbeat gần đây");
 assert.equal(controllerLinkReason({linkStatus:"Offline",linkReason:"constructor"}),"Chưa nhận heartbeat");
});
