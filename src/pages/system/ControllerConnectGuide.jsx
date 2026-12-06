// 2026-12-03 15:20 (+07): thêm Bước 2 mở cổng tường lửa (lệnh sao chép), đánh lại số: nối controller là Bước 3, kiểm tra là Bước 4.
// 2026-12-03 14:45 (+07): thêm Bước 3 kiểm tra kết nối (lệnh chỉ đọc, IP mạch tự điền từ bảng, sửa được) và chấm tiến độ "Controller đang gửi tín hiệu".
// 2026-12-02 21:42 (+07): thẻ hướng dẫn nối controller khung ray, có lệnh để sao chép và tự đánh dấu bước đã xong.
// 2026-12-02 22:15 (+07): thêm nút sao chép một lệnh cài đặt tự động; các bước thủ công gập lại.
// 2026-12-02 22:30 (+07): thêm ô tên và mật khẩu Wi-Fi để lệnh nạp thẳng vào mạch.
// 2026-12-02 23:00 (+07): chọn loại controller (khung ray, thiết bị, cảm biến, nước); mỗi loại một cách nối theo firmware.
// 2026-12-02 23:20 (+07): bỏ cụm hướng dẫn từng bước thủ công vì lệnh tự động đã làm đủ; chỉ còn gợi ý bước kế tiếp.
// 2026-12-02 21:56 (+07): tách hai nút sao chép: bước 1 cài và chạy Kiosk, bước 2 nối controller (Wi-Fi nằm ở bước 2).
// 2026-12-02 21:58 (+07): ô địa chỉ máy chủ và thư mục Kiosk hiện sẵn để nhập theo từng máy, không gập nữa.
// 2026-12-02 22:20 (+07): thêm bước 0 nạp firmware cho mạch (lệnh sao chép, chọn thư mục firmware theo máy).
// 2026-12-02 22:40 (+07): gập ô địa chỉ máy chủ và thư mục vào "Tùy chỉnh nâng cao"; bản xem lệnh che mã và mật khẩu.
import { useMemo, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Copy } from "lucide-react";
import { Panel } from "../../components/system/SystemChrome";
import { CONTROLLER_KINDS, DEFAULT_KIOSK_DIR, FIRMWARE, checkScript, openPortScript, firmwareScript, guideSteps, isBackendUrl, isControllerOfKind, isIpv4, isWifiName, isWifiPassword, liveCode, setupScript } from "./controllerGuide";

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
  const [fwDir, setFwDir] = useState(() => remembered("crabsense.firmware.dir", ""));
  const [kioskId, setKioskId] = useState("");
  // Tên và mật khẩu Wi-Fi chỉ giữ trong trang này, không lưu vào trình duyệt.
  const [wifi, setWifi] = useState({ name: "", password: "" });
  const wifiGiven = wifi.name !== "" || wifi.password !== "";
  const wifiOk = !wifiGiven || (isWifiName(wifi.name) && isWifiPassword(wifi.password));
  const needsWifi = kind === "device" || kind === "sensor";
  const [copied, setCopied] = useState("");
  // 2026-12-03 14:45 (+07): lệnh kiểm tra lấy mã và IP của controller đang xem từ bảng; người dùng có thể sửa IP.
  const target = (controllers || []).find(item => isControllerOfKind(kind, item.deviceCode));
  const [boardIpInput, setBoardIpInput] = useState("");
  const boardIp = (boardIpInput || target?.ipAddress || "").trim();
  const boardIpOk = boardIp === "" || isIpv4(boardIp);
  const checkText = useMemo(() => checkScript({ kind, deviceCode: target?.deviceCode, boardIp }), [kind, target?.deviceCode, boardIp]);
  const live = (kiosks || []).filter(kiosk => kiosk.status !== "Revoked");
  const chosen = live.find(kiosk => kiosk.id === kioskId) || live[0];
  const code = liveCode(chosen);
  const backendOk = isBackendUrl(backend);
  const kioskReady = backendOk && live.length > 0;
  const controllerReady = kindInfo.auto && backendOk && wifiOk && (!needsWifi || wifiGiven);
  const options = { backendUrl: backend, kioskDir: dir, code, wifiName: wifi.name, wifiPassword: wifi.password, kind };
  const firmware = FIRMWARE[kind];
  const firmwareText = useMemo(() => firmwareScript({ kind, firmwareDir: fwDir }), [kind, fwDir]);
  const scripts = useMemo(() => ({ firmware: firmwareText, kiosk: setupScript({ ...options, part: "kiosk" }), controller: setupScript({ ...options, part: "controller" }) }), [backend, dir, code, wifi, kind, firmwareText]);
  const previews = useMemo(() => ({ kiosk: setupScript({ ...options, part: "kiosk", masked: true }), controller: setupScript({ ...options, part: "controller", masked: true }) }), [backend, dir, code, wifi, kind]);
  const openPortText = useMemo(() => openPortScript(), []);
  async function copyOpenPort() {
    try {
      await navigator.clipboard.writeText(openPortText);
      setCopied("openPort");
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("");
    }
  }
  async function copyCheck() {
    try {
      await navigator.clipboard.writeText(checkText);
      setCopied("check");
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("");
    }
  }
  async function copyScript(part) {
    remember("crabsense.kiosk.backend", backend.trim());
    remember("crabsense.kiosk.dir", dir.trim());
    remember("crabsense.firmware.dir", fwDir.trim());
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
    link: "Controller đang gửi tín hiệu (Trực tuyến)",
  };
  const nextHint = kindInfo.auto ? steps.find(step => step.key !== "register" && !step.done && step.hint)?.hint : "";
  return (
    <Panel title="Cài đặt tự động Kiosk và controller">
      <p className="text-sm text-[#526f79]">Làm lần lượt trên máy chạy Kiosk (máy tính của bạn, không phải máy chủ VPS). Bước 1 tải code, đăng ký và chạy Kiosk. Bước 2 mở cổng tường lửa để mạch gửi dữ liệu vào được Kiosk. Bước 3 nối controller vào Kiosk đang chạy (với khung ray thì cắm cáp USB vào mạch). Bước 4 chỉ cần khi controller chưa Trực tuyến.</p>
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
          <input className={field + " mt-1 w-full"} value={dir} placeholder="Ví dụ E:\CrabSense\CrabSenseKiosk. Để trống: tự tìm hoặc tải về" onChange={event => setDir(event.target.value)} />
        </label>
      </div>
      <p className="mt-1 text-xs text-[#526f79]">Nhập theo máy của bạn; trình duyệt nhớ cho lần sau. Máy khác có thư mục hoặc máy chủ khác thì sửa hai ô này rồi sao chép lại lệnh.</p>
      <details className="mt-4 rounded-lg border border-[#c9dfd9] p-3">
        <summary className="cursor-pointer text-sm font-semibold text-[#1f3a44]">Bước 0. Nạp firmware cho mạch (chỉ lần đầu, hoặc khi mạch không trả lời lệnh status)</summary>
        {firmware ? (
          <div className="mt-2">
            <p className="text-xs text-[#526f79]">Dán vào <b>{firmware.where}</b>, cắm cáp USB vào mạch và đóng mọi cửa sổ monitor serial. Lệnh tự tải firmware nhánh <b>{firmware.branch}</b>, build và nạp, mất vài phút. Xong bấm reset mạch rồi làm bước 1 đến 3.</p>
            <label className="mt-2 block text-sm">Thư mục firmware trên máy này (không bắt buộc)
              <input className={field + " mt-1 w-full"} value={fwDir} placeholder={"Ví dụ E:\\CrabSense_Repos\\" + firmware.name + ". Để trống: tự tìm hoặc tải về"} onChange={event => setFwDir(event.target.value)} />
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button type="button" className="system-primary-button" onClick={() => copyScript("firmware")}><Copy size={14} aria-hidden="true" /> {copied === "firmware" ? "Đã sao chép" : "Sao chép lệnh nạp firmware"}</button>
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer text-sm text-[#13796e]">Xem nội dung lệnh nạp firmware</summary>
              <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{firmwareText}</pre>
            </details>
          </div>
        ) : <p className="mt-2 text-xs text-[#8a5a00]">Mạch phân tích nước có hai bo và phải ngắt tải trước khi nạp, nên chưa có lệnh tự động. Nạp thủ công theo README của kho hardware-water-quality-analysis (pio run -e eitek-master, pio run -e esp32-slave).</p>}
      </details>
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
      <h3 className="mt-5 text-sm font-semibold text-[#1f3a44]">Bước 2. Mở cổng tường lửa cho Kiosk</h3>
      <p className="mt-1 text-xs text-[#526f79]">Mạch gửi dữ liệu vào cổng 8090 của máy này. Windows thường chặn cổng lạ, nhất là khi Wi-Fi đang ở chế độ Public, nên controller sẽ báo Mất kết nối dù đã duyệt. Lệnh chỉ mở cho máy trong cùng mạng, không mở ra Internet, và chạy lại nhiều lần không sao. Phải mở PowerShell bằng <b>Run as administrator</b> (chuột phải vào PowerShell). Chỉ cần làm một lần cho mỗi máy; dùng Wi-Fi nhà hoặc điện thoại phát Wi-Fi thì an toàn hơn Wi-Fi quán.</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" className="system-primary-button" onClick={copyOpenPort}><Copy size={14} aria-hidden="true" /> {copied === "openPort" ? "Đã sao chép" : "Sao chép lệnh mở cổng"}</button>
        <span className="text-xs text-[#526f79]">Đã mở rồi thì lệnh báo "Đã có luật" và bỏ qua.</span>
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm text-[#13796e]">Xem nội dung lệnh mở cổng</summary>
        <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{openPortText}</pre>
      </details>
      <h3 className="mt-5 text-sm font-semibold text-[#1f3a44]">Bước 3. Nối controller</h3>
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
      {kind === "water" && <p role="status" className="mt-2 text-xs text-[#8a5a00]">Với firmware đăng ký Wi-Fi, hai bo xuất hiện tại Controller tự đăng ký với mã waterbench-master và waterbench-slave kèm Hardware ID. Duyệt từng bo, rồi đăng ký trạm trong Phân tích nước. Trạng thái trực tuyến được cập nhật khi Kiosk xác nhận kết nối WaterBench với cả hai bo.</p>}
      {/(^|[^0-9])5\s*G/i.test(wifi.name) && <p role="alert" className="mt-2 text-xs text-red-700">Tên Wi-Fi có vẻ là mạng 5 GHz. Mạch chỉ vào được Wi-Fi 2,4 GHz: dùng tên mạng 2,4 GHz của cùng bộ phát.</p>}
      {!wifiOk && <p role="alert" className="mt-2 text-xs text-red-700">Tên Wi-Fi không được có ký tự | và tối đa 32 byte; mật khẩu 8 đến 63 ký tự.</p>}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" className="system-primary-button" disabled={!controllerReady} onClick={() => copyScript("controller")}><Copy size={14} aria-hidden="true" /> {copied === "controller" ? "Đã sao chép" : "Sao chép lệnh nối controller"}</button>
        <span className="text-xs text-[#526f79]">Chạy sau khi Kiosk đã chạy. Có thể chạy lại cho mạch khác.</span>
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm text-[#13796e]">Xem nội dung lệnh controller (mật khẩu Wi-Fi được che)</summary>
        <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{previews.controller}</pre>
      </details>
      <h3 className="mt-5 text-sm font-semibold text-[#1f3a44]">Bước 4. Kiểm tra kết nối (khi controller chưa Trực tuyến)</h3>
      <p className="mt-1 text-xs text-[#526f79]">Lệnh chỉ đọc, không sửa gì trên máy. Nó kiểm tra Kiosk, loại mạng Wi-Fi và tường lửa, mạch có trỏ đúng Kiosk không, và Kiosk có nhận tín hiệu của controller không, rồi chỉ ra chỗ cần xử lý.</p>
      <div className="mt-2 grid gap-3 md:grid-cols-3">
        <label className="text-sm">{kind === "rail" ? "IP của mạch (tự điền từ bảng, sửa được)" : "IP của mạch (không bắt buộc)"}
          <input className={field + " mt-1 w-full"} value={boardIpInput} placeholder={target?.ipAddress || "Ví dụ 192.168.10.10; để trống lệnh sẽ hỏi"} onChange={event => setBoardIpInput(event.target.value)} />
        </label>
      </div>
      {!boardIpOk && <p role="alert" className="mt-2 text-xs text-red-700">IP mạch phải có dạng 192.168.10.10.</p>}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" className="system-primary-button" disabled={!boardIpOk || !kindInfo.auto} onClick={copyCheck}><Copy size={14} aria-hidden="true" /> {copied === "check" ? "Đã sao chép" : "Sao chép lệnh kiểm tra"}</button>
        <span className="text-xs text-[#526f79]">Chạy trên máy đang chạy Kiosk. Dán kết quả cho người hỗ trợ nếu còn lỗi.</span>
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm text-[#13796e]">Xem nội dung lệnh kiểm tra</summary>
        <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{checkText}</pre>
      </details>
      <ul className="mt-3 flex flex-wrap gap-2 text-xs" aria-label="Tiến độ">
        {steps.filter(step => step.key !== "register").map(step => (
          <li key={step.key} className={"rounded-full border px-3 py-1 " + (step.done ? "border-[#13796e] text-[#13796e]" : "border-[#c9dfd9] text-[#6b858e]")}>
            {(step.done ? "✓ " : "○ ") + titles[step.key]}
          </li>
        ))}
      </ul>
      {nextHint && <p role="status" className="mt-2 text-xs text-[#8a5a00]">{nextHint}</p>}
      <p className="mt-2 text-xs text-[#526f79]">Chạy xong, bấm Làm mới, duyệt controller vừa hiện (nếu vẫn Mất kết nối thì làm Bước 4) rồi vào <Link className="text-[#13796e] underline" to="/system/rails">Khung ray camera</Link> → Đăng ký khung.</p>
    </Panel>
  );
}
ControllerConnectGuide.propTypes = {
  kiosks: PropTypes.array,
  controllers: PropTypes.array,
};
