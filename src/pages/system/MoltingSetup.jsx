// 2026-12-04 20:40 (+07): Bước 2 ưu tiên lệnh ngrok HTTPS (demo, máy luôn bật) rồi Lưu URL trên FE; Cloudflare vẫn sao chép được.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, KeyRound, RefreshCw } from "lucide-react";
import { Panel, SystemPage } from "../../components/system/SystemChrome";
import systemAdminService from "../../services/systemAdminService";
import {
  DEFAULT_PORT, MODEL_FILES, aiScript, beEnvText, generateKey, isApiKey, isPort, isServiceUrl, isVersion, ngrokScript, statusDots, tunnelScript,
} from "./moltingSetupModel";

const field = "rounded-lg border border-[#c9dfd9] bg-white px-3 py-1.5 text-sm";
const KEY_STORE = "crabsense.molting.key";
// Khóa chỉ giữ trong tab này (sessionStorage) để các bước dùng cùng một khóa; không lưu lâu dài.
const rememberedKey = () => { try { const value = sessionStorage.getItem(KEY_STORE); return isApiKey(value) ? value : ""; } catch { return ""; } };
const keepKey = value => { try { sessionStorage.setItem(KEY_STORE, value); } catch { /* không lưu được thì bỏ qua */ } };
const remembered = (key, fallback) => { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } };
const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* bỏ qua */ } };

export default function MoltingSetup() {
  const [apiKey, setApiKey] = useState(() => rememberedKey() || generateKey());
  const [repoDir, setRepoDir] = useState(() => remembered("crabsense.molting.dir", ""));
  const [port, setPort] = useState(String(DEFAULT_PORT));
  const [device, setDevice] = useState("0");
  const [version, setVersion] = useState("crab-molt-hybrid-v1");
  const [publicUrl, setPublicUrl] = useState(() => remembered("crabsense.molting.url", ""));
  const [copied, setCopied] = useState("");
  const [status, setStatus] = useState({ loading: true, data: null, error: "" });

  useEffect(() => keepKey(apiKey), [apiKey]);

  const check = useCallback(async signal => {
    setStatus(old => ({ ...old, loading: true, error: "" }));
    try {
      const data = await systemAdminService.getMoltingServiceStatus(signal);
      if (!signal?.aborted) setStatus({ loading: false, data, error: "" });
    } catch (error) {
      if (!signal?.aborted) setStatus({ loading: false, data: null, error: error?.message || "Không kiểm tra được." });
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    check(controller.signal);
    return () => controller.abort();
  }, [check]);

  const portOk = isPort(port);
  const versionOk = isVersion(version);
  const urlOk = publicUrl.trim() === "" || isServiceUrl(publicUrl);
  const aiReady = portOk && versionOk && isApiKey(apiKey);
  const scripts = useMemo(() => ({
    ai: aiScript({ repoDir, port, device, version, apiKey }),
    ngrok: ngrokScript(port),
    tunnel: tunnelScript(port),
    env: beEnvText({ baseUrl: publicUrl, apiKey }),
  }), [repoDir, port, device, version, apiKey, publicUrl]);
  const previews = useMemo(() => ({
    ai: aiScript({ repoDir, port, device, version, apiKey, masked: true }),
    env: beEnvText({ baseUrl: publicUrl, apiKey, masked: true }),
  }), [repoDir, port, device, version, apiKey, publicUrl]);

  async function copy(name) {
    remember("crabsense.molting.dir", repoDir.trim());
    remember("crabsense.molting.url", publicUrl.trim());
    try {
      await navigator.clipboard.writeText(scripts[name]);
      setCopied(name);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("");
    }
  }
  // 2026-12-04 14:20 (+07): lưu/xóa cấu hình ngay trên FE, BE giữ khóa đã mã hóa trong DB.
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState({ type: "", text: "" });
  async function saveToServer() {
    setSaving(true);
    setSaveMessage({ type: "", text: "" });
    try {
      const data = await systemAdminService.saveMoltingServiceSettings({ baseUrl: publicUrl.trim(), apiKey });
      setStatus({ loading: false, data, error: "" });
      setSaveMessage({ type: "ok", text: "Đã lưu. BE dùng cấu hình này ngay, không cần khởi động lại." });
    } catch (error) {
      setSaveMessage({ type: "error", text: error?.message || "Không lưu được cấu hình." });
    } finally {
      setSaving(false);
    }
  }
  async function clearOnServer() {
    setSaving(true);
    setSaveMessage({ type: "", text: "" });
    try {
      const data = await systemAdminService.clearMoltingServiceSettings();
      setStatus({ loading: false, data, error: "" });
      setSaveMessage({ type: "ok", text: "Đã xóa cấu hình lưu trên hệ thống." });
    } catch (error) {
      setSaveMessage({ type: "error", text: error?.message || "Không xóa được cấu hình." });
    } finally {
      setSaving(false);
    }
  }
  const sourceText = {
    database: "Đang dùng cấu hình lưu từ trang này.",
    config: "Đang dùng biến môi trường trên VPS (trang này không ghi đè được).",
    none: "Chưa có cấu hình nào.",
  }[status.data?.source] || "";
  const dots = statusDots(status.data);
  const firstOpen = dots.find(item => !item.done);

  return (
    <SystemPage title="Thiết lập AI cua lột" description="Nối dịch vụ AI nhận diện cua lột (detector + classifier) vào hệ thống: chạy dịch vụ trên máy có GPU rồi cho BE gọi tới.">
      <Panel title="Trạng thái kết nối">
        <ul className="flex flex-wrap gap-2 text-xs" aria-label="Tiến độ">
          {dots.map(item => (
            <li key={item.key} className={"rounded-full border px-3 py-1 " + (item.done ? "border-[#13796e] text-[#13796e]" : "border-[#c9dfd9] text-[#6b858e]")}>
              {(item.done ? "✓ " : "○ ") + item.label}
            </li>
          ))}
        </ul>
        {status.error && <p role="alert" className="mt-2 text-xs text-red-700">{status.error}</p>}
        {status.data && <p role="status" className="mt-2 text-xs text-[#526f79]">{status.data.message}{status.data.endpoint ? " (" + status.data.endpoint + ")" : ""}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="button" className="system-primary-button" disabled={status.loading} onClick={() => check()}>
            <RefreshCw size={14} aria-hidden="true" /> {status.loading ? "Đang kiểm tra…" : "Kiểm tra kết nối"}
          </button>
          {firstOpen && !status.loading && <span className="text-xs text-[#8a5a00]">Chưa xong: {firstOpen.label.toLowerCase()}.</span>}
        </div>
      </Panel>

      <Panel title="Thiết lập từng bước">
        <p className="text-sm text-[#526f79]">Bước 1 và 2 làm trên máy có GPU (máy của bạn, không phải VPS). Demo: mở ngrok HTTPS, dán URL vào Bước 3, bấm Lưu lên hệ thống. Máy và cửa sổ ngrok phải luôn bật. Cuối cùng bấm Kiểm tra kết nối. Hai file model <b>{MODEL_FILES.detector}</b> và <b>{MODEL_FILES.classifier}</b> không nằm trong Git: copy vào thư mục <b>models</b> của repo AI.</p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <label className="text-sm">Khóa API dùng chung giữa BE và dịch vụ AI
            <div className="mt-1 flex gap-2">
              <input className={field + " w-full"} value={apiKey.slice(0, 4) + "••••••••" + apiKey.slice(-4)} readOnly aria-label="Khóa API (đã che)" />
              <button type="button" className="system-secondary-button" onClick={() => setApiKey(generateKey())}><KeyRound size={14} aria-hidden="true" /> Tạo khóa mới</button>
            </div>
          </label>
          <label className="text-sm">Thư mục repo AI trên máy này (không bắt buộc)
            <input className={field + " mt-1 w-full"} value={repoDir} placeholder="Để trống: tự tìm hoặc tải về" onChange={event => setRepoDir(event.target.value)} />
          </label>
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <label className="text-sm">Cổng dịch vụ
            <input className={field + " mt-1 w-full"} value={port} onChange={event => setPort(event.target.value)} />
          </label>
          <label className="text-sm">Thiết bị chạy model
            <select className={field + " mt-1 w-full"} value={device} onChange={event => setDevice(event.target.value)}>
              <option value="0">GPU (CUDA 0)</option>
              <option value="cpu">CPU (khi GPU đang bận)</option>
            </select>
          </label>
          <label className="text-sm">Phiên bản model
            <input className={field + " mt-1 w-full"} value={version} onChange={event => setVersion(event.target.value)} />
          </label>
        </div>
        {!portOk && <p role="alert" className="mt-2 text-xs text-red-700">Cổng phải là số từ 1024 đến 65535.</p>}
        {!versionOk && <p role="alert" className="mt-2 text-xs text-red-700">Phiên bản chỉ gồm chữ, số, dấu chấm, gạch (tối đa 80 ký tự).</p>}
        <p className="mt-1 text-xs text-[#526f79]">Khóa chỉ giữ trong tab này. Nó nằm trong lệnh được sao chép và lịch sử PowerShell của máy chạy AI; không đưa vào Git.</p>

        <h3 className="mt-4 text-sm font-semibold text-[#1f3a44]">Bước 1. Cài và chạy dịch vụ AI</h3>
        <p className="mt-1 text-xs text-[#526f79]">Dán vào PowerShell trên máy có GPU. Lệnh tải repo AI, kiểm tra hai file model, cài thư viện (PyTorch bản CUDA), tính SHA-256, chạy dịch vụ ở cổng {port || "…"} trong cửa sổ riêng và chờ báo sẵn sàng. Lần đầu mất vài phút để tải thư viện.</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="button" className="system-primary-button" disabled={!aiReady} onClick={() => copy("ai")}><Copy size={14} aria-hidden="true" /> {copied === "ai" ? "Đã sao chép" : "Sao chép lệnh chạy AI"}</button>
        </div>
        <details className="mt-2">
          <summary className="cursor-pointer text-sm text-[#13796e]">Xem nội dung lệnh (khóa được che)</summary>
          <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{previews.ai}</pre>
        </details>

        <h3 className="mt-5 text-sm font-semibold text-[#1f3a44]">Bước 2. Mở ngrok HTTPS cho BE trên VPS gọi vào</h3>
        <p className="mt-1 text-xs text-[#526f79]">BE trên VPS không gọi được 127.0.0.1 của máy bạn. Demo: lệnh ngrok tới cổng {port || "…"}. Cửa sổ hiện <b>Forwarding https://….ngrok-free.app</b>. Copy đúng địa chỉ https (không có đường dẫn), dán vào Bước 3, bấm Lưu lên hệ thống. Để cửa sổ ngrok mở, máy không ngủ. Tắt ngrok hoặc chạy lại thì URL đổi, phải Lưu lại. Lần đầu cần tài khoản ngrok và <b>ngrok config add-authtoken</b>. Bản miễn phí đôi khi hiện trang cảnh báo, Kiểm tra kết nối có thể thất bại. Cloudflare là lựa chọn khác, cùng cách dán URL rồi Lưu.</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="button" className="system-primary-button" disabled={!portOk} onClick={() => copy("ngrok")}><Copy size={14} aria-hidden="true" /> {copied === "ngrok" ? "Đã sao chép" : "Sao chép lệnh ngrok"}</button>
          <button type="button" className="system-secondary-button" disabled={!portOk} onClick={() => copy("tunnel")}><Copy size={14} aria-hidden="true" /> {copied === "tunnel" ? "Đã sao chép" : "Sao chép lệnh Cloudflare"}</button>
        </div>
        <details className="mt-2">
          <summary className="cursor-pointer text-sm text-[#13796e]">Xem nội dung lệnh ngrok</summary>
          <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{scripts.ngrok}</pre>
        </details>
        <details className="mt-2">
          <summary className="cursor-pointer text-sm text-[#13796e]">Xem nội dung lệnh Cloudflare</summary>
          <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{scripts.tunnel}</pre>
        </details>

        <h3 className="mt-5 text-sm font-semibold text-[#1f3a44]">Bước 3. Cấu hình BE trên VPS</h3>
        <label className="mt-2 block text-sm">Địa chỉ công khai của dịch vụ AI
          <input className={field + " mt-1 w-full"} value={publicUrl} placeholder="https://….ngrok-free.app" onChange={event => setPublicUrl(event.target.value)} />
        </label>
        {!urlOk && <p role="alert" className="mt-2 text-xs text-red-700">Địa chỉ phải là https:// (http chỉ cho 127.0.0.1), không có đường dẫn hay tham số.</p>}
        <p className="mt-1 text-xs text-[#526f79]">Cách nhanh nhất: bấm <b>Lưu lên hệ thống</b>. BE mã hóa khóa rồi lưu trong database, không cần vào VPS. Khóa phải trùng khóa ở Bước 1, vì vậy lưu từ cùng một lần tạo khóa.</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="button" className="system-primary-button" disabled={saving || !publicUrl.trim() || !urlOk || !isApiKey(apiKey)} onClick={saveToServer}>{saving ? "Đang lưu…" : "Lưu lên hệ thống"}</button>
          <button type="button" className="system-secondary-button" disabled={saving} onClick={clearOnServer}>Xóa cấu hình đã lưu</button>
        </div>
        {saveMessage.text && <p role={saveMessage.type === "error" ? "alert" : "status"} className={"mt-2 text-xs " + (saveMessage.type === "error" ? "text-red-700" : "text-[#13796e]")}>{saveMessage.text}</p>}
        {sourceText && <p className="mt-1 text-xs text-[#526f79]">{sourceText}</p>}
        <p className="mt-3 text-xs text-[#526f79]">Hoặc, nếu muốn cấu hình bằng biến môi trường: thêm hai dòng này vào file .env của BE trên VPS rồi khởi động lại BE. Dòng lưu trên hệ thống luôn được ưu tiên hơn biến môi trường.</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="button" className="system-primary-button" disabled={!publicUrl.trim() || !urlOk || !isApiKey(apiKey)} onClick={() => copy("env")}><Copy size={14} aria-hidden="true" /> {copied === "env" ? "Đã sao chép" : "Sao chép cấu hình BE"}</button>
        </div>
        <details className="mt-2">
          <summary className="cursor-pointer text-sm text-[#13796e]">Xem nội dung cấu hình (khóa được che)</summary>
          <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{previews.env}</pre>
        </details>
      </Panel>
    </SystemPage>
  );
}
