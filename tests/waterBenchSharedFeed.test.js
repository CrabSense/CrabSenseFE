import assert from "node:assert/strict";
import test from "node:test";
import {sharedFeedEstimate} from "../src/pages/waterBench/pumpTimingModel.js";

test("Fit a common pulse using both extreme outlets and the Y6 drain budget",()=>{
 const run={pump:"Y2",ms:"1000",volumes:["2.4","2.5","2.6"]};
 assert.deepEqual(sharedFeedEstimate(run),{durationMs:2000,predicted:[4.8,5,5.2],maxTailMs:null});
 assert.equal(sharedFeedEstimate({...run,pump:"Y6"}).maxTailMs,6000);
 assert.throws(()=>sharedFeedEstimate({...run,tolerance:3}),/unbalanced/);
 assert.throws(()=>sharedFeedEstimate({...run,volumes:[0,2,2]}),/invalid_measurement/);
 assert.throws(()=>sharedFeedEstimate({...run,pump:"Y6",volumes:[1,1,1]}),/pulse_range/);
});
