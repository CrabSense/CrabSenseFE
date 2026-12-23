// 2026-12-04 20:40 (+07): thêm lệnh ngrok HTTPS (demo) cạnh Cloudflare; FE Lưu URL https://….ngrok-free.app.
export const AI_REPO = "https://github.com/CrabSense/CrabMoltingDetectionAI.git";
export const DEFAULT_PORT = 8000;
export const MASK = "••••••••";

// 2026-12-04 13:40 (+07): đối chiếu với repo AI bản hybrid (fedf3f5): tên biến và tên file model khớp.
// Bản hybrid đọc CRAB_MOLT_DETECTOR_PATH/CLASSIFIER_PATH, các SHA256 tương ứng, CRAB_MOLT_DEVICE và CRAB_MOLT_MODEL_VERSION.
export const AI_ENV = {
  apiKey: "CRAB_MOLT_API_KEY",
  device: "CRAB_MOLT_DEVICE",
  version: "CRAB_MOLT_MODEL_VERSION",
  detectorPath: "CRAB_MOLT_DETECTOR_PATH",
  detectorSha: "CRAB_MOLT_DETECTOR_SHA256",
  classifierPath: "CRAB_MOLT_CLASSIFIER_PATH",
  classifierSha: "CRAB_MOLT_CLASSIFIER_SHA256",
};
export const MODEL_FILES = { detector: "detector_best.pt", classifier: "classifier_best.pt" };

// PyTorch cu121 không có wheel cho Python 3.14. Ưu tiên py -3.12, xóa .venv quá mới.
export const PYTHON_VENV_LINES = [
  "$hostPy = $null",
  "if (Get-Command py -ErrorAction SilentlyContinue) { foreach ($v in @('3.12','3.11','3.10')) { $exe = & py -$v -c 'import sys; print(sys.executable)' 2>$null; if ($LASTEXITCODE -eq 0 -and $exe) { $hostPy = ([string]($exe | Select-Object -Last 1)).Trim(); break } } }",
  "if (-not $hostPy -and (Get-Command python -ErrorAction SilentlyContinue)) { $okPy = & python -c 'import sys; print(1 if sys.version_info[:2] in ((3,10),(3,11),(3,12)) else 0)'; if ($okPy -eq '1') { $hostPy = (& python -c 'import sys; print(sys.executable)').Trim() } }",
  "if (-not $hostPy) { Say 'LOI' 'PyTorch cần Python 3.10–3.12. Máy mặc định đang 3.14 thì pip báo no matching distribution. Cài/chọn 3.12: py -3.12'; return }",
  "$venvPy = Join-Path $dir '.venv\\Scripts\\python.exe'",
  "if (Test-Path $venvPy) { $okVenv = & $venvPy -c 'import sys; print(1 if sys.version_info[:2] in ((3,10),(3,11),(3,12)) else 0)'; if ($okVenv -ne '1') { Say 'CHU Y' 'Xóa .venv Python quá mới, tạo lại bằng 3.12.'; Remove-Item -LiteralPath (Join-Path $dir '.venv') -Recurse -Force } }",
  "if (-not (Test-Path $venvPy)) { & $hostPy -m venv (Join-Path $dir '.venv'); Say 'OK' ('Tạo .venv bằng ' + $hostPy) }",
  "$py = Join-Path $dir '.venv\\Scripts\\python.exe'",
  "Say 'OK' ('Python dịch vụ: ' + (& $py -c 'import sys; print(sys.version.split()[0])'))",
];

export const PYTHON_PIP_LINES = [
  "Say 'OK' 'Cài pip (chờ, sẽ in dòng pip)…'",
  "& $py -m pip install --upgrade pip",
  "if ($device -ne 'cpu') { Say 'OK' 'Cài PyTorch CUDA 12.1: file lớn, vài phút đến hơn 10 phút. Đừng đóng cửa sổ.'; & $py -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cu121 }",
  "Say 'OK' 'Cài thư viện dịch vụ AI (ultralytics, fastapi)…'",
  "& $py -m pip install -r requirements.txt",
];

/** Khóa ngẫu nhiên 48 ký tự chữ-số (>= 32 như BE và dịch vụ AI yêu cầu). */
export function generateKey(random = globalThis.crypto) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(48);
  random.getRandomValues(bytes);
  // 256 chia 62 dư 8: bỏ byte >= 248 để mỗi ký tự có xác suất như nhau.
  let out = "";
  for (const byte of bytes) if (byte < 248) out += alphabet[byte % 62];
  return out.length >= 40 ? out : generateKey(random);
}

export const isApiKey = value => /^[A-Za-z0-9]{32,128}$/.test(String(value || ""));

/** Địa chỉ BE gọi tới dịch vụ AI: https, không đường dẫn, không tham số; http chỉ cho máy local. */
export function isServiceUrl(value) {
  const text = String(value || "").trim();
  if (!/^https?:\/\/[^\s'"`$;|&<>]+$/i.test(text)) return false;
  let url;
  try { url = new URL(text); } catch { return false; }
  if (url.username || url.password || url.search || url.hash || (url.pathname !== "/" && url.pathname !== "")) return false;
  return url.protocol === "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

export const isPort = value => /^\d{2,5}$/.test(String(value)) && Number(value) >= 1024 && Number(value) <= 65535;
export const isVersion = value => /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(String(value || ""));

/** Chuỗi trong dấu nháy đơn của PowerShell. */
export const psQuote = value => "'" + String(value ?? "").replace(/[\r\n]+/g, " ").replace(/'/g, "''") + "'";

/** Hai dòng cấu hình đặt vào biến môi trường (file .env) của BE. */
export function beEnvText({ baseUrl, apiKey, masked = false }) {
  return [
    "CrabMoltingDetection__BaseUrl=" + String(baseUrl || "").trim().replace(/\/+$/, ""),
    "CrabMoltingDetection__ApiKey=" + (masked && apiKey ? MASK : apiKey || ""),
  ].join("\n");
}

/** Lệnh chạy trên máy có GPU: tải/cập nhật repo AI, copy model từ đường dẫn nhập trên FE, cài thư viện, tính SHA-256, chạy dịch vụ và chờ /health/ready. */
export function aiScript({ repoDir = "", detectorSrc = "", classifierSrc = "", port = DEFAULT_PORT, device = "0", version = "crab-molt-hybrid-v1", apiKey = "", masked = false }) {
  const lines = [
    "& {",
    "$ErrorActionPreference = 'Continue'",
    "$repo = " + psQuote(AI_REPO),
    "$dir = " + psQuote(String(repoDir || "").trim()),
    "$srcDet = " + psQuote(String(detectorSrc || "").trim()),
    "$srcCls = " + psQuote(String(classifierSrc || "").trim()),
    "$port = " + Number(port),
    "$device = " + psQuote(device),
    "$version = " + psQuote(version),
    "$key = " + psQuote(masked && apiKey ? MASK : apiKey),
    "function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    "function GitDir { git -c safe.directory=* -C $dir @args }",
    "function PlaceModel($src, $dest, $label) {",
    "  if (-not $src) { return $true }",
    "  if (-not (Test-Path -LiteralPath $src)) { Say 'LOI' ('Không thấy file ' + $label + ': ' + $src); return $false }",
    "  $a = [IO.Path]::GetFullPath($src); $b = [IO.Path]::GetFullPath($dest)",
    "  if ($a -ieq $b) { Say 'OK' ($label + ' đã nằm đúng thư mục models, bỏ qua copy'); return $true }",
    "  Copy-Item -LiteralPath $src -Destination $dest -Force",
    "  Say 'OK' ('Đã copy ' + $label + ' -> ' + $dest)",
    "  return $true",
    "}",
    "if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Say 'LOI' 'Máy chưa có git. Cài git rồi chạy lại.'; return }",
    "# 1. Tìm hoặc tải repo AI",
    "if (-not $dir) { $dir = Join-Path $HOME 'CrabSense\\CrabMoltingDetectionAI' }",
    "if (Test-Path (Join-Path $dir 'app\\main.py')) {",
    "  if (GitDir status --porcelain) { Say 'CHU Y' 'Repo có thay đổi chưa commit: bỏ qua git pull, dùng code hiện có.' } else { GitDir pull --ff-only }",
    "  Say 'OK' ('Dùng repo có sẵn: ' + $dir + ' (thư mục models: ' + (Join-Path $dir 'models') + ')')",
    "}",
    "else { git -c safe.directory=* clone $repo $dir; if (-not (Test-Path (Join-Path $dir 'app\\main.py'))) { Say 'LOI' 'Tải repo thất bại. Kiểm tra mạng và quyền truy cập repo.'; return }; Say 'OK' ('Đã tải repo về ' + $dir) }",
    "Set-Location $dir",
    "# 2. Copy hai file .pt từ đường dẫn nhập trên trang vào thư mục models rồi kiểm tra",
    "$models = Join-Path $dir 'models'",
    "New-Item -ItemType Directory -Force $models | Out-Null",
    "$detector = Join-Path $models " + psQuote(MODEL_FILES.detector),
    "$classifier = Join-Path $models " + psQuote(MODEL_FILES.classifier),
    "if (-not (PlaceModel $srcDet $detector 'detector')) { return }",
    "if (-not (PlaceModel $srcCls $classifier 'classifier')) { return }",
    "if (-not (Test-Path $detector) -or -not (Test-Path $classifier)) { Say 'LOI' ('Thiếu model. Nhập đường dẫn hai file .pt trên trang Thiết lập rồi sao chép lệnh lại, hoặc copy ' + " + psQuote(MODEL_FILES.detector) + " + ' và ' + " + psQuote(MODEL_FILES.classifier) + " + ' vào ' + $models); return }",
    "# 3. Môi trường Python và thư viện",
    ...PYTHON_VENV_LINES,
    ...PYTHON_PIP_LINES,
    "if ($device -ne 'cpu') { $cuda = & $py -c 'import torch; print(torch.cuda.is_available())'; if ($cuda -ne 'True') { Say 'CHU Y' 'PyTorch chưa thấy GPU CUDA: dịch vụ sẽ chậm hoặc lỗi. Cập nhật driver NVIDIA hoặc đổi thiết bị thành cpu.' } }",
    "# 4. Biến môi trường (tính SHA-256 để dịch vụ kiểm tra file trước khi nạp)",
    "$env:" + AI_ENV.apiKey + " = $key",
    "$env:" + AI_ENV.device + " = $device",
    "$env:" + AI_ENV.version + " = $version",
    "$env:" + AI_ENV.detectorPath + " = $detector",
    "$env:" + AI_ENV.classifierPath + " = $classifier",
    "$env:" + AI_ENV.detectorSha + " = (Get-FileHash $detector -Algorithm SHA256).Hash.ToLowerInvariant()",
    "$env:" + AI_ENV.classifierSha + " = (Get-FileHash $classifier -Algorithm SHA256).Hash.ToLowerInvariant()",
    "# 5. Chạy dịch vụ trong cửa sổ riêng (đóng cửa sổ đó để dừng) rồi chờ sẵn sàng",
    "Start-Process -FilePath $py -ArgumentList '-m','uvicorn','app.main:app','--host','127.0.0.1','--port',$port -WorkingDirectory $dir",
    "$ready = $false",
    "for ($i = 0; $i -lt 30 -and -not $ready; $i++) {",
    "  Start-Sleep -Seconds 2",
    "  try { $r = Invoke-RestMethod ('http://127.0.0.1:' + $port + '/health/ready') -TimeoutSec 3; $ready = [bool]$r.ready } catch { }",
    "}",
    "if ($ready) { Say 'OK' ('Dịch vụ AI sẵn sàng tại http://127.0.0.1:' + $port) } else { Say 'CHU Y' 'Dịch vụ chưa sẵn sàng sau 60 giây. Xem cửa sổ uvicorn vừa mở để biết lỗi (thiếu model, sai SHA-256, khóa API ngắn).' }",
    "}",
  ];
  return lines.join("\n");
}

/** Lệnh train hybrid rồi copy best.pt vào models. Cần JSON nhãn thường / lột và thư mục ảnh. */
export function trainScript({ repoDir = "", device = "0", normalJson = "", moltJson = "", imagesRoot = "" }) {
  return [
    "& {",
    "$ErrorActionPreference = 'Stop'",
    "$repo = " + psQuote(AI_REPO),
    "$dir = " + psQuote(String(repoDir || "").trim()),
    "$device = " + psQuote(device),
    "$normal = " + psQuote(String(normalJson || "").trim()),
    "$molt = " + psQuote(String(moltJson || "").trim()),
    "$images = " + psQuote(String(imagesRoot || "").trim()),
    "function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    "if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Say 'LOI' 'Máy chưa có git.'; return }",
    "if (-not $dir) { $dir = Join-Path $HOME 'CrabSense\\CrabMoltingDetectionAI' }",
    "if (Test-Path (Join-Path $dir 'app\\main.py')) {",
    "  if (git -c safe.directory=* -C $dir status --porcelain) { Say 'CHU Y' 'Repo có thay đổi chưa commit: bỏ qua git pull.' } else { git -c safe.directory=* -C $dir pull --ff-only }",
    "} else { git -c safe.directory=* clone $repo $dir; if (-not (Test-Path (Join-Path $dir 'app\\main.py'))) { Say 'LOI' 'Tải repo thất bại.'; return } }",
    "Set-Location $dir",
    "foreach ($p in @($normal,$molt,$images)) { if (-not (Test-Path -LiteralPath $p)) { Say 'LOI' ('Không thấy: ' + $p); return } }",
    ...PYTHON_VENV_LINES,
    ...PYTHON_PIP_LINES,
    "$stamp = Get-Date -Format 'yyyyMMddHHmmss'",
    "$out = Join-Path $dir ('dataset_hybrid_' + $stamp)",
    "Say 'OK' 'Chuẩn bị dataset'",
    "& $py training\\prepare_hybrid_dataset.py --normal-json $normal --molt-json $molt --images-root $images --out $out",
    "Say 'OK' 'Train detector (lâu)'",
    "& $py training\\train_detector.py --data (Join-Path $out 'detect\\data.yaml') --model yolo11n.pt --epochs 80 --imgsz 640 --batch 2 --workers 2 --device $device --name ('crab_detector_' + $stamp)",
    "$detBest = Join-Path $dir ('runs\\detect\\crab_detector_' + $stamp + '\\weights\\best.pt')",
    "if (-not (Test-Path $detBest)) { Say 'LOI' ('Không thấy detector: ' + $detBest); return }",
    "Say 'OK' 'Cắt crop classifier'",
    "& $py training\\prepare_predicted_crops.py --manifest (Join-Path $out 'manifest.json') --detector $detBest --out (Join-Path $out 'classify_predicted')",
    "Say 'OK' 'Train classifier (lâu)'",
    "& $py training\\train_classifier.py --data (Join-Path $out 'classify_predicted') --model yolo11n-cls.pt --epochs 40 --imgsz 256 --batch 8 --workers 2 --device $device --name ('crab_crop_classifier_' + $stamp)",
    "$clsBest = Join-Path $dir ('runs\\crab_crop_classifier_' + $stamp + '\\weights\\best.pt')",
    "if (-not (Test-Path $clsBest)) { Say 'LOI' ('Không thấy classifier: ' + $clsBest); return }",
    "$models = Join-Path $dir 'models'",
    "New-Item -ItemType Directory -Force $models | Out-Null",
    "Copy-Item -Force $detBest (Join-Path $models " + psQuote(MODEL_FILES.detector) + ")",
    "Copy-Item -Force $clsBest (Join-Path $models " + psQuote(MODEL_FILES.classifier) + ")",
    "Say 'OK' ('Đã copy 2 file vào ' + $models + '. Tiếp: Sao chép lệnh chạy AI (không cần nhập đường dẫn .pt).')",
    "}",
  ].join("\n");
}

/** Lệnh ngrok HTTPS: lần đầu hỏi authtoken (ERR_NGROK_4018 nếu thiếu), rồi mở tunnel; dán URL vào Bước 3. */
export function ngrokScript(port = DEFAULT_PORT) {
  return [
    "& {",
    "# 2026-12-23: winget có thể cài ngrok nhưng PowerShell hiện tại chưa làm mới PATH.",
    "$ngrok = Get-Command ngrok -ErrorAction SilentlyContinue",
    "if (-not $ngrok) { winget install -e --id Ngrok.Ngrok --accept-package-agreements --accept-source-agreements }",
    "if (-not $ngrok) { $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') }",
    "if (-not $ngrok) { $ngrok = Get-Command ngrok -ErrorAction SilentlyContinue }",
    "if (-not $ngrok) { $candidate = Join-Path $env:LOCALAPPDATA 'Microsoft\\WinGet\\Links\\ngrok.exe'; if (Test-Path $candidate) { $ngrok = Get-Item $candidate } }",
    "if (-not $ngrok) { Write-Host '[LOI] Không tìm thấy ngrok sau khi cài. Mở PowerShell mới rồi chạy lại Bước 2.'; return }",
    "$ngrokExe = if ($ngrok.Source) { $ngrok.Source } else { $ngrok.FullName }",
    "Write-Host 'Cập nhật ngrok (ERR_NGROK_121 nếu agent < 3.30.0)…'",
    "& $ngrokExe update",
    "if ($LASTEXITCODE -ne 0) { winget upgrade -e --id Ngrok.Ngrok --accept-package-agreements --accept-source-agreements }",
    "$cfg = @((Join-Path $env:LOCALAPPDATA 'ngrok\\ngrok.yml'), (Join-Path $HOME '.ngrok2\\ngrok.yml')) | Where-Object { Test-Path $_ }",
    "$hasToken = $false",
    "foreach ($f in $cfg) { if (Select-String -Path $f -Pattern 'authtoken\\s*:' -Quiet) { $hasToken = $true } }",
    "if (-not $hasToken) {",
    "  Write-Host 'Chưa đăng nhập ngrok (ERR_NGROK_4018). Mở dashboard, copy Your Authtoken, dán vào đây. Không dán token lên trang FE.'",
    "  Start-Process 'https://dashboard.ngrok.com/get-started/your-authtoken'",
    "  $token = Read-Host 'authtoken ngrok'",
    "  if (-not $token) { Write-Host '[LOI] Thiếu authtoken.'; return }",
    "  & $ngrokExe config add-authtoken $token",
    "  if ($LASTEXITCODE -ne 0) { Write-Host '[LOI] ngrok config add-authtoken thất bại.'; return }",
    "}",
    "Write-Host 'Copy dòng Forwarding https://….ngrok-free.app, dán Bước 3, bấm Lưu lên hệ thống. Để cửa sổ này mở.'",
    "& $ngrokExe http 127.0.0.1:" + Number(port),
    "}",
  ].join("\n");
}

/** Lệnh Cloudflare (thay ngrok): địa chỉ https hiện trong cửa sổ đó. */
export function tunnelScript(port = DEFAULT_PORT) {
  return [
    "& {",
    "if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) { winget install -e --id Cloudflare.cloudflared --accept-package-agreements --accept-source-agreements }",
    "cloudflared tunnel --url http://127.0.0.1:" + Number(port),
    "}",
  ].join("\n");
}

/** Kết quả thử ảnh trên trang Thiết lập: chỉ hiện nhãn/độ tin, không cảnh báo. */
export function formatDetectView(data) {
  if (!data || typeof data !== "object") return null;
  const label = String(data.label || "").trim();
  if (!label) return null;
  const confidence = Number(data.confidence);
  const objects = Number(data.objectCount);
  return {
    label,
    predicted: String(data.predictedLabel || label),
    confidence: Number.isFinite(confidence) ? confidence : null,
    objects: Number.isFinite(objects) ? objects : null,
    version: String(data.modelVersion || ""),
  };
}

/** Ba chấm tiến độ từ kết quả /api/ai/molting-service/status của BE. */
export function statusDots(status) {
  return [
    { key: "configured", label: "BE đã cấu hình địa chỉ và khóa", done: Boolean(status?.configured) },
    { key: "reachable", label: "BE gọi tới được dịch vụ AI", done: Boolean(status?.reachable) },
    { key: "ready", label: "Dịch vụ AI sẵn sàng (có model)", done: Boolean(status?.ready) },
  ];
}
