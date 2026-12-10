// 2026-12-03 15:20 (+07): thêm Bước 2 mở cổng Kiosk trong tường lửa (lệnh openPortScript), đánh lại số bước 3 và 4.
// 2026-12-03 14:45 (+07): thêm bước "controller đang gửi tín hiệu" và lệnh kiểm tra kết nối (Bước 3) tự chỉ ra chỗ nghẽn: Kiosk, mạng Public/tường lửa, địa chỉ Kiosk trong mạch, bản tin tới Kiosk.
// 2026-12-03 13:50 (+07): lệnh nối Kiosk và nạp firmware khung ray lấy nhánh main (nhánh feat/rail-device-flow đã gộp vào main, nội dung giống hệt).
// 2026-12-02 21:40 (+07): các bước nối controller khung ray và cách tự nhận biết bước nào đã xong.
import { RAIL_HOTSPOT_NETWORK, RAIL_HOTSPOT_SERIAL } from "./railHotspotScript.js";

export const KIOSK_PORT = 8090;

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
export const isControllerOfKind = (kind, code) => !isPreparedControllerCode(code)
  && (kind === "rail" ? isRailController(code) : Boolean(code) && !isRailController(code));

export function selectKioskControllers(controllers, kioskId, kind) {
  const assigned = kioskId ? controllers.filter(controller => controller.kioskId === kioskId) : [];
  return {
    registered: assigned.filter(controller => isDeviceCode(controller.deviceCode) && isControllerOfKind(kind, controller.deviceCode)),
    prepared: assigned.filter(controller => isPreparedControllerCode(controller.deviceCode)),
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
  const rails = controllers.filter(item => isControllerOfKind(kind, item.deviceCode) && (!scope ||
    (scope.kioskId && scope.deviceCode && item.kioskId === scope.kioskId && item.deviceCode.toLowerCase() === scope.deviceCode.toLowerCase())));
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
  "$pattern = '(RailCam-[0-9A-Fa-f]{4}) ip (.+?) kiosk (\\S+)'",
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
  "if (-not $ports) { $ports = @([IO.Ports.SerialPort]::GetPortNames()) }",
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
  "    $choices = if ($ssid) { 'Enter/1: giữ Wi-Fi và tiếp tục nối Kiosk, 2: thiết lập lại Wi-Fi, 0: hủy' } else { 'Enter/1: giữ Wi-Fi và tiếp tục nối Kiosk, 0: hủy' }",
  "    $railChoice = (Read-Host $choices).Trim()",
  "    if ($railChoice -notin '', '1' -and -not ($railChoice -eq '2' -and $ssid)) { Say 'CHU Y' 'Đã dừng cấu hình mạch.'; return }",
  "    $writeWifi = $railChoice -eq '2'",
  "  }",
  "  if ($writeWifi) {",
  "    if (-not $status.SsidHex) { Say 'LOI' 'Firmware chưa hỗ trợ xác nhận tên Wi-Fi. Cập nhật firmware RailCam rồi thử lại.'; return }",
  "    $expectedSsid = [BitConverter]::ToString([Text.Encoding]::UTF8.GetBytes($ssid)).Replace('-', '')",
  "    $port.WriteLine('wifi ' + $ssid + '|' + $wpass)",
  "    Start-Sleep -Milliseconds 800",
  "    if ($port.ReadExisting() -notmatch 'da luu wifi') { Say 'LOI' 'Mạch chưa báo đã lưu Wi-Fi.'; return }",
  "    $port.Dispose(); $port = $null",
  "    $resetChoice = (Read-Host 'Bấm Reset trên RailCam, rồi nhấn Enter để xác nhận mạng mới, hoặc 0 để dừng').Trim()",
  "    if ($resetChoice -eq '0') { return }",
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
    "$body = @{ ssid = $ssid; password = $wpass; kioskUrl = ('http://' + $ip + ':8090') } | ConvertTo-Json",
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
  "  $roots = @(foreach ($drive in $drives) { foreach ($name in 'Espressif', 'esp', 'esp-idf') { Join-Path $drive $name } }) + @((Join-Path $HOME '.espressif'), (Join-Path $HOME 'esp'), $env:IDF_PATH, $env:IDF_TOOLS_PATH)",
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
  "  if (-not (Need 'eim' 'công cụ cài ESP-IDF' 'Espressif.EIM-CLI' $installApproved)) { return }",
  "  if (-not $installApproved -and (Read-Host 'Tải và cài ESP-IDF 6.3 cho ESP32-P4? (Y/N)') -notmatch '^[Yy]') { return }",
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
  "function Confirm-RunningKiosk($port) {",
  "  try { $session = Invoke-RestMethod ('http://127.0.0.1:' + $port + '/api/health/kiosk-session') -MaximumRedirection 0 -TimeoutSec 8 -ErrorAction Stop }",
  "  catch {",
  "    $state = ''; try { $state = ($_.ErrorDetails.Message | ConvertFrom-Json -ErrorAction Stop).state } catch { }",
  "    if ($state -eq 'CredentialRejected') { Say 'LOI' 'Kiosk đang chạy nhưng khóa bị từ chối hoặc đã thu hồi. Dừng tiến trình cũ rồi đăng ký đúng Kiosk.'",
  "    } elseif ($state -eq 'NotConfigured') { Say 'LOI' 'Kiosk đang chạy chưa có khóa hoặc địa chỉ máy chủ hợp lệ. Dùng địa chỉ HTTPS của hệ thống.'",
  "    } elseif ($state -eq 'CloudUnavailable') { Say 'LOI' 'Kiosk đang chạy nhưng chưa xác minh được với máy chủ.'",
  "    } else { Say 'LOI' 'Cổng đang có tiến trình nhưng chưa xác minh được Kiosk. Dừng tiến trình cũ và chạy lại Bước 1 với bản Kiosk mới.' }",
  "    return $false",
  "  }",
  "  if (-not (Test-ExpectedKiosk $session)) { Say 'LOI' ('Cổng ' + $port + ' đang phục vụ ' + $session.kioskCode + ', cần ' + $expectedKioskCode + '. Kiểm tra lại cổng của Kiosk đã chọn.'); return $false }",
  "  Say 'OK' ('Đã xác minh ' + $session.kioskCode + ' đang chạy trên máy này.')",
  "  return $true",
  "}",
];

// 2026-12-02 21:55 (+07): tách lệnh thành hai phần (part "kiosk": tải, đăng ký, chạy Kiosk; part "controller": nối mạch); "all" giữ cả hai.
// 2026-12-02 21:55 (+07): bọc toàn bộ lệnh trong & { ... } và đặt else/elseif cùng dòng với } để dán từng dòng vào PowerShell không bị cắt đứt.
export function setupScript({ backendUrl, kioskDir = DEFAULT_KIOSK_DIR, code = "", kioskId = "", kioskCode = "", deviceCode = "", wifiName = "", wifiPassword = "", masked = false, kind = "rail", part = "all" }) {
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
    "$expectedKioskId = " + psQuote(kioskId),
    "$expectedKioskCode = " + psQuote(kioskCode),
    "$expectedDevice = " + psQuote(isDeviceCode(deviceCode) ? deviceCode : ""),
    ...(doKiosk ? ["$code = " + psQuote(masked && pass ? MASK : pass)] : []),
    ...(doController ? ["$ssid = " + psQuote(ssid), "$wpass = " + psQuote(masked && wpass ? MASK : wpass)] : []),
    "function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    ...KIOSK_SESSION_HELPER,
    "$home2 = Join-Path $HOME 'CrabSense\\CrabSenseKiosk'",
  ];
  if (doKiosk) {
    body.push(
      "# Nếu Kiosk đang chạy, hỏi trước khi tải hoặc cập nhật mã nguồn",
      "$portWasInUse = [bool](Get-NetTCPConnection -LocalPort 8090 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1)",
      "$keepRunning = $false",
      "if ($portWasInUse) {",
      "  $verified = Confirm-RunningKiosk 8090",
      "  $choices = if ($verified) { 'Enter/1: dùng Kiosk đang chạy, 2: thiết lập lại, 0: hủy' } else { '2: kiểm tra lại sau khi đóng tiến trình cũ, 0: hủy' }",
      "  $kioskChoice = (Read-Host $choices).Trim()",
      "  if ($verified -and $kioskChoice -in '', '1') {",
      "    $keepRunning = $true",
      "  } elseif ($kioskChoice -eq '2') {",
      "    while (Get-NetTCPConnection -LocalPort 8090 -State Listen -ErrorAction SilentlyContinue) {",
      "      $portChoice = (Read-Host 'Đóng cửa sổ Kiosk cũ hoặc dừng tiến trình dùng cổng 8090. Enter: kiểm tra lại, 0: hủy').Trim()",
      "      if ($portChoice -eq '0') { Say 'CHU Y' 'Đã dừng thiết lập Kiosk.'; return }",
      "    }",
      "  } else { Say 'CHU Y' 'Đã dừng thiết lập Kiosk.'; return }",
      "}",
      "if (-not $keepRunning) {",
      "$cloudUri = [Uri]$be",
      "if (-not $cloudUri.IsAbsoluteUri -or ($cloudUri.Scheme -ne 'https' -and -not $cloudUri.IsLoopback) -or $cloudUri.UserInfo -or $cloudUri.Query -or $cloudUri.Fragment) { Say 'LOI' 'Kiosk cần địa chỉ HTTPS của máy chủ. HTTP chỉ dùng được khi máy chủ chạy trên chính máy này.'; return }",
      "$repo = " + psQuote(KIOSK_REPO),
      "# 0. Tìm thư mục Kiosk trên máy này; không thấy thì tải từ GitHub",
      ...NEED_HELPER,
      "if (-not (Need 'git' 'git' 'Git.Git')) { Say 'LOI' 'Cần git để tải Kiosk. Cài git rồi chạy lại.'; return }",
      "if (-not (Need 'dotnet' '.NET SDK 8' 'Microsoft.DotNet.SDK.8')) { Say 'LOI' 'Cần .NET SDK 8 để chạy Kiosk. Cài xong, mở PowerShell mới và chạy lại.'; return }",
      "$kioskAt = @($dir, (Get-Location).Path, $home2) | Where-Object { $_ -and (Test-Path (Join-Path $_ 'setup-kiosk.ps1')) } | Select-Object -First 1",
      "if ($kioskAt) { $dir = $kioskAt; Say 'OK' ('Thư mục Kiosk: ' + $dir) } else {",
      "  $target = if ($dir) { $dir } else { $home2 }",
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
      "    if ($session -and -not (Test-ExpectedKiosk $session)) { Say 'CHU Y' ('Hồ sơ trên máy thuộc ' + $session.kioskCode + ', cần ' + $expectedKioskCode + '.') }",
      "    if (-not $code -or -not $expectedKioskId) { Say 'LOI' 'Chọn đúng Kiosk trên web, cấp mã mới cho Kiosk đó rồi sao chép lại lệnh.'; return }",
      "    if ($shouldReplaceKey -and (Read-Host ('Nhập 2 để dùng mã mới và thay khóa lưu trên máy bằng khóa của ' + $expectedKioskCode + ', hoặc Enter để hủy')).Trim() -ne '2') { Say 'CHU Y' 'Đã dừng thiết lập Kiosk.'; return }",
      "    powershell -NoProfile -ExecutionPolicy Bypass -File .\\setup-kiosk.ps1 -BeUrl $be -Code $code -ExpectedKioskId $expectedKioskId",
      "    if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Không đăng ký được Kiosk đã chọn. Kiểm tra mã và phiên bản phần mềm Kiosk.'; return }",
      "  }",
      "  [IO.File]::WriteAllText((Join-Path $dir 'be-url.txt'), $be + [Environment]::NewLine)",
      "  Start-Process cmd.exe -ArgumentList '/k', ('set EdgeGateway__BackendUrl=' + $be + '&& dotnet run --urls http://0.0.0.0:8090 --no-launch-profile') -WorkingDirectory $dir",
      "  for ($i = 0; $i -lt 60 -and -not (Get-NetTCPConnection -LocalPort 8090 -State Listen -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Seconds 2 }",
      "  if (-not (Get-NetTCPConnection -LocalPort 8090 -State Listen -ErrorAction SilentlyContinue)) { Say 'LOI' 'Kiosk chưa khởi chạy. Xem lỗi ở cửa sổ Kiosk.'; return }",
      "  if (-not (Confirm-RunningKiosk 8090)) { return }",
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
        "if (-not (Get-NetTCPConnection -LocalPort 8090 -State Listen -ErrorAction SilentlyContinue)) { Say 'LOI' 'Kiosk chưa chạy ở cổng 8090. Chạy lệnh Kiosk (bước 1) trước, để cửa sổ Kiosk mở rồi chạy lại.'; return }",
        "if (-not (Confirm-RunningKiosk 8090)) { return }",
        "$kioskAt = @($dir, (Get-Location).Path, $home2) | Where-Object { $_ -and (Test-Path (Join-Path $_ 'setup-kiosk.ps1')) } | Select-Object -First 1",
        "if ($kioskAt) { $dir = $kioskAt }",
      );
    }
    body.push(...(kind === "device" ? DEVICE_SERIAL : kind === "sensor" ? SENSOR_SERIAL : ["$provisioningCom = ''; $kioskPort = 8090", ...RAIL_STATUS_HELPERS, ...RAIL_SERIAL]));
  }
  body.push(
    "Write-Host ''",
    !doController
      ? "Write-Host 'Xong phần Kiosk. Giữ cửa sổ Kiosk mở, rồi sao chép lệnh mở cổng (bước 2), rồi lệnh nối controller (bước 3).'"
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

export function firmwareScript({ kind = "rail", firmwareDir = "" }) {
  const fw = FIRMWARE[kind];
  if (!fw) return "";
  const dir = String(firmwareDir || "").trim();
  const build = fw.tool === "idf"
    ? [
      "Remove-Item -Recurse -Force sdkconfig, sdkconfig.old, build, dependencies.lock -ErrorAction SilentlyContinue",
      "Invoke-RailIdf set-target esp32p4",
      "if ($LASTEXITCODE -ne 0) { Say 'LOI' 'set-target lỗi. Xem thông báo phía trên.'; return }",
      "Invoke-RailIdf build",
      "if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Build lỗi. Dán thông báo lỗi cuối cho người phụ trách firmware.'; return }",
      "Invoke-RailIdf -p $com flash",
    ]
    : ["if ($pio -eq 'pio') { pio run -t upload --upload-port $com } else { & $pyCmd -m platformio run -t upload --upload-port $com }"];
  const body = [
    "$ErrorActionPreference = 'Continue'",
    "$dir = " + psQuote(dir),
    "function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    "$repo = " + psQuote(fw.repo),
    "$name = " + psQuote(fw.name),
    "$branch = " + psQuote(fw.branch),
    "$marker = " + psQuote(fw.marker),
    ...NEED_HELPER,
    "$installApproved = $false",
    "if (-not (Need 'git' 'git' 'Git.Git')) { Say 'LOI' 'Cần git để tải firmware. Cài git rồi chạy lại.'; return }",
    ...(fw.tool === "idf"
      ? ESP_IDF_SETUP
      : [
        "$pio = $null",
        "if (Get-Command pio -ErrorAction SilentlyContinue) { $pio = 'pio' } else {",
        "  & python --version 2>$null | Out-Null",
        "  if ($LASTEXITCODE -ne 0) { [void](Need 'py' 'Python' 'Python.Python.3.12') }",
        "  $pyCmd = if (Get-Command python -ErrorAction SilentlyContinue) { 'python' } elseif (Get-Command py -ErrorAction SilentlyContinue) { 'py' } else { '' }",
        "  if (-not $pyCmd) { Say 'LOI' 'Cần Python để cài PlatformIO. Mở PowerShell mới sau khi cài Python rồi chạy lại.'; return }",
        "  $a = Read-Host 'Máy chưa có PlatformIO. Tải và cài ngay bằng pip? (Y/N)'",
        "  if ($a -notmatch '^[Yy]') { return }",
        "  & $pyCmd -m pip install platformio",
        "  if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Cài PlatformIO thất bại.'; return }",
        "  $pio = $pyCmd + ' -m platformio'",
        "}",
      ]),
    "$home2 = Join-Path $HOME ('CrabSense\\' + $name)",
    "$at = @($dir, (Get-Location).Path, $home2) | Where-Object { $_ -and (Test-Path (Join-Path $_ $marker)) } | Select-Object -First 1",
    "if ($at) { $dir = $at; Say 'OK' ('Thư mục firmware: ' + $dir) } else {",
    "  $target = if ($dir) { $dir } else { $home2 }",
    "  Say 'OK' ('Chưa có firmware trên máy này, tải về ' + $target)",
    "  git clone $repo $target 2>&1 | Out-Null",
    "  if (-not (Test-Path (Join-Path $target $marker))) { Say 'LOI' 'Không tải được firmware. Kiểm tra mạng hoặc đăng nhập GitHub.'; return }",
    "  $dir = $target",
    "}",
    "Set-Location $dir",
    "git fetch origin 2>&1 | Out-Null",
    "if (git status --porcelain --untracked-files=no) { Say 'CHU Y' 'Thư mục firmware có thay đổi chưa lưu, bỏ qua bước lấy code.' } else { git switch $branch 2>&1 | Out-Null; git pull --ff-only 2>&1 | Out-Null; Say 'OK' ('Firmware: ' + (git log --oneline -1)) }",
    "$ports = @(Get-CimInstance Win32_PnPEntity -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '\\((COM\\d+)\\)' -and $_.Name -notmatch 'Bluetooth' } | ForEach-Object { [void]($_.Name -match '\\((COM\\d+)\\)'); $Matches[1] } | Sort-Object -Unique)",
    "if ($ports.Count -eq 1) { $com = $ports[0]; Say 'OK' ('Mạch ở cổng ' + $com) } else { Say 'CHU Y' ('Cổng COM tìm thấy: ' + ($ports -join ', ')); $com = Read-Host 'Nhập cổng COM của mạch (ví dụ COM3)' }",
    "if ($com -notmatch '^COM\\d+$') { Say 'LOI' 'Cổng COM không hợp lệ. Cắm cáp USB vào mạch rồi chạy lại.'; return }",
    "Say 'OK' 'Đóng mọi cửa sổ monitor serial đang giữ cổng. Bắt đầu build và nạp, mất vài phút...'",
    ...build,
    "if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Nạp firmware thất bại. Kiểm tra cáp USB, cổng COM và cửa sổ monitor đang giữ cổng.'; return }",
    "Write-Host ''",
    "Write-Host 'Nạp xong. Bấm nút reset (hoặc rút rồi cắm lại USB) rồi chạy lệnh nối controller.'",
  ];
  return ["# CrabSense bước 0: nạp firmware cho mạch (chạy một lần; dán vào " + fw.where + ")", "& {", ...body.map(line => "  " + line), "}"].join("\n");
}

// 2026-12-03 15:20 (+07): lệnh mở cổng Kiosk trong tường lửa Windows (Bước 2). Chạy lại nhiều lần không sao: có luật rồi thì bỏ qua.
export const FIREWALL_RULE = "CrabSense Kiosk " + KIOSK_PORT;
export function openPortScript({ port = KIOSK_PORT } = {}) {
  const n = Number(port);
  const rule = "CrabSense Kiosk " + n;
  return [
    "# CrabSense bước 2: mở cổng " + n + " cho mạch gửi dữ liệu vào Kiosk (mở PowerShell bằng Run as administrator, dán vào, bấm Enter)",
    "& {",
    "  $port = " + n,
    "  $rule = " + psQuote(rule),
    "  function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    "  $admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)",
    "  if (-not $admin) { Say 'LOI' 'Cần quyền Administrator. Đóng cửa sổ này, mở PowerShell bằng Run as administrator rồi dán lại lệnh.'; return }",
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
export function checkScript({ kind = "rail", deviceCode = "", boardIp = "", kioskId = "", kioskCode = "", port = KIOSK_PORT } = {}) {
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
    "  $boardIp = " + psQuote(board),
    "  function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    ...KIOSK_SESSION_HELPER.map(line => "  " + line),
    "  # 1. Địa chỉ máy này và Kiosk",
    "  $cfg = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1",
    "  $ip = if ($cfg) { $cfg.IPv4Address.IPAddress } else { '' }",
    "  if ($ip) { Say 'OK' ('IP máy này: ' + $ip) } else { Say 'LOI' 'Không tìm thấy IP LAN. Kiểm tra máy đã nối Wi-Fi.'; return }",
    "  if (-not (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)) { Say 'LOI' ('Kiosk chưa chạy ở cổng ' + $port + '. Chạy lệnh Kiosk (bước 1) rồi kiểm tra lại.'); return }",
    "  if (-not (Confirm-RunningKiosk $port)) { return }",
    "  # 2. Loại mạng và tường lửa: mạng Public thường chặn thiết bị khác gửi vào Kiosk",
    "  $cat = if ($cfg) { (Get-NetConnectionProfile -InterfaceIndex $cfg.InterfaceIndex -ErrorAction SilentlyContinue).NetworkCategory } else { '' }",
    "  if ($cat -eq 'Public') { Say 'CHU Y' 'Wi-Fi này đang ở chế độ Public (mạng công cộng). Tường lửa có thể chặn mạch gửi dữ liệu vào Kiosk. Nên dùng mạng riêng hoặc điện thoại phát Wi-Fi 2,4 GHz, và chạy lại lệnh bước 2 (mở cổng).' } else { Say 'OK' ('Loại mạng: ' + $cat) }",
    "  $open = Get-NetFirewallRule -Enabled True -Direction Inbound -Action Allow -ErrorAction SilentlyContinue | Get-NetFirewallPortFilter -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq [string]$port }",
    "  if ($open) { Say 'OK' ('Tường lửa có luật mở cổng ' + $port) } else { Say 'CHU Y' ('Tường lửa chưa có luật riêng cho cổng ' + $port + '. Nếu bước dưới báo Kiosk không nhận được tín hiệu, mở PowerShell quyền Administrator và chạy: New-NetFirewallRule -DisplayName CrabSenseKiosk -Direction Inbound -Protocol TCP -LocalPort ' + $port + ' -Action Allow -RemoteAddress LocalSubnet') }",
    ...(checkBoard ? [
      "  # 3. Mạch có trả lời và đang trỏ đúng Kiosk không",
      "  if (-not $boardIp) { $boardIp = Read-Host 'IP của mạch (xem cột IP ở bảng Controller tự đăng ký)' }",
      "  if ($boardIp -notmatch '^((25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(25[0-5]|2[0-4]\\d|1?\\d?\\d)$') { Say 'LOI' 'Địa chỉ IP mạch không hợp lệ.'; return }",
      "  try { $info = Invoke-RestMethod ('http://' + $boardIp + '/api/info') -MaximumRedirection 0 -TimeoutSec 6; if ($code -and $info.deviceCode -ne $code) { Say 'LOI' ('IP này thuộc mạch ' + $info.deviceCode + ', cần ' + $code + '.'); return }; $code = $info.deviceCode; Say 'OK' ('Mạch ' + $code + ' trả lời, địa chỉ Kiosk trong mạch: ' + $info.kioskUrl); $want = 'http://' + $ip + ':' + $port; if ($info.kioskUrl -ne $want) { Say 'CHU Y' ('Mạch đang trỏ ' + $info.kioskUrl + ' nhưng Kiosk ở ' + $want + '. Chạy lại lệnh nối controller ở Bước 3.') } } catch { Say 'LOI' ('Không gọi được mạch ' + $boardIp + '. Kiểm tra mạch bật nguồn và cùng Wi-Fi với máy này.'); return }",
    ] : []),
    "  # 4. Kiosk có nhận tín hiệu của controller không",
    "  try { $snap = Invoke-RestMethod ('http://localhost:' + $port + '/api/telemetry/snapshots') -TimeoutSec 6 } catch { Say 'LOI' 'Không đọc được danh sách tín hiệu của Kiosk.'; return }",
    "  $mine = @($snap.data) | Where-Object { $_.deviceCode -eq $code } | Select-Object -First 1",
    "  if ($mine) { $age = [int]((Get-Date).ToUniversalTime() - ([datetime]$mine.receivedAt).ToUniversalTime()).TotalSeconds; if ($age -le 30) { Say 'OK' ('Kiosk đang nhận tín hiệu của ' + $code + ' (' + $age + ' giây trước). Nếu web vẫn Mất kết nối, bấm Làm mới và chờ 1 phút.') } else { Say 'CHU Y' ('Tín hiệu cuối của ' + $code + ' đã ' + $age + ' giây trước. Mạch có thể vừa mất nguồn hoặc mất Wi-Fi.') } }",
    "  else { Say 'CHU Y' ('Kiosk chưa nhận tín hiệu nào của ' + $code + '. Nhìn cửa sổ Kiosk: nếu có dòng Ignoring telemetry thì bấm Duyệt trên web hoặc chạy lại bước 3; nếu hoàn toàn im lặng thì gói tin từ mạch không tới được Kiosk (kiểm tra mạng Public, chạy lệnh mở cổng ở bước 2, cùng Wi-Fi 2,4 GHz).') }",
    "}",
  ].join("\n");
}

export function railOnboardingScript({ kioskId, kioskCode, deviceCode, lanIp, port, reconnect = false, binding, masked = false, useLaptopHotspot = false }) {
  const prepared = isPreparedControllerCode(deviceCode);
  if (!kioskId || !/^[0-9]{1,5}$/.test(String(port)) || port < 1 || port > 65535) return "";
  if (prepared ? !binding?.url || (!masked && !binding.ticket) || reconnect : !/^RailCam-[0-9a-f]{4}$/i.test(deviceCode)) return "";
  const fw = FIRMWARE.rail;
  const body = [
    "$ErrorActionPreference = 'Stop'",
    ...(prepared && masked ? ["Write-Warning 'Bản xem trước. Bấm Sao chép lệnh trên Web để lấy mã ghép.'; return"] : []),
    "$expectedKioskId = " + psQuote(kioskId),
    "$expectedKioskCode = " + psQuote(kioskCode),
    "$expectedDevice = " + psQuote(prepared ? "" : deviceCode),
    ...(!useLaptopHotspot ? ["$ip = " + psQuote(isIpv4(lanIp) ? lanIp : "")] : []),
    "$kioskPort = " + Number(port),
    "function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    ...KIOSK_SESSION_HELPER,
    ...RAIL_STATUS_HELPERS,
    "if (-not (Confirm-RunningKiosk $kioskPort)) { return }",
    "$local = 'http://127.0.0.1:' + $kioskPort",
    ...(!prepared ? [
      "$registration = $local + '/api/health/controller-registration/' + " + psQuote(deviceCode),
      "try { $null = Invoke-RestMethod $registration -MaximumRedirection 0 -TimeoutSec 5 }",
      ...(useLaptopHotspot ? [
        "catch {",
        "  if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 404) { $registration = $null }",
        "  else { Say 'LOI' 'Không xác minh được API đăng ký RailCam của Kiosk.'; return }",
        "}",
      ] : ["catch { Say 'LOI' 'Kiosk chưa hỗ trợ kiểm tra đăng ký RailCam. Cập nhật Kiosk rồi chạy lại.'; return }"]),
    ] : []),
    ...(!useLaptopHotspot ? [
      "$localIps = @(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.AddressState -eq 'Preferred' -and $_.IPAddress -notmatch '^(127\\.|169\\.254\\.)' } | Select-Object -ExpandProperty IPAddress)",
      "if ($ip -notin $localIps) {",
      "  Say 'CHU Y' ('IP LAN của máy này: ' + ($localIps -join ', '))",
      "  $ip = (Read-Host 'Nhập IP LAN của máy mà RailCam có thể truy cập').Trim()",
      "  if ($ip -notin $localIps) { Say 'LOI' 'IP không thuộc máy đang chạy Kiosk.'; return }",
      "}",
    ] : []),
    "$ports = @([IO.Ports.SerialPort]::GetPortNames())",
    "if (-not $ports) { Say 'LOI' 'Cắm RailCam bằng USB rồi chạy lại.'; return }",
    "$portDevices = @(Get-CimInstance Win32_PnPEntity -Filter \"PNPClass = 'Ports'\" -ErrorAction SilentlyContinue)",
    "$portDetails = @(foreach ($device in $portDevices) {",
    "  if ($device.Name -match '\\((COM\\d+)\\)' -and $Matches[1] -in $ports) {",
    "    [PSCustomObject]@{ Name = $Matches[1]; Label = $device.Name; NativeEsp = $device.PNPDeviceID -match 'VID_303A&PID_1001(?:[&\\\\]|$)' }",
    "  }",
    "})",
    "$bluetoothPorts = @($portDetails | Where-Object { $_.Label -match 'Bluetooth' } | Select-Object -ExpandProperty Name)",
    "$ports = @($ports | Where-Object { $_ -notin $bluetoothPorts })",
    "if (-not $ports) { Say 'LOI' 'Chưa thấy cổng USB của RailCam. Kiểm tra cáp dữ liệu rồi chạy lại.'; return }",
    "Say 'OK' ('Đang dò RailCam trên ' + ($ports -join ', '))",
    "$detected = @(foreach ($name in $ports) {",
    "  $status = $null",
    "  try { $status = Get-RailStatusOnCom $name } catch { }",
    "  $detail = $portDetails | Where-Object Name -eq $name | Select-Object -First 1",
    "  [PSCustomObject]@{ Name = $name; Status = $status; Detail = $detail }",
    "})",
    "$choices = @(if ($expectedDevice) {",
    "  $detected | Where-Object { $_.Status.Code -eq $expectedDevice }",
    "} else {",
    "  $detected | Where-Object { $_.Status -or $_.Detail.NativeEsp }",
    "})",
    "if (-not $choices) { $choices = $detected }",
    "if ($choices.Count -eq 1) {",
    "  $provisioningCom = $choices[0].Name",
    "  Say 'OK' ('Đã tự chọn cổng ' + $provisioningCom + $(if ($choices[0].Status) { ' · ' + $choices[0].Status.Code }))",
    "} else {",
    "  foreach ($item in $choices) {",
    "    $label = if ($item.Status) { $item.Status.Code } elseif ($item.Detail) { $item.Detail.Label } else { 'Chưa nhận diện được mạch' }",
    "    Write-Host ('  ' + $item.Name + ' · ' + $label)",
    "  }",
    "  $provisioningCom = (Read-Host 'Chọn cổng COM của ESP cần cài (Enter để hủy)').Trim()",
    "  if (-not $provisioningCom) { return }",
    "}",
    "if ($provisioningCom -notin $choices.Name) { Say 'LOI' 'Cổng COM không hợp lệ.'; return }",
    "try { $before = Get-RailStatusOnCom $provisioningCom 1 }",
    "catch { Say 'LOI' 'Không mở được cổng COM. Đóng cửa sổ monitor serial rồi thử lại.'; return }",
    "$knownCode = ($choices | Where-Object Name -eq $provisioningCom).Status.Code",
    "if ($knownCode -and $before.Code -ne $knownCode) { Say 'LOI' 'Mạch trên cổng COM đã thay đổi. Kiểm tra cáp rồi chạy lại.'; return }",
    "if ($expectedDevice -and $before -and $before.Code -ne $expectedDevice) { Say 'LOI' ('Cổng COM đang thuộc ' + $before.Code + ', cần ' + $expectedDevice + '.'); return }",
    ...(reconnect ? [
      "if (-not $before) { Say 'LOI' 'Mạch chưa trả lời status. Kiểm tra dây USB và cổng COM.'; return }",
    ] : [
      "$choice = (Read-Host ('Cổng ' + $provisioningCom + ' cho ' + " + psQuote(deviceCode) + " + '. 1: lấy firmware mới và nạp ESP32-P4, 2: dùng firmware hiện tại, Enter: hủy')).Trim()",
      "if ($choice -notin '1','2') { return }",
      "if ($choice -eq '2' -and -not $before) { Say 'LOI' 'Mạch chưa trả lời status. Kiểm tra cáp hoặc chọn nạp firmware.'; return }",
      "if ($choice -eq '1') {",
      ...NEED_HELPER.map(line => "  " + line),
      "  $installApproved = $true",
      "  if (-not (Need 'git' 'Git' 'Git.Git' $installApproved)) { Say 'LOI' 'Cần Git để tải firmware.'; return }",
      ...ESP_IDF_SETUP.map(line => "  " + line),
      "  $repo = " + psQuote(fw.repo),
      "  $dir = Join-Path $HOME 'CrabSense\\Firmware\\hardware-rail-camera-controller'",
      "  $branch = " + psQuote(fw.branch),
      "  if (-not (Test-Path -LiteralPath $dir)) {",
      "    New-Item -ItemType Directory -Path (Split-Path -Parent $dir) -Force | Out-Null",
      "    git clone --branch $branch --single-branch $repo $dir",
      "    if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Không tải được firmware từ GitHub.'; return }",
      "  }",
      "  Push-Location -LiteralPath $dir",
      "  try {",
      "    $origin = git remote get-url origin",
      "    if ($LASTEXITCODE -ne 0 -or $origin -ne $repo) { Say 'LOI' 'Thư mục firmware không trỏ đến kho CrabSense.'; return }",
      "    git fetch origin $branch",
      "    if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Không lấy được phiên bản mới.'; return }",
      "    $localChanges = @(git status --porcelain --untracked-files=no)",
      "    if ($LASTEXITCODE -ne 0 -or $localChanges.Count) { Say 'LOI' 'Thư mục firmware có thay đổi. Lưu thay đổi rồi chạy lại.'; return }",
      "    git switch $branch",
      "    if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Không mở được nhánh firmware.'; return }",
      "    git merge --ff-only ('origin/' + $branch)",
      "    if ($LASTEXITCODE -ne 0 -or (git rev-parse HEAD) -ne (git rev-parse ('origin/' + $branch))) { Say 'LOI' 'Bản cục bộ khác bản main. Dừng nạp.'; return }",
      "    Invoke-RailIdf -B build-onboarding '-DIDF_TARGET=esp32p4' '-DSDKCONFIG=sdkconfig.onboarding' build",
      "    if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Build firmware thất bại.'; return }",
      "    if ((Read-Host ('Kiểm tra mạch vẫn đang cắm ở ' + $provisioningCom + '. Nhập NAP để xác nhận nạp firmware')).Trim() -ne 'NAP') { return }",
      "    Invoke-RailIdf -B build-onboarding '-DIDF_TARGET=esp32p4' '-DSDKCONFIG=sdkconfig.onboarding' -p $provisioningCom flash",
      "    if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Nạp firmware thất bại.'; return }",
      "    Start-Sleep -Seconds 4",
      "  } finally { Pop-Location }",
      "}",
    ]),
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
    ...(prepared ? [
      "$serial = $null",
      "$hardware = $null",
      "try {",
      "  $serial = Open-RailPort $provisioningCom",
      "  for ($attempt = 0; $attempt -lt 4 -and -not $hardware; $attempt++) { $hardware = Read-RailStatus $serial }",
      "} catch { Say 'LOI' 'Không đọc được mã mạch qua COM.'; return }",
      "finally { if ($serial) { $serial.Dispose() } }",
      "if (-not $hardware) { Say 'LOI' 'Mạch chưa trả lời status.'; return }",
      "if ($before -and $hardware.Code -ne $before.Code) { Say 'LOI' 'Mạch trên cổng COM đã thay đổi.'; return }",
      "$profileCode = " + psQuote(deviceCode),
      "if ((Read-Host ('Ghép ' + $hardware.Code + ' với hồ sơ ' + $profileCode + ' trên ' + $expectedKioskCode + '? Nhập GHEP để xác nhận')).Trim() -ne 'GHEP') { return }",
      "$bindingUrl = " + psQuote(binding.url),
      "$bindingTicket = " + psQuote(masked ? MASK : binding.ticket),
      "for ($attempt = 0; $attempt -lt 2; $attempt++) {",
      "  $bindingBody = @{ ticket = $bindingTicket; deviceCode = $hardware.Code } | ConvertTo-Json -Compress",
      "  try {",
      "    $bound = Invoke-RestMethod $bindingUrl -Method Post -ContentType 'application/json' -Body $bindingBody -MaximumRedirection 0 -TimeoutSec 15",
      "    if (-not $bound.success -or $bound.data.deviceCode -ne $hardware.Code -or $bound.data.kioskId -ne $expectedKioskId) { Say 'LOI' 'Máy chủ chưa xác nhận ghép đúng mạch và Kiosk.'; return }",
      "    break",
      "  } catch {",
      "    $reason = ''; try { $reason = ($_.ErrorDetails.Message | ConvertFrom-Json -ErrorAction Stop).message } catch { }",
      "    if ($attempt -ne 0 -or $reason -notmatch 'Lệnh ghép không còn hiệu lực') { Say 'LOI' ('Không ghép được mạch. ' + $reason); return }",
      "    Say 'CHU Y' 'Đã nạp xong nhưng mã ghép đã hết hạn. Trên Web, ở Bước 3 của đúng hồ sơ, mở Xem nội dung lệnh rồi chọn Sao chép mã ghép mới.'",
      "    $replacement = Read-Host 'Dán mã ghép mới rồi nhấn Enter (Enter để hủy)' -AsSecureString",
      "    if (-not $replacement.Length) { return }",
      "    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($replacement)",
      "    try { $bindingTicket = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim() }",
      "    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }",
      "  }",
      "}",
      "$expectedDevice = $bound.data.deviceCode",
    ] : []),
    "$started = [DateTimeOffset]::UtcNow",
    ...(useLaptopHotspot ? RAIL_HOTSPOT_SERIAL : RAIL_SERIAL),
    "$wpass = ''",
    "$deadline = [DateTimeOffset]::UtcNow.AddSeconds(120)",
    "$announcedPending = $false",
    ...(!prepared && useLaptopHotspot ? [
      "if (-not $registration) { Say 'CHU Y' 'Đang kiểm tra tín hiệu trực tiếp tại Kiosk. Nếu Web hiện Chờ duyệt, hãy duyệt controller.' }",
    ] : []),
    "do {",
    "  try {",
    ...(prepared ? [
      "    # Repeat the exact binding request to read the current state of the same profile.",
      "    $statusReply = Invoke-RestMethod $bindingUrl -Method Post -ContentType 'application/json' -Body $bindingBody -MaximumRedirection 0 -TimeoutSec 5",
      "    $state = $statusReply.data",
      "    if ($statusReply.success -and $state.deviceCode -eq $expectedDevice -and $state.kioskId -eq $expectedKioskId) {",
    ] : [
      ...(useLaptopHotspot ? [
        "    if (-not $registration) {",
        "      $snapshot = (Invoke-RestMethod ($local + '/api/telemetry/snapshots') -MaximumRedirection 0 -TimeoutSec 5).data | Where-Object { $_.deviceCode -eq $expectedDevice -and [DateTimeOffset]$_.receivedAt -ge $started } | Select-Object -First 1",
        "      if ($snapshot) { Say 'OK' ('Kiosk đã nhận tín hiệu mới từ ' + $expectedDevice + '.'); return }",
        "    }",
      ] : []),
      "    $state = if ($registration) { Invoke-RestMethod $registration -MaximumRedirection 0 -TimeoutSec 5 }",
      "    if ($state -and [DateTimeOffset]$state.reportedAt -ge $started) {",
    ]),
    "      if ($state.edgeState -eq 'Pending' -and -not $announcedPending) {",
    "        Say 'OK' ('Máy chủ đã nhận đăng ký ' + $expectedDevice + '. Bấm Làm mới và Duyệt trên Web. Lệnh đang chờ tín hiệu của mạch.')",
    "        $announcedPending = $true",
    "      }",
    "      if ($state.edgeState -in 'Rejected','Revoked','Maintenance') { Say 'LOI' ('Máy chủ báo ' + $state.edgeState + '. Kiểm tra hồ sơ Controller trên Web.'); return }",
    "      if ($state.edgeState -in 'Approved','Online') {",
    "        $snapshot = (Invoke-RestMethod ($local + '/api/telemetry/snapshots') -MaximumRedirection 0 -TimeoutSec 5).data | Where-Object { $_.deviceCode -eq $expectedDevice -and [DateTimeOffset]$_.receivedAt -ge $started } | Select-Object -First 1",
    "        if ($snapshot) { Say 'OK' ('Kiosk đã nhận tín hiệu mới từ ' + $expectedDevice + '.'); return }",
    "      }",
    "    }",
    "  } catch { Say 'CHU Y' 'Đang chờ kết quả kiểm tra kết nối.' }",
    "  Start-Sleep -Seconds 5",
    "} while ([DateTimeOffset]::UtcNow -lt $deadline)",
    "if ($announcedPending) { Say 'CHU Y' 'Đã xác nhận đăng ký nhưng chưa nhận tín hiệu sau khi duyệt. Kiểm tra trạng thái trên Web.' }",
    "else { Say 'LOI' ('Chưa xác nhận đăng ký hoặc tín hiệu mới của ' + $expectedDevice + '. Kiểm tra mạng LAN, cổng Kiosk và trạng thái trên Web.') }",
  ];
  return [reconnect ? "# Nối lại RailCam vào Kiosk đích" : "# Cài RailCam đã gán vào Kiosk", "& {", ...body.map(line => line === "'@" ? line : "  " + line), "}"].join("\n");
}
