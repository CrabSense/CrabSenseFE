import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { assessment, thresholdText, waterPath, expireWater, plotData, ranges, validWater, waterFormat } from "../src/components/dashboard/water/waterQuality.js";

test("single-point field readings expire and cannot trigger limit assessments", () => {
  const data = overview();
  for (const m of data.metrics) Object.assign(m, {isFieldEstimate:true,lower:3,upper:4,thresholdStatus:"configured"});
  assert.equal(validWater(data,data.farmingAreaId,data.range),true);
  assert.equal(expireWater(data,500).outOfRangeCount,null);
  assert.equal(expireWater(data,12000).validMetricCount,0);
  assert.equal(thresholdText(data.metrics[1],waterFormat("vi")),"");
});

function overview(range = "24h") {
  const end = Date.UTC(2026, 11, 26, 11, 30);
  const at = offset => new Date(end + offset).toISOString();
  return {
    farmingAreaId: randomUUID(), range, fromUtc: at(-ranges[range] * 3600000), toUtc: at(0),
    stationStatus: "connected", freshUntilUtc: at(12000),
    metrics: ["temperature", "ph", "tds"].map((kind, index) => ({
      kind, unit: ["°C", "pH", "ppm"][index], source: "waterbench", status: "live", current: 0,
      measuredAt: at(-3000), minimum: 0, maximum: 1, change: -1,
      points: [{ at: at(-300000), value: 1 }, { at: at(-150000) }, { at: at(-3000), value: 0 }],
    })),
    samples: ["NO2", "NO3", "NH3"].map(analyte => ({ analyte, status: "missing" })),
  };
}

test("water scope, range, timestamps, physical units and chart gaps are checked", () => {
  for (const range of Object.keys(ranges)) {
    const data = overview(range);
    assert.ok(validWater(data, data.farmingAreaId, range));
    assert.ok(!validWater(data, randomUUID(), range));
    assert.ok(!validWater(data, data.farmingAreaId, "12m"));
    const chart = plotData(data.metrics[0], data);
    assert.equal(chart.ticks[3] - chart.ticks[0], ranges[range] * 3600000);
    assert.deepEqual(chart.points.map(p => p.value), [1, null, 0]);
    data.metrics[0].unit = "ppm";
    assert.ok(!validWater(data, data.farmingAreaId, range));
    data.metrics[0].unit = "°C";
    data.metrics[1].points.reverse();
    assert.ok(!validWater(data, data.farmingAreaId, range));
  }
});

test("expired connection clears current and delta without rewriting history", () => {
  const data = overview();
  const fresh = expireWater(data, 11000);
  assert.equal(fresh.metrics[0].current, 0);
  const expired = expireWater(data, 12000);
  assert.equal(expired.stationStatus, "stale");
  assert.equal(expired.metrics[0].current, null);
  assert.equal(expired.metrics[0].change, null);
  assert.deepEqual(expired.metrics[0].points, fresh.metrics[0].points);
  assert.equal(waterFormat("vi").value(undefined), "—");
  assert.equal(waterFormat("vi").value(0), "0");
  assert.equal(waterFormat("vi").value(8.1), "8,1");
  assert.equal(waterFormat("vi").stamp(data.toUtc), "18:30 · 26/12/2026");
});

test("only published results may contain values, retaining the analyte and sample timestamp", () => {
  const data = overview();
  const check = () => validWater(data, data.farmingAreaId, data.range);
  const ammonia = data.samples[2];
  Object.assign(ammonia, { status: "approved", unit: "mg/L NH4", value: 0, sampleAt: data.fromUtc, publishedAt: data.toUtc });
  assert.ok(!check());
  ammonia.status = "published";
  assert.ok(check());
  ammonia.unit = "mg/L NO2";
  assert.ok(!check());
});

test("stale or missing telemetry does not require synthetic chart values", () => {
  const data = overview();
  data.stationStatus = "stale";
  assert.ok(!validWater(data, data.farmingAreaId, data.range));
  data.metrics = data.metrics.map(({ kind, unit, source }) => ({ kind, unit, source, status: "stale", points: [] }));
  assert.ok(validWater(data, data.farmingAreaId, data.range));
});

test("unknown limits, partial assessment and expiration cannot silently become zero breaches", () => {
  const data = overview();
  const [temp, ph, tds] = data.metrics;
  const vi = waterFormat("vi");
  let view = expireWater(data, 0);
  assert.equal(view.outOfRangeCount, null);
  assert.equal(view.validMetricCount, 3);
  assert.equal(thresholdText(temp, vi), "Chưa cấu hình ngưỡng");
  temp.lower = 1;
  ph.upper = 0;
  tds.thresholdStatus = "ambiguous";
  assert.equal(assessment(temp), "below");
  assert.equal(assessment(ph), "within");
  assert.equal(assessment(tds), "unknown");
  view = expireWater(data, 0);
  assert.equal(view.outOfRangeCount, 1);
  assert.equal(view.evaluatedMetricCount, 2);
  view = expireWater(data, 12000);
  assert.equal(view.validMetricCount, 0);
  assert.equal(view.outOfRangeCount, null);
  assert.equal(view.metrics[0].lastValidMeasuredAt, temp.measuredAt);
  assert.equal(view.metrics[0].assessment, "unknown");
  assert.equal(view.metrics[0].measuredAt, null);
});

test("sample receipt does not require a fabricated collection time, previous publication retains its own unit", () => {
  const data = overview();
  const check = () => validWater(data, data.farmingAreaId, data.range);
  Object.assign(data.samples[0], { status: "published", value: 0, unit: "mg/L NO2",
    receivedAt: data.fromUtc, publishedAt: data.toUtc });
  const ammonia = data.samples[2];
  Object.assign(ammonia, { status: "pending_review", receivedAt: data.toUtc,
    previousPublication: { value: 0.3, unit: "mg/L TAN-N", publishedAt: data.fromUtc } });
  assert.ok(check());
  ammonia.previousPublication.unit = "ppm";
  assert.ok(!check());
});

test("navigation retains the applied area, metric, range and exact batch", () => {
  const area = randomUUID();
  const sourceId = randomUUID();
  const link = (page, item) => new URL(waterPath(page, area, "7d", item), "https://example.invalid").searchParams;
  const sensor = link("monitoring", { kind: "ph", sourceId });
  assert.equal(sensor.get("waterSource"), sourceId);
  assert.equal(sensor.get("farmingAreaId"), area);
  assert.equal(sensor.get("waterRange"), "7d");
  const batch = link("water-bench", { analyte: "NO3", batchKey: sourceId + ":123:456" });
  assert.equal(batch.get("waterBatch"), sourceId + ":123:456");
  assert.equal(batch.get("analyte"), "NO3");
});
