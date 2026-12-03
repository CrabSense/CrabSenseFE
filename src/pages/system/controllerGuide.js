// 2026-12-03 15:20 (+07): thêm Bước 2 mở cổng Kiosk trong tường lửa (lệnh openPortScript), đánh lại số bước 3 và 4.
// 2026-12-03 14:45 (+07): thêm bước "controller đang gửi tín hiệu" và lệnh kiểm tra kết nối (Bước 3) tự chỉ ra chỗ nghẽn: Kiosk, mạng Public/tường lửa, địa chỉ Kiosk trong mạch, bản tin tới Kiosk.
// 2026-12-03 13:50 (+07): lệnh nối Kiosk và nạp firmware khung ray lấy nhánh main (nhánh feat/rail-device-flow đã gộp vào main, nội dung giống hệt).
// 2026-12-02 21:40 (+07): các bước nối controller khung ray và cách tự nhận biết bước nào đã xong.
export const KIOSK_PORT = 8090;

export const isRailController = code => /^railcam-/i.test(code || "");

// 2026-12-02 22:55 (+07): chọn loại controller; mỗi loại có cách nối Wi-Fi riêng theo firmware.
export const CONTROLLER_KINDS = [
  { key: "rail", label: "Khung ray camera (RailCam)", auto: true },
  { key: "device", label: "Controller thiết bị (relay, bơm)", auto: true },
  { key: "sensor", label: "Cảm biến thời gian thực", auto: true },
  { key: "water", label: "Phân tích chất lượng nước", auto: false },
];
export const isControllerOfKind = (kind, code) => (kind === "rail" ? isRailController(code) : Boolean(code) && !isRailController(code));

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
export function guideSteps(kiosks = [], controllers = [], kind = "rail") {
  const live = kiosks.filter(kiosk => kiosk.status !== "Revoked");
  const rails = controllers.filter(item => isControllerOfKind(kind, item.deviceCode));
  const approved = rails.filter(item => online(item.edgeState));
  const pending = rails.filter(item => item.edgeState === "Pending" || item.edgeState === "Rejected");
  return [
    {
      key: "kiosk", done: live.length > 0,
      hint: live.length ? "" : "Chưa có Kiosk nào trong khu này. Chọn khu và bấm Tạo Kiosk ở thẻ phía trên.",
    },
    {
      key: "run", done: live.some(kiosk => Boolean(kiosk.lanIp) || Boolean(kiosk.lastSeenAt)),
      hint: "Chưa thấy Kiosk báo địa chỉ. Chạy start-kiosk.bat, dán mã đăng ký, chờ dòng Kiosk is ready.",
    },
    {
      key: "serial", done: rails.length > 0,
      hint: "Làm ở máy cắm cáp USB vào mạch. Chưa thấy RailCam thì kiểm tra mạch cùng Wi-Fi 2,4 GHz với máy Kiosk và Kiosk đang chạy.",
    },
    {
      key: "approve", done: approved.length > 0,
      hint: pending.length ? "Bấm Duyệt ở dòng " + pending[0].deviceCode + " trong thẻ Controller tự đăng ký." : "",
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

const RAIL_SERIAL = [
    "# 6. Quét cổng COM tìm mạch, nạp Wi-Fi nếu có, rồi gõ lệnh kiosk",
    "$found = $null",
    "$lastReply = @{}",
    "$pattern = '(RailCam-[0-9A-Fa-f]{4}) ip (.+?) kiosk (\\S+)'",
    "$isIp = '^(?!192\\.168\\.4\\.1$)\\d+\\.\\d+\\.\\d+\\.\\d+$'",
    "if ($ssid -match '(^|[^0-9])5\\s*G') { Say 'CHU Y' 'Tên Wi-Fi có vẻ là mạng 5 GHz. Mạch chỉ vào được Wi-Fi 2,4 GHz: dùng tên mạng 2,4 GHz của cùng bộ phát.' }",
    "$ports = @(Get-CimInstance Win32_PnPEntity -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '\\((COM\\d+)\\)' -and $_.Name -notmatch 'Bluetooth' } | ForEach-Object { [void]($_.Name -match '\\((COM\\d+)\\)'); $Matches[1] } | Sort-Object -Unique)",
    "if (-not $ports) { $ports = @([IO.Ports.SerialPort]::GetPortNames()) }",
    "Say 'OK' ('Cổng COM sẽ thử: ' + ($ports -join ', ') + ' (bỏ qua cổng Bluetooth)')",
    "foreach ($name in $ports) {",
    "  Say 'OK' ('Đang thử ' + $name + '...')",
    "  $p = New-Object IO.Ports.SerialPort $name, 115200, 'None', 8, 'One'",
    "  $p.ReadTimeout = 500; $p.WriteTimeout = 1500; $p.DtrEnable = $false; $p.RtsEnable = $false; $p.Encoding = [Text.Encoding]::UTF8",
    "  try {",
    "    $p.Open(); Start-Sleep -Milliseconds 300; $p.DiscardInBuffer()",
    "    $text = ''",
    "    for ($try = 0; $try -lt 3 -and $text -notmatch $pattern; $try++) { $p.Write(\"`r`nstatus`r`n\"); Start-Sleep -Milliseconds 1500; $text = $p.ReadExisting() }",
    "    $lastReply[$name] = $text",
    "    if ($text -match $pattern) {",
    "      $found = @{ Port = $name; Code = $Matches[1]; Ip = $Matches[2]; Kiosk = $Matches[3] }",
    "      if ($ssid) {",
    "        $p.Write('wifi ' + $ssid + '|' + $wpass + \"`r`n\"); Start-Sleep -Seconds 1; $null = $p.ReadExisting()",
    "        Say 'OK' ('Đã gõ Wi-Fi ' + $ssid + ' vào mạch, chờ mạch vào mạng (tối đa 70 giây)...')",
    "        for ($i = 0; $i -lt 14; $i++) {",
    "          Start-Sleep -Seconds 5; $p.Write(\"status`r`n\"); Start-Sleep -Seconds 1; $text = $p.ReadExisting()",
    "          if ($text -match $pattern) { $nowIp = $Matches[2]; $nowKiosk = $Matches[3]; if ($nowIp -match $isIp) { $found.Ip = $nowIp; $found.Kiosk = $nowKiosk; break } }",
    "        }",
    "      }",
    "      $want = 'http://' + $ip + ':8090'",
    "      if ($found.Ip -match $isIp -and $found.Kiosk -ne $want) { $p.Write(\"kiosk $want`r`n\"); Start-Sleep -Milliseconds 800; $null = $p.ReadExisting() }",
    "    }",
    "  } catch { } finally { if ($p.IsOpen) { $p.Close() } }",
    "  if ($found) { break }",
    "}",
    "if ($found) { Say 'OK' ('Mạch ' + $found.Code + ' ở ' + $found.Port + ', IP ' + $found.Ip + ', Kiosk http://' + $ip + ':8090') } else { foreach ($k in $lastReply.Keys) { $r = ([string]$lastReply[$k]).Trim(); if ($r.Length -gt 200) { $r = $r.Substring(0, 200) }; Say 'CHU Y' ($k + ' trả lời: ' + $(if ($r) { $r } else { '(không có gì)' })) }; Say 'CHU Y' 'Không thấy mạch qua cổng COM nào. Cắm cáp USB, đóng cửa sổ monitor đang giữ cổng, mạch phải chạy firmware main.' }",
    "# 7. Kiểm tra mạch",
    "if ($found -and $found.Ip -match $isIp) {",
    "  try { $s = Invoke-WebRequest ('http://' + $found.Ip + '/api/status') -UseBasicParsing -TimeoutSec 8; Say 'OK' 'Mạch trả lời qua Wi-Fi.' } catch { Say 'CHU Y' 'Máy này chưa gọi được mạch qua Wi-Fi. Kiểm tra cùng mạng Wi-Fi 2,4 GHz.' }",
    "} elseif ($found) { Say 'CHU Y' 'Mạch chưa vào được Wi-Fi (đang tự phát mạng riêng 192.168.4.1). Kiểm tra tên và mật khẩu Wi-Fi, và phải là mạng 2,4 GHz (không phải 5G), rồi sao chép lại lệnh.' }",
];

// Hai loại này không có cổng COM: mạch phát mạng riêng, máy tính nối vào rồi gửi cấu hình qua HTTP.
const AP_WAIT = [
    "# 6. Nối Wi-Fi máy tính vào mạng của mạch rồi gửi cấu hình",
    "if (-not $ssid) { Say 'LOI' 'Nhập tên và mật khẩu Wi-Fi 2,4 GHz trên web: mạch cần chúng để vào mạng.'; return }",
    "Write-Host ''",
    "Write-Host 'Bật mạch. Mạch chưa có Wi-Fi sẽ phát một mạng riêng, tên trùng mã thiết bị (ví dụ CrabSense-C115).'",
    "Write-Host 'Nối Wi-Fi của máy tính vào mạng đó, đợi nối xong rồi bấm Enter ở đây.'",
    "$null = Read-Host 'Bấm Enter khi máy tính đã nối vào mạng của mạch'",
];

const AP_SEND = [
    "try { $r = Invoke-RestMethod -Uri 'http://192.168.4.1/api/provision' -Method Post -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 15; Say 'OK' 'Đã gửi cấu hình cho mạch, mạch đang khởi động lại.' }",
    "catch { Say 'LOI' 'Không gọi được mạch ở 192.168.4.1. Máy tính phải đang nối vào mạng riêng của mạch, và mạch chưa được cấu hình Wi-Fi.'; return }",
    "Write-Host 'Nối lại Wi-Fi thường của máy tính. Mạch tự vào mạng sau ít giây.'",
];

const DEVICE_SERIAL = [
    ...AP_WAIT,
    "$body = @{ ssid = $ssid; password = $wpass; kioskUrl = ('http://' + $ip + ':8090') } | ConvertTo-Json",
    ...AP_SEND,
];

// Cảm biến gửi thẳng lên máy chủ và cần khóa trại; script đọc khóa từ cấu hình Kiosk trên chính máy này, web không giữ khóa.
const SENSOR_SERIAL = [
    ...AP_WAIT,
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
  "function Need($cmd, $label, $wingetId) {",
  "  if (Get-Command $cmd -ErrorAction SilentlyContinue) { return $true }",
  "  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { Say 'LOI' ('Máy chưa có ' + $label + ' và không có winget để tự cài. Cài ' + $label + ' thủ công rồi chạy lại.'); return $false }",
  "  $a = Read-Host ('Máy chưa có ' + $label + '. Tải và cài ngay bằng winget? (Y/N)')",
  "  if ($a -notmatch '^[Yy]') { return $false }",
  "  Say 'OK' ('Đang tải và cài ' + $label + '. Có thể hiện hộp thoại xin quyền ở thanh taskbar: bấm Yes. Chờ vài phút, đừng đóng cửa sổ...')",
  "  winget install -e --id $wingetId --accept-package-agreements --accept-source-agreements --disable-interactivity",
  "  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')",
  "  return [bool](Get-Command $cmd -ErrorAction SilentlyContinue)",
  "}",
];

// 2026-12-02 21:55 (+07): tách lệnh thành hai phần (part "kiosk": tải, đăng ký, chạy Kiosk; part "controller": nối mạch); "all" giữ cả hai.
// 2026-12-02 21:55 (+07): bọc toàn bộ lệnh trong & { ... } và đặt else/elseif cùng dòng với } để dán từng dòng vào PowerShell không bị cắt đứt.
export function setupScript({ backendUrl, kioskDir = DEFAULT_KIOSK_DIR, code = "", wifiName = "", wifiPassword = "", masked = false, kind = "rail", part = "all" }) {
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
    ...(doKiosk ? ["$code = " + psQuote(masked && pass ? MASK : pass)] : []),
    ...(doController ? ["$ssid = " + psQuote(ssid), "$wpass = " + psQuote(masked && wpass ? MASK : wpass)] : []),
    "function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    "$home2 = Join-Path $HOME 'CrabSense\\CrabSenseKiosk'",
  ];
  if (doKiosk) {
    body.push(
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
      "git fetch origin 2>&1 | Out-Null",
      "if (git status --porcelain --untracked-files=no) { Say 'CHU Y' 'Thư mục Kiosk có thay đổi chưa lưu, bỏ qua bước lấy code.' } else { git switch main 2>&1 | Out-Null; git pull --ff-only 2>&1 | Out-Null; Say 'OK' ('Code Kiosk: ' + (git log --oneline -1)) }",
      "# 3. Máy chủ",
      "try { $r = Invoke-WebRequest ($be + '/health') -UseBasicParsing -TimeoutSec 15; Say 'OK' ('Máy chủ trả lời: ' + $be) } catch { Say 'LOI' ('Không gọi được máy chủ ' + $be); return }",
      "# 4. Đăng ký Kiosk",
      "[IO.File]::WriteAllText((Join-Path $dir 'be-url.txt'), $be + [Environment]::NewLine)",
      "powershell -NoProfile -ExecutionPolicy Bypass -File .\\setup-kiosk.ps1 -Status | Out-Null",
      "if ($LASTEXITCODE -eq 0) { Say 'OK' 'Kiosk đã đăng ký, giữ nguyên.' } elseif ($code) {",
      "  powershell -NoProfile -ExecutionPolicy Bypass -File .\\setup-kiosk.ps1 -BeUrl $be -Code $code",
      "  if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Mã đăng ký bị từ chối (sai, đã dùng hoặc hết hạn). Bấm Cấp mã mới trên web rồi sao chép lại.'; return }",
      "  Say 'OK' 'Đã đăng ký Kiosk bằng mã.'",
      "} else { Say 'LOI' 'Kiosk chưa đăng ký và chưa có mã. Bấm Cấp mã mới trên web rồi sao chép lại.'; return }",
      "# 5. Chạy Kiosk ở cổng 8090",
      "if (-not (Get-NetTCPConnection -LocalPort 8090 -State Listen -ErrorAction SilentlyContinue)) {",
      "  Start-Process cmd.exe -ArgumentList '/k', ('set EdgeGateway__BackendUrl=' + $be + '&& dotnet run --urls http://0.0.0.0:8090 --no-launch-profile') -WorkingDirectory $dir",
      "  for ($i = 0; $i -lt 60 -and -not (Get-NetTCPConnection -LocalPort 8090 -State Listen -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Seconds 2 }",
      "}",
      "if (Get-NetTCPConnection -LocalPort 8090 -State Listen -ErrorAction SilentlyContinue) { Say 'OK' 'Kiosk đang chạy ở cổng 8090 (cửa sổ mới, đừng đóng).' } else { Say 'LOI' 'Kiosk chưa chạy được. Xem cửa sổ Kiosk để biết lỗi.'; return }",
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
        "Say 'OK' 'Kiosk đang chạy ở cổng 8090.'",
        "$kioskAt = @($dir, (Get-Location).Path, $home2) | Where-Object { $_ -and (Test-Path (Join-Path $_ 'setup-kiosk.ps1')) } | Select-Object -First 1",
        "if ($kioskAt) { $dir = $kioskAt }",
      );
    }
    body.push(...(kind === "device" ? DEVICE_SERIAL : kind === "sensor" ? SENSOR_SERIAL : RAIL_SERIAL));
  }
  body.push(
    "Write-Host ''",
    !doController
      ? "Write-Host 'Xong phần Kiosk. Giữ cửa sổ Kiosk mở, rồi sao chép lệnh mở cổng (bước 2), rồi lệnh nối controller (bước 3).'"
      : kind === "device" || kind === "sensor"
        ? "Write-Host 'Xong. Quay lại web, bấm Làm mới, duyệt controller vừa hiện trong thẻ Controller tự đăng ký.'"
        : "Write-Host 'Xong. Quay lại web, bấm Làm mới, duyệt RailCam vừa hiện rồi vào Khung ray camera > Đăng ký khung.'",
  );
  const title = part === "kiosk" ? "# CrabSense bước 1: tải code, đăng ký và chạy Kiosk (dán vào PowerShell, bấm Enter)"
    : part === "controller" ? "# CrabSense bước 3: nối controller vào Kiosk đang chạy (dán vào PowerShell, bấm Enter)"
      : "# CrabSense: cài đặt Kiosk và nối controller (dán vào PowerShell, bấm Enter)";
  return [title, "& {", ...body.map(line => (line ? "  " + line : line)), "}"].join("\n");
}

// 2026-12-02 22:20 (+07): lệnh nạp firmware cho mạch (chạy trước, một lần), để người dùng máy mới không phải nhớ các bước build và nạp.
export const FIRMWARE = {
  rail: { repo: "https://github.com/CrabSense/hardware-rail-camera-controller.git", name: "hardware-rail-camera-controller", branch: "main", marker: "partitions.csv", tool: "idf", where: "ESP-IDF 6.3 PowerShell (menu Start)" },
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
      "idf.py set-target esp32p4",
      "if ($LASTEXITCODE -ne 0) { Say 'LOI' 'set-target lỗi. Xem thông báo phía trên.'; return }",
      "idf.py build",
      "if ($LASTEXITCODE -ne 0) { Say 'LOI' 'Build lỗi. Dán thông báo lỗi cuối cho người phụ trách firmware.'; return }",
      "idf.py -p $com flash",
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
    "if (-not (Need 'git' 'git' 'Git.Git')) { Say 'LOI' 'Cần git để tải firmware. Cài git rồi chạy lại.'; return }",
    ...(fw.tool === "idf"
      ? [
        "if (-not (Get-Command idf.py -ErrorAction SilentlyContinue)) {",
        "  # Tự nạp ESP-IDF đã cài sẵn: tìm export.ps1 trong các thư mục thường dùng trên mọi ổ đĩa",
        "  $drives = @((Get-PSDrive -PSProvider FileSystem -ErrorAction SilentlyContinue).Root)",
        "  $roots = @(foreach ($d in $drives) { foreach ($n in 'Espressif', 'esp', 'esp-idf') { Join-Path $d $n } }) + @((Join-Path $HOME '.espressif'), (Join-Path $HOME 'esp'), $env:IDF_PATH, $env:IDF_TOOLS_PATH) | Where-Object { $_ -and (Test-Path $_) }",
        "  $export = $roots | ForEach-Object { Get-ChildItem $_ -Recurse -Depth 4 -Filter export.ps1 -ErrorAction SilentlyContinue } | Sort-Object LastWriteTime -Descending | Select-Object -First 1",
        "  if ($export) { Say 'OK' ('Nạp ESP-IDF từ ' + $export.FullName); try { . $export.FullName *> $null } catch { } }",
        "  if (Get-Command idf.py -ErrorAction SilentlyContinue) { Say 'OK' 'Đã nạp ESP-IDF trong cửa sổ này.' } else {",
        "  $menus = @((Join-Path $env:ProgramData 'Microsoft\\Windows\\Start Menu\\Programs'), (Join-Path $env:APPDATA 'Microsoft\\Windows\\Start Menu\\Programs'))",
        "  $lnk = Get-ChildItem $menus -Recurse -Filter '*ESP-IDF*.lnk' -ErrorAction SilentlyContinue | Select-Object -First 1",
        "  if ($lnk) { Say 'CHU Y' 'Mở ESP-IDF PowerShell từ menu Start (gõ ESP-IDF vào ô tìm) rồi dán lại lệnh này. Không cần cài.'; return }",
        "  if ($roots) { Say 'CHU Y' ('Thấy thư mục ESP-IDF (' + ($roots -join '; ') + ') nhưng không nạp được tự động. Không cài lại; báo người phụ trách firmware thư mục này.'); return }",
        "  if (-not (Need 'eim' 'ESP-IDF (công cụ cài eim)' 'Espressif.EIM-CLI')) { Say 'LOI' 'Cần ESP-IDF 6.3 để build. Cài ESP-IDF rồi chạy lại.'; return }",
        "  Say 'OK' 'Đang cài ESP-IDF 6.3, vài GB và có thể mất lâu...'",
        "  eim install -i v6.3",
        "  Say 'CHU Y' 'Cài xong ESP-IDF: mở ESP-IDF PowerShell từ menu Start, rồi dán lại lệnh này. Nếu eim báo không có v6.3, chạy eim wizard để chọn phiên bản.'",
        "  return",
        "  }",
        "}",
      ]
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
export function checkScript({ kind = "rail", deviceCode = "", boardIp = "", port = KIOSK_PORT } = {}) {
  const code = /^[A-Za-z0-9_.:-]{1,100}$/.test(String(deviceCode || "").trim()) ? String(deviceCode).trim() : "";
  const board = isIpv4(boardIp) ? String(boardIp).trim() : "";
  const checkBoard = kind === "rail";
  return [
    "# CrabSense bước 4: kiểm tra vì sao controller chưa Trực tuyến (chỉ đọc, không sửa gì; dán vào PowerShell, bấm Enter)",
    "& {",
    "  $ErrorActionPreference = 'Continue'",
    "  $port = " + Number(port),
    "  $code = " + psQuote(code),
    "  $boardIp = " + psQuote(board),
    "  function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    "  # 1. Địa chỉ máy này và Kiosk",
    "  $cfg = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1",
    "  $ip = if ($cfg) { $cfg.IPv4Address.IPAddress } else { '' }",
    "  if ($ip) { Say 'OK' ('IP máy này: ' + $ip) } else { Say 'LOI' 'Không tìm thấy IP LAN. Kiểm tra máy đã nối Wi-Fi.'; return }",
    "  if (-not (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)) { Say 'LOI' ('Kiosk chưa chạy ở cổng ' + $port + '. Chạy lệnh Kiosk (bước 1) rồi kiểm tra lại.'); return }",
    "  Say 'OK' ('Kiosk đang chạy ở cổng ' + $port)",
    "  # 2. Loại mạng và tường lửa: mạng Public thường chặn thiết bị khác gửi vào Kiosk",
    "  $cat = if ($cfg) { (Get-NetConnectionProfile -InterfaceIndex $cfg.InterfaceIndex -ErrorAction SilentlyContinue).NetworkCategory } else { '' }",
    "  if ($cat -eq 'Public') { Say 'CHU Y' 'Wi-Fi này đang ở chế độ Public (mạng công cộng). Tường lửa có thể chặn mạch gửi dữ liệu vào Kiosk. Nên dùng mạng riêng hoặc điện thoại phát Wi-Fi 2,4 GHz, và chạy lại lệnh bước 2 (mở cổng).' } else { Say 'OK' ('Loại mạng: ' + $cat) }",
    "  $open = Get-NetFirewallRule -Enabled True -Direction Inbound -Action Allow -ErrorAction SilentlyContinue | Get-NetFirewallPortFilter -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq [string]$port }",
    "  if ($open) { Say 'OK' ('Tường lửa có luật mở cổng ' + $port) } else { Say 'CHU Y' ('Tường lửa chưa có luật riêng cho cổng ' + $port + '. Nếu bước dưới báo Kiosk không nhận được tín hiệu, mở PowerShell quyền Administrator và chạy: New-NetFirewallRule -DisplayName CrabSenseKiosk -Direction Inbound -Protocol TCP -LocalPort ' + $port + ' -Action Allow -RemoteAddress LocalSubnet') }",
    ...(checkBoard ? [
      "  # 3. Mạch có trả lời và đang trỏ đúng Kiosk không",
      "  if (-not $boardIp) { $boardIp = Read-Host 'IP của mạch (xem cột IP ở bảng Controller tự đăng ký)' }",
      "  try { $info = Invoke-RestMethod ('http://' + $boardIp + '/api/info') -TimeoutSec 6; Say 'OK' ('Mạch ' + $info.deviceCode + ' trả lời, địa chỉ Kiosk trong mạch: ' + $info.kioskUrl); if (-not $code) { $code = $info.deviceCode }; $want = 'http://' + $ip + ':' + $port; if ($info.kioskUrl -ne $want) { Say 'CHU Y' ('Mạch đang trỏ ' + $info.kioskUrl + ' nhưng Kiosk ở ' + $want + '. Chạy lại lệnh nối controller (bước 2).') } } catch { Say 'LOI' ('Không gọi được mạch ' + $boardIp + '. Kiểm tra mạch bật nguồn và cùng Wi-Fi với máy này.') }",
    ] : []),
    "  # 4. Kiosk có nhận tín hiệu của controller không",
    "  try { $snap = Invoke-RestMethod ('http://localhost:' + $port + '/api/telemetry/snapshots') -TimeoutSec 6 } catch { Say 'LOI' 'Không đọc được danh sách tín hiệu của Kiosk.'; return }",
    "  $mine = @($snap.data) | Where-Object { $_.deviceCode -eq $code } | Select-Object -First 1",
    "  if ($mine) { $age = [int]((Get-Date).ToUniversalTime() - ([datetime]$mine.receivedAt).ToUniversalTime()).TotalSeconds; if ($age -le 30) { Say 'OK' ('Kiosk đang nhận tín hiệu của ' + $code + ' (' + $age + ' giây trước). Nếu web vẫn Mất kết nối, bấm Làm mới và chờ 1 phút.') } else { Say 'CHU Y' ('Tín hiệu cuối của ' + $code + ' đã ' + $age + ' giây trước. Mạch có thể vừa mất nguồn hoặc mất Wi-Fi.') } }",
    "  else { Say 'CHU Y' ('Kiosk chưa nhận tín hiệu nào của ' + $code + '. Nhìn cửa sổ Kiosk: nếu có dòng Ignoring telemetry thì bấm Duyệt trên web hoặc chạy lại bước 3; nếu hoàn toàn im lặng thì gói tin từ mạch không tới được Kiosk (kiểm tra mạng Public, chạy lệnh mở cổng ở bước 2, cùng Wi-Fi 2,4 GHz).') }",
    "}",
  ].join("\n");
}
