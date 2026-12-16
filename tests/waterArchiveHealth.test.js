import test from "node:test";
import assert from "node:assert/strict";
import {archiveWarnings} from "../src/pages/system/archiveHealth.js";
import {channels,loadReviews} from "../src/services/waterBenchModel.js";

test("archive separates missing metrics, low disk, stale reports and overdue samples",()=>{
  const now=Date.parse("2026-12-12T10:00:00Z");
  const status={lastReportAt:new Date(now).toISOString(),intervalMinutes:5,maxFileMiB:8};
  assert.deepEqual(archiveWarnings(status,now),[]);
  assert.equal(archiveWarnings({...status,localFreeBytes:0},now).length,1);
  assert.equal(archiveWarnings({...status,queuedSamples:1,oldestSampleAt:status.lastReportAt},
    now+36*60000).length,2);
});

test("reviews are bound to their assessment, and failures remain local to one analyte",async()=>{
  const id="11111111-1111-4111-8111-111111111111";
  const results={channels:["NO2","NO3","NH3"].map(analyte=>({analyte,
    assessment:{id,status:"estimate_review_required",unit:"mg/L "+analyte,estimatedValue:0}}))};
  const reviews=await loadReviews(results,async a=>({
    assessmentId:a==="NO3"?"wrong":id,productionSensorPublished:false,
    publicationScope:"water_bench_reviewed_record",status:a==="NO2"?"rejected":"pending_review"
  }));
  const rows=channels(results,null,null,reviews);
  assert.deepEqual(rows.map(r=>r.estimate),[null,null,0]);
  results.channels[2].status="needs_retest";
  const failed=channels(results,null,null,reviews)[2];
  assert.equal(failed.estimate,null);
  assert.equal(failed.resultStatus,"needs_retest");
  assert.deepEqual(rows.map(r=>r.resultStatus),["rejected","review_unavailable","pending_review"]);
});
