// 2026-12-02 21:42 (+07): thẻ hướng dẫn nối controller khung ray, có lệnh để sao chép và tự đánh dấu bước đã xong.
// 2026-12-02 22:15 (+07): thêm nút sao chép một lệnh cài đặt tự động; các bước thủ công gập lại.
// 2026-12-02 22:30 (+07): thêm ô tên và mật khẩu Wi-Fi để lệnh nạp thẳng vào mạch.
// 2026-12-02 23:00 (+07): chọn loại controller (khung ray, thiết bị, cảm biến, nước); mỗi loại một cách nối theo firmware.
// 2026-12-02 23:20 (+07): bỏ cụm hướng dẫn từng bước thủ công vì lệnh tự động đã làm đủ; chỉ còn gợi ý bước kế tiếp.
// 2026-12-02 21:56 (+07): tách hai nút sao chép: bước 1 cài và chạy Kiosk, bước 2 nối controller (Wi-Fi nằm ở bước 2).
// 2026-12-02 21:58 (+07): ô địa chỉ máy chủ và thư mục Kiosk hiện sẵn để nhập theo từng máy, không gập nữa.
// 2026-12-02 22:40 (+07): gập ô địa chỉ máy chủ và thư mục vào "Tùy chỉnh nâng cao"; bản xem lệnh che mã và mật khẩu.
import { useMemo, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Copy } from "lucide-react";
import { Panel } from "../../components/system/SystemChrome";
import { CONTROLLER_KINDS, DEFAULT_KIOSK_DIR, guideSteps, isBackendUrl, isWifiName, isWifiPassword, liveCode, setupScript } from "./controllerGuide";

// 2026-12-02 22:15 (+07): nhớ đường dẫn Kiosk và địa chỉ máy chủ trên trình duyệt này.
const remembered = (key, fallback) => { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } };
const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* không lưu được thì bỏ qua */ } };
const apiOrigin = () => String(import.meta.env.VITE_API_BASE_URL || "").replace(/\/api\/?$/, "").replace(/\/+$/, "");

const field = "rounded-lg border border-[#c9dfd9] bg-white px-3 py-1.5 text-sm";

export default function ControllerConnectGuide({ kiosks = [], controllers = [] }) {
  const [kind, setKind] = useState("rail");
  const kindInfo = CONTROLLER_KINDS.find(item => item.key === kind) || CONTROLLER_KINDS[0];
  const steps = useMemo(() => guideSteps(kiosks, controllers, kind), [kiosks, controllers, kind]);
  const [backend, setBackend] = useState(() => remembered("crabsense.kiosk.backend", apiOrigin()));
  const [dir, setDir] = useState(() => remembered("crabsense.kiosk.dir", DEFAULT_KIOSK_DIR));
  const [kioskId, setKioskId] = useState("");
  // Tên và mật khẩu Wi-Fi chỉ giữ trong trang này, không lưu vào trình duyệt.
  const [wifi, setWifi] = useState({ name: "", password: "" });
  const wifiGiven = wifi.name !== "" || wifi.password !== "";
  const wifiOk = !wifiGiven || (isWifiName(wifi.name) && isWifiPassword(wifi.password));
  const needsWifi = kind === "device" || kind === "sensor";
  const [copied, setCopied] = useState("");
  const live = (kiosks || []).filter(kiosk => kiosk.status !== "Revoked");
  const chosen = live.find(kiosk => kiosk.id === kioskId) || live[0];
  const code = liveCode(chosen);
  const backendOk = isBackendUrl(backend);
  const kioskReady = backendOk && live.length > 0;
  const controllerReady = kindInfo.auto && backendOk && wifiOk && (!needsWifi || wifiGiven);
  const options = { backendUrl: backend, kioskDir: dir, code, wifiName: wifi.name, wifiPassword: wifi.password, kind };
  const scripts = useMemo(() => ({ kiosk: setupScript({ ...options, part: "kiosk" }), controller: setupScript({ ...options, part: "controller" }) }), [backend, dir, code, wifi, kind]);
  const previews = useMemo(() => ({ kiosk: setupScript({ ...options, part: "kiosk", masked: true }), controller: setupScript({ ...options, part: "controller", masked: true }) }), [backend, dir, code, wifi, kind]);
  async function copyScript(part) {
    remember("crabsense.kiosk.backend", backend.trim());
    remember("crabsense.kiosk.dir", dir.trim());
    try {
      await navigator.clipboard.writeText(scripts[part]);
      setCopied(part);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("");
    }
  }
  const titles = {
    kiosk: "Tạo Kiosk",
    run: "Kiosk đã đăng ký",
    serial: "Controller đã hiện trong danh sách",
    approve: "Controller đã duyệt",
  };
  const nextHint = kindInfo.auto ? steps.find(step => step.key !== "register" && !step.done && step.hint)?.hint : "";
  return (
    <Panel title="Cài đặt tự động Kiosk và controller">
      <p className="text-sm text-[#526f79]">Làm hai bước trên máy chạy Kiosk (máy tính của bạn, không phải máy chủ VPS). Bước 1 tải code, đăng ký và chạy Kiosk. Bước 2 nối controller vào Kiosk đang chạy (với khung ray thì cắm cáp USB vào mạch).</p>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <label className="text-sm">Loại controller
          <select className={field + " mt-1 w-full"} value={kind} onChange={event => setKind(event.target.value)}>
            {CONTROLLER_KINDS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
        </label>
        <label className="text-sm">Kiosk sẽ đăng ký
          <select className={field + " mt-1 w-full"} value={chosen?.id || ""} onChange={event => setKioskId(event.target.value)} disabled={!live.length}>
            {live.length === 0 && <option value="">Chưa có Kiosk</option>}
            {live.map(kiosk => <option key={kiosk.id} value={kiosk.id}>{kiosk.code}{kiosk.name ? " · " + kiosk.name : ""}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <label className="text-sm">Địa chỉ máy chủ (API)
          <input className={field + " mt-1 w-full"} value={backend} onChange={event => setBackend(event.target.value)} placeholder="https://api.example.com hoặc http://103.69.96.143:5080" />
        </label>
        <label className="text-sm">Thư mục CrabSenseKiosk trên máy này (không bắt buộc)
          <input className={field + " mt-1 w-full"} value={dir} placeholder="Ví dụ E:\\CrabSense\\CrabSenseKiosk. Để trống: tự tìm hoặc tải về" onChange={event => setDir(event.target.value)} />
        </label>
      </div>
      <p className="mt-1 text-xs text-[#526f79]">Nhập theo máy của bạn; trình duyệt nhớ cho lần sau. Máy khác có thư mục hoặc máy chủ khác thì sửa hai ô này rồi sao chép lại lệnh.</p>
      <h3 className="mt-4 text-sm font-semibold text-[#1f3a44]">Bước 1. Cài đặt và chạy Kiosk</h3>
      {!backendOk && <p role="alert" className="mt-2 text-xs text-red-700">Địa chỉ máy chủ phải bắt đầu bằng http:// hoặc https://.</p>}
      {live.length > 0 && !code && <p role="status" className="mt-2 text-xs text-[#8a5a00]">Kiosk này chưa có mã đăng ký còn hạn. Nếu Kiosk đã đăng ký rồi thì không cần; chưa đăng ký thì bấm Cấp mã mới ở bảng trên rồi sao chép lại.</p>}
      {live.length === 0 && <p role="status" className="mt-2 text-xs text-[#8a5a00]">Chưa có Kiosk: tạo Kiosk ở thẻ phía trên trước.</p>}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" className="system-primary-button" disabled={!kioskReady} onClick={() => copyScript("kiosk")}><Copy size={14} aria-hidden="true" /> {copied === "kiosk" ? "Đã sao chép" : "Sao chép lệnh Kiosk"}</button>
        <span className="text-xs text-[#526f79]">Mã đăng ký chỉ dùng được 10 phút: sao chép xong thì chạy ngay. Xong để cửa sổ Kiosk mở.</span>
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm text-[#13796e]">Xem nội dung lệnh Kiosk (mã đăng ký được che)</summary>
        <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{previews.kiosk}</pre>
      </details>
      <h3 className="mt-5 text-sm font-semibold text-[#1f3a44]">Bước 2. Nối controller</h3>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <label className="text-sm">Tên Wi-Fi 2,4 GHz{needsWifi ? " (bắt buộc)" : " (không bắt buộc)"}
          <input className={field + " mt-1 w-full"} value={wifi.name} autoComplete="off" onChange={event => setWifi({ ...wifi, name: event.target.value })} />
        </label>
        <label className="text-sm">Mật khẩu Wi-Fi
          <input className={field + " mt-1 w-full"} type="password" value={wifi.password} autoComplete="new-password" onChange={event => setWifi({ ...wifi, password: event.target.value })} />
        </label>
        <p className="text-xs text-[#526f79] md:pt-6">Điền để lệnh tự nạp Wi-Fi vào mạch. Mật khẩu nằm trong lệnh được sao chép và lịch sử PowerShell của máy này, không lưu trên web.</p>
      </div>
      {kind === "device" && <p role="status" className="mt-2 text-xs text-[#526f79]">Mạch chưa có Wi-Fi sẽ phát mạng riêng tên trùng mã thiết bị. Lệnh sẽ dừng để bạn nối Wi-Fi máy tính vào mạng đó, rồi gửi Wi-Fi và địa chỉ Kiosk cho mạch. Khóa điều khiển relay (edgekey) cấp riêng, không nằm trong lệnh này.</p>}
      {kind === "sensor" && <p role="status" className="mt-2 text-xs text-[#526f79]">Cảm biến gửi dữ liệu thẳng lên máy chủ, không qua Kiosk. Lệnh dừng để bạn nối Wi-Fi máy tính vào mạng riêng của mạch, rồi gửi Wi-Fi, địa chỉ máy chủ và khóa trại (đọc từ cấu hình Kiosk trên máy này, web không giữ khóa).</p>}
      {kind === "water" && <p role="status" className="mt-2 text-xs text-[#8a5a00]">Mạch phân tích nước nối qua cổng UART và khai báo thiết bị khi khởi động, không có bước nhập Wi-Fi. Chưa có lệnh tự động cho loại này.</p>}
      {!wifiOk && <p role="alert" className="mt-2 text-xs text-red-700">Tên Wi-Fi không được có ký tự | và tối đa 32 byte; mật khẩu 8 đến 63 ký tự.</p>}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" className="system-primary-button" disabled={!controllerReady} onClick={() => copyScript("controller")}><Copy size={14} aria-hidden="true" /> {copied === "controller" ? "Đã sao chép" : "Sao chép lệnh nối controller"}</button>
        <span className="text-xs text-[#526f79]">Chạy sau khi Kiosk đã chạy. Có thể chạy lại cho mạch khác.</span>
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm text-[#13796e]">Xem nội dung lệnh controller (mật khẩu Wi-Fi được che)</summary>
        <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{previews.controller}</pre>
      </details>
      <ul className="mt-3 flex flex-wrap gap-2 text-xs" aria-label="Tiến độ">
        {steps.filter(step => step.key !== "register").map(step => (
          <li key={step.key} className={"rounded-full border px-3 py-1 " + (step.done ? "border-[#13796e] text-[#13796e]" : "border-[#c9dfd9] text-[#6b858e]")}>
            {(step.done ? "✓ " : "○ ") + titles[step.key]}
          </li>
        ))}
      </ul>
      {nextHint && <p role="status" className="mt-2 text-xs text-[#8a5a00]">{nextHint}</p>}
      <p className="mt-2 text-xs text-[#526f79]">Chạy xong, bấm Làm mới, duyệt controller vừa hiện rồi vào <Link className="text-[#13796e] underline" to="/system/rails">Khung ray camera</Link> → Đăng ký khung.</p>
    </Panel>
  );
}
ControllerConnectGuide.propTypes = {
  kiosks: PropTypes.array,
  controllers: PropTypes.array,
};
