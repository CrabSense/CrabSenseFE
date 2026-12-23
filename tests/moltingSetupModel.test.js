// 2026-12-04 14:10 (+07): kiểm tra logic trang Thiết lập AI cua lột.
import assert from "node:assert/strict";
import test from "node:test";
import { AI_ENV, MASK, aiScript, beEnvText, formatDetectView, generateKey, isApiKey, isPort, isServiceUrl, isVersion, ngrokScript, psQuote, statusDots, trainScript, tunnelScript } from "../src/pages/system/moltingSetupModel.js";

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
  assert.ok(full.includes("py -3.12") || full.includes("3.12"));
  assert.ok(full.includes("PyTorch cần Python 3.10"));
  assert.ok(full.includes("Cài PyTorch CUDA"));
  assert.ok(!full.includes("pip install --quiet torch"));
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
  assert.ok(text.includes("& $ngrokExe http 127.0.0.1:8123"));
  assert.ok(text.includes("& $ngrokExe update"));
  assert.ok(text.includes("Get-Command ngrok"));
  assert.ok(text.includes("Microsoft\\WinGet\\Links\\ngrok.exe"));
  assert.ok(text.includes("ERR_NGROK_121"));
  assert.ok(text.includes("& $ngrokExe config add-authtoken $token"));
  assert.ok(text.includes("Read-Host 'authtoken ngrok'"));
  assert.ok(text.includes("ERR_NGROK_4018"));
  assert.ok(text.includes("Lưu lên hệ thống"));
});

test("detect view shows label and confidence from the service payload", () => {
  const view = formatDetectView({ label: "molt", predictedLabel: "molt", confidence: 0.91, objectCount: 2, modelVersion: "v1" });
  assert.equal(view.label, "molt");
  assert.equal(view.confidence, 0.91);
  assert.equal(view.objects, 2);
  assert.equal(formatDetectView(null), null);
  assert.equal(formatDetectView({}), null);
});

test("status dots follow the backend status", () => {
  assert.deepEqual(statusDots(null).map(d => d.done), [false, false, false]);
  assert.deepEqual(statusDots({ configured: true, reachable: true, ready: false }).map(d => d.done), [true, true, false]);
});

// 2026-12-04 13:35 (+07): repo có sẵn trên máy (có thể đang có thay đổi chưa commit) thì không tự pull đè lên.
test("ai script does not pull over an existing repo with local changes", () => {
  const text = aiScript({ repoDir: "E:\\RAS_IOT_BE\\CrabSense_Repos\\CrabMoltingDetectionAI", apiKey: "K".repeat(48) });
  assert.ok(text.includes("GitDir status --porcelain"));
  assert.ok(text.includes("'E:\\RAS_IOT_BE\\CrabSense_Repos\\CrabMoltingDetectionAI'"));
  assert.ok(text.includes("Join-Path $dir 'models'"));
});

test("train script uses annotation paths and copies best.pt into models", () => {
  const text = trainScript({
    repoDir: "E:\\ai",
    device: "0",
    normalJson: "D:\\n.json",
    moltJson: "D:\\m.json",
    imagesRoot: "D:\\img",
  });
  assert.ok(text.includes("training\\train_detector.py"));
  assert.ok(text.includes("training\\train_classifier.py"));
  assert.ok(text.includes("'D:\\n.json'"));
  assert.ok(text.includes("Copy-Item -Force $detBest"));
  assert.ok(text.includes("detector_best.pt"));
});

test("ai script copies detector and classifier from entered paths", () => {
  const text = aiScript({
    apiKey: "K".repeat(48),
    detectorSrc: "D:\\weights\\det.pt",
    classifierSrc: "D:\\weights\\cls.pt",
  });
  assert.ok(text.includes("PlaceModel $srcDet $detector"));
  assert.ok(text.includes("bỏ qua copy"));
  assert.ok(text.includes("safe.directory=*"));
  assert.ok(text.includes("'D:\\weights\\det.pt'"));
  assert.ok(text.includes("'D:\\weights\\cls.pt'"));
});
