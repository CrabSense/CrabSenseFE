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

/** Lệnh chạy trên máy có GPU: tải/cập nhật repo AI, kiểm tra model, cài thư viện, tính SHA-256, chạy dịch vụ và chờ /health/ready. */
export function aiScript({ repoDir = "", port = DEFAULT_PORT, device = "0", version = "crab-molt-hybrid-v1", apiKey = "", masked = false }) {
  const lines = [
    "& {",
    "$ErrorActionPreference = 'Continue'",
    "$repo = " + psQuote(AI_REPO),
    "$dir = " + psQuote(String(repoDir || "").trim()),
    "$port = " + Number(port),
    "$device = " + psQuote(device),
    "$version = " + psQuote(version),
    "$key = " + psQuote(masked && apiKey ? MASK : apiKey),
    "function Say($mark, $text) { Write-Host ('[{0}] {1}' -f $mark, $text) }",
    "if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Say 'LOI' 'Máy chưa có git. Cài git rồi chạy lại.'; return }",
    "if (-not (Get-Command python -ErrorAction SilentlyContinue)) { Say 'LOI' 'Máy chưa có Python 3.10 trở lên. Cài Python rồi chạy lại.'; return }",
    "# 1. Tìm hoặc tải repo AI",
    "if (-not $dir) { $dir = Join-Path $HOME 'CrabSense\\CrabMoltingDetectionAI' }",
    "if (Test-Path (Join-Path $dir 'app\\main.py')) {",
    "  if (git -C $dir status --porcelain) { Say 'CHU Y' 'Repo có thay đổi chưa commit: bỏ qua git pull, dùng code hiện có.' } else { git -C $dir pull --ff-only }",
    "  Say 'OK' ('Dùng repo có sẵn: ' + $dir + ' (thư mục models: ' + (Join-Path $dir 'models') + ')')",
    "}",
    "else { git clone $repo $dir; if (-not (Test-Path (Join-Path $dir 'app\\main.py'))) { Say 'LOI' 'Tải repo thất bại. Kiểm tra mạng và quyền truy cập repo.'; return }; Say 'OK' ('Đã tải repo về ' + $dir) }",
    "Set-Location $dir",
    "# 2. Kiểm tra hai file model (không nằm trong Git: copy riêng vào thư mục models)",
    "$models = Join-Path $dir 'models'",
    "$detector = Join-Path $models " + psQuote(MODEL_FILES.detector),
    "$classifier = Join-Path $models " + psQuote(MODEL_FILES.classifier),
    "if (-not (Test-Path $detector) -or -not (Test-Path $classifier)) { Say 'LOI' ('Thiếu model. Copy ' + " + psQuote(MODEL_FILES.detector) + " + ' và ' + " + psQuote(MODEL_FILES.classifier) + " + ' vào ' + $models + ' rồi chạy lại.'); return }",
    "# 3. Môi trường Python và thư viện",
    "if (-not (Test-Path '.venv\\Scripts\\python.exe')) { python -m venv .venv }",
    "$py = Join-Path $dir '.venv\\Scripts\\python.exe'",
    "& $py -m pip install --quiet --upgrade pip",
    "if ($device -ne 'cpu') { & $py -m pip install --quiet torch torchvision --index-url https://download.pytorch.org/whl/cu121 }",
    "& $py -m pip install --quiet -r requirements.txt",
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

/** Lệnh ngrok HTTPS: demo khi máy GPU luôn bật; dán URL vào Bước 3 rồi Lưu trên FE. */
export function ngrokScript(port = DEFAULT_PORT) {
  return [
    "& {",
    "if (-not (Get-Command ngrok -ErrorAction SilentlyContinue)) { winget install -e --id Ngrok.Ngrok --accept-package-agreements --accept-source-agreements }",
    "Write-Host 'Lần đầu: ngrok config add-authtoken <token> (lấy token trên dashboard ngrok). Copy dòng Forwarding https://….ngrok-free.app, dán Bước 3, bấm Lưu lên hệ thống. Để cửa sổ này mở.'",
    "ngrok http 127.0.0.1:" + Number(port),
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

/** Ba chấm tiến độ từ kết quả /api/ai/molting-service/status của BE. */
export function statusDots(status) {
  return [
    { key: "configured", label: "BE đã cấu hình địa chỉ và khóa", done: Boolean(status?.configured) },
    { key: "reachable", label: "BE gọi tới được dịch vụ AI", done: Boolean(status?.reachable) },
    { key: "ready", label: "Dịch vụ AI sẵn sàng (có model)", done: Boolean(status?.ready) },
  ];
}
