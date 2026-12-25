// 2026-12-02 21:46 (+07): kiểm tra cách tính bước hướng dẫn nối controller khung ray.
import assert from "node:assert/strict";
import test from "node:test";
import { CONTROLLER_KINDS, checkScript, openPortScript, guideSteps, isIpv4, isBackendUrl, isProvisionCode, isRailController, isWifiName, isWifiPassword, kioskCommand, liveCode, MASK, psQuote, setupScript } from "../src/pages/system/controllerGuide.js";
import { isControllerOfKind, isPreparedControllerCode, railOnboardingScript, selectGuideKiosk, selectKioskControllers } from "../src/pages/system/controllerGuide.js";

test("a prepared RailCam command gets the MAC from the connected board and binds the existing profile", () => {
  const profile = {
    kioskId: "kiosk-011", kioskCode: "KIOSK-011",
    deviceCode: "CTRL-21CE30E1-5C44-4F10-BA82-9C99187F9565",
    lanIp: "192.168.1.12", port: 8090,
  };
  assert.ok(railOnboardingScript({ ...profile, reconnect: true }));
  const script = railOnboardingScript({
    ...profile, binding: { ticket: "test-ticket", url: "https://example.test/api/controllers/bind-prepared-rail" },
  });
  assert.match(script, /Get-RailStatusOnCom \$name/);
  assert.match(script, /if \(\$choices\.Count -eq 1\) \{\s+\$provisioningCom = \$choices\[0\]\.Name/);
  assert.match(script, /Nhập số thứ tự của cổng COM \(0: hủy\)/);
  assert.match(script, /\$provisioningCom = \$choices\[\$portNumber - 1\]\.Name/);
  assert.match(script, /1: xác nhận ghép, 0: hủy/);
  assert.match(script, /1: kiểm tra lại sau khi thu hồi và dừng tác vụ, 0: hủy/);
  assert.match(script, /1: dùng lại mạch cho hồ sơ đang cài, 0: hủy/);
  assert.ok(script.indexOf("WriteLine('kiosk '") < script.indexOf("bind-prepared-rail"));
  assert.match(script, /\$bound\.data\.kioskId -ne \$expectedKioskId/);
  assert.match(script, /mac = \$hardware.mac/);
  assert.match(script, /\$profileCode -and \$bound\.data\.deviceCode -ne \$profileCode/);
  assert.match(script, /\/api\/info/);
  assert.match(script, /api\/health\/controller-registration/);
  assert.match(script, /api\/telemetry\/latest\?mac=/);
  const preview = railOnboardingScript({
    ...profile, binding: { url: "https://example.test/api/controllers/bind-prepared-rail" }, masked: true,
  });
  assert.match(preview, /Bản xem trước không thể chạy/);
  assert.doesNotMatch(preview, /\$kioskPort = Find-RunningKioskPort|\$bindingTicket = |Invoke-RailIdf/);
  assert.match(script, /Dán mã ghép mới.*-AsSecureString/);
  assert.doesNotMatch(script, /idf\.py|git clone|WriteLine\('identity /);
  assert.equal(railOnboardingScript({
    ...profile, binding: { url: "https://example.test/api/controllers/bind-prepared-rail", ticket: "test-ticket" }, masked: true,
  }), preview);
});

test("automatic RailCam setup checks the code allocated by the backend at the Kiosk", () => {
  const script = railOnboardingScript({ kioskId: "kiosk-011", kioskCode: "KIOSK-011", deviceCode: "", port: 8090,
    binding: { url: "https://example.test/api/controllers/bind-prepared-rail", automatic: true, ticket: "test-ticket" } });
  assert.match(script, /Đăng ký tự động mạch/);
  assert.match(script, /\$expectedDevice = \$bound\.data\.deviceCode/);
  assert.match(script, /\$registrationPath \+ \[Uri\]::EscapeDataString\(\$expectedDevice\)/);
  assert.match(script, /\$snap.deviceCode -eq \$expectedDevice -and \$snap.mac -eq \$hardware.mac/);
});

test("Controller choices only include the selected Kiosk and separate profiles that have no board", () => {
  const rail = { deviceCode: "RailCam-8546", kioskId: "kiosk-13" };
  const draft = { deviceCode: "CTRL-21CE30E1-5C44-4F10-BA82-9C99187F9565", kioskId: "kiosk-13" };
  const relay = { deviceCode: "CrabSense-1234", deviceType: "esp32-ras", kioskId: "kiosk-13" };
  const legacy = { deviceCode: "esp32-old", deviceType: "esp32", kioskId: "kiosk-13" };
  const sensor = { deviceCode: "sensor-live", deviceType: "esp32-realtime-sensor", kioskId: "kiosk-13" };
  const bench = { deviceCode: "waterbench-slave-1234", deviceType: "esp32", kioskId: "kiosk-13" };
  const sensorDraft = { deviceCode: "CTRL-31CE30E1-5C44-4F10-BA82-9C99187F9565", deviceType: "esp32-realtime-sensor", kioskId: "kiosk-13" };
  const controllers = [rail, draft, relay, legacy, sensor, bench, sensorDraft,
    { deviceCode: "RailCam-0012", kioskId: "kiosk-12" }, { deviceCode: "RailCam-0000" }];
  assert.deepEqual(selectKioskControllers(controllers, "kiosk-13", "rail"), { registered: [rail], prepared: [draft], unclassified: [] });
  assert.deepEqual(selectKioskControllers(controllers, "kiosk-13", "device"), { registered: [relay], prepared: [], unclassified: [legacy] });
  assert.deepEqual(selectKioskControllers(controllers, "kiosk-13", "sensor"), { registered: [sensor], prepared: [sensorDraft], unclassified: [legacy] });
  assert.deepEqual(selectKioskControllers(controllers, "kiosk-13", "water"), { registered: [bench], prepared: [], unclassified: [legacy] });
  assert.deepEqual(selectKioskControllers(controllers, undefined, "rail"), { registered: [], prepared: [], unclassified: [] });
});

test("manual Controller types stay separate from cameras and draft codes are never offered as hardware", () => {
  const types = CONTROLLER_KINDS.map(kind => kind.deviceType);
  assert.equal(new Set(types).size, CONTROLLER_KINDS.length);
  assert.ok(types.every(type => type.startsWith("esp32-") && !type.includes("cam")));
  const code = "CTRL-21CE30E1-5C44-4F10-BA82-9C99187F9565";
  assert.equal(isPreparedControllerCode(code), true);
  assert.ok(CONTROLLER_KINDS.every(kind => !isControllerOfKind(kind.key, code)));
  assert.equal(isControllerOfKind("device", "CTRL-ESP32-01", "esp32-ras"), true);
  assert.equal(isControllerOfKind("device", "CTRL-ESP32-01", "esp32"), false);
});

test("RailCam onboarding checks the selected Kiosk and connects using the installed firmware", () => {
  const settings = { kioskId: "kiosk-13", kioskCode: "KIOSK-013", deviceCode: "RailCam-8546", lanIp: "192.168.1.12", port: "8092" };
  const script = railOnboardingScript(settings);
  assert.match(script, /\$kioskPort = 8092/);
  assert.match(script, /Read-Host .* -AsSecureString/);
  assert.ok(script.indexOf("$kioskPort = Find-RunningKioskPort") < script.indexOf("GetPortNames"));
  assert.doesNotMatch(script, /Invoke-RailIdf|git clone|firmware mới/);
  assert.match(script, /registration.*controller-registration/);
  assert.match(script, /\$snapshot.receivedAt -ge \$started/);
  assert.doesNotMatch(script, /erase-flash|Stop-Process|\$kioskPort = 8090/);
  assert.equal(railOnboardingScript({ ...settings, port: "65536" }), "");
  assert.equal(railOnboardingScript({ ...settings, deviceCode: "ESP32-OTHER" }), "");
});

test("RailCam transfer connects to the selected Kiosk and checks a fresh signal without flashing", () => {
  const script = railOnboardingScript({
    kioskId: "kiosk-new", kioskCode: "KIOSK-013", deviceCode: "CTRL-21CE30E1-5C44-4F10-BA82-9C99187F9565",
    boardMac: "80:F1:B2:D6:85:46", lanIp: "192.168.1.12", port: 8092, reconnect: true,
  });
  assert.match(script, /\$expectedKioskId = 'kiosk-new'/);
  assert.match(script, /\$kioskPort = 8092/);
  assert.match(script, /\$physicalCode = 'RailCam-8546'/);
  assert.match(script, /\$hardware.mac -replace ':', ''\) -ne \$expectedMac/);
  assert.match(script, /api\/telemetry\/latest\?mac=/);
  assert.match(script, /Watch-RailConnection \$snapshot/);
  assert.match(script, /Ctrl\+C/);
  assert.doesNotMatch(script, /idf\.py|git clone|Confirm-Nap|\$kioskPort = 8090/);
});

test("RailCam hotspot mode gets the laptop address and programs the selected board over USB", () => {
  const settings = { kioskId: "kiosk-hotspot", kioskCode: "KIOSK-011", deviceCode: "RailCam-8546", lanIp: "10.1.2.3", port: 8092 };
  const hotspot = railOnboardingScript({ ...settings, useLaptopHotspot: true });
  assert.match(hotspot, /StartTetheringAsync/);
  assert.match(hotspot, /^'@$/m);
  assert.match(hotspot, /Wi-Fi Direct Virtual Adapter/);
  assert.match(hotspot, /\$ip = \$hotspotIps\[0\]/);
  assert.match(hotspot, /wifi-hotspot .* \$ssid .* \$wpass/);
  assert.match(hotspot, /\$status\.SsidHex -eq \$expectedSsid -and \$status\.Kiosk -eq \$want/);
  assert.match(hotspot, /railProfileMapping/);
  assert.doesNotMatch(hotspot, /Read-Host 'Tên Wi-Fi|Nhập IP LAN của máy|Bấm Reset trên RailCam/);
  assert.doesNotMatch(railOnboardingScript(settings), /StartTetheringAsync|wifi-hotspot/);
});

const done = steps => Object.fromEntries(steps.map(step => [step.key, step.done]));

test("kioskCommand fills the Kiosk port and keeps a placeholder without an IP", () => {
  assert.equal(kioskCommand("192.168.1.10"), "kiosk http://192.168.1.10:8090");
  assert.equal(kioskCommand("  "), "kiosk http://<IP máy chạy Kiosk>:8090");
});

test("only RailCam codes count as rail controllers", () => {
  assert.equal(isRailController("RailCam-8546"), true);
  assert.equal(isRailController("railcam-0001"), true);
  assert.equal(isRailController("ESP32-RAS-1"), false);
  assert.equal(isRailController(null), false);
});

test("nothing is done in an empty area", () => {
  assert.deepEqual(done(guideSteps([], [])), { kiosk: false, run: false, serial: false, approve: false, link: false, register: false });
});

test("a revoked Kiosk does not count", () => {
  assert.equal(done(guideSteps([{ status: "Revoked", lanIp: "10.0.0.2" }], [])).kiosk, false);
});

test("steps follow the Kiosk and the controller list", () => {
  const kiosks = [{ status: "Online", lanIp: "10.0.0.2" }];
  const waiting = guideSteps(kiosks, [{ deviceCode: "RailCam-8546", edgeState: "Pending" }]);
  assert.deepEqual(done(waiting), { kiosk: true, run: true, serial: true, approve: false, link: false, register: false });
  assert.match(waiting.find(step => step.key === "approve").hint, /RailCam-8546/);
  const ready = guideSteps(kiosks, [{ deviceCode: "RailCam-8546", edgeState: "Approved" }]);
  assert.equal(done(ready).approve, true);
});

test("other controllers do not complete the rail steps", () => {
  const steps = guideSteps([{ status: "Online" }], [{ deviceCode: "ESP32-RAS-1", edgeState: "Approved" }]);
  assert.equal(done(steps).serial, false);
  assert.equal(done(steps).approve, false);
});

test("psQuote keeps hostile text inside one single-quoted string", () => {
  assert.equal(psQuote("it's"), "'it''s'");
  assert.equal(psQuote("a\r\nb"), "'a b'");
});

test("backend URL and code are validated", () => {
  assert.equal(isBackendUrl("http://103.69.96.143:5080"), true);
  assert.equal(isBackendUrl("https://api.example.com"), true);
  assert.equal(isBackendUrl("ftp://x"), false);
  assert.equal(isBackendUrl("http://x; calc"), false);
  assert.equal(isProvisionCode("Y4F4-3WMA"), true);
  assert.equal(isProvisionCode("a'; rm"), false);
});

test("liveCode returns only an unexpired code", () => {
  const now = Date.parse("2026-12-02T14:00:00Z");
  assert.equal(liveCode({ provisioningCode: "Y4F4-3WMA", provisioningExpiresAt: "2026-12-02T14:05:00Z" }, now), "Y4F4-3WMA");
  assert.equal(liveCode({ provisioningCode: "Y4F4-3WMA", provisioningExpiresAt: "2026-12-02T13:55:00Z" }, now), "");
  assert.equal(liveCode({ provisioningCode: null }, now), "");
});

test("setupScript embeds the values and skips a bad code", () => {
  const script = setupScript({ backendUrl: "http://103.69.96.143:5080/", kioskDir: "E:\\Kiosk", code: "Y4F4-3WMA" });
  assert.match(script, /\$be = 'http:\/\/103\.69\.96\.143:5080'/);
  assert.match(script, /\$code = 'Y4F4-3WMA'/);
  // 2026-12-03 13:50 (+07): lệnh lấy nhánh main thay cho feat/rail-device-flow.
  assert.match(script, /git switch main/);
  assert.match(script, /GetPortNames/);
  assert.match(setupScript({ backendUrl: "http://x", code: "bad code'" }), /\$code = ''/);
});

test("Kiosk setup reports skipped updates and existing processes without overwriting local work", () => {
  const script = setupScript({ backendUrl: "http://x", part: "kiosk" });
  assert.match(script, /git update-index --refresh/);
  assert.match(script, /\$dirty = @\(git status --porcelain --untracked-files=no\)/);
  assert.match(script, /\$dirty \| ForEach-Object/);
  assert.match(script, /git pull --ff-only/);
  assert.match(script, /if \(\$LASTEXITCODE -ne 0\)/);
  assert.match(script, /dùng Kiosk đang chạy, 2: thiết lập lại, 0: hủy/);
  assert.match(script, /Find-FreeKioskPort \$kioskPort/);
  assert.match(script, /Confirm-RunningKiosk \$kioskPort -Probe/);
  assert.match(script, /CrabSense\\Kiosks/);
  assert.match(script, /3: tự dừng Kiosk rồi thiết lập lại/);
  assert.match(script, /\$canAutoStop = \$verified -and \$process.ProcessName -eq 'CrabSenseKiosk'/);
  assert.match(script, /Stop-Process -InputObject \$process/);
  assert.match(script, /dùng khóa Kiosk hiện tại, 2: đăng ký lại bằng mã mới/);
  assert.ok(script.indexOf("dùng Kiosk đang chạy") < script.indexOf("git fetch origin"));
  assert.ok(script.indexOf("$shouldReplaceKey -and (Read-Host") < script.indexOf("-ExpectedKioskId $expectedKioskId"));
});

test("Wi-Fi fields are validated and only enter the script when valid", () => {
  assert.equal(isWifiName("Nha Cua"), true);
  assert.equal(isWifiName("a|b"), false);
  assert.equal(isWifiName(""), false);
  assert.equal(isWifiPassword("12345678"), true);
  assert.equal(isWifiPassword("short"), false);
  assert.equal(isWifiPassword(""), true);
  const withWifi = setupScript({ backendUrl: "http://x", wifiName: "Nha Cua", wifiPassword: "mat khau 123" });
  assert.match(withWifi, /\$ssid = 'Nha Cua'/);
  assert.match(withWifi, /\$wpass = 'mat khau 123'/);
  const bad = setupScript({ backendUrl: "http://x", wifiName: "a|b", wifiPassword: "12345678" });
  assert.match(bad, /\$ssid = ''/);
  assert.match(bad, /\$wpass = ''/);
  assert.match(setupScript({ backendUrl: "http://x", wifiName: "it's", wifiPassword: "pa'ss word" }), /\$ssid = 'it''s'/);
});

test("RailCam discovery snapshots status and refuses ambiguous matches before writing", () => {
  const script = setupScript({ backendUrl: "http://x", wifiName: "Nha Cua", wifiPassword: "12345678" });
  assert.doesNotMatch(script, /\$Matches\[2\] -match/);
  assert.match(script, /Code = \$Matches\[1\]; Ip = \$Matches\[2\]; Kiosk = \$Matches\[3\]/);
  assert.match(script, /\$_\.Code -eq \$expectedDevice/);
  assert.ok(script.indexOf("if ($matching.Count -ne 1)") < script.indexOf("$port.WriteLine('wifi "));
  assert.match(script, /if \(-not \$status -or \$status\.Code -ne \$selected\.Code\)/);
  assert.match(script, /\$writeWifi = \[bool\]\(\$ssid -and \$status\.SsidHex/);
  assert.doesNotMatch(script, /\$railChoice|2: thiết lập lại Wi-Fi/);
  assert.ok(script.indexOf("Bấm Reset trên RailCam") < script.indexOf("$port.WriteLine('kiosk "));
  assert.match(script, /\$status\.SsidHex -eq \$expectedSsid/);
});

test("Kiosk selection never falls back to another Kiosk and progress only counts the selected controller", () => {
  const kiosks = [{ id: "7", status: "Revoked" }, { id: "8", status: "Online" }, { id: "9", status: "Offline", lanIp: "192.168.1.9" }];
  const controllers = [
    { kioskId: "8", deviceCode: "RailCam-1111", edgeState: "Approved", linkStatus: "Online" },
    { kioskId: "9", deviceCode: "RailCam-2222", edgeState: "Approved", linkStatus: "Online" },
    { kioskId: "9", deviceCode: "RailCam-8546", edgeState: "Pending" },
  ];
  assert.equal(selectGuideKiosk(kiosks, "9").id, "9");
  assert.equal(selectGuideKiosk(kiosks, "7"), undefined);
  assert.equal(selectGuideKiosk(kiosks, ""), undefined);
  assert.deepEqual(done(guideSteps(kiosks, controllers, "rail", { kioskId: "9", deviceCode: "railcam-8546" })), {
    kiosk: true, run: false, serial: true, approve: false, link: false, register: false,
  });
});

test("generated setup and diagnostics verify the running Kiosk before touching a controller", () => {
  const args = { backendUrl: "https://api.example.com", kioskId: "kiosk-id", kioskCode: "KIOSK-009", deviceCode: "RailCam-8546" };
  const controller = setupScript({ ...args, part: "controller" });
  assert.match(controller, /\$expectedKioskId = 'kiosk-id'/);
  assert.match(controller, /\$expectedDevice = 'RailCam-8546'/);
  assert.ok(controller.indexOf("$kioskPort = Find-RunningKioskPort") < controller.indexOf("GetPortNames"));
  assert.match(setupScript({ ...args, part: "kiosk" }), /-ExpectedKioskId \$expectedKioskId/);
  assert.match(checkScript(args), /\$info\.deviceCode -ne \$code/);
});

test("the preview masks the code and the Wi-Fi password but the real script keeps them", () => {
  const args = { backendUrl: "http://x", code: "Y4F4-3WMA", wifiName: "Nha Cua", wifiPassword: "mat khau 123" };
  const shown = setupScript({ ...args, masked: true });
  assert.doesNotMatch(shown, /Y4F4-3WMA|mat khau 123/);
  assert.match(shown, new RegExp("\\$code = '" + MASK + "'"));
  const real = setupScript(args);
  assert.match(real, /Y4F4-3WMA/);
  assert.match(real, /mat khau 123/);
});

test("each controller kind gets the provisioning method of its firmware", () => {
  const args = { backendUrl: "http://103.69.96.143:5080", wifiName: "Nha Cua", wifiPassword: "12345678" };
  const rail = setupScript({ ...args, kind: "rail" });
  assert.match(rail, /GetPortNames/);
  assert.doesNotMatch(rail, /192\.168\.4\.1\/api\/provision/);
  assert.match(rail, /\(\?!192\\\.168\\\.4\\\.1\$\)/);
  const device = setupScript({ ...args, kind: "device" });
  assert.match(device, /192\.168\.4\.1\/api\/provision/);
  assert.match(device, /kioskUrl = /);
  assert.doesNotMatch(device, /edgeKey/);
  const sensor = setupScript({ ...args, kind: "sensor" });
  assert.match(sensor, /backendUrl = \$be/);
  assert.match(sensor, /EdgeGateway\.ApiKey/);
  assert.doesNotMatch(sensor, /kioskUrl/);
});

test("controller kinds list the supported and unsupported types", () => {
  assert.deepEqual(CONTROLLER_KINDS.map(item => item.key), ["rail", "device", "sensor", "water"]);
  assert.equal(CONTROLLER_KINDS.find(item => item.key === "water").auto, false);
});

test("setup progress only counts a matching type or an explicitly selected legacy profile", () => {
  const kiosks = [{ id: "kiosk-13", status: "Online", lanIp: "10.0.0.2" }];
  const controllers = [
    { deviceCode: "CrabSense-C115", deviceType: "esp32-ras", kioskId: "kiosk-13", edgeState: "Pending" },
    { deviceCode: "CrabSense-old", deviceType: "esp32", kioskId: "kiosk-13", edgeState: "Pending" },
  ];
  assert.equal(done(guideSteps(kiosks, controllers, "device")).serial, true);
  assert.equal(done(guideSteps(kiosks, controllers, "rail")).serial, false);
  assert.equal(done(guideSteps(kiosks, controllers, "sensor")).serial, false);
  assert.equal(done(guideSteps(kiosks, controllers, "sensor", { kioskId: "kiosk-13", deviceCode: "CrabSense-old" })).serial, true);
});

test("the script finds the Kiosk folder or clones it instead of assuming a path", () => {
  const empty = setupScript({ backendUrl: "http://x" });
  assert.match(empty, /\$dir = ''/);
  assert.match(empty, /git clone \$repo \$target/);
  assert.match(empty, /Need 'git' 'git' 'Git\.Git'/);
  assert.match(empty, /Need 'dotnet' '\.NET SDK 8' 'Microsoft\.DotNet\.SDK\.8'/);
  assert.match(empty, /Tải và cài ngay bằng winget/);
  assert.doesNotMatch(empty, /E:\\RAS_IOT_BE/);
  assert.match(setupScript({ backendUrl: "http://x", kioskDir: "D:\\Kho Kiosk" }), /\$dir = 'D:\\Kho Kiosk'/);
});

// 2026-12-02 21:55 (+07): lệnh tách hai phần Kiosk và controller, bọc trong & { } để dán được trong PowerShell.
test("the script splits into a Kiosk part and a controller part wrapped in one block", () => {
  const args = { backendUrl: "http://x", code: "Y4F4-3WMA", wifiName: "Nha Cua", wifiPassword: "12345678" };
  const kiosk = setupScript({ ...args, part: "kiosk" });
  const controller = setupScript({ ...args, part: "controller" });
  const all = setupScript(args);
  assert.match(kiosk, /clone/);
  assert.match(kiosk, /dotnet run/);
  assert.doesNotMatch(kiosk, /SerialPort|\$ssid/);
  assert.match(controller, /SerialPort/);
  assert.match(controller, /\$ssid = 'Nha Cua'/);
  assert.doesNotMatch(controller, /git clone|dotnet run|\$code/);
  assert.match(controller, /\$kioskPort = Find-RunningKioskPort \$kioskPort/);
  assert.match(all, /clone/);
  assert.match(all, /SerialPort/);
  for (const script of [kiosk, controller, all]) {
    assert.match(script, /^# .*\n& \{\n/);
    assert.ok(script.endsWith("\n}"));
    assert.doesNotMatch(script, /^\s*(else|elseif)\b/m);
  }
});

// 2026-12-02 22:20 (+07): lệnh nạp firmware theo từng loại mạch.
import { firmwareScript } from "../src/pages/system/controllerGuide.js";
test("Step 3 uses one command to update, flash, and connect RailCam", () => {
  const script = railOnboardingScript({
    kioskId: "kiosk-011", kioskCode: "KIOSK-011", deviceCode: "RailCam-8546",
    boardMac: "80:F1:B2:D6:85:46", port: 8090, flashFirmware: true,
  });
  assert.match(script, /^# Bước 3: lấy code mới, nạp RailCam rồi nối với Kiosk\n& \{/);
  assert.ok(script.indexOf("git fetch origin $branch") < script.indexOf("Invoke-RailIdf build"));
  assert.ok(script.indexOf("Invoke-RailIdf build") < script.indexOf("Invoke-RailIdf -p $com flash"));
  assert.ok(script.indexOf("Invoke-RailIdf -p $com flash") < script.indexOf("$kioskPort = Find-RunningKioskPort"));
  assert.match(script, /while \(\$true\) \{\n\s*\$ports = @\(\[IO\.Ports\.SerialPort\]::GetPortNames\(\)\)/);
  assert.match(script, /if \(\$choices\) \{ break \}/);
  assert.match(script, /while \(-not \$kioskPort\) \{ Start-Sleep -Seconds 5/);
  assert.doesNotMatch(script, /Rejected','Revoked','Maintenance'\) \{[^\n]*return/);
  assert.match(script, /\} while \(\$true\)/);
  assert.doesNotMatch(script, /Không tìm thấy RailCam phù hợp qua USB.*return|tối đa 120 giây/);
  assert.match(script, /Nạp firmware thất bại[\s\S]*?return/);
  const preview = railOnboardingScript({
    kioskId: "kiosk-011", kioskCode: "KIOSK-011", deviceCode: "RailCam-8546",
    port: 8090, flashFirmware: true, masked: true,
    binding: { url: "https://example.test/bind", automatic: false },
  });
  assert.match(preview, /Bản xem trước không thể chạy/);
  assert.doesNotMatch(preview, /Invoke-RailIdf|git clone|flash/);
});

test("firmware script builds and flashes per controller kind", () => {
  const rail = firmwareScript({ kind: "rail" });
  assert.match(rail, /hardware-rail-camera-controller/);
  assert.match(rail, /foreach \(\$candidateRootName in 'Espressif', 'esp', 'esp-idf'\)/);
  assert.doesNotMatch(rail, /foreach \(\$name in/);
  assert.ok(rail.indexOf("$roots = @(") < rail.indexOf("Máy chưa có ESP-IDF 6.3"));
  assert.match(rail, /\$home2 = Join-Path \$HOME/);
  assert.match(rail, /foreach \(\$candidate in @\(\$dir, \$firmwareLaunchDir, \$home2\)\)/);
  assert.match(rail, /if \(Test-FirmwareRepo \$candidate\) \{ \$at = \$candidate; break \}/);
  assert.match(rail, /if \(-not \(Test-FirmwareRepo \$dir\)\)/);
  assert.doesNotMatch(rail, /\$LASTEXITCODE -ne 0 -or \$actualRepo -ne \$expectedRepo/);
  assert.match(rail, /\$name = 'hardware-rail-camera-controller'/);
  assert.ok(rail.indexOf("$name = 'hardware-rail-camera-controller'") > rail.indexOf("ESP-IDF đã sẵn sàng"));
  assert.doesNotMatch(rail, /E:\\\\/);
  assert.match(rail, /Need 'git' 'git' 'Git.Git' \$installApproved/);
  assert.match(rail, /# CrabSense: lấy code mới và nạp firmware/);
  assert.match(rail, /\$branch = 'main'/);
  assert.ok(rail.indexOf("git pull --ff-only origin $branch") < rail.indexOf("Invoke-RailIdf build"));
  assert.match(rail, /Không lấy được code mới từ Git\. Chưa nạp firmware/);
  assert.match(rail, /git -C \$candidate remote get-url origin/);
  assert.match(rail, /không phải kho firmware cần nạp/);
  assert.match(rail, /Firmware có thay đổi chưa lưu/);
  assert.doesNotMatch(rail, /Remove-Item -Recurse/);
  assert.match(rail, /Invoke-RailIdf build/);
  assert.match(rail, /Invoke-RailIdf -p \$com flash/);
  assert.doesNotMatch(rail, /pio run/);
  const device = firmwareScript({ kind: "device", firmwareDir: "D:\\FW" });
  assert.match(device, /\$dir = 'D:\\FW'/);
  assert.match(device, /pio run -t upload --upload-port \$com/);
  assert.match(firmwareScript({ kind: "sensor" }), /hardware-realtime-sensors/);
  assert.equal(firmwareScript({ kind: "water" }), "");
  for (const script of [rail, device]) {
    assert.match(script, /^# .*\n& \{\n/);
    assert.ok(script.endsWith("\n}"));
    assert.doesNotMatch(script, /^\s*(else|elseif)\b/m);
  }
});

// 2026-12-02 22:25 (+07): thiếu công cụ thì hỏi rồi cài bằng winget; ESP-IDF cài qua eim, PlatformIO qua pip.
test("scripts offer to install missing tools instead of stopping", () => {
  const rail = firmwareScript({ kind: "rail" });
  assert.match(rail, /Espressif\.EIM-CLI/);
  assert.match(rail, /eim install -i [0-9a-f]{40} .*--target esp32p4/);
  assert.match(rail, /Microsoft\..*PowerShell_profile\.ps1/);
  assert.match(rail, /eim run .* \$idfName/);
  const device = firmwareScript({ kind: "device" });
  assert.match(device, /pip install platformio/);
  assert.match(device, /Python\.Python\.3\.12/);
  assert.match(device, /platformio run -t upload/);
  assert.doesNotMatch(setupScript({ backendUrl: "http://x", part: "controller" }), /winget/);
});

// 2026-12-03 14:45 (+07): bước "link" và lệnh kiểm tra kết nối.
test("approved controller is only linked once it is Online", () => {
  const kiosks = [{ status: "Online", lanIp: "10.0.0.2" }];
  const offline = guideSteps(kiosks, [{ deviceCode: "RailCam-8546", edgeState: "Approved", linkStatus: "Offline" }]);
  assert.equal(done(offline).link, false);
  assert.match(offline.find(step => step.key === "link").hint, /Bước 4/);
  const online = guideSteps(kiosks, [{ deviceCode: "RailCam-8546", edgeState: "Approved", linkStatus: "Online" }]);
  assert.equal(done(online).link, true);
  assert.equal(online.find(step => step.key === "link").hint, "");
});

test("check script is read-only and carries the controller and board address", () => {
  const script = checkScript({ kind: "rail", deviceCode: "RailCam-8546", boardIp: "192.168.10.10" });
  assert.match(script, /\$code = 'RailCam-8546'/);
  assert.match(script, /\$boardIp = '192\.168\.10\.10'/);
  assert.match(script, /\/api\/telemetry\/snapshots/);
  assert.match(script, /Public/);
  assert.doesNotMatch(script, /Invoke-RestMethod -Method Post|New-NetFirewallRule -DisplayName CrabSenseKiosk -Direction Inbound -Protocol TCP -LocalPort \d+ -Action Allow -RemoteAddress LocalSubnet'?\s*$/m);
  assert.equal(script.split("\n").filter(line => /^\s*New-NetFirewallRule/.test(line)).length, 0);
});

test("check script rejects an unsafe board address and code", () => {
  const script = checkScript({ kind: "rail", deviceCode: "x'; Remove-Item *", boardIp: "1.2.3.4'; calc" });
  assert.match(script, /\$code = ''/);
  assert.match(script, /\$boardIp = ''/);
  assert.equal(isIpv4("192.168.10.10"), true);
  assert.equal(isIpv4("192.168.10.300"), false);
});

// 2026-12-03 15:20 (+07): Bước 2 mở cổng tường lửa.
test("open-port script is idempotent, needs admin and only opens the local subnet", () => {
  const text = openPortScript();
  assert.match(text, /# CrabSense bước 2: mở cổng 8090/);
  assert.match(text, /Run as administrator/);
  assert.match(text, /IsInRole/);
  assert.match(text, /Get-NetFirewallRule -DisplayName \$rule/);
  assert.match(text, /New-NetFirewallRule -DisplayName \$rule -Direction Inbound -Protocol TCP -LocalPort \$port -Action Allow/);
  assert.match(text, /-RemoteAddress LocalSubnet/);
  assert.match(text, /Remove-NetFirewallRule/);
  assert.match(text, /\$rule = 'CrabSense Kiosk 8090'/);
  assert.match(openPortScript({ kioskId: "kiosk-012" }), /\$port = Find-RunningKioskPort \$port[\s\S]*New-NetFirewallRule/);
});

test("steps are numbered 1 kiosk, 2 open port, 3 controller, 4 check", () => {
  assert.match(setupScript({ backendUrl: "http://x", part: "kiosk" }), /bước 1/);
  assert.match(setupScript({ backendUrl: "http://x", part: "controller" }), /bước 3/);
  assert.match(checkScript({ kind: "rail" }), /bước 4/);
  assert.match(setupScript({ backendUrl: "http://x", part: "kiosk" }), /Bước 2–4/);
});
