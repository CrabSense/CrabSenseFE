// 2026-12-04 14:10 (+07): kiểm tra logic trang Thiết lập AI cua lột.
import assert from "node:assert/strict";
import test from "node:test";
import { AI_ENV, MASK, aiScript, beEnvText, generateKey, isApiKey, isPort, isServiceUrl, isVersion, ngrokScript, psQuote, statusDots, tunnelScript } from "../src/pages/system/moltingSetupModel.js";

test("generated keys are long enough and alphanumeric", () => {
  const key = generateKey();
  assert.ok(isApiKey(key));
  assert.ok(key.length >= 40);
  assert.notEqual(generateKey(), key);
});

test("service url must be https without path, http only for loopback", () => {
  assert.ok(isServiceUrl("https://abc.trycloudflare.com"));
  assert.ok(isServiceUrl("https://abc.trycloudflare.com/"));
  assert.ok(isServiceUrl("https://abc.ngrok-free.app"));
  assert.ok(isServiceUrl("http://127.0.0.1:8000"));
  assert.ok(!isServiceUrl("http://192.168.1.5:8000"));
  assert.ok(!isServiceUrl("https://abc.com/api"));
  assert.ok(!isServiceUrl("https://abc.com/?x=1"));
  assert.ok(!isServiceUrl("https://user:pw@abc.com"));
  assert.ok(!isServiceUrl("https://abc.com;rm"));
  assert.ok(!isServiceUrl(""));
});

test("port and version validation", () => {
  assert.ok(isPort("8000") && isPort(65535));
  assert.ok(!isPort("80") && !isPort("70000") && !isPort("80a"));
  assert.ok(isVersion("crab-molt-hybrid-v1"));
  assert.ok(!isVersion("") && !isVersion("a b") && !isVersion("x".repeat(81)));
});

test("psQuote doubles single quotes and drops line breaks", () => {
  assert.equal(psQuote("it's\nok"), "'it''s ok'");
});

test("be env text masks the key only in previews", () => {
  const key = "A".repeat(48);
  assert.equal(beEnvText({ baseUrl: "https://x.com/", apiKey: key }), "CrabMoltingDetection__BaseUrl=https://x.com\nCrabMoltingDetection__ApiKey=" + key);
  assert.ok(beEnvText({ baseUrl: "https://x.com", apiKey: key, masked: true }).endsWith("ApiKey=" + MASK));
});

test("ai script carries the key, env names and readiness wait; preview hides the key", () => {
  const key = "K".repeat(48);
  const full = aiScript({ port: 8000, device: "0", version: "v1", apiKey: key });
  assert.ok(full.includes("'" + key + "'"));
  for (const name of Object.values(AI_ENV)) assert.ok(full.includes("$env:" + name), name);
  assert.ok(full.includes("/health/ready") && full.includes("uvicorn"));
  assert.ok(full.startsWith("& {") && full.endsWith("}"));
  const masked = aiScript({ port: 8000, device: "cpu", version: "v1", apiKey: key, masked: true });
  assert.ok(!masked.includes(key) && masked.includes(MASK));
  assert.ok(aiScript({ repoDir: "E:\\x'y", apiKey: key }).includes("'E:\\x''y'"));
});

test("tunnel script points at the local port", () => {
  assert.ok(tunnelScript(8123).includes("http://127.0.0.1:8123"));
});

test("ngrok script points at the local port and reminds to save https url", () => {
  const text = ngrokScript(8123);
  assert.ok(text.includes("ngrok http 127.0.0.1:8123"));
  assert.ok(text.includes("add-authtoken"));
  assert.ok(text.includes("Lưu lên hệ thống"));
});

test("status dots follow the backend status", () => {
  assert.deepEqual(statusDots(null).map(d => d.done), [false, false, false]);
  assert.deepEqual(statusDots({ configured: true, reachable: true, ready: false }).map(d => d.done), [true, true, false]);
});

// 2026-12-04 13:35 (+07): repo có sẵn trên máy (có thể đang có thay đổi chưa commit) thì không tự pull đè lên.
test("ai script does not pull over an existing repo with local changes", () => {
  const text = aiScript({ repoDir: "E:\\RAS_IOT_BE\\CrabSense_Repos\\CrabMoltingDetectionAI", apiKey: "K".repeat(48) });
  assert.ok(text.includes("git -C $dir status --porcelain"));
  assert.ok(text.includes("'E:\\RAS_IOT_BE\\CrabSense_Repos\\CrabMoltingDetectionAI'"));
  assert.ok(text.includes("Join-Path $dir 'models'"));
});
