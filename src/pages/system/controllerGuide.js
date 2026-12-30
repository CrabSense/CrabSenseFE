// 2026-12-03 15:20 (+07): thêm Bước 2 mở cổng Kiosk trong tường lửa (lệnh openPortScript), đánh lại số bước 3 và 4.
// 2026-12-03 14:45 (+07): thêm bước "controller đang gửi tín hiệu" và lệnh kiểm tra kết nối (Bước 3) tự chỉ ra chỗ nghẽn: Kiosk, mạng Public/tường lửa, địa chỉ Kiosk trong mạch, bản tin tới Kiosk.
// 2026-12-03 13:50 (+07): lệnh nối Kiosk và nạp firmware khung ray lấy nhánh main (nhánh feat/rail-device-flow đã gộp vào main, nội dung giống hệt).
// 2026-12-02 21:40 (+07): các bước nối controller khung ray và cách tự nhận biết bước nào đã xong.
import { RAIL_HOTSPOT_NETWORK, RAIL_HOTSPOT_SERIAL } from "./railHotspotScript.js";

export const KIOSK_PORT = 8090;
export const isKioskPort = value => /^[0-9]{1,5}$/.test(String(value)) && Number(value) >= 1 && Number(value) <= 65535;

export const isRailController = code => /^railcam-/i.test(code || "");
export const isDeviceCode = code => /^[A-Za-z0-9_.:-]{1,100}$/.test(code) && code !== "." && code !== "..";

export function selectGuideKiosk(kiosks, selectedId) {
  const available = kiosks.filter(kiosk => kiosk.status !== "Revoked");
  return selectedId
    ? available.find(kiosk => kiosk.id === selectedId)
    : available.length === 1 ? available[0] : undefined;
}

// 2026-12-02 22:55 (+07): chọn loại controller; mỗi loại có cách nối Wi-Fi riêng theo firmware.
export const CONTROLLER_KINDS = [
  { key: "rail", label: "Khung ray camera (RailCam)", deviceType: "esp32-rail", auto: true },
  { key: "device", label: "Controller thiết bị (relay, bơm)", deviceType: "esp32-ras", auto: true },
  { key: "sensor", label: "Cảm biến thời gian thực", deviceType: "esp32-realtime-sensor", auto: true },
  { key: "water", label: "Phân tích chất lượng nước", deviceType: "esp32-waterbench", auto: false },
];
export const isPreparedControllerCode = code => /^CTRL-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(code || "");
function controllerKind(code, deviceType) {
  const type = deviceType?.trim().toLowerCase();
  const known = CONTROLLER_KINDS.find(item => item.deviceType === type);
  if (known) return known.key;
  if (isRailController(code)) return "rail";
  if (/^waterbench-(master|slave)-/i.test(code || "")) return "water";
  return "";
}
export const isControllerOfKind = (kind, code, deviceType) =>
  Boolean(code) && isDeviceCode(code) && !isPreparedControllerCode(code) && controllerKind(code, deviceType) === kind;
const isUnclassifiedController = ({ deviceCode, deviceType }) =>
  Boolean(deviceCode) && isDeviceCode(deviceCode) && !isPreparedControllerCode(deviceCode)
    && !controllerKind(deviceCode, deviceType) && !/cam/i.test(deviceType || "");
export function needsRailBoard(controller) {
  return (controller.deviceType === "esp32-rail" || isRailController(controller.deviceCode)) && !controller.mac
    && (isPreparedControllerCode(controller.deviceCode) || ["Rejected", "Revoked", "Unprovisioned"].includes(controller.edgeState));
}

export function selectKioskControllers(controllers, kioskId, kind) {
  const assigned = kioskId ? controllers.filter(controller => controller.kioskId === kioskId) : [];
  const needsBoard = controller => needsRailBoard(controller)
    || (isPreparedControllerCode(controller.deviceCode) && !controller.mac);
  return {
    registered: assigned.filter(controller => !needsBoard(controller) && isDeviceCode(controller.deviceCode)
      && isControllerOfKind(kind, controller.deviceCode, controller.deviceType)),
    unclassified: kind === "rail" ? [] : assigned.filter(isUnclassifiedController),
    prepared: assigned.filter(controller => needsBoard(controller) && (
      controllerKind(controller.deviceCode, controller.deviceType) === kind
      || (!controller.deviceType && kind === "rail" && isPreparedControllerCode(controller.deviceCode))
    )),
  };
}

/** Địa chỉ Kiosk để gõ vào controller; chưa biết IP thì để chỗ trống cho người dùng điền. */
export function kioskCommand(ip) {
  const host = String(ip || "").trim();
  return "kiosk http://" + (host || "<IP máy chạy Kiosk>") + ":" + KIOSK_PORT;
}

const online = state => state === "Approved" || state === "Online";

/**
 * Tính trạng thái từng bước.
 * kiosks: danh sách Kiosk của khu; controllers: Controller tự đăng ký của khu.
 * done: đã xong; hint: dòng nhắc khi chưa xong (rỗng nếu không cần).
 */
export function guideSteps(kiosks = [], controllers = [], kind = "rail", scope) {
  const live = kiosks.filter(kiosk => kiosk.status !== "Revoked" && (!scope || kiosk.id === scope.kioskId));
  const rails = controllers.filter(item => {
    const matchesScope = !scope || (scope.kioskId && scope.deviceCode && item.kioskId === scope.kioskId
      && item.deviceCode?.toLowerCase() === scope.deviceCode.toLowerCase());
    return matchesScope && (isControllerOfKind(kind, item.deviceCode, item.deviceType)
      || (kind !== "rail" && scope && isUnclassifiedController(item)));
  });
  const approved = rails.filter(item => online(item.edgeState));
  const pending = rails.filter(item => item.edgeState === "Pending" || item.edgeState === "Rejected");
  return [
    {
      key: "kiosk", done: live.length > 0,
      hint: live.length ? "" : "Chọn Kiosk còn sử dụng cho thao tác kết nối.",
    },
    {
      key: "run", done: live.some(kiosk => kiosk.status === "Online"),
      hint: "Kiosk đang chọn chưa trực tuyến. Chạy lệnh Kiosk ở Bước 1.",
    },
    {
      key: "serial", done: rails.length > 0,
      hint: scope && !scope.deviceCode ? "Nhập mã controller để theo dõi tiến độ của đúng mạch." :
        "Chưa thấy controller này đăng ký qua Kiosk đang chọn. Kiểm tra mạch và chạy Bước 3.",
    },
    {
      key: "approve", done: approved.length > 0,
      hint: pending.length ? "Bấm Duyệt ở dòng " + pending[0].deviceCode + " trong thẻ Controller tự đăng ký."
        : rails.some(item => item.edgeState === "Revoked") ? "Controller đã bị thu hồi. Kiểm tra liên kết Kiosk trước khi đăng ký lại." : "",
    },
    {
      // 2026-12-03 14:45 (+07): duyệt xong chưa đủ; phải thấy controller gửi tín hiệu (heartbeat do BE tính) mới là nối xong.
      key: "link", done: rails.some(item => item.linkStatus === "Online"),
      hint: approved.length && !rails.some(item => item.linkStatus === "Online")
        ? "Controller đã duyệt nhưng chưa gửi tín hiệu lên. Chạy lệnh kiểm tra ở Bước 4 để biết bị chặn ở đâu."
        : "",
    },
    { key: "register", done: false, hint: "" },
  ];
}

// 2026-12-02 22:10 (+07): script PowerShell dán một lần: lấy code, đăng ký và chạy Kiosk, quét cổng COM để nối mạch, rồi kiểm tra.
// 2026-12-02 23:10 (+07): thư mục Kiosk mỗi máy một khác nên mặc định để trống: lệnh tự tìm, không thấy thì tự tải từ GitHub.
export const DEFAULT_KIOSK_DIR = "";
export const KIOSK_REPO = "https://github.com/CrabSense/crabsensekiosk.git";

/** Chuỗi trong dấu nháy đơn của PowerShell: nháy đơn nhân đôi, bỏ xuống dòng. */
export const psQuote = value => "'" + String(value ?? "").replace(/[\r\n]+/g, " ").replace(/'/g, "''") + "'";

export const isBackendUrl = value => /^https?:\/\/[^\s'"`$;|&<>]+$/i.test(String(value || "").trim());

export const isProvisionCode = value => /^[A-Z0-9-]{4,20}$/i.test(String(value || "").trim());

/** Mã đăng ký còn hạn của Kiosk, chuỗi rỗng nếu không có hoặc đã hết hạn. */
export function liveCode(kiosk, now = Date.now()) {
  if (!kiosk || !isProvisionCode(kiosk.provisioningCode)) return "";
  const expires = Date.parse(kiosk.provisioningExpiresAt || "");
  return Number.isFinite(expires) && expires > now ? String(kiosk.provisioningCode).trim() : "";
}

// 2026-12-02 22:30 (+07): có thể kèm tên và mật khẩu Wi-Fi để script gõ lệnh wifi vào mạch.
export const isWifiName = value => { const text = String(value ?? ""); return text.length > 0 && !/[|\r\n]/.test(text) && new TextEncoder().encode(text).length <= 32; };
export const isWifiPassword = value => { const text = String(value ?? ""); return !/[\r\n]/.test(text) && text.length <= 63 && (text.length === 0 || text.length >= 8); };

// 2026-12-02 22:40 (+07): bản xem trên web che mã đăng ký và mật khẩu Wi-Fi; chỉ bản sao chép vào clipboard mới đủ giá trị.
export const MASK = "••••••••";

const RAIL_STATUS_HELPERS = [
  "$pattern = '(?m)^(RailCam-[0-9A-Fa-f]{4}(?:-[0-9]+)?|CTRL-[0-9A-Fa-f-]{36}) ip (.+?) kiosk (\\S+)'",
  "$isIp = '^(?!192\\.168\\.4\\.1$)\\d+\\.\\d+\\.\\d+\\.\\d+$'",
  "function Read-RailStatus($port) {",
  "  $port.DiscardInBuffer()",
  "  $port.WriteLine('status'); Start-Sleep -Milliseconds 1200",
  "  $reply = $port.ReadExisting()",
  "  if ($reply -match $pattern) {",
  "    $result = @{ Code = $Matches[1]; Ip = $Matches[2]; Kiosk = $Matches[3]; SsidHex = '' }",
  "    if ($reply -match '(?m)^ssid_hex ([0-9a-f]+|-)\\r?$') { $result.SsidHex = $Matches[1] }",
    "    return $result",
  "  }",
  "}",
  "function Open-RailPort($name) {",
  "  $port = New-Object IO.Ports.SerialPort $name, 115200, 'None', 8, 'One'",
  "  $port.ReadTimeout = 500; $port.WriteTimeout = 1500",
  "  $port.DtrEnable = $false; $port.RtsEnable = $false; $port.Encoding = [Text.Encoding]::UTF8",
  "  $port.NewLine = [string][char]13 + [char]10",
  "  try { $port.Open(); Start-Sleep -Milliseconds 300; return $port } catch { $port.Dispose(); throw }",
  "}",
  "function Get-RailStatusOnCom($name, $attempts = 3) {",
  "  $port = Open-RailPort $name",
  "  try {",
  "    for ($attempt = 0; $attempt -lt $attempts; $attempt++) {",
  "      $status = Read-RailStatus $port",
  "      if ($status) { return $status }",
  "    }",
  "  } finally { $port.Dispose() }",
  "}",
];

const RAIL_SERIAL = [
  "$ports = @(Get-CimInstance Win32_PnPEntity -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '\\((COM\\d+)\\)' -and $_.Name -notmatch 'Bluetooth' } | ForEach-Object { [void]($_.Name -match '\\((COM\\d+)\\)'); $Matches[1] } | Sort-Object -Unique)",
  "if ($provisioningCom) { $ports = @($provisioningCom) } elseif (-not $ports) { $ports = @([IO.Ports.SerialPort]::GetPortNames()) }",
  "if ($provisioningCom) { $ports = @($provisioningCom) }",
  "$candidates = @(foreach ($name in $ports) {",
  "  try {",
  "    $status = Get-RailStatusOnCom $name",
  "    if ($status) { [PSCustomObject]@{ Name = $name; Code = $status.Code } }",
  "  } catch { Say 'CHU Y' ('Không đọc được ' + $name + '. Kiểm tra cáp hoặc đóng monitor serial.') }",
  "})",
  "$matching = @($candidates | Where-Object { -not $expectedDevice -or $_.Code -eq $expectedDevice })",
  "if ($matching.Count -ne 1) {",
  "  $seen = ($candidates | ForEach-Object { $_.Code + ' (' + $_.Name + ')' }) -join ', '",
  "  if ($matching.Count -gt 1) { Say 'LOI' ('Có nhiều mạch phù hợp: ' + $seen + '. Chọn đúng mã hoặc chỉ cắm một mạch rồi sao chép lại lệnh.') } else { Say 'LOI' ('Không thấy mạch cần nối. Các mạch đọc được: ' + $(if ($seen) { $seen } else { 'không có' })) }",
  "  return",
  "}",
  "$selected = $matching[0]",
  "$port = $null",
  "try {",
  "  $port = Open-RailPort $selected.Name",
  "  $status = Read-RailStatus $port",
  "  if (-not $status -or $status.Code -ne $selected.Code) { Say 'LOI' 'Mạch trên cổng COM đã thay đổi. Dừng cấu hình.'; return }",
  "  $want = 'http://' + $ip + ':' + $kioskPort",
  "  $writeWifi = [bool]$ssid",
  "  if (-not $provisioningCom -and $status.Ip -match $isIp) {",
  "    Say 'OK' ('Mạch ' + $selected.Code + ' đã có Wi-Fi. Địa chỉ Kiosk hiện tại: ' + $status.Kiosk + '. Địa chỉ cần dùng: ' + $want)",
  "    $writeWifi = [bool]($ssid -and $status.SsidHex -and $status.SsidHex -ne [BitConverter]::ToString([Text.Encoding]::UTF8.GetBytes($ssid)).Replace('-', ''))",
  "    if ($writeWifi) { Say 'OK' 'Mạch đang dùng Wi-Fi khác mạng đã chọn. Tự cấu hình lại Wi-Fi.' }",
  "  }",
  "  if ($writeWifi) {",
  "    if (-not $status.SsidHex) { Say 'LOI' 'Firmware chưa hỗ trợ xác nhận tên Wi-Fi. Cập nhật firmware RailCam rồi thử lại.'; return }",
  "    $expectedSsid = [BitConverter]::ToString([Text.Encoding]::UTF8.GetBytes($ssid)).Replace('-', '')",
  "    $port.WriteLine('wifi ' + $ssid + '|' + $wpass)",
  "    Start-Sleep -Milliseconds 800",
  "    if ($port.ReadExisting() -notmatch 'da luu wifi') { Say 'LOI' 'Mạch chưa báo đã lưu Wi-Fi.'; return }",
  "    $port.Dispose(); $port = $null",
  "    $resetChoice = (Read-Host 'Bấm Reset trên RailCam. 1: kiểm tra mạng mới, 0: hủy').Trim()",
  "    if ($resetChoice -ne '1') { return }",
  "    for ($attempt = 0; $attempt -lt 14; $attempt++) {",
  "      Start-Sleep -Seconds 4; $status = $null",
  "      try { if (-not $port) { $port = Open-RailPort $selected.Name }; $status = Read-RailStatus $port }",
  "      catch { if ($port) { $port.Dispose(); $port = $null }; continue }",
  "      if ($status -and $status.Code -ne $selected.Code) { Say 'LOI' 'Cổng COM đang thuộc mạch khác.'; return }",
  "      if ($status -and $status.SsidHex -eq $expectedSsid -and $status.Ip -match $isIp) { break }",
  "    }",
  "    if (-not $status -or $status.SsidHex -ne $expectedSsid) { Say 'LOI' 'Mạch chưa vào đúng mạng Wi-Fi vừa nhập. Kiểm tra mật khẩu và thử lại.'; return }",
  "  }",
  "  if (-not $status -or $status.Code -ne $selected.Code -or $status.Ip -notmatch $isIp) { Say 'LOI' 'Mạch chưa vào Wi-Fi 2,4 GHz. Kiểm tra mạng và chạy lại.'; return }",
  "  if ($status.Kiosk -ne $want) { $port.WriteLine('kiosk ' + $want); Start-Sleep -Milliseconds 800; $status = Read-RailStatus $port }",
  "  if (-not $status -or $status.Code -ne $selected.Code -or $status.Kiosk -ne $want) { Say 'LOI' 'Mạch chưa xác nhận địa chỉ Kiosk mới.'; return }",
  "  Say 'OK' ('Mạch ' + $status.Code + ' đã xác nhận địa chỉ ' + $want + '. Chưa xác nhận đăng ký trên máy chủ.')",
  "} catch { Say 'LOI' 'Không đọc hoặc ghi được cấu hình qua cổng COM.'; return }",
  "finally { if ($port) { $port.Dispose() } }",
];

// Hai loại này không có cổng COM: mạch phát mạng riêng, máy tính nối vào rồi gửi cấu hình qua HTTP.
const AP_WAIT = [
    "# 6. Nối Wi-Fi máy tính vào mạng của mạch rồi gửi cấu hình",
    "if (-not $ssid) { Say 'LOI' 'Nhập tên và mật khẩu Wi-Fi 2,4 GHz trên web: mạch cần chúng để vào mạng.'; return }",
    "Write-Host ''",
    "Write-Host 'Bật mạch. Mạch chưa có Wi-Fi sẽ phát một mạng riêng, tên trùng mã thiết bị (ví dụ CrabSense-C115).'",
    "Write-Host 'Nối Wi-Fi của máy tính vào mạng đó, đợi nối xong rồi bấm Enter ở đây.'",
];

const AP_SEND = [
    "while ($true) {",
    "  $apChoice = (Read-Host 'Enter: kiểm tra mạng riêng của mạch, 0: hủy').Trim()",
    "  if ($apChoice -eq '0') { return }",
    "  try { $board = Invoke-RestMethod -Uri 'http://192.168.4.1/api/info' -MaximumRedirection 0 -TimeoutSec 5 -ErrorAction Stop }",
    "  catch { Say 'CHU Y' 'Chưa thấy mạng cài đặt. Nếu mạch đã có Wi-Fi, đưa mạch về chế độ cài đặt theo tài liệu firmware rồi thử lại.'; continue }",
    "  if (-not $board.deviceCode -or $board.controllerType -ne $expectedType) { Say 'CHU Y' 'Mạng đang nối không thuộc loại mạch đã chọn.'; continue }",
    "  if ($expectedDevice -and $board.deviceCode -ne $expectedDevice) { Say 'CHU Y' ('Đang nối với ' + $board.deviceCode + ', cần nối với ' + $expectedDevice + '.'); continue }",
    "  break",
    "}",
    "try { $r = Invoke-RestMethod -Uri 'http://192.168.4.1/api/provision' -Method Post -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) -MaximumRedirection 0 -TimeoutSec 15; Say 'OK' ('Đã gửi cấu hình cho ' + $board.deviceCode + '. Mạch đang khởi động lại.') }",
    "catch { Say 'LOI' 'Không gọi được mạch ở 192.168.4.1. Máy tính phải đang nối vào mạng riêng của mạch, và mạch chưa được cấu hình Wi-Fi.'; return }",
    "Write-Host 'Nối lại Wi-Fi thường của máy tính. Mạch tự vào mạng sau ít giây.'",
];

const DEVICE_SERIAL = [
    ...AP_WAIT,
    "$expectedType = 'ras_controller'",
    "$body = @{ ssid = $ssid; password = $wpass; kioskUrl = ('http://' + $ip + ':' + $kioskPort) } | ConvertTo-Json",
    ...AP_SEND,
];

// Cảm biến gửi thẳng lên máy chủ và cần khóa trại; script đọc khóa từ cấu hình Kiosk trên chính máy này, web không giữ khóa.
const SENSOR_SERIAL = [
    ...AP_WAIT,
    "$expectedType = 'realtime_sensor'",
    "$edgeKey = ''",
    "$keyFile = Join-Path $dir 'appsettings.Production.json'",
    "if (Test-Path $keyFile) { try { $edgeKey = (Get-Content -Raw $keyFile | ConvertFrom-Json).EdgeGateway.ApiKey } catch { } }",
    "if (-not $edgeKey) { Say 'CHU Y' 'Không đọc được khóa trại trong appsettings.Production.json: cảm biến sẽ chưa gửi được dữ liệu cho tới khi có khóa.' }",
    "if ($be -like 'https://*') { Say 'CHU Y' 'Cảm biến gửi thẳng lên máy chủ. Nếu mạch không gọi được HTTPS, đổi địa chỉ máy chủ thành http://...:5080 ở Tùy chỉnh nâng cao.' }",
    "$body = @{ ssid = $ssid; password = $wpass; backendUrl = $be; edgeKey = $edgeKey } | ConvertTo-Json",
    ...AP_SEND,
];

// 2026-12-02 22:25 (+07): thiếu công cụ (git, .NET, PlatformIO, ESP-IDF) thì hỏi có tải không; đồng ý thì cài bằng winget.
const NEED_HELPER = [
  "function Need($cmd, $label, $wingetId, $installApproved = $false) {",
  "  if (Get-Command $cmd -ErrorAction SilentlyContinue) { return $true }",
  "  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { Say 'LOI' ('Máy chưa có ' + $label + ' và không có winget để tự cài. Cài ' + $label + ' thủ công rồi chạy lại.'); return $false }",
  "  if (-not $installApproved) {",
  "    $a = Read-Host ('Máy chưa có ' + $label + '. Tải và cài ngay bằng winget? (Y/N)')",
  "    if ($a -notmatch '^[Yy]') { return $false }",
  "  }",
  "  Say 'OK' ('Đang tải và cài ' + $label + '. Có thể hiện hộp thoại xin quyền ở thanh taskbar: bấm Yes. Chờ vài phút, đừng đóng cửa sổ...')",
  "  winget install -e --id $wingetId --accept-package-agreements --accept-source-agreements --disable-interactivity",
  "  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')",
  "  return [bool](Get-Command $cmd -ErrorAction SilentlyContinue)",
  "}",
];

const ESP_IDF_SETUP = [
  "$idfInstall = Join-Path $HOME 'CrabSense\\Tools\\ESP-IDF'",
  "$idfActivationDir = Join-Path $idfInstall 'activation'",
  "$idfName = 'crabsense-v6.3'",
  "$activation = Join-Path $idfActivationDir ('Microsoft.' + $idfName + '.PowerShell_profile.ps1')",
  "$managedIdf = (Test-Path -LiteralPath $activation -PathType Leaf) -and (Get-Command eim -ErrorAction SilentlyContinue)",
  "if (-not $managedIdf -and -not (Get-Command idf.py -ErrorAction SilentlyContinue)) {",
  "  $drives = @(Get-PSDrive -PSProvider FileSystem -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Root)",
  "  $roots = @(foreach ($drive in $drives) { foreach ($candidateRootName in 'Espressif', 'esp', 'esp-idf') { Join-Path $drive $candidateRootName } }) + @((Join-Path $HOME '.espressif'), (Join-Path $HOME 'esp'), $env:IDF_PATH, $env:IDF_TOOLS_PATH)",
  "  $exports = $roots | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Container) } | Select-Object -Unique | ForEach-Object {",
  "    Get-ChildItem -LiteralPath $_ -Recurse -Depth 4 -Filter export.ps1 -File -ErrorAction SilentlyContinue",
  "  }",
  "  foreach ($export in ($exports | Sort-Object LastWriteTime -Descending)) {",
  "    $versionFile = Join-Path $export.DirectoryName 'tools\\cmake\\version.cmake'",
  "    if (-not (Test-Path -LiteralPath $versionFile -PathType Leaf)) { continue }",
  "    $versionText = Get-Content -LiteralPath $versionFile -Raw",
  "    if ($versionText -notmatch 'IDF_VERSION_MAJOR\\s+6\\)' -or $versionText -notmatch 'IDF_VERSION_MINOR\\s+3\\)') { continue }",
  "    Say 'OK' ('Nạp ESP-IDF từ ' + $export.FullName)",
  "    try { . $export.FullName } catch { Say 'CHU Y' $_.Exception.Message }",
  "    if (Get-Command idf.py -ErrorAction SilentlyContinue) { break }",
  "  }",
  "}",
  "if (-not $managedIdf -and -not (Get-Command idf.py -ErrorAction SilentlyContinue)) {",
  "  if (-not $installApproved) { $installApproved = (Read-Host 'Máy chưa có ESP-IDF 6.3. Tự cài ESP-IDF và công cụ còn thiếu? (Y/N)') -match '^[Yy]'; if (-not $installApproved) { return } }",
  "  if (-not (Need 'eim' 'công cụ cài ESP-IDF' 'Espressif.EIM-CLI' $installApproved)) { return }",
  "  Say 'OK' 'Đang tải và cài ESP-IDF 6.3 cho ESP32-P4. Lần đầu có thể tải vài GB.'",
  "  New-Item -ItemType Directory -Path $idfActivationDir -Force | Out-Null",
  // ESP-IDF 6.3 source revision verified with the RailCam toolchain.
  "  eim install -i ad20ded62a2d67a26e501fdc1905f43ba7ad6c81 --version-name $idfName --target esp32p4 --install-all-prerequisites true --path $idfInstall --activation-script-path-override $idfActivationDir",
  "  if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $activation -PathType Leaf)) { Say 'LOI' 'Cài ESP-IDF chưa thành công. Xem chi tiết của trình cài phía trên rồi chạy lại lệnh.'; return }",
  "  $managedIdf = $true",
  "}",
  "function Invoke-RailIdf {",
  "  if ($managedIdf) { eim run ('idf.py ' + ($args -join ' ')) $idfName } else { idf.py @args }",
  "}",
  "if ($managedIdf) {",
  "  Invoke-RailIdf --version",
  "  if ($LASTEXITCODE -ne 0) { Say 'LOI' 'ESP-IDF đã được cài nhưng EIM chưa chạy được công cụ. Xem lỗi phía trên.'; return }",
  "}",
  "Say 'OK' 'ESP-IDF đã sẵn sàng. Tiếp tục lấy firmware.'",
];

const KIOSK_SESSION_HELPER = [
  "function Test-ExpectedKiosk($session) {",
  "  if ($expectedKioskId) { return ($session.kioskId -eq $expectedKioskId) }",
  "  return ($expectedKioskCode -and $session.kioskCode -eq $expectedKioskCode)",
  "}",
  "function Confirm-RunningKiosk($port, [switch]$Probe) {",
  "  try { $session = Invoke-RestMethod ('http://127.0.0.1:' + $port + '/api/health/kiosk-session') -MaximumRedirection 0 -TimeoutSec 8 -ErrorAction Stop }",
  "  catch {",
  "    if ($Probe) { return $false }",
  "    $state = ''; try { $state = ($_.ErrorDetails.Message | ConvertFrom-Json -ErrorAction Stop).state } catch { }",
  "    if ($state -eq 'CredentialRejected') { Say 'LOI' 'Kiosk đang chạy nhưng khóa bị từ chối hoặc đã thu hồi. Dừng tiến trình cũ rồi đăng ký đúng Kiosk.'",
  "    } elseif ($state -eq 'NotConfigured') { Say 'LOI' 'Kiosk đang chạy chưa có khóa hoặc địa chỉ máy chủ hợp lệ. Dùng địa chỉ HTTPS của hệ thống.'",
  "    } elseif ($state -eq 'CloudUnavailable') { Say 'LOI' 'Kiosk đang chạy nhưng chưa xác minh được với máy chủ.'",
  "    } else { Say 'LOI' 'Cổng đang có tiến trình nhưng chưa xác minh được Kiosk. Dừng tiến trình cũ và chạy lại Bước 1 với bản Kiosk mới.' }",
  "    return $false",
  "  }",
  "  if (-not (Test-ExpectedKiosk $session)) {",
  "    if ($Probe) { Say 'CHU Y' ('Cổng ' + $port + ' đang phục vụ ' + $session.kioskCode + '.') } else {",
  "      Say 'LOI' ('Cổng ' + $port + ' đang phục vụ ' + $session.kioskCode + ', cần ' + $expectedKioskCode + '. Kiểm tra lại cổng của Kiosk đã chọn.')",
  "    }",
  "    return $false",
  "  }",
  "  Say 'OK' ('Đã xác minh ' + $session.kioskCode + ' đang chạy trên máy này.')",
  "  return $true",
  "}",
];

const FIND_RUNNING_KIOSK = [
  "function Find-RunningKioskPort([int]$preferredPort) {",
  "  if (-not $expectedKioskId -and -not $expectedKioskCode) { Say 'LOI' 'Chọn Kiosk trên web rồi sao chép lại lệnh.'; return }",
  "  if (Confirm-RunningKiosk $preferredPort -Probe) { return $preferredPort }",
  "  Say 'CHU Y' ('Đang tìm cổng đang chạy của ' + $expectedKioskCode + ' trên máy này.')",
  "  $processIds = @(Get-Process -Name CrabSenseKiosk,dotnet -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)",
  "  $kioskPorts = @(if ($processIds.Count) {",
  "    Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.OwningProcess -in $processIds } | Select-Object -ExpandProperty LocalPort",
  "  })",
  "  $localPorts = @([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners() |",
  "    Where-Object { ($_.Port -ge 8090 -and $_.Port -le 8190) -or ($_.Port -gt $preferredPort -and $_.Port -le ($preferredPort + 100)) } | Select-Object -ExpandProperty Port)",
  "  foreach ($port in (@($kioskPorts) + @($localPorts) | Sort-Object -Unique)) {",
  "    if ($port -ne $preferredPort -and (Confirm-RunningKiosk $port -Probe)) {",
  "      Say 'OK' ($expectedKioskCode + ' đang chạy trên cổng TCP ' + $port + '.')",
  "      return $port",
  "    }",
  "  }",
  "  Say 'LOI' ('Không tìm thấy ' + $expectedKioskCode + ' đang chạy trên máy này. Kiểm tra cửa sổ Kiosk ở Bước 1 và nhập cổng đã báo nếu cần.')",
  "}",
];

// 2026-12-02 21:55 (+07): tách lệnh thành hai phần (part "kiosk": tải, đăng ký, chạy Kiosk; part "controller": nối mạch); "all" giữ cả hai.
// 2026-12-02 21:55 (+07): bọc toàn bộ lệnh trong & { ... } và đặt else/elseif cùng dòng với } để dán từng dòng vào PowerShell không bị cắt đứt.
export function setupScript({ backendUrl, kioskDir = DEFAULT_KIOSK_DIR, code = "", kioskId = "", kioskCode = "", deviceCode = "", wifiName = "", wifiPassword = "", masked = false, kind = "rail", part = "all", port = KIOSK_PORT }) {
  if (!isKioskPort(port)) return "";
  const ssid = isWifiName(wifiName) && isWifiPassword(wifiPassword) ? String(wifiName) : "";
  const wpass = ssid ? String(wifiPassword) : "";
  const be = String(backendUrl || "").trim().replace(/\/+$/, "");
  const dir = String(kioskDir || "").trim();
  const pass = isProvisionCode(code) ? String(code).trim() : "";
  const doKiosk = part !== "controller";
  const doController = part !== "kiosk";
  const body = [
    "$ErrorActionPreference = 'Continue'",
    "$be = " + psQuote(be),
    "$dir = " + psQuote(dir),
    "$kioskPort = " + Number(port),
    "$expectedKioskId = " + psQuote(kioskId),
    "$expectedKioskCode = " + psQuote(kioskCode),
    "$expectedDevice = " + psQuote(isDeviceCode(deviceCode) ? deviceCode : ""),
    ...(doKiosk ? ["$code = " + psQuote(masked && pass ? MASK : pass)] : []),
    ...(doController ? ["$ssid = " + psQuote(ssid), "$wpass = " + psQuote(masked && wpass ? MASK : wpass)] : []),
    "function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    ...KIOSK_SESSION_HELPER,
    ...(!doKiosk ? FIND_RUNNING_KIOSK : []),
    "$home2 = Join-Path $HOME 'CrabSense\\CrabSenseKiosk'",
  ];
  if (doKiosk) {
    body.push(
      "function Test-KioskPortAvailable([int]$port) {",
      "  $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Any, $port)",
      "  try { $listener.ExclusiveAddressUse = $true; $listener.Start(); return $true }",
      "  catch { return $false } finally { $listener.Stop() }",
      "}",
      "function Find-FreeKioskPort([int]$port) {",
      "  for ($candidate = $port + 1; $candidate -le [Math]::Min($port + 100, 65535); $candidate++) {",
      "    if (Test-KioskPortAvailable $candidate) { return $candidate }",
      "  }",
      "}",
      "$keepRunning = $false",
      "$useSeparateFolder = $false",
      "while (-not (Test-KioskPortAvailable $kioskPort)) {",
      "  $listenerInfo = Get-NetTCPConnection -LocalPort $kioskPort -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1",
      "  $verified = $false",
      "  if ($listenerInfo) {",
      "    $process = Get-Process -Id $listenerInfo.OwningProcess -ErrorAction SilentlyContinue",
      "    Say 'CHU Y' ('Cổng ' + $kioskPort + ' đang được dùng bởi ' + $process.ProcessName + ' (PID ' + $listenerInfo.OwningProcess + ').')",
      "    $verified = Confirm-RunningKiosk $kioskPort -Probe",
      "  }",
      "  $choices = if ($verified) { 'Enter/1: dùng Kiosk đang chạy, 2: thiết lập lại, 0: hủy' } else { 'Enter/1: tự tìm cổng trống, 2: chọn cổng khác, 0: hủy' }",
      "  $canAutoStop = $verified -and $process.ProcessName -eq 'CrabSenseKiosk'",
      "  if ($canAutoStop) { $choices = $choices -replace ', 0: hủy$', ', 3: tự dừng Kiosk rồi thiết lập lại, 0: hủy' }",
      "  $kioskChoice = (Read-Host $choices).Trim()",
      "  if ($kioskChoice -eq '0') { Say 'CHU Y' 'Đã dừng thiết lập Kiosk.'; return }",
      "  if ($verified) {",
      "    if ($kioskChoice -in '', '1') { $keepRunning = $true; break }",
      "    if ($kioskChoice -eq '3' -and $canAutoStop) {",
      "      if (-not (Confirm-RunningKiosk $kioskPort -Probe)) { continue }",
      "      $owners = @(Get-NetTCPConnection -LocalPort $kioskPort -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique)",
      "      if ($owners.Count -ne 1 -or $owners[0] -ne $process.Id -or $process.HasExited) { continue }",
      "      try { Stop-Process -InputObject $process -ErrorAction Stop; if (-not $process.WaitForExit(10000)) { throw 'Kiosk chưa dừng' } }",
      "      catch { Say 'LOI' ('Không tự dừng được Kiosk: ' + $_.Exception.Message); continue }",
      "      if (-not (Test-KioskPortAvailable $kioskPort)) { continue }",
      "      Say 'OK' ('Đã dừng ' + $expectedKioskCode + '. Tiếp tục thiết lập.')",
      "      break",
      "    }",
      "    if ($kioskChoice -eq '2') {",
      "      while (-not (Test-KioskPortAvailable $kioskPort)) {",
      "        if ((Read-Host ('Đóng cửa sổ ' + $expectedKioskCode + ' rồi nhấn Enter để kiểm tra lại (0: hủy)')).Trim() -eq '0') { return }",
      "      }",
      "      break",
      "    }",
      "    continue",
      "  }",
      "  if ($kioskChoice -in '', '1') {",
      "    $nextPort = Find-FreeKioskPort $kioskPort",
      "    if (-not $nextPort) { Say 'CHU Y' 'Không tìm thấy cổng trống gần cổng hiện tại. Chọn 2 để nhập cổng khác.'; continue }",
      "  } elseif ($kioskChoice -eq '2') {",
      "    $nextPort = 0",
      "    if (-not [int]::TryParse((Read-Host 'Nhập cổng TCP (0: quay lại)'), [ref]$nextPort) -or $nextPort -lt 1 -or $nextPort -gt 65535) { continue }",
      "  } else { continue }",
      "  $kioskPort = $nextPort",
      "  $useSeparateFolder = $true",
      "  Say 'OK' ('Cổng TCP đã chọn: ' + $kioskPort)",
      "}",
      "if (-not $keepRunning) {",
      "$cloudUri = [Uri]$be",
      "if (-not $cloudUri.IsAbsoluteUri -or ($cloudUri.Scheme -ne 'https' -and -not $cloudUri.IsLoopback) -or $cloudUri.UserInfo -or $cloudUri.Query -or $cloudUri.Fragment) { Say 'LOI' 'Kiosk cần địa chỉ HTTPS của máy chủ. HTTP chỉ dùng được khi máy chủ chạy trên chính máy này.'; return }",
      "$repo = " + psQuote(KIOSK_REPO),
      "# 0. Tìm thư mục Kiosk trên máy này; không thấy thì tải từ GitHub",
      ...NEED_HELPER,
      "if (-not (Need 'git' 'git' 'Git.Git')) { Say 'LOI' 'Cần git để tải Kiosk. Cài git rồi chạy lại.'; return }",
      "if (-not (Need 'dotnet' '.NET SDK 8' 'Microsoft.DotNet.SDK.8')) { Say 'LOI' 'Cần .NET SDK 8 để chạy Kiosk. Cài xong, mở PowerShell mới và chạy lại.'; return }",
      "function Test-KioskDirectory($path) {",
      "  $identity = Join-Path $path 'kiosk-identity.txt'",
      "  if (-not (Test-Path -LiteralPath $identity)) { return $true }",
      "  try { $saved = Get-Content -LiteralPath $identity -Raw -ErrorAction Stop | ConvertFrom-StringData -ErrorAction Stop } catch { return $false }",
      "  if ($expectedKioskId -and $saved.id) { return ($saved.id -eq $expectedKioskId) }",
      "  return (-not $expectedKioskCode -or $saved.kiosk -eq $expectedKioskCode)",
      "}",
      "if ($dir -and -not (Test-KioskDirectory $dir)) { Say 'LOI' ('Thư mục đã chọn thuộc Kiosk khác hoặc không đọc được hồ sơ. Chọn thư mục riêng cho ' + $expectedKioskCode + '.'); return }",
      "$instanceDir = if ($expectedKioskCode -match '^[A-Za-z0-9_-]+$') { Join-Path (Join-Path $HOME 'CrabSense\\Kiosks') $expectedKioskCode }",
      "$defaultDir = if ($instanceDir -and ($useSeparateFolder -or -not (Test-KioskDirectory $home2))) { $instanceDir } else { $home2 }",
      "$locations = if ($useSeparateFolder) { @($dir, $instanceDir) } else { @($dir, $instanceDir, (Get-Location).Path, $home2) }",
      "$kioskAt = $locations | Where-Object { $_ -and (Test-Path (Join-Path $_ 'setup-kiosk.ps1')) -and (Test-KioskDirectory $_) } | Select-Object -First 1",
      "if ($kioskAt) { $dir = $kioskAt; Say 'OK' ('Thư mục Kiosk: ' + $dir) } else {",
      "  $target = if ($dir) { $dir } else { $defaultDir }",
      "  if (-not (Test-KioskDirectory $target)) { Say 'LOI' 'Thư mục dành cho Kiosk đang chứa hồ sơ khác. Chọn đường dẫn khác trên web.'; return }",
      "  Say 'OK' ('Chưa có Kiosk trên máy này, tải về ' + $target)",
      "  git clone $repo $target 2>&1 | Out-Null",
      "  if (-not (Test-Path (Join-Path $target 'setup-kiosk.ps1'))) { Say 'LOI' 'Không tải được Kiosk. Kho có thể là kho riêng: đăng nhập GitHub (git credential) rồi chạy lại.'; return }",
      "  $dir = $target",
      "}",
      "Set-Location $dir",
      "# 1. Lấy code mới của Kiosk",
      "git fetch origin",
      "if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Không tải được thông tin mới từ origin. Kiểm tra mạng/Git rồi chạy lại.'; return }",
      "git update-index --refresh 2>&1 | Out-Null",
      "$dirty = @(git status --porcelain --untracked-files=no)",
      "if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Không kiểm tra được trạng thái Git của Kiosk.'; return }",
      "if ($dirty.Count -gt 0) {",
      "  Say 'CHU Y' 'Có thay đổi trong các file đã theo dõi; không ghi đè và chưa lấy code mới:'",
      "  $dirty | ForEach-Object { Write-Host ('  ' + $_) }",
      "  Say 'CHU Y' 'Hãy lưu/commit hoặc tự xử lý các file trên, rồi chạy lại lệnh.'",
      "} else {",
      "  git switch main",
      "  if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Không chuyển được sang nhánh main; kiểm tra trạng thái Git rồi chạy lại.'; return }",
      "  git pull --ff-only",
      "  if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Không cập nhật được nhánh main; xem lỗi Git ở trên.'; return }",
      "  Say 'OK' ('Code Kiosk hiện tại: ' + (git log -1 --format='%h %s'))",
      "}",
      "# 3. Máy chủ",
      "try { $r = Invoke-WebRequest ($be + '/health') -UseBasicParsing -TimeoutSec 15; Say 'OK' ('Máy chủ trả lời: ' + $be) } catch { Say 'LOI' ('Không gọi được máy chủ ' + $be); return }",
      "  $session = $null",
      "  $secretFile = Join-Path $dir 'kiosk-secret.txt'",
      "  $hasSavedKey = Test-Path -LiteralPath $secretFile",
      "  if ($hasSavedKey) {",
      "    try {",
      "      $secret = (Get-Content -Raw -LiteralPath $secretFile).Trim()",
      "      $session = (Invoke-RestMethod ($be + '/api/kiosks/me') -Headers @{ 'X-Kiosk-Key' = $secret } -MaximumRedirection 0 -TimeoutSec 10 -ErrorAction Stop).data",
      "    } catch {",
      "      $statusCode = [int]$_.Exception.Response.StatusCode",
      "      if ($statusCode -notin 401,403) { Say 'LOI' 'Chưa kiểm tra được khóa Kiosk với máy chủ. Thử lại khi kết nối ổn định.'; return }",
      "      Say 'CHU Y' 'Khóa Kiosk đang lưu đã bị từ chối hoặc thu hồi.'",
      "    }",
      "  }",
      "  $reuseSession = Test-ExpectedKiosk $session",
      "  $shouldReplaceKey = $hasSavedKey -and -not $reuseSession",
      "  if ($reuseSession -and $code -and $expectedKioskId) {",
      "    $keyChoice = (Read-Host 'Enter/1: dùng khóa Kiosk hiện tại, 2: đăng ký lại bằng mã mới, 0: hủy').Trim()",
      "    if ($keyChoice -notin '', '1', '2') { Say 'CHU Y' 'Đã dừng thiết lập Kiosk.'; return }",
      "    $reuseSession = $keyChoice -ne '2'",
      "  }",
      "  if (-not $reuseSession) {",
      "    if ($session -and -not (Test-ExpectedKiosk $session)) { Say 'LOI' ('Thư mục này thuộc ' + $session.kioskCode + '. Chọn thư mục riêng cho ' + $expectedKioskCode + ' trên web rồi sao chép lại lệnh.'); return }",
      "    if (-not $code -or -not $expectedKioskId) { Say 'LOI' 'Chọn đúng Kiosk trên web, cấp mã mới cho Kiosk đó rồi sao chép lại lệnh.'; return }",
      "    if ($shouldReplaceKey -and (Read-Host ('Nhập 2 để dùng mã mới và thay khóa lưu trên máy bằng khóa của ' + $expectedKioskCode + ', hoặc Enter để hủy')).Trim() -ne '2') { Say 'CHU Y' 'Đã dừng thiết lập Kiosk.'; return }",
      "    powershell -NoProfile -ExecutionPolicy Bypass -File .\\setup-kiosk.ps1 -BeUrl $be -Code $code -ExpectedKioskId $expectedKioskId",
      "    if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Không đăng ký được Kiosk đã chọn. Kiểm tra mã và phiên bản phần mềm Kiosk.'; return }",
      "  }",
      "  [IO.File]::WriteAllText((Join-Path $dir 'be-url.txt'), $be + [Environment]::NewLine)",
      "  if (-not (Test-KioskPortAvailable $kioskPort)) { Say 'LOI' ('Cổng ' + $kioskPort + ' vừa bị chiếm. Chạy lại Bước 1 để tìm cổng khác.'); return }",
      "  Start-Process cmd.exe -ArgumentList '/k', ('set EdgeGateway__BackendUrl=' + $be + '&& dotnet run --urls http://0.0.0.0:' + $kioskPort + ' --no-launch-profile') -WorkingDirectory $dir",
      "  for ($i = 0; $i -lt 60 -and -not (Get-NetTCPConnection -LocalPort $kioskPort -State Listen -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Seconds 2 }",
      "  if (-not (Get-NetTCPConnection -LocalPort $kioskPort -State Listen -ErrorAction SilentlyContinue)) { Say 'LOI' 'Kiosk chưa khởi chạy. Xem lỗi ở cửa sổ Kiosk.'; return }",
      "  if (-not (Confirm-RunningKiosk $kioskPort)) { return }",
      "}",
    );
  }
  if (doController) {
    body.push(
      "# 2. Địa chỉ máy này trong mạng LAN (bỏ qua card mạng ảo)",
      "$cfg = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1",
      "$ip = if ($cfg) { $cfg.IPv4Address.IPAddress } else { '' }",
      "if ($ip) { Say 'OK' ('IP máy này: ' + $ip) } else { Say 'LOI' 'Không tìm thấy IP LAN. Kiểm tra máy đã nối Wi-Fi.'; return }",
    );
    if (!doKiosk) {
      body.push(
        "$kioskPort = Find-RunningKioskPort $kioskPort",
        "if (-not $kioskPort) { return }",
        "$kioskAt = @($dir, (Get-Location).Path, $home2) | Where-Object { $_ -and (Test-Path (Join-Path $_ 'setup-kiosk.ps1')) } | Select-Object -First 1",
        "if ($kioskAt) { $dir = $kioskAt }",
      );
    }
    body.push(...(kind === "device" ? DEVICE_SERIAL : kind === "sensor" ? SENSOR_SERIAL : ["$provisioningCom = ''", ...RAIL_STATUS_HELPERS, ...RAIL_SERIAL]));
  }
  body.push(
    "Write-Host ''",
    !doController
      ? "Say 'OK' ('Kiosk đang chạy ở cổng TCP ' + $kioskPort + '. Giữ cửa sổ Kiosk mở rồi sao chép lệnh Bước 2–4.')"
      : "Write-Host 'Bấm Làm mới trên web. Chỉ khi đúng mã mạch xuất hiện dưới Kiosk đã chọn thì mới tiếp tục duyệt.'",
  );
  const title = part === "kiosk" ? "# CrabSense bước 1: tải code, đăng ký và chạy Kiosk (dán vào PowerShell, bấm Enter)"
    : part === "controller" ? "# CrabSense bước 3: nối controller vào Kiosk đang chạy (dán vào PowerShell, bấm Enter)"
      : "# CrabSense: cài đặt Kiosk và nối controller (dán vào PowerShell, bấm Enter)";
  return [title, "& {", ...body.map(line => (line ? "  " + line : line)), "}"].join("\n");
}

// 2026-12-02 22:20 (+07): lệnh nạp firmware cho mạch (chạy trước, một lần), để người dùng máy mới không phải nhớ các bước build và nạp.
export const FIRMWARE = {
  rail: { repo: "https://github.com/CrabSense/hardware-rail-camera-controller.git", name: "hardware-rail-camera-controller", branch: "main", marker: "partitions.csv", tool: "idf", where: "PowerShell trên máy cắm ESP32-P4" },
  device: { repo: "https://github.com/CrabSense/hardware-device-controller.git", name: "hardware-device-controller", branch: "main", marker: "platformio.ini", tool: "pio", where: "PowerShell có PlatformIO (lệnh pio)" },
  sensor: { repo: "https://github.com/CrabSense/hardware-realtime-sensors.git", name: "hardware-realtime-sensors", branch: "main", marker: "platformio.ini", tool: "pio", where: "PowerShell có PlatformIO (lệnh pio)" },
};

function firmwareLines({ kind = "rail", firmwareDir = "", combined = false }) {
  const fw = FIRMWARE[kind];
  if (!fw) return "";
  const dir = String(firmwareDir || "").trim();
  const build = fw.tool === "idf"
    ? [
      "Invoke-RailIdf set-target esp32p4",
      "if ($LASTEXITCODE -ne 0) { Say 'LOI' 'set-target lỗi. Xem thông báo phía trên.'; return }",
      "Invoke-RailIdf build",
      "if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Build lỗi. Dán thông báo lỗi cuối cho người phụ trách firmware.'; return }",
      "Invoke-RailIdf -p $com flash",
    ]
    : ["if ($pio -eq 'pio') { pio run -t upload --upload-port $com } else { & $pyCmd -m platformio run -t upload --upload-port $com }"];
  const body = [
    "$ErrorActionPreference = 'Continue'",
    "$firmwareLaunchDir = (Get-Location).Path",
    "function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    ...NEED_HELPER,
    "$installApproved = $false",
    ...(fw.tool === "idf" ? [
      "if (-not (Get-Command git -ErrorAction SilentlyContinue)) { $installApproved = (Read-Host 'Máy chưa có Git để lấy firmware. Tự cài Git và các công cụ nạp còn thiếu? (Y/N)') -match '^[Yy]'; if (-not $installApproved) { return } }",
    ] : []),
    "if (-not (Need 'git' 'git' 'Git.Git' $installApproved)) { Say 'LOI' 'Cần git để tải firmware. Cài git rồi chạy lại.'; return }",
    ...(fw.tool === "idf"
      ? ESP_IDF_SETUP
      : [
        "$pio = $null",
        "if (Get-Command pio -ErrorAction SilentlyContinue) { $pio = 'pio' } else {",
        "  & python --version 2>$null | Out-Null",
        "  if ($LASTEXITCODE -ne 0) { [void](Need 'py' 'Python' 'Python.Python.3.12') }",
        "  $pyCmd = if (Get-Command python -ErrorAction SilentlyContinue) { 'python' } elseif (Get-Command py -ErrorAction SilentlyContinue) { 'py' } else { '' }",
        "  if (-not $pyCmd) { Say 'LOI' 'Cần Python để cài PlatformIO. Mở PowerShell mới sau khi cài Python rồi chạy lại.'; return }",
        "  & $pyCmd -m platformio --version 2>$null | Out-Null",
        "  if ($LASTEXITCODE -ne 0) {",
        "    $a = Read-Host 'Máy chưa có PlatformIO. Tải và cài ngay bằng pip? (Y/N)'",
        "    if ($a -notmatch '^[Yy]') { return }",
        "    & $pyCmd -m pip install platformio",
        "    if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Cài PlatformIO thất bại.'; return }",
        "  }",
        "  $pio = $pyCmd + ' -m platformio'",
        "}",
      ]),
    "$dir = " + psQuote(dir),
    "$repo = " + psQuote(fw.repo),
    "$name = " + psQuote(fw.name),
    "$branch = " + psQuote(fw.branch),
    "$marker = " + psQuote(fw.marker),
    "$home2 = Join-Path $HOME ('CrabSense\\' + $name)",
    "function Test-FirmwareRepo($candidate) {",
    "  if (-not $candidate -or -not (Test-Path -LiteralPath (Join-Path $candidate $marker) -PathType Leaf)) { return $false }",
    "  $root = git -C $candidate rev-parse --show-toplevel 2>$null",
    "  if ($LASTEXITCODE -ne 0 -or -not $root) { return $false }",
    "  if ((Resolve-Path -LiteralPath $root).Path -ne (Resolve-Path -LiteralPath $candidate).Path) { return $false }",
    "  $origin = git -C $candidate remote get-url origin 2>$null",
    "  if ($LASTEXITCODE -ne 0 -or -not $origin) { return $false }",
    "  $expected = $repo -replace '^https://github\\.com/', '' -replace '\\.git$', ''",
    "  $actual = $origin -replace '^https://github\\.com/', '' -replace '^git@github\\.com:', '' -replace '\\.git$', ''",
    "  return $actual -eq $expected",
    "}",
    "if ($dir -and (Test-Path -LiteralPath $dir) -and -not (Test-FirmwareRepo $dir)) { Say 'LOI' ('Thư mục firmware đã nhập không phải kho ' + $name + '. Chọn đúng thư mục hoặc để trống để tự tìm.'); return }",
    "$at = $null",
    "foreach ($candidate in @($dir, $firmwareLaunchDir, $home2)) {",
    "  if (Test-FirmwareRepo $candidate) { $at = $candidate; break }",
    "  if ($candidate -and (Test-Path -LiteralPath (Join-Path $candidate $marker) -PathType Leaf)) { Say 'CHU Y' ('Bỏ qua thư mục firmware không đúng: ' + $candidate) }",
    "}",
    "if ($at) { $dir = $at; Say 'OK' ('Thư mục firmware: ' + $dir) } else {",
    "  $target = if ($dir) { $dir } else { $home2 }",
    "  if (Test-Path -LiteralPath $target) {",
    "    if ($dir) { Say 'LOI' 'Thư mục firmware đã nhập đã tồn tại nhưng không phải kho đúng.'; return }",
    "    $target = Join-Path (Split-Path $home2 -Parent) ($name + '-fresh-' + [guid]::NewGuid().ToString('N').Substring(0, 8))",
    "  }",
    "  Say 'OK' ('Chưa có firmware trên máy này, tải về ' + $target)",
    "  git clone $repo $target 2>&1 | Out-Null",
    "  if ($LASTEXITCODE -ne 0 -or -not (Test-FirmwareRepo $target)) { Say 'LOI' 'Không tải được đúng firmware. Kiểm tra mạng hoặc đăng nhập GitHub.'; return }",
    "  $dir = $target",
    "}",
    "Set-Location $dir",
    "if (-not (Test-FirmwareRepo $dir)) { Say 'LOI' ('Thư mục này không phải kho firmware cần nạp: ' + $name + '. Kiểm tra lại thư mục.'); return }",
    "if (git status --porcelain --untracked-files=no) { Say 'LOI' 'Firmware có thay đổi chưa lưu. Giữ nguyên file; hãy xử lý thay đổi trước khi nạp.'; return }",
    "git fetch origin $branch 2>&1 | Out-Null",
    "if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Không lấy được code mới từ Git. Chưa nạp firmware.'; return }",
    "git switch $branch 2>&1 | Out-Null",
    "if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Không chuyển được sang nhánh main. Chưa nạp firmware.'; return }",
    "git pull --ff-only origin $branch 2>&1 | Out-Null",
    "if ($LASTEXITCODE -ne 0 -or (git rev-parse HEAD) -ne (git rev-parse ('origin/' + $branch))) { Say 'LOI' 'Chưa cập nhật được đúng bản main mới nhất. Chưa nạp firmware.'; return }",
    "Say 'OK' ('Firmware mới: ' + (git log --oneline -1))",
    "$ports = @(Get-CimInstance Win32_PnPEntity -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '\\((COM\\d+)\\)' -and $_.Name -notmatch 'Bluetooth' } | ForEach-Object { [void]($_.Name -match '\\((COM\\d+)\\)'); $Matches[1] } | Sort-Object -Unique)",
    "if ($ports.Count -eq 1) { $com = $ports[0]; Say 'OK' ('Mạch ở cổng ' + $com) } else { Say 'CHU Y' ('Cổng COM tìm thấy: ' + ($ports -join ', ')); $com = Read-Host 'Nhập cổng COM của mạch (ví dụ COM3)' }",
    "if ($com -notmatch '^COM\\d+$') { Say 'LOI' 'Cổng COM không hợp lệ. Cắm cáp USB vào mạch rồi chạy lại.'; return }",
    "Say 'OK' 'Đóng mọi cửa sổ monitor serial đang giữ cổng. Bắt đầu build và nạp, mất vài phút...'",
    ...build,
    "if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Nạp firmware thất bại. Kiểm tra cáp USB, cổng COM và cửa sổ monitor đang giữ cổng.'; return }",
    "Write-Host ''",
    combined ? "Write-Host 'Nạp xong. Tiếp tục nối Controller trong cùng cửa sổ PowerShell.'"
      : "Write-Host 'Nạp xong. Bấm nút reset (hoặc rút rồi cắm lại USB) rồi chạy lệnh nối controller.'",
  ];
  return body;
}

export function firmwareScript({ kind = "rail", firmwareDir = "" }) {
  const fw = FIRMWARE[kind];
  if (!fw) return "";
  const body = firmwareLines({ kind, firmwareDir });
  return ["# CrabSense: lấy code mới và nạp firmware (dán vào " + fw.where + ")", "& {", ...body.map(line => "  " + line), "}"].join("\n");
}

// 2026-12-03 15:20 (+07): lệnh mở cổng Kiosk trong tường lửa Windows (Bước 2). Chạy lại nhiều lần không sao: có luật rồi thì bỏ qua.
export const FIREWALL_RULE = "CrabSense Kiosk " + KIOSK_PORT;
export function openPortScript({ port = KIOSK_PORT, kioskId = "", kioskCode = "" } = {}) {
  if (!isKioskPort(port)) return "";
  const n = Number(port);
  const rule = "CrabSense Kiosk " + n;
  return [
    "# CrabSense bước 2: " + (kioskId || kioskCode ? "tìm và mở cổng của Kiosk đã chọn" : "mở cổng " + n) + " cho mạch gửi dữ liệu vào Kiosk (mở PowerShell bằng Run as administrator, dán vào, bấm Enter)",
    "& {",
    "  $port = " + n,
    "  $rule = " + psQuote(rule),
    "  function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    "  $admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)",
    "  if (-not $admin) { Say 'LOI' 'Cần quyền Administrator. Đóng cửa sổ này, mở PowerShell bằng Run as administrator rồi dán lại lệnh.'; return }",
    ...(kioskId || kioskCode ? [
      "  $expectedKioskId = " + psQuote(kioskId),
      "  $expectedKioskCode = " + psQuote(kioskCode),
      ...[...KIOSK_SESSION_HELPER, ...FIND_RUNNING_KIOSK].map(line => "  " + line),
      "  $port = Find-RunningKioskPort $port",
      "  if (-not $port) { return }",
      "  $rule = 'CrabSense Kiosk ' + $port",
    ] : []),
    "  if (Get-NetFirewallRule -DisplayName $rule -ErrorAction SilentlyContinue) { Say 'OK' ('Đã có luật ' + $rule + ', không cần tạo lại.'); return }",
    "  New-NetFirewallRule -DisplayName $rule -Direction Inbound -Protocol TCP -LocalPort $port -Action Allow -Profile Any -RemoteAddress LocalSubnet | Out-Null",
    "  Say 'OK' ('Đã mở cổng ' + $port + ' cho các máy trong cùng mạng Wi-Fi/LAN (không mở ra Internet).')",
    "  $cfg = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1",
    "  $cat = if ($cfg) { (Get-NetConnectionProfile -InterfaceIndex $cfg.InterfaceIndex -ErrorAction SilentlyContinue).NetworkCategory } else { '' }",
    "  if ($cat -eq 'Public') { Say 'CHU Y' 'Wi-Fi này đang là mạng Public (quán cà phê, nơi công cộng): người lạ cùng mạng cũng thấy cổng này. Nên dùng Wi-Fi nhà hoặc điện thoại phát Wi-Fi 2,4 GHz, và gỡ luật khi dùng xong.' }",
    "  Say 'OK' ('Gỡ luật khi không dùng nữa: Remove-NetFirewallRule -DisplayName ' + (\"'\" + $rule + \"'\"))",
    "}",
  ].join("\n");
}

// 2026-12-03 14:45 (+07): lệnh kiểm tra kết nối (Bước 4). Không sửa gì trên máy, chỉ đọc và in OK / CHU Y kèm cách xử lý.
export const isIpv4 = value => /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$/.test(String(value || "").trim());

/** boardIp: IP mạch lấy từ bảng Controller (có thể trống: lệnh sẽ hỏi). deviceCode: mã controller cần kiểm tra. */
export function checkScript({ kind = "rail", deviceCode = "", boardMac = "", boardIp = "", kioskId = "", kioskCode = "", port = KIOSK_PORT } = {}) {
  if (!isKioskPort(port)) return "";
  const code = isDeviceCode(deviceCode.trim()) ? deviceCode.trim() : "";
  const board = isIpv4(boardIp) ? String(boardIp).trim() : "";
  const checkBoard = kind === "rail";
  return [
    "# CrabSense bước 4: kiểm tra vì sao controller chưa Trực tuyến (chỉ đọc, không sửa gì; dán vào PowerShell, bấm Enter)",
    "& {",
    "  $ErrorActionPreference = 'Continue'",
    "  $port = " + Number(port),
    "  $expectedKioskId = " + psQuote(kioskId),
    "  $expectedKioskCode = " + psQuote(kioskCode),
    "  $code = " + psQuote(code),
    "  $expectedMac = " + psQuote(boardMac.replace(/[:-]/g, "")),
    "  $boardIp = " + psQuote(board),
    "  function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    ...KIOSK_SESSION_HELPER.map(line => "  " + line),
    ...FIND_RUNNING_KIOSK.map(line => "  " + line),
    "  # 1. Địa chỉ máy này và Kiosk",
    "  $cfg = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1",
    "  $ip = if ($cfg) { $cfg.IPv4Address.IPAddress } else { '' }",
    "  if ($ip) { Say 'OK' ('IP máy này: ' + $ip) } else { Say 'LOI' 'Không tìm thấy IP LAN. Kiểm tra máy đã nối Wi-Fi.'; return }",
    "  $port = Find-RunningKioskPort $port",
    "  if (-not $port) { return }",
    "  # 2. Loại mạng và tường lửa: mạng Public thường chặn thiết bị khác gửi vào Kiosk",
    "  $cat = if ($cfg) { (Get-NetConnectionProfile -InterfaceIndex $cfg.InterfaceIndex -ErrorAction SilentlyContinue).NetworkCategory } else { '' }",
    "  if ($cat -eq 'Public') { Say 'CHU Y' 'Wi-Fi này đang ở chế độ Public (mạng công cộng). Tường lửa có thể chặn mạch gửi dữ liệu vào Kiosk. Nên dùng mạng riêng hoặc điện thoại phát Wi-Fi 2,4 GHz, và chạy lại lệnh bước 2 (mở cổng).' } else { Say 'OK' ('Loại mạng: ' + $cat) }",
    "  $open = Get-NetFirewallRule -Enabled True -Direction Inbound -Action Allow -ErrorAction SilentlyContinue | Get-NetFirewallPortFilter -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq [string]$port }",
    "  if ($open) { Say 'OK' ('Tường lửa có luật mở cổng ' + $port) } else { Say 'CHU Y' ('Tường lửa chưa có luật riêng cho cổng ' + $port + '. Nếu bước dưới báo Kiosk không nhận được tín hiệu, mở PowerShell quyền Administrator và chạy: New-NetFirewallRule -DisplayName CrabSenseKiosk -Direction Inbound -Protocol TCP -LocalPort ' + $port + ' -Action Allow -RemoteAddress LocalSubnet') }",
    ...(checkBoard ? [
      "  # 3. Mạch có trả lời và đang trỏ đúng Kiosk không",
      "  if (-not $boardIp) { $boardIp = Read-Host 'IP của mạch (xem cột IP ở bảng Controller tự đăng ký)' }",
      "  if ($boardIp -notmatch '^((25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(25[0-5]|2[0-4]\\d|1?\\d?\\d)$') { Say 'LOI' 'Địa chỉ IP mạch không hợp lệ.'; return }",
      "  try { $info = Invoke-RestMethod ('http://' + $boardIp + '/api/info') -MaximumRedirection 0 -TimeoutSec 6; if (($expectedMac -and ($info.mac -replace '[:-]', '') -ne $expectedMac) -or (-not $expectedMac -and $code -and $info.deviceCode -ne $code)) { Say 'LOI' ('IP này thuộc mạch ' + $info.deviceCode + ' · ' + $info.mac + '. Kiểm tra lại IP của hồ sơ ' + $code + '.'); return }; if (-not $code) { $code = $info.deviceCode }; Say 'OK' ('Mạch ' + $info.deviceCode + ' trả lời, địa chỉ Kiosk: ' + $info.kioskUrl); $want = 'http://' + $ip + ':' + $port; if ($info.kioskUrl -ne $want) { Say 'CHU Y' ('Mạch đang trỏ ' + $info.kioskUrl + ' nhưng Kiosk ở ' + $want + '. Chạy lại lệnh nối controller ở Bước 3.') } } catch { Say 'LOI' ('Không gọi được mạch ' + $boardIp + '. Kiểm tra mạch bật nguồn và cùng Wi-Fi với máy này.'); return }",
    ] : []),
    "  # 4. Kiosk có nhận tín hiệu của controller không",
    "  try { $snap = Invoke-RestMethod ('http://localhost:' + $port + '/api/telemetry/snapshots') -TimeoutSec 6 } catch { Say 'LOI' 'Không đọc được danh sách tín hiệu của Kiosk.'; return }",
    "  $mine = @($snap.data) | Where-Object { $_.deviceCode -eq $code } | Select-Object -First 1",
    "  if ($mine) { $age = [int]((Get-Date).ToUniversalTime() - ([datetime]$mine.receivedAt).ToUniversalTime()).TotalSeconds; if ($age -le 30) { Say 'OK' ('Kiosk đang nhận tín hiệu của ' + $code + ' (' + $age + ' giây trước). Nếu web vẫn Mất kết nối, bấm Làm mới và chờ 1 phút.') } else { Say 'CHU Y' ('Tín hiệu cuối của ' + $code + ' đã ' + $age + ' giây trước. Mạch có thể vừa mất nguồn hoặc mất Wi-Fi.') } }",
    "  else { Say 'CHU Y' ('Kiosk chưa nhận tín hiệu nào của ' + $code + '. Nhìn cửa sổ Kiosk: nếu có dòng Ignoring telemetry thì bấm Duyệt trên web hoặc chạy lại bước 3; nếu hoàn toàn im lặng thì gói tin từ mạch không tới được Kiosk (kiểm tra mạng Public, chạy lệnh mở cổng ở bước 2, cùng Wi-Fi 2,4 GHz).') }",
    "}",
  ].join("\n");
}

export function railOnboardingScript({ kioskId, kioskCode, deviceCode, boardMac, lanIp, port, reconnect = false, binding, masked = false, useLaptopHotspot = false, flashFirmware = false, firmwareDir = "" }) {
  const prepared = Boolean(binding);
  const validCode = isPreparedControllerCode(deviceCode) || /^RailCam-[0-9a-f]{4}(?:-[0-9]+)?$/i.test(deviceCode || "");
  if (!kioskId || !isKioskPort(port)) return "";
  if (prepared ? !binding.url || (!masked && !binding.ticket) || reconnect || (!binding.automatic && !validCode) : !validCode) return "";
  const macKey = String(boardMac || "").replace(/[:-]/g, "");
  const physicalCode = /^[0-9a-f]{12}$/i.test(macKey) ? "RailCam-" + macKey.slice(-4) : /^RailCam-[0-9a-f]{4}$/i.test(deviceCode || "") ? deviceCode : "";
  const body = [
    "$ErrorActionPreference = 'Stop'",
    ...(prepared && masked ? ["Write-Warning 'Bản xem trước. Bấm Sao chép lệnh trên Web để lấy mã ghép.'; return"] : []),
    "$expectedKioskId = " + psQuote(kioskId),
    "$expectedKioskCode = " + psQuote(kioskCode),
    "$expectedDevice = " + psQuote(prepared ? "" : deviceCode),
    "$expectedMac = " + psQuote(prepared ? "" : macKey),
    "$physicalCode = " + psQuote(prepared ? "" : physicalCode),
    ...(!useLaptopHotspot ? ["$ip = " + psQuote(isIpv4(lanIp) ? lanIp : "")] : []),
    "$kioskPort = " + Number(port),
    "function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    ...KIOSK_SESSION_HELPER,
    ...FIND_RUNNING_KIOSK,
    ...RAIL_STATUS_HELPERS,
    "$preferredKioskPort = $kioskPort",
    "$kioskPort = Find-RunningKioskPort $preferredKioskPort",
    "while (-not $kioskPort) { Start-Sleep -Seconds 5; $kioskPort = Find-RunningKioskPort $preferredKioskPort }",
    "$local = 'http://127.0.0.1:' + $kioskPort",
    "$registrationPath = $local + '/api/health/controller-registration/'",
    "try { $probe = Invoke-RestMethod ($registrationPath + 'RailCam-0000') -MaximumRedirection 0 -TimeoutSec 5 } catch { Say 'LOI' ('Không gọi được kiểm tra đăng ký của Kiosk: ' + $_.Exception.Message); return }",
    "if ($probe.railProfileMapping -ne $true) { Say 'LOI' 'Kiosk chưa hỗ trợ nối RailCam theo MAC. Cập nhật phần mềm Kiosk rồi chạy lại.'; return }",
    ...(!useLaptopHotspot ? [
      "$localIps = @(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.AddressState -eq 'Preferred' -and $_.IPAddress -notmatch '^(127\\.|169\\.254\\.)' } | Select-Object -ExpandProperty IPAddress)",
      "if ($ip -notin $localIps) {",
      "  Say 'CHU Y' ('IP LAN của máy này: ' + ($localIps -join ', '))",
      "  $ip = (Read-Host 'Nhập IP LAN của máy mà RailCam có thể truy cập').Trim()",
      "  if ($ip -notin $localIps) { Say 'LOI' 'IP không thuộc máy đang chạy Kiosk.'; return }",
      "}",
    ] : []),
    "$nextRailNotice = [DateTimeOffset]::MinValue",
    "while ($true) {",
    "  $ports = @([IO.Ports.SerialPort]::GetPortNames())",
    "$bluetoothPorts = @(Get-CimInstance Win32_PnPEntity -Filter \"PNPClass = 'Ports'\" -ErrorAction SilentlyContinue |",
    "  Where-Object { $_.Name -match 'Bluetooth' -and $_.Name -match '\\((COM\\d+)\\)' } | ForEach-Object { [regex]::Match($_.Name, '\\((COM\\d+)\\)').Groups[1].Value })",
    "$choices = @(foreach ($name in ($ports | Where-Object { $_ -notin $bluetoothPorts })) {",
    "  try { $detectedStatus = Get-RailStatusOnCom $name 3 } catch { continue }",
    "  if ($detectedStatus -and (-not $physicalCode -or $detectedStatus.Code -eq $physicalCode)) {",
    "    [PSCustomObject]@{ Name = $name; Status = $detectedStatus }",
    "  }",
    "})",
    "  if ($choices) { break }",
    "  if ([DateTimeOffset]::UtcNow -ge $nextRailNotice) {",
    "    Say 'CHU Y' ('Chưa nhận RailCam qua USB. Cổng thấy: ' + $(if ($ports) { $ports -join ', ' } else { 'không có' }) + '. Đang tự thử lại; kiểm tra cáp, bấm Reset hoặc đóng serial monitor. Nhấn Ctrl+C để kết thúc.')",
    "    $nextRailNotice = [DateTimeOffset]::UtcNow.AddSeconds(30)",
    "  }",
    "  Start-Sleep -Seconds 5",
    "}",
    "if ($choices.Count -eq 1) {",
    "  $provisioningCom = $choices[0].Name",
    "  Say 'OK' ('Đã tự chọn cổng ' + $provisioningCom + ' · ' + $choices[0].Status.Code)",
    "} else {",
    "  for ($i = 0; $i -lt $choices.Count; $i++) {",
    "    $item = $choices[$i]",
    "    Write-Host ('  {0}. {1} · {2} · {3}' -f ($i + 1), $item.Name, $item.Status.Code, $item.Status.Ip)",
    "  }",
    "  do {",
    "    $portChoice = (Read-Host 'Nhập số thứ tự của cổng COM (0: hủy)').Trim()",
    "    if ($portChoice -in '', '0') { return }",
    "    $portNumber = 0",
    "    $validPort = [int]::TryParse($portChoice, [ref]$portNumber) -and $portNumber -ge 1 -and $portNumber -le $choices.Count",
    "    if (-not $validPort) { Say 'CHU Y' ('Chọn một số từ 1 đến ' + $choices.Count + '.') }",
    "  } until ($validPort)",
    "  $provisioningCom = $choices[$portNumber - 1].Name",
    "}",
    "$before = ($choices | Where-Object Name -eq $provisioningCom).Status",
    "$profileDevice = $expectedDevice",
    "$expectedDevice = $before.Code",
    ...(useLaptopHotspot ? RAIL_HOTSPOT_NETWORK : [
      "$ssid = Read-Host 'Tên Wi-Fi 2,4 GHz (Enter để giữ mạng đang dùng)'",
      "$wpass = ''",
      "if ($ssid) {",
      "  if ($ssid -match '[|\\r\\n]' -or [Text.Encoding]::UTF8.GetByteCount($ssid) -gt 32) { Say 'LOI' 'Tên Wi-Fi không hợp lệ.'; return }",
      "  $wifiKey = Read-Host 'Mật khẩu Wi-Fi (Enter nếu mạng mở)' -AsSecureString",
      "  $wpass = [Net.NetworkCredential]::new('', $wifiKey).Password",
      "  $wifiKey.Dispose()",
      "  if ($wpass -match '[\\r\\n]' -or $wpass.Length -gt 63 -or ($wpass.Length -gt 0 -and $wpass.Length -lt 8)) { Say 'LOI' 'Mật khẩu Wi-Fi phải có 8–63 ký tự hoặc để trống.'; return }",
      "}",
    ]),
    "function Get-SelectedRailInfo {",
    "  $current = Get-RailStatusOnCom $provisioningCom 1",
    "  if (-not $current -or $current.Code -ne $expectedDevice -or $current.Ip -notmatch $isIp) { throw 'RailCam đã đổi hoặc chưa vào mạng.' }",
    "  $info = Invoke-RestMethod ('http://' + $current.Ip + '/api/info') -MaximumRedirection 0 -TimeoutSec 5",
    "  if ($info.deviceCode -ne $current.Code -or $info.ipAddress -ne $current.Ip -or $info.kioskUrl -ne $current.Kiosk -or $info.mac -notmatch '^([0-9a-f]{2}:){5}[0-9a-f]{2}$') { throw 'Không xác minh được mã, MAC và địa chỉ Kiosk của mạch.' }",
    "  return $info",
    "}",
    "if (-not $isIp) { $isIp = '^((25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(25[0-5]|2[0-4]\\d|1?\\d?\\d)$' }",
    "if ($expectedMac -and $before.Ip -match $isIp) {",
    "  try { $initialInfo = Get-SelectedRailInfo } catch { $initialInfo = $null }",
    "  if ($initialInfo -and ($initialInfo.mac -replace ':', '') -ne $expectedMac) { Say 'LOI' 'Cổng COM đang thuộc mạch khác MAC của hồ sơ.'; return }",
    "}",
    "$started = [DateTimeOffset]::UtcNow",
    ...(useLaptopHotspot ? RAIL_HOTSPOT_SERIAL : RAIL_SERIAL),
    "$wpass = ''",
    "try { $hardware = Get-SelectedRailInfo } catch { Say 'LOI' ('Không đọc được MAC từ RailCam qua mạng LAN. ' + $_.Exception.Message); return }",
    "if ($expectedMac -and ($hardware.mac -replace ':', '') -ne $expectedMac) { Say 'LOI' 'Mạch vừa nối khác MAC của hồ sơ. Kiểm tra lại cổng COM.'; return }",
    ...(prepared ? [
      "function Confirm-RailBinding($prompt) {",
      "  while ($true) {",
      "    $answer = ([string](Read-Host $prompt)).Trim()",
      "    if ($answer -eq '1') { return $true }",
      "    if ($answer -eq '0') { Say 'CHU Y' 'Đã hủy thao tác ghép mạch.'; return $false }",
      "    Say 'CHU Y' 'Nhập 1 rồi nhấn Enter để tiếp tục, hoặc nhập 0 để hủy.'",
      "  }",
      "}",
      "$profileCode = " + psQuote(deviceCode),
      "$bindingAction = if ($profileCode) { 'Ghép ' + $hardware.mac + ' với hồ sơ ' + $profileCode } else { 'Đăng ký tự động mạch ' + $hardware.mac }",
      "if (-not (Confirm-RailBinding ($bindingAction + ' trên ' + $expectedKioskCode + '. 1: xác nhận ghép, 0: hủy'))) { return }",
      "$bindingUrl = " + psQuote(binding.url),
      "$bindingTicket = " + psQuote(masked ? MASK : binding.ticket),
      "if (-not $bindingTicket) { return }",
      "Add-Type -AssemblyName System.Net.Http",
      "function Send-RailBinding($url, $json) {",
      "  $handler = [Net.Http.HttpClientHandler]::new()",
      "  $handler.AllowAutoRedirect = $false",
      "  $client = [Net.Http.HttpClient]::new($handler)",
      "  $client.Timeout = [TimeSpan]::FromSeconds(15)",
      "  $content = [Net.Http.StringContent]::new($json, [Text.Encoding]::UTF8, 'application/json')",
      "  $response = $null",
      "  try {",
      "    $response = $client.PostAsync($url, $content).GetAwaiter().GetResult()",
      "    $raw = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()",
      "    $result = $null",
      "    if ($raw) { try { $result = ConvertFrom-Json -InputObject $raw -ErrorAction Stop } catch { } }",
      "    return [PSCustomObject]@{ Ok = $response.IsSuccessStatusCode; Status = [int]$response.StatusCode; Body = $result }",
      "  } finally {",
      "    if ($response) { $response.Dispose() }",
      "    $content.Dispose()",
      "    $client.Dispose()",
      "  }",
      "}",
      "$reuseOwnerId = $null",
      "while ($true) {",
      "  $payload = @{ ticket = $bindingTicket; mac = $hardware.mac }",
      "  if ($reuseOwnerId) { $payload.reuseOwnerId = $reuseOwnerId }",
      "  $bindingBody = $payload | ConvertTo-Json -Compress",
      "  try { $reply = Send-RailBinding $bindingUrl $bindingBody }",
      "  catch { Say 'LOI' ('Không gọi được máy chủ để ghép mạch: ' + $_.Exception.GetBaseException().Message); return }",
      "  if ($reply.Ok) {",
      "    $bound = $reply.Body",
      "    $boundMac = $bound.data.mac -replace '[:-]', ''",
      "    if (-not $bound.success -or $boundMac -ne ($hardware.mac -replace '[:-]', '') -or $bound.data.kioskId -ne $expectedKioskId -or ($profileCode -and $bound.data.deviceCode -ne $profileCode)) { Say 'LOI' 'Máy chủ chưa xác nhận ghép đúng mạch và Kiosk.'; return }",
      "    break",
      "  } else {",
      "    $failure = $reply.Body",
      "    $reason = $failure.message",
      "    if ($reply.Status -eq 409 -and $failure.boardOwnerId) {",
      "      Say 'CHU Y' $reason",
      "      if ($failure.canReuse) {",
      "        if (-not (Confirm-RailBinding '1: dùng lại mạch cho hồ sơ đang cài, 0: hủy')) { return }",
      "        $reuseOwnerId = $failure.boardOwnerId",
      "      } else {",
      "        $reuseOwnerId = $null",
      "        if (-not (Confirm-RailBinding '1: kiểm tra lại sau khi thu hồi và dừng tác vụ, 0: hủy')) { return }",
      "      }",
      "      try { $connected = Get-SelectedRailInfo } catch { $connected = $null }",
      "      if ($connected.mac -ne $hardware.mac) { Say 'LOI' 'Mạch trên cổng COM đã thay đổi hoặc ngắt kết nối.'; return }",
      "      continue",
      "    }",
      "    if ($reason -notmatch 'Lệnh ghép không còn hiệu lực') {",
      "      if (-not $reason) { $reason = 'Máy chủ trả HTTP ' + $reply.Status + ' mà không có thông báo ghép mạch.' }",
      "      Say 'LOI' ('Không ghép được mạch. ' + $reason); return",
      "    }",
      "    Say 'CHU Y' 'Mạch đã nối mạng nhưng mã ghép đã hết hạn. Trên Web, ở Bước 3 của đúng hồ sơ, mở Xem nội dung lệnh rồi chọn Sao chép mã ghép mới.'",
      "    $replacement = Read-Host 'Dán mã ghép mới rồi nhấn Enter (Enter để hủy)' -AsSecureString",
      "    if (-not $replacement.Length) { return }",
      "    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($replacement)",
      "    try { $bindingTicket = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim() }",
      "    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }",
      "    $reuseOwnerId = $null",
      "  }",
      "}",
      "$expectedDevice = $bound.data.deviceCode",
      "if ($expectedDevice -notmatch '^(RailCam-[0-9a-f]{4}(-[0-9]+)?|CTRL-[0-9a-f-]{36})$') { Say 'LOI' 'Máy chủ trả mã controller không hợp lệ.'; return }",
      "Say 'OK' ('Kiosk sẽ nhận mạch ' + $hardware.deviceCode + ' theo mã hồ sơ ' + $expectedDevice + '.')",
    ] : ["$expectedDevice = $profileDevice"]),
    "$registration = $registrationPath + [Uri]::EscapeDataString($expectedDevice)",
    "$telemetryUrl = $local + '/api/telemetry/latest?mac=' + [Uri]::EscapeDataString($hardware.mac)",
    "function Get-RailSignal {",
    "  try { $snap = (Invoke-RestMethod $telemetryUrl -MaximumRedirection 0 -TimeoutSec 5).data }",
    "  catch { if ([int]$_.Exception.Response.StatusCode -eq 404) { return }; throw }",
    "  if ($snap.deviceCode -eq $expectedDevice -and $snap.mac -eq $hardware.mac) { return $snap }",
    "}",
    "function Watch-RailConnection($firstSignal) {",
    "  Say 'OK' ('Đang theo dõi ' + $expectedDevice + ' · MAC ' + $hardware.mac + ' · ' + $provisioningCom + '. Nhấn Ctrl+C để dừng theo dõi.')",
    "  $lastSignalAt = [DateTimeOffset]$firstSignal.receivedAt",
    "  $lastStatus = ''",
    "  $lastReport = ''",
    "  while ($true) {",
    "    $report = ''",
    "    $mark = 'CHU Y'",
    "    try {",
    "      $state = Invoke-RestMethod $registration -MaximumRedirection 0 -TimeoutSec 5",
    "      $status = switch ($state.edgeState) {",
    "        'Approved' { 'Đã duyệt' }; 'Online' { 'Trực tuyến' }; 'Pending' { 'Chờ duyệt' };",
    "        'Rejected' { 'Bị từ chối' }; 'Revoked' { 'Đã thu hồi' }; 'Maintenance' { 'Đang bảo trì' };",
    "        default { 'Đang chờ đăng ký' }",
    "      }",
    "      if ($status -ne $lastStatus) { Say 'KIOSK' ('{0:HH:mm:ss} · {1}' -f (Get-Date), $status); $lastStatus = $status }",
    "      if ($state.edgeState -in 'Approved','Online') {",
    "        $signal = Get-RailSignal",
    "        if ($signal -and [DateTimeOffset]$signal.receivedAt -gt $lastSignalAt) {",
    "          $lastSignalAt = [DateTimeOffset]$signal.receivedAt",
    "          Say 'TIN HIEU' ('{0:HH:mm:ss} · {1} · IP {2} · {3} giá trị' -f $lastSignalAt.LocalDateTime, $expectedDevice, $signal.ipAddress, @($signal.readings).Count)",
    "        }",
    "        if (([DateTimeOffset]::UtcNow - $lastSignalAt).TotalSeconds -ge 20) { $report = ('20 giây trở lên chưa có tín hiệu mới. Lần cuối: {0:HH:mm:ss}. Kiểm tra nguồn mạch và Wi-Fi.' -f $lastSignalAt.LocalDateTime) }",
    "      }",
    "    } catch { $mark = 'LOI'; $report = 'Không đọc được trạng thái hoặc tín hiệu tại Kiosk: ' + $_.Exception.Message }",
    "    if ($report -and $report -ne $lastReport) { Say $mark ('{0:HH:mm:ss} · {1}' -f (Get-Date), $report) }",
    "    $lastReport = $report",
    "    Start-Sleep -Seconds 5",
    "  }",
    "}",
    "$nextSignalNotice = [DateTimeOffset]::UtcNow.AddSeconds(30)",
    "$announcedPending = $false",
    "$lastBlockedState = ''",
    "$snapshot = $null",
    "Say 'OK' ('Đang chờ Kiosk xác nhận đăng ký và tín hiệu mới từ ' + $expectedDevice + '. Nhấn Ctrl+C để kết thúc.')",
    "do {",
    "  try {",
    "    $state = Invoke-RestMethod $registration -MaximumRedirection 0 -TimeoutSec 5",
    "    if ($state -and [DateTimeOffset]$state.reportedAt -ge $started) {",
    "      if ($state.edgeState -eq 'Pending' -and -not $announcedPending) {",
    "        Say 'OK' ('Máy chủ đã nhận đăng ký ' + $expectedDevice + '. Bấm Làm mới và Duyệt trên Web. Lệnh đang chờ tín hiệu của mạch.')",
    "        $announcedPending = $true",
    "      }",
    "      if ($state.edgeState -in 'Rejected','Revoked','Maintenance') {",
    "        if ($lastBlockedState -ne $state.edgeState) { Say 'LOI' ('Máy chủ báo ' + $state.edgeState + '. Kiểm tra hồ sơ Controller trên Web; lệnh vẫn chờ để thử lại.') }",
    "        $lastBlockedState = $state.edgeState",
    "      } else { $lastBlockedState = '' }",
    "      if ($state.edgeState -in 'Approved','Online') {",
    "        $snapshot = Get-RailSignal",
    "        if ($snapshot -and [DateTimeOffset]$snapshot.receivedAt -ge $started) { break }",
    "      }",
    "    }",
    "  } catch { Say 'CHU Y' ('Chưa đọc được kết quả kết nối từ Kiosk: ' + $_.Exception.Message) }",
    "  if ([DateTimeOffset]::UtcNow -ge $nextSignalNotice) {",
    "    Say 'CHU Y' ('Vẫn đang chờ Kiosk xác nhận hoặc tín hiệu mới từ ' + $expectedDevice + '. Kiểm tra trạng thái trên Web và kết nối của mạch.')",
    "    $nextSignalNotice = [DateTimeOffset]::UtcNow.AddSeconds(30)",
    "  }",
    "  Start-Sleep -Seconds 5",
    "} while ($true)",
    "if ($snapshot -and [DateTimeOffset]$snapshot.receivedAt -ge $started) {",
    "  Say 'OK' ('Kiosk đã nhận tín hiệu mới từ ' + $expectedDevice + '.')",
    "  Watch-RailConnection $snapshot",
    "  return",
    "}",
  ];
  if (prepared && masked) return "# Bước 3: xem trước lệnh nối RailCam\n& { Write-Warning 'Bản xem trước không thể chạy. Bấm Sao chép lệnh trên Web để nhận mã ghép và lệnh nạp.' }";
  const flash = flashFirmware ? firmwareLines({ kind: "rail", firmwareDir, combined: true }) : [];
  return [flashFirmware ? "# Bước 3: lấy code mới, nạp RailCam rồi nối với Kiosk" : reconnect ? "# Nối lại RailCam vào Kiosk đích" : "# Nối RailCam vào Kiosk",
    "& {", ...flash.map(line => "  " + line),
    ...body.map(line => line === "'@" ? line : "  " + line), "}"].join("\n");
}

export function deviceOnboardingScript({ kioskId, kioskCode, profileCode, port = KIOSK_PORT, firmwareDir = "", backendUrl, wifiName, wifiPassword, bindingUrl, ticket, masked = false }) {
  if (!kioskId || !kioskCode || !isPreparedControllerCode(profileCode) || !isKioskPort(port)
      || !isBackendUrl(backendUrl) || !isBackendUrl(bindingUrl) || (!ticket && !masked)
      || !isWifiName(wifiName) || !isWifiPassword(wifiPassword) || wifiPassword.length < 8 || wifiPassword.includes("|")) return "";
  const lines = [
    "$ErrorActionPreference = 'Stop'",
    "function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    "$profileCode = " + psQuote(profileCode),
    "$expectedKioskId = " + psQuote(kioskId),
    "$expectedKioskCode = " + psQuote(kioskCode),
    "$kioskPort = " + Number(port),
    "$bindingUrl = " + psQuote(bindingUrl),
    "$bindingTicket = " + psQuote(masked ? MASK : ticket),
    "$ssid = " + psQuote(wifiName),
    "$wpass = " + psQuote(masked ? MASK : wifiPassword),
    ...KIOSK_SESSION_HELPER,
    ...FIND_RUNNING_KIOSK,
    "# 1. Lấy firmware Device Controller, build và nạp đúng cổng COM",
    ...firmwareLines({ kind: "device", firmwareDir, combined: true }),
    "# 2. Xác minh Kiosk và đọc mã/MAC mạch qua USB",
    "$preferredKioskPort = $kioskPort",
    "$kioskPort = Find-RunningKioskPort $preferredKioskPort",
    "if (-not $kioskPort) { return }",
    "$cfg = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1",
    "$ip = if ($cfg) { $cfg.IPv4Address.IPAddress } else { '' }",
    "if (-not $ip) { Say 'LOI' 'Máy chạy Kiosk chưa có IP LAN.'; return }",
    "function Read-DeviceInfo($name) {",
    "  $portObj = [IO.Ports.SerialPort]::new($name, 115200)",
    "  $portObj.ReadTimeout = 1000; $portObj.WriteTimeout = 2000",
    "  try {",
    "    $portObj.Open(); Start-Sleep -Seconds 2; $portObj.DiscardInBuffer()",
    "    $portObj.WriteLine('device-info')",
    "    $deadline = (Get-Date).AddSeconds(8)",
    "    while ((Get-Date) -lt $deadline) {",
    "      try { $line = $portObj.ReadLine().Trim() } catch [TimeoutException] { continue }",
    "      if ($line -match '^DEVICE_INFO\\|([^|]+)\\|([0-9A-Fa-f:]{17})\\|([^|]*)\\|([^|]*)\\|([^|]*)$') {",
    "        return [PSCustomObject]@{ Code=$Matches[1]; Mac=$Matches[2]; Ip=$Matches[3]; Link=$Matches[4]; Kiosk=$Matches[5] }",
    "      }",
    "    }",
    "  } finally { $portObj.Dispose() }",
    "}",
    "$board = $null",
    "while (-not $board) {",
    "  try { $board = Read-DeviceInfo $com } catch { }",
    "  if (-not $board) { Say 'CHU Y' ('Chưa nhận Device Controller ở ' + $com + '. Bấm Reset hoặc kiểm tra cáp; tự thử lại sau 5 giây. Ctrl+C để dừng.'); Start-Sleep -Seconds 5 }",
    "}",
    "if ($board.Mac -notmatch '^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$') { Say 'LOI' 'MAC mạch không hợp lệ.'; return }",
    "Say 'OK' ('Đã nhận ' + $board.Code + ' · MAC ' + $board.Mac + ' qua ' + $com)",
    "# 3. Giữ MAC cho đúng hồ sơ đã chọn trên BE",
    "$reuseOwnerId = $null",
    "while ($true) {",
    "  $payload = @{ticket=$bindingTicket;mac=$board.Mac}",
    "  if ($reuseOwnerId) { $payload.reuseOwnerId = $reuseOwnerId }",
    "  try { $bound = (Invoke-RestMethod $bindingUrl -Method Post -ContentType 'application/json' -Body ($payload | ConvertTo-Json -Compress) -TimeoutSec 15 -ErrorAction Stop).data; break }",
    "  catch {",
    "    $failure = $null; try { $failure = $_.ErrorDetails.Message | ConvertFrom-Json -ErrorAction Stop } catch { }",
    "    if ($failure.boardOwnerId) {",
    "      Say 'CHU Y' $failure.message",
    "      $prompt = if ($failure.canReuse) { 'Nhập 1 để xác nhận dùng lại MAC cho hồ sơ này, 0 để hủy' } else { 'Thu hồi hồ sơ cũ trên Web; nhập 1 để kiểm tra lại, 0 để hủy' }",
    "      if ((Read-Host $prompt).Trim() -ne '1') { return }",
    "      $reuseOwnerId = if ($failure.canReuse) { $failure.boardOwnerId } else { $null }",
    "      continue",
    "    }",
    "    if ($failure.message -match 'Lệnh ghép không còn hiệu lực') {",
    "      Say 'CHU Y' 'Mã ghép hết hạn. Trên Web, chọn Sao chép mã ghép mới của đúng hồ sơ rồi dán vào đây.'",
    "      $bindingTicket = (Read-Host 'Mã ghép mới (Enter để hủy)').Trim()",
    "      if (-not $bindingTicket) { return }",
    "      $reuseOwnerId = $null; continue",
    "    }",
    "    Say 'LOI' ('Không ghép được MAC với hồ sơ. ' + $(if ($failure.message) { $failure.message } else { $_.Exception.Message })); return",
    "  }",
    "}",
    "if ($bound.deviceCode -ne $profileCode -or $bound.kioskId -ne $expectedKioskId -or ($bound.mac -replace '[:-]', '') -ne ($board.Mac -replace '[:-]', '')) { Say 'LOI' 'Máy chủ chưa xác nhận đúng hồ sơ, MAC và Kiosk.'; return }",
    "Say 'OK' ('Đã giữ MAC ' + $board.Mac + ' cho ' + $profileCode)",
    "# 4. Đặt mã hồ sơ và Wi-Fi/Kiosk qua USB, không cần đổi Wi-Fi laptop sang AP của mạch",
    "$portObj = [IO.Ports.SerialPort]::new($com, 115200)",
    "$portObj.ReadTimeout = 1000; $portObj.WriteTimeout = 3000",
    "try {",
    "  $portObj.Open(); Start-Sleep -Seconds 2; $portObj.DiscardInBuffer()",
    "  if ($board.Code -ne $profileCode) {",
    "    $portObj.WriteLine('profile ' + $profileCode)",
    "    $reply = $portObj.ReadExisting(); Start-Sleep -Milliseconds 800; $reply += $portObj.ReadExisting()",
    "    if ($reply -notmatch 'PROFILE_SAVED') { Say 'LOI' ('Mạch chưa nhận mã hồ sơ. ' + $reply); return }",
    "  }",
    "} finally { $portObj.Dispose() }",
    "Start-Sleep -Seconds 3",
    "$portObj = [IO.Ports.SerialPort]::new($com, 115200)",
    "$portObj.ReadTimeout = 1000; $portObj.WriteTimeout = 3000",
    "try {",
    "  $portObj.Open(); Start-Sleep -Seconds 2; $portObj.DiscardInBuffer()",
    "  $portObj.WriteLine('wifi-hotspot http://' + $ip + ':' + $kioskPort + '|' + $ssid + '|' + $wpass)",
    "  $reply = $portObj.ReadExisting(); Start-Sleep -Milliseconds 800; $reply += $portObj.ReadExisting()",
    "  if ($reply -notmatch 'HOTSPOT_SAVED') { Say 'LOI' ('Mạch chưa nhận Wi-Fi/Kiosk. ' + $reply); return }",
    "} finally { $portObj.Dispose() }",
    "$wpass = ''",
    "# 5. Chờ đăng ký, duyệt và tín hiệu mới từ đúng mạch",
    "$registration = 'http://127.0.0.1:' + $kioskPort + '/api/health/controller-registration/' + [Uri]::EscapeDataString($profileCode)",
    "$telemetry = 'http://127.0.0.1:' + $kioskPort + '/api/telemetry/latest?mac=' + [Uri]::EscapeDataString($board.Mac)",
    "$started = [DateTimeOffset]::UtcNow",
    "Say 'OK' ('Đang chờ ' + $profileCode + ' đăng ký. Khi hiện Chờ duyệt, bấm Duyệt trên Web. Ctrl+C để dừng theo dõi.')",
    "while ($true) {",
    "  try {",
    "    $state = Invoke-RestMethod $registration -TimeoutSec 5",
    "    if ($state.edgeState -eq 'Pending') { Say 'KIOSK' 'Đã đăng ký, đang chờ Duyệt trên Web.' }",
    "    if ($state.edgeState -in 'Approved','Online') {",
    "      $snap = (Invoke-RestMethod $telemetry -TimeoutSec 5).data",
    "      if ($snap.deviceCode -eq $profileCode -and ($snap.mac -replace '[:-]', '') -eq ($board.Mac -replace '[:-]', '') -and [DateTimeOffset]$snap.receivedAt -ge $started) {",
    "        Say 'OK' ('Kiosk đã nhận tín hiệu mới từ ' + $profileCode + ' · ' + $board.Mac); break",
    "      }",
    "    }",
    "  } catch { Say 'CHU Y' ('Đang chờ Kiosk hoặc tín hiệu mới: ' + $_.Exception.Message) }",
    "  Start-Sleep -Seconds 5",
    "}",
  ];
  return ["# CrabSense Bước 3: nạp và nối Device Controller vào hồ sơ đã chọn", "& {", ...lines.map(line => "  " + line), "}"].join("\n");
}
