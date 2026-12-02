// 2026-12-02 21:42 (+07): thẻ hướng dẫn nối controller khung ray, có lệnh để sao chép và tự đánh dấu bước đã xong.
// 2026-12-02 22:15 (+07): thêm nút sao chép một lệnh cài đặt tự động; các bước thủ công gập lại.
// 2026-12-02 22:30 (+07): thêm ô tên và mật khẩu Wi-Fi để lệnh nạp thẳng vào mạch.
// 2026-12-02 23:00 (+07): chọn loại controller (khung ray, thiết bị, cảm biến, nước); mỗi loại một cách nối theo firmware.
// 2026-12-02 22:40 (+07): gập ô địa chỉ máy chủ và thư mục vào "Tùy chỉnh nâng cao"; bản xem lệnh che mã và mật khẩu.
import { useMemo, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Check, Circle, Copy } from "lucide-react";
import { Panel } from "../../components/system/SystemChrome";
import { CONTROLLER_KINDS, DEFAULT_KIOSK_DIR, guideSteps, isBackendUrl, kioskCommand, isWifiName, isWifiPassword, liveCode, setupScript } from "./controllerGuide";

// 2026-12-02 22:15 (+07): nhớ đường dẫn Kiosk và địa chỉ máy chủ trên trình duyệt này.
const remembered = (key, fallback) => { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } };
const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* không lưu được thì bỏ qua */ } };
const apiOrigin = () => String(import.meta.env.VITE_API_BASE_URL || "").replace(/\/api\/?$/, "").replace(/\/+$/, "");

const box = "mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] px-3 py-2";
const field = "rounded-lg border border-[#c9dfd9] bg-white px-3 py-1.5 text-sm";

function CopyLine({ text }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className={box}>
      <code className="min-w-0 flex-1 break-all text-sm">{text}</code>
      <button type="button" className="system-secondary-button" onClick={copy}><Copy size={14} aria-hidden="true" /> {copied ? "Đã chép" : "Sao chép"}</button>
    </div>
  );
}
CopyLine.propTypes = { text: PropTypes.string.isRequired };

export default function ControllerConnectGuide({ kiosks = [], controllers = [] }) {
  const [kind, setKind] = useState("rail");
  const kindInfo = CONTROLLER_KINDS.find(item => item.key === kind) || CONTROLLER_KINDS[0];
  const steps = useMemo(() => guideSteps(kiosks, controllers, kind), [kiosks, controllers, kind]);
  const state = Object.fromEntries(steps.map(step => [step.key, step]));
  const knownIp = (kiosks || []).find(kiosk => kiosk.status !== "Revoked" && kiosk.lanIp)?.lanIp || "";
  const [ip, setIp] = useState("");
  const [backend, setBackend] = useState(() => remembered("crabsense.kiosk.backend", apiOrigin()));
  const [dir, setDir] = useState(() => remembered("crabsense.kiosk.dir", DEFAULT_KIOSK_DIR));
  const [kioskId, setKioskId] = useState("");
  // Tên và mật khẩu Wi-Fi chỉ giữ trong trang này, không lưu vào trình duyệt.
  const [wifi, setWifi] = useState({ name: "", password: "" });
  const wifiGiven = wifi.name !== "" || wifi.password !== "";
  const wifiOk = !wifiGiven || (isWifiName(wifi.name) && isWifiPassword(wifi.password));
  const needsWifi = kind === "device" || kind === "sensor";
  const [copiedAll, setCopiedAll] = useState(false);
  const live = (kiosks || []).filter(kiosk => kiosk.status !== "Revoked");
  const chosen = live.find(kiosk => kiosk.id === kioskId) || live[0];
  const code = liveCode(chosen);
  const backendOk = isBackendUrl(backend);
  const ready = kindInfo.auto && backendOk && wifiOk && (!needsWifi || wifiGiven);
  const script = useMemo(() => setupScript({ backendUrl: backend, kioskDir: dir, code, wifiName: wifi.name, wifiPassword: wifi.password, kind }), [backend, dir, code, wifi, kind]);
  const preview = useMemo(() => setupScript({ backendUrl: backend, kioskDir: dir, code, wifiName: wifi.name, wifiPassword: wifi.password, masked: true, kind }), [backend, dir, code, wifi, kind]);
  async function copyScript() {
    remember("crabsense.kiosk.backend", backend.trim());
    remember("crabsense.kiosk.dir", dir.trim());
    try {
      await navigator.clipboard.writeText(script);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      setCopiedAll(false);
    }
  }
  const shownIp = ip || knownIp;
  const body = {
    kiosk: <p>Ở thẻ phía trên chọn <b>Khu nuôi</b>, đặt tên rồi bấm <b>Tạo Kiosk</b>. Chép <b>mã đăng ký</b> (dùng trong 10 phút, quá hạn thì bấm Cấp mã mới).</p>,
    run: (
      <>
        <p>Trên máy chạy Kiosk, mở PowerShell:</p>
        <CopyLine text=".\start-kiosk.bat" />
        <p className="mt-2">Hỏi Backend URL thì nhập địa chỉ máy chủ, hỏi Provisioning code thì dán mã vừa chép. Cửa sổ ghi <b>Kiosk is ready ... granted</b> là xong; để cửa sổ này mở.</p>
      </>
    ),
    serial: (
      <>
        <p>Cắm cáp USB vào mạch, mở cửa sổ ESP-IDF và vào serial monitor (thay COM5 bằng cổng của bạn):</p>
        <CopyLine text="idf.py -p COM5 monitor" />
        <label className="mt-3 block text-sm">IP máy chạy Kiosk (xem bằng lệnh ipconfig)
          <input className={field + " ml-2 w-44"} value={ip} placeholder={knownIp || "192.168.1.10"} onChange={event => setIp(event.target.value)} />
        </label>
        <p className="mt-2">Gõ vào cửa sổ monitor, bấm Enter, rồi bấm nút RESET trên mạch:</p>
        <CopyLine text={kioskCommand(shownIp)} />
        <p className="mt-2">Gõ tiếp <code>status</code> để xem mã <b>RailCam-XXXX</b>. Thoát monitor bằng Ctrl + ].</p>
      </>
    ),
    approve: <p>Ở thẻ <b>Controller tự đăng ký</b> bên dưới, bấm <b>Duyệt</b> ở dòng RailCam vừa hiện. Duyệt chỉ cấp quyền xác thực, không bật thiết bị điện.</p>,
    register: <p>Vào <Link className="text-[#13796e] underline" to="/system/rails">Khung ray camera</Link>, bấm <b>Đăng ký khung</b>, chọn khu, đặt mã khung và nhập mã bộ mạch RailCam-XXXX.</p>,
  };
  const titles = {
    kiosk: "Tạo Kiosk và lấy mã đăng ký",
    run: "Chạy Kiosk và đăng ký bằng mã",
    serial: "Nối controller vào Kiosk",
    approve: "Duyệt controller",
    register: "Đăng ký khung ray",
  };
  const auto = (
    <Panel title="Cài đặt tự động Kiosk và controller khung ray">
      <p className="text-sm text-[#526f79]">Sao chép một lệnh, dán vào PowerShell trên máy chạy Kiosk (máy tính của bạn, không phải máy chủ VPS; với khung ray thì cắm cáp USB vào mạch). Lệnh tự lấy code mới, đăng ký Kiosk, chạy Kiosk, quét cổng COM để nối mạch và kiểm tra từng bước.</p>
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
      <details className="mt-3" open={backendOk ? undefined : true}>
        <summary className="cursor-pointer text-sm text-[#13796e]">Tùy chỉnh nâng cao (địa chỉ máy chủ, thư mục Kiosk)</summary>
        <div className="mt-2 grid gap-3 md:grid-cols-2">
        <label className="text-sm">Địa chỉ máy chủ
          <input className={field + " mt-1 w-full"} value={backend} onChange={event => setBackend(event.target.value)} placeholder="http://103.69.96.143:5080" />
        </label>
        <label className="text-sm">Thư mục CrabSenseKiosk trên máy chạy Kiosk (để trống: tự tìm hoặc tải về)
          <input className={field + " mt-1 w-full"} value={dir} placeholder="Để trống" onChange={event => setDir(event.target.value)} />
        </label>
        </div>
      </details>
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
      {!backendOk && <p role="alert" className="mt-2 text-xs text-red-700">Địa chỉ máy chủ phải bắt đầu bằng http:// hoặc https://.</p>}
      {live.length > 0 && !code && <p role="status" className="mt-2 text-xs text-[#8a5a00]">Kiosk này chưa có mã đăng ký còn hạn. Nếu Kiosk đã đăng ký rồi thì không cần; chưa đăng ký thì bấm Cấp mã mới ở bảng trên rồi sao chép lại.</p>}
      {live.length === 0 && <p role="status" className="mt-2 text-xs text-[#8a5a00]">Chưa có Kiosk: tạo Kiosk ở thẻ phía trên trước.</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" className="system-primary-button" disabled={!ready} onClick={copyScript}><Copy size={14} aria-hidden="true" /> {copiedAll ? "Đã sao chép" : "Sao chép lệnh cài đặt"}</button>
        <span className="text-xs text-[#526f79]">Mã đăng ký chỉ dùng được 10 phút: sao chép xong thì chạy ngay.</span>
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-sm text-[#13796e]">Xem nội dung lệnh (mã đăng ký và mật khẩu được che)</summary>
        <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{preview}</pre>
      </details>
      <ul className="mt-3 flex flex-wrap gap-2 text-xs" aria-label="Tiến độ">
        {steps.filter(step => step.key !== "register").map(step => (
          <li key={step.key} className={"rounded-full border px-3 py-1 " + (step.done ? "border-[#13796e] text-[#13796e]" : "border-[#c9dfd9] text-[#6b858e]")}>
            {(step.done ? "✓ " : "○ ") + titles[step.key]}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-[#526f79]">Chạy xong, bấm Làm mới, duyệt RailCam vừa hiện rồi vào <Link className="text-[#13796e] underline" to="/system/rails">Khung ray camera</Link> → Đăng ký khung.</p>
    </Panel>
  );
  return (
    <>
    {auto}
    {kind === "rail" && <Panel title="Hoặc làm từng bước thủ công">
      <details>
      <summary className="mb-3 cursor-pointer text-sm text-[#13796e]">Mở hướng dẫn từng bước</summary>
      <ol className="space-y-4" aria-label="Các bước nối controller khung ray">
        {steps.map((step, index) => (
          <li key={step.key} className="flex gap-3">
            <span className={"mt-0.5 shrink-0 " + (step.done ? "text-[#13796e]" : "text-[#8aa5ad]")} aria-label={step.done ? "Đã xong" : "Chưa xong"}>
              {step.done ? <Check size={18} aria-hidden="true" /> : <Circle size={18} aria-hidden="true" />}
            </span>
            <div className="min-w-0 flex-1 text-sm text-[#2a4a54]">
              <h3 className="font-semibold">{index + 1}. {titles[step.key]}</h3>
              {body[state[step.key].key]}
              {!step.done && step.hint && <p role="status" className="mt-1 text-xs text-[#8a5a00]">{step.hint}</p>}
            </div>
          </li>
        ))}
      </ol>
      </details>
    </Panel>}
    </>
  );
}
ControllerConnectGuide.propTypes = {
  kiosks: PropTypes.array,
  controllers: PropTypes.array,
};
