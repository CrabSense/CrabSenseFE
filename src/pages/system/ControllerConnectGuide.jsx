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
import { useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Copy } from "lucide-react";
import { Panel } from "../../components/system/SystemChrome";
import api from "../../services/systemAdminService";
import { CONTROLLER_KINDS, DEFAULT_KIOSK_DIR, FIRMWARE, KIOSK_PORT, checkScript, deviceOnboardingScript, openPortScript, firmwareScript, guideSteps, isBackendUrl, isIpv4, isKioskPort, isPreparedControllerCode, isRailController, isWifiName, isWifiPassword, liveCode, railOnboardingScript, selectGuideKiosk, selectKioskControllers, setupScript } from "./controllerGuide";

// 2026-12-02 22:15 (+07): nhớ đường dẫn Kiosk và địa chỉ máy chủ trên trình duyệt này.
const remembered = (key, fallback) => { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } };
const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* không lưu được thì bỏ qua */ } };
const apiOrigin = () => String(import.meta.env.VITE_LOCAL_API_PROXY || import.meta.env.VITE_API_BASE_URL || "").replace(/\/api\/?$/, "").replace(/\/+$/, "");

const field = "rounded-lg border border-[#c9dfd9] bg-white px-3 py-1.5 text-sm";
const step = "rounded-lg border border-[#c9dfd9]";
const stepSummary = "cursor-pointer px-3 py-3 text-sm font-semibold text-[#1f3a44]";
const automaticRail = "<automatic>";

export default function ControllerConnectGuide({ kiosks = [], controllers = [], initialKioskId = "", initialDeviceCode = "", initialControllerId = "", initialKind = "", reconnect = false }) {
  const [kind, setKind] = useState(() => initialKind || (reconnect && !isRailController(initialDeviceCode) ? "device" : "rail"));
  const kindInfo = CONTROLLER_KINDS.find(item => item.key === kind) || CONTROLLER_KINDS[0];
  const [backend, setBackend] = useState(() => remembered("crabsense.kiosk.backend", apiOrigin()));
  const [dir, setDir] = useState(() => remembered("crabsense.kiosk.dir", DEFAULT_KIOSK_DIR));
  const [fwDir, setFwDir] = useState(() => remembered("crabsense.firmware.dir." + (initialKind || (reconnect && !isRailController(initialDeviceCode) ? "device" : "rail")), ""));
  const [kioskId, setKioskId] = useState(initialKioskId);
  const [deviceCode, setDeviceCode] = useState(initialDeviceCode || (initialKind === "rail" ? automaticRail : ""));
  const [controllerId, setControllerId] = useState(initialControllerId);
  const portKey = id => "crabsense.kiosk.port." + id;
  const [onboardingPort, setOnboardingPort] = useState(() => remembered(portKey(initialKioskId), String(KIOSK_PORT)));
  const portOk = isKioskPort(onboardingPort);
  const [useLaptopHotspot, setUseLaptopHotspot] = useState(false);
  const [onboardingError, setOnboardingError] = useState("");
  const [copyingOnboarding, setCopyingOnboarding] = useState(false);
  const pendingCopy = useRef(null);
  // Tên và mật khẩu Wi-Fi chỉ giữ trong trang này, không lưu vào trình duyệt.
  const [wifi, setWifi] = useState({ name: "", password: "" });
  const wifiGiven = wifi.name !== "" || wifi.password !== "";
  const wifiOk = !wifiGiven || (isWifiName(wifi.name) && isWifiPassword(wifi.password));
  const needsWifi = kind === "device" || kind === "sensor";
  const [copied, setCopied] = useState("");
  const live = kiosks.filter(kiosk => kiosk.status !== "Revoked");
  const chosen = selectGuideKiosk(kiosks, kioskId);
  const { registered, prepared, unclassified } = selectKioskControllers(controllers, chosen?.id, kind);
  const selectable = [...registered, ...unclassified];
  const isSelected = item => controllerId ? item.id === controllerId : item.deviceCode.toLowerCase() === deviceCode.toLowerCase();
  const target = selectable.find(isSelected);
  const selectedProfile = prepared.find(isSelected)
    || (!reconnect && target?.id === initialControllerId && target?.edgeState === "Unprovisioned" ? target : undefined);
  const deviceProfile = kind === "device" && selectedProfile && isPreparedControllerCode(selectedProfile.deviceCode) ? selectedProfile : null;
  const expectedCode = target?.deviceCode || "";
  const registerAutomatically = Boolean(chosen && kind === "rail" && deviceCode === automaticRail);
  const selectionUnavailable = Boolean(chosen && deviceCode && !registerAutomatically && !target && !selectedProfile);
  const [boardIpInput, setBoardIpInput] = useState("");
  const boardIp = (boardIpInput || target?.ipAddress || "").trim();
  const boardIpOk = boardIp === "" || isIpv4(boardIp);
  const steps = guideSteps(kiosks, controllers, kind, { kioskId: chosen?.id, deviceCode: expectedCode });
  const code = liveCode(chosen);
  const backendOk = isBackendUrl(backend);
  const kioskReady = backendOk && portOk && Boolean(chosen);
  const controllerReady = kindInfo.auto && kioskReady && Boolean(target || deviceProfile) && wifiOk && (!needsWifi || wifiGiven) && (kind !== "device" || (wifi.password.length >= 8 && !wifi.password.includes("|")));
  const checkText = checkScript({ kind, deviceCode: expectedCode, boardMac: target?.mac || "", boardIp, kioskId: chosen?.id, kioskCode: chosen?.code, port: onboardingPort });
  const kioskOptions = { backendUrl: backend, kioskDir: dir, code, kioskId: chosen?.id, kioskCode: chosen?.code, port: onboardingPort };
  const controllerOptions = { ...kioskOptions, deviceCode: expectedCode, wifiName: wifi.name, wifiPassword: wifi.password, kind };
  const firmware = FIRMWARE[kind];
  const firmwareText = useMemo(() => firmwareScript({ kind, firmwareDir: fwDir }), [kind, fwDir]);
  const deviceBindingUrl = backend.trim().replace(/\/+$/, "") + "/api/controllers/bind-prepared-device";
  const deviceOptions = deviceProfile && chosen ? {
    kioskId: chosen.id, kioskCode: chosen.code, profileCode: deviceProfile.deviceCode,
    port: onboardingPort, firmwareDir: fwDir, backendUrl: backend,
    wifiName: wifi.name, wifiPassword: wifi.password, bindingUrl: deviceBindingUrl,
  } : null;
  const devicePreview = deviceOptions && controllerReady ? deviceOnboardingScript({ ...deviceOptions, masked: true }) : "";
  const scripts = { firmware: firmwareText, kiosk: setupScript({ ...kioskOptions, part: "kiosk" }), controller: setupScript({ ...controllerOptions, part: "controller" }) };
  const previews = { kiosk: setupScript({ ...kioskOptions, part: "kiosk", masked: true }), controller: setupScript({ ...controllerOptions, part: "controller", masked: true }) };
  const openPortText = useMemo(() => openPortScript({ port: onboardingPort, kioskId: chosen?.id, kioskCode: chosen?.code }), [onboardingPort, chosen?.id, chosen?.code]);
  const canOnboard = kind === "rail" && !selectedProfile && chosen && target?.kioskId === chosen.id
    && !["Rejected", "Revoked", "Maintenance"].includes(target.edgeState)
    && target.linkStatus !== "Maintenance";
  const onboardingOptions = canOnboard
    ? { kioskId: chosen.id, kioskCode: chosen.code, deviceCode: target.deviceCode, boardMac: target.mac, lanIp: chosen.lanIp, port: onboardingPort, reconnect, useLaptopHotspot, firmwareDir: fwDir }
    : null;
  const onboardingScript = onboardingOptions
    ? railOnboardingScript({ ...onboardingOptions, flashFirmware: true })
    : "";
  const canBindProfile = Boolean(selectedProfile && kind === "rail"
    && (!selectedProfile.deviceType || selectedProfile.deviceType === kindInfo.deviceType || isRailController(selectedProfile.deviceCode))
    && ["Unprovisioned", "Rejected", "Revoked"].includes(selectedProfile.edgeState));
  const canAssignBoard = canBindProfile || registerAutomatically;
  const reconnectingBoard = reconnect && !canAssignBoard;
  const bindingEndpoint = (apiOrigin() || "http://localhost:5080") + "/api/controllers/bind-prepared-rail";
  const profileOptions = canAssignBoard ? {
    kioskId: chosen.id, kioskCode: chosen.code, deviceCode: selectedProfile?.deviceCode || "",
    lanIp: chosen.lanIp, port: onboardingPort, useLaptopHotspot,
  } : null;
  const onboardingPreview = profileOptions
    ? railOnboardingScript({ ...profileOptions, binding: { url: bindingEndpoint, automatic: registerAutomatically }, masked: true, flashFirmware: true, firmwareDir: fwDir })
    : onboardingScript;
  async function copyOnboarding(ticketOnly = false, skipFlash = false) {
    setOnboardingError("");
    setCopyingOnboarding(true);
    try {
      let script = skipFlash && onboardingOptions
        ? railOnboardingScript({ ...onboardingOptions, flashFirmware: false })
        : onboardingScript;
      if (canAssignBoard) {
        const bindingUrl = new URL(bindingEndpoint);
        if (bindingUrl.protocol !== "https:" && !["127.0.0.1", "localhost", "[::1]"].includes(bindingUrl.hostname))
          throw new Error("Địa chỉ API ghép mạch phải dùng HTTPS.");
        const selection = JSON.stringify([profileOptions, selectedProfile?.id, bindingUrl.href, registerAutomatically, ticketOnly, skipFlash]);
        const earlier = pendingCopy.current;
        if (earlier?.selection === selection && earlier.expiresAt > Date.now()) {
          script = earlier.script;
        } else {
          pendingCopy.current = null;
          const issued = registerAutomatically ? await api.issueAutomaticRailTicket(chosen.id)
            : await api.issueRailBindingTicket(selectedProfile.id);
          if (!issued?.ticket || issued.profileCode !== profileOptions.deviceCode || issued.kioskId !== chosen.id)
            throw new Error("Máy chủ chưa xác nhận đúng hồ sơ và Kiosk.");
          script = ticketOnly ? issued.ticket : railOnboardingScript({
            ...profileOptions, binding: { ticket: issued.ticket, url: bindingUrl.href, automatic: registerAutomatically },
            flashFirmware: !skipFlash, firmwareDir: fwDir,
          });
          if (script) pendingCopy.current = { selection, script, expiresAt: Date.now() + 60_000 };
        }
      }
      if (!script) throw new Error("Kiểm tra hồ sơ và cổng TCP của Kiosk.");
      try {
        await navigator.clipboard.writeText(script);
      } catch {
        setOnboardingError(document.hasFocus()
          ? "Trình duyệt chưa cho sao chép. Kiểm tra quyền Clipboard của trang rồi bấm lại nút sao chép."
          : "Quay lại tab CrabSense rồi bấm lại nút sao chép. Hãy chờ nút báo Đã sao chép trước khi chuyển sang PowerShell.");
        return;
      }
      pendingCopy.current = null;
      setCopied(ticketOnly ? "bindingTicket" : skipFlash ? "resumeOnboarding" : "onboarding");
      setTimeout(() => setCopied(""), 2000);
    } catch (error) {
      setOnboardingError(canAssignBoard && error.status === 404
        ? "Backend chưa hỗ trợ lệnh ghép hồ sơ. Cập nhật backend rồi thử lại."
        : error.message || "Không sao chép được lệnh cài đặt.");
    } finally {
      setCopyingOnboarding(false);
    }
  }
  async function copyDeviceOnboarding() {
    setOnboardingError("");
    setCopyingOnboarding(true);
    try {
      if (!deviceOptions || !controllerReady || !deviceBindingUrl.startsWith("https://"))
        throw new Error("Điền Wi-Fi 2,4 GHz, mật khẩu và địa chỉ BE HTTPS trước khi sao chép lệnh.");
      const issued = await api.issueDeviceBindingTicket(deviceProfile.id);
      if (!issued?.ticket || issued.profileCode !== deviceOptions.profileCode || issued.kioskId !== deviceOptions.kioskId)
        throw new Error("Máy chủ chưa xác nhận đúng hồ sơ Device Controller và Kiosk.");
      const script = deviceOnboardingScript({ ...deviceOptions, ticket: issued.ticket });
      if (!script) throw new Error("Không tạo được lệnh nạp và nối Device Controller.");
      await navigator.clipboard.writeText(script);
      remember("crabsense.firmware.dir.device", fwDir.trim());
      setCopied("deviceOnboarding");
      setTimeout(() => setCopied(""), 2000);
    } catch (error) {
      setOnboardingError(error.status === 404 ? "Backend chưa có API ghép hồ sơ Device Controller. Cập nhật BE rồi thử lại." : error.message || "Không sao chép được lệnh.");
    } finally {
      setCopyingOnboarding(false);
    }
  }
  async function copyDeviceTicket() {
    setOnboardingError("");
    try {
      if (!deviceOptions) throw new Error("Chọn hồ sơ Device Controller và Kiosk trước.");
      const issued = await api.issueDeviceBindingTicket(deviceProfile.id);
      if (!issued?.ticket || issued.profileCode !== deviceOptions.profileCode || issued.kioskId !== deviceOptions.kioskId)
        throw new Error("Máy chủ chưa xác nhận đúng hồ sơ và Kiosk.");
      await navigator.clipboard.writeText(issued.ticket);
      setCopied("deviceTicket");
      setTimeout(() => setCopied(""), 2000);
    } catch (error) {
      setOnboardingError(error.message || "Không sao chép được mã ghép mới.");
    }
  }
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
    remember("crabsense.firmware.dir." + kind, fwDir.trim());
    try {
      await navigator.clipboard.writeText(scripts[part]);
      setCopied(part);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("");
    }
  }
  function selectKiosk(value) {
    setKioskId(value);
    setOnboardingPort(remembered(portKey(value), String(KIOSK_PORT)));
    setDeviceCode(current => current === automaticRail ? current : "");
    setControllerId("");
    setBoardIpInput("");
    setOnboardingError("");
  }
  const titles = {
    kiosk: "Tạo Kiosk",
    run: "Kiosk đang trực tuyến",
    serial: "Controller đã hiện trong danh sách",
    approve: "Controller đã duyệt",
    link: "Controller đang gửi tín hiệu (Trực tuyến)",
  };
  const nextHint = kindInfo.auto ? steps.find(step => step.key !== "register" && !step.done && step.hint)?.hint : "";
  return (
    <Panel title="Thiết lập Kiosk và Controller">
      <div className="space-y-3">
        <details className={step} open={!initialDeviceCode && (!initialKind || !initialKioskId)}>
          <summary className={stepSummary}>Bước 1. Cài đặt và chạy Kiosk</summary>
          <div className="px-3 pb-3">
            <div className="grid gap-3 lg:grid-cols-3">
              <label className="min-w-0 text-sm">Kiosk cần chạy
                <select className={field + " mt-1 block w-full"} value={chosen?.id || ""} onChange={event => selectKiosk(event.target.value)} disabled={!live.length || copyingOnboarding}>
                  <option value="">{live.length ? "Chọn Kiosk" : "Chưa có Kiosk"}</option>
                  {live.map(kiosk => <option key={kiosk.id} value={kiosk.id}>{kiosk.code}{kiosk.name ? " · " + kiosk.name : ""}</option>)}
                </select>
              </label>
              <label className="min-w-0 text-sm">Địa chỉ máy chủ (API)
                <input className={field + " mt-1 block w-full"} value={backend} onChange={event => setBackend(event.target.value)} placeholder="https://api.example.com" />
              </label>
              <label className="min-w-0 text-sm">Thư mục Kiosk trên máy này (không bắt buộc)
                <input className={field + " mt-1 block w-full"} value={dir} onChange={event => setDir(event.target.value)} placeholder="Để trống để tự tìm hoặc tải về" />
              </label>
            </div>
            <label className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              Cổng TCP của Kiosk
              <input className={field + " w-24"} inputMode="numeric" maxLength={5} value={onboardingPort} disabled={copyingOnboarding} onChange={event => {
                const port = event.target.value;
                setOnboardingPort(port);
                if (chosen && isKioskPort(port)) remember(portKey(chosen.id), port);
              }} />
            </label>
            <p className="mt-1 text-xs text-[#526f79]">Nếu cổng bị chiếm, PowerShell cho tự tìm cổng trống hoặc nhập cổng khác. Lệnh ở Bước 2–4 sẽ tìm cổng đang chạy của Kiosk đã chọn.</p>
            {!portOk && <p role="alert" className="mt-2 text-xs text-red-700">Nhập cổng TCP từ 1 đến 65535.</p>}
            {!backendOk && <p role="alert" className="mt-2 text-xs text-red-700">Địa chỉ máy chủ phải bắt đầu bằng http:// hoặc https://.</p>}
            {live.length > 0 && !chosen && <p role="status" className="mt-2 text-xs text-[#8a5a00]">Chọn Kiosk để tạo lệnh cài đặt.</p>}
            {chosen && !code && <p role="status" className="mt-2 text-xs text-[#8a5a00]">Kiosk đã đăng ký có thể dùng thông tin hiện tại. Với Kiosk chưa đăng ký, bấm Cấp mã mới ở bảng trên rồi sao chép lại lệnh.</p>}
            {live.length === 0 && <p role="status" className="mt-2 text-xs text-[#8a5a00]">Chưa có Kiosk: tạo Kiosk ở thẻ phía trên trước.</p>}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button type="button" className="system-primary-button" disabled={!kioskReady} onClick={() => copyScript("kiosk")}><Copy size={14} aria-hidden="true" /> {copied === "kiosk" ? "Đã sao chép" : "Sao chép lệnh Kiosk"}</button>
              <span className="text-xs text-[#526f79]">Mã đăng ký chỉ dùng được 10 phút: sao chép xong thì chạy ngay. Xong để cửa sổ Kiosk mở.</span>
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer text-sm text-[#13796e]">Xem nội dung lệnh Kiosk (mã đăng ký được che)</summary>
              <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{previews.kiosk}</pre>
            </details>
          </div>
        </details>
        <details className={step}>
          <summary className={stepSummary}>Bước 2. Mở cổng tường lửa cho Kiosk</summary>
          <div className="px-3 pb-3">
            <p className="mt-1 text-xs text-[#526f79]">Lệnh mở cổng đang chạy của Kiosk đã chọn cho thiết bị cùng mạng LAN. Chạy bằng PowerShell <b>Run as administrator</b>, một lần cho mỗi cổng trên máy.</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button type="button" className="system-primary-button" disabled={!chosen || !portOk} onClick={copyOpenPort}><Copy size={14} aria-hidden="true" /> {copied === "openPort" ? "Đã sao chép" : "Sao chép lệnh mở cổng"}</button>
              <span className="text-xs text-[#526f79]">Đã mở rồi thì lệnh báo &ldquo;Đã có luật&rdquo; và bỏ qua.</span>
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer text-sm text-[#13796e]">Xem nội dung lệnh mở cổng</summary>
              <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{openPortText}</pre>
            </details>
          </div>
        </details>
        <details className={step} open={Boolean(initialDeviceCode || initialKind)}>
          <summary className={stepSummary}>Bước 3. Nối Controller</summary>
          <div className="px-3 pb-3">
            <p className="text-sm text-[#526f79]">{chosen ? "Kiosk tiếp nhận: " + chosen.code : "Chọn Kiosk ở Bước 1 trước khi nối mạch."}</p>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <label className="text-sm">Loại controller
                <select className={field + " mt-1 w-full"} value={kind} disabled={copyingOnboarding} onChange={event => { setKind(event.target.value); setFwDir(remembered("crabsense.firmware.dir." + event.target.value, "")); setDeviceCode(""); setControllerId(""); setBoardIpInput(""); }}>
                  {CONTROLLER_KINDS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
                </select>
              </label>
              <label className="text-sm">Controller của Kiosk
                <select className={field + " mt-1 w-full"} value={selectionUnavailable ? "<unavailable>" : registerAutomatically ? automaticRail : selectedProfile?.deviceCode || expectedCode} disabled={!chosen || copyingOnboarding}
                  onChange={event => {
                    const code = event.target.value;
                    setDeviceCode(code);
                    setControllerId(selectable.find(item => item.deviceCode === code)?.id || prepared.find(item => item.deviceCode === code)?.id || "");
                    setBoardIpInput("");
                    setOnboardingError("");
                  }}>
                  {selectionUnavailable && <option value="<unavailable>" disabled>Controller không còn trong danh sách. Chọn lại.</option>}
                  <option value="" disabled>{chosen ? "Chọn Controller" : "Chọn Kiosk ở Bước 1"}</option>
                  {kind === "rail" && <option value={automaticRail}>Đăng ký tự động từ mạch</option>}
                  {registered.map(item => <option key={item.id} value={item.deviceCode}>{item.deviceCode}</option>)}
                  {unclassified.length > 0 && (
                    <optgroup label="Controller cũ chưa phân loại">
                      {unclassified.map(item => <option key={item.id} value={item.deviceCode}>{item.deviceCode}</option>)}
                    </optgroup>
                  )}
                  {prepared.length>0 && (
                    <optgroup label="Hồ sơ chưa ghép mạch">
                      {prepared.map(item => <option key={item.id} value={item.deviceCode}>{item.deviceCode}</option>)}
                    </optgroup>
                  )}
                </select>
              </label>
            </div>
            {chosen && !registerAutomatically && !selectable.length && !prepared.length && <p role="status" className="mt-2 text-xs text-[#526f79]">Kiosk này chưa có Controller thuộc loại đã chọn.</p>}
            {deviceProfile && <p role="status" className="mt-2 text-xs text-[#526f79]">Hồ sơ {deviceProfile.deviceCode} chưa có MAC mạch. Lệnh Bước 3 sẽ nạp, nhận mạch qua USB, ghép MAC vào hồ sơ này, cấu hình Wi-Fi/Kiosk rồi chờ tín hiệu.</p>}
            {selectedProfile && kind !== "device" && !canBindProfile && <p role="status" className="mt-2 text-xs text-[#526f79]">Hồ sơ {selectedProfile.deviceCode} chưa có mã mạch thật. Luồng ghép hồ sơ tự động hiện chỉ hỗ trợ RailCam.</p>}
            {(canAssignBoard || (kind === "rail" && chosen && target?.kioskId === chosen.id)) && (
              <div className="mt-4 rounded-lg border border-[#c9dfd9] p-3">
                <h3 className="text-sm font-semibold">{registerAutomatically ? "Nạp và đăng ký RailCam tự động" : `${canBindProfile ? "Nạp và gán mạch cho" : reconnectingBoard ? "Nạp và nối lại" : "Nạp và nối"} ${target?.deviceCode || selectedProfile?.deviceCode}`} vào {chosen.code}</h3>
                {registerAutomatically && <p className="mt-1 text-xs text-[#526f79]">Hệ thống lấy mã từ mạch và thêm hậu tố số nếu một mạch khác đã dùng mã đó.</p>}
                <p className="mt-1 text-xs text-[#526f79]">Cắm ESP32-P4 vào máy chạy Kiosk rồi dán một lệnh vào PowerShell. Lệnh lấy code firmware mới từ main, build, nạp, sau đó dò cổng COM, thiết lập mạng và kiểm tra MAC. Nếu mã ghép hết hạn trong lúc build, PowerShell sẽ hỏi mã mới. Khi báo Chờ duyệt, bấm Duyệt trên Web.</p>
                <label className="mt-3 block text-sm">Thư mục firmware trên máy này (không bắt buộc)
                  <input className={field + " mt-1 w-full"} value={fwDir} placeholder={"Ví dụ E:\\CrabSense_Repos\\" + FIRMWARE.rail.name + ". Để trống: tự tìm hoặc tải về"} onChange={event => setFwDir(event.target.value)} />
                </label>
                {canBindProfile && <p className="mt-1 text-xs text-[#526f79]">Nếu dùng lại mạch đã gán, PowerShell sẽ báo hồ sơ đang giữ mạch và chờ bạn thu hồi trên Web. Sau đó tiếp tục ngay trong cửa sổ PowerShell.</p>}
                <label className="mt-3 flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={useLaptopHotspot} disabled={copyingOnboarding} onChange={event => setUseLaptopHotspot(event.target.checked)} />
                  Dùng Wi-Fi phát từ laptop
                </label>
                {useLaptopHotspot && <p className="mt-1 text-xs text-[#526f79]">Lệnh lấy cấu hình hotspot trên máy chạy Kiosk và gửi qua USB. Nếu mạch chưa hỗ trợ hotspot qua USB, dùng Wi-Fi 2,4 GHz có sẵn.</p>}
                <div className="mt-2 flex flex-wrap items-end gap-3">
                  <button type="button" className="system-primary-button" disabled={copyingOnboarding || !onboardingPreview} onClick={() => copyOnboarding()}><Copy size={14} aria-hidden="true" /> {copyingOnboarding ? "Đang tạo lệnh…" : copied === "onboarding" ? "Đã sao chép" : "Sao chép lệnh nạp và nối RailCam"}</button>
                  <button type="button" className="system-secondary-button" disabled={copyingOnboarding || !onboardingPreview} onClick={() => copyOnboarding(false, true)}><Copy size={14} aria-hidden="true" /> {copied === "resumeOnboarding" ? "Đã sao chép" : "Đã nạp xong: chỉ tiếp tục nối"}</button>
                </div>
                <p className="mt-1 text-xs text-[#526f79]">Nếu firmware đã nạp xong nhưng lệnh cũ dừng khi tìm cổng USB, dùng nút tiếp tục nối. Lệnh này không build hoặc nạp lại ESP.</p>
                {onboardingError && <p role="alert" className="mt-2 text-xs text-red-700">{onboardingError}</p>}
                {onboardingPreview && <details className="mt-2">
                  <summary className="cursor-pointer text-sm text-[#13796e]">{canAssignBoard ? "Xem nội dung lệnh (mã ghép được che)" : "Xem nội dung lệnh"}</summary>
                  {canAssignBoard && <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#526f79]">
                    <span>Nếu PowerShell báo mã ghép đã hết hạn, sao chép mã mới và dán vào cửa sổ đang chờ.</span>
                    <button type="button" className="system-secondary-button" disabled={copyingOnboarding} onClick={() => copyOnboarding(true)}>{copied === "bindingTicket" ? "Đã sao chép mã ghép" : "Sao chép mã ghép mới"}</button>
                  </div>}
                  <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-[#f7fbfa] p-3 text-xs">{onboardingPreview}</pre>
                </details>}
              </div>
            )}
            {deviceProfile && <div className="mt-4 rounded-lg border border-[#c9dfd9] p-3">
              <h3 className="text-sm font-semibold">Một lệnh nạp và nối Device Controller vào {chosen?.code}</h3>
              <p className="mt-1 text-xs text-[#526f79]">Cắm ESP32 vào máy chạy Kiosk. Điền Wi-Fi 2,4 GHz bên dưới; lệnh lấy firmware main, nạp qua USB, ghép MAC vào hồ sơ đang chọn rồi theo dõi tín hiệu. Nếu Kiosk chưa chạy, hoàn thành Bước 1 trước.</p>
              <label className="mt-3 block text-sm">Thư mục firmware trên máy này (không bắt buộc)
                <input className={field + " mt-1 w-full"} value={fwDir} placeholder="Để trống: tự tìm hoặc tải hardware-device-controller" onChange={event => setFwDir(event.target.value)} />
              </label>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <label className="text-sm">Tên Wi-Fi 2,4 GHz<input className={field + " mt-1 w-full"} value={wifi.name} autoComplete="off" onChange={event => setWifi({ ...wifi, name: event.target.value })} /></label>
                <label className="text-sm">Mật khẩu Wi-Fi<input className={field + " mt-1 w-full"} type="password" value={wifi.password} autoComplete="new-password" onChange={event => setWifi({ ...wifi, password: event.target.value })} /></label>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="button" className="system-primary-button" disabled={!devicePreview || copyingOnboarding} onClick={copyDeviceOnboarding}><Copy size={14} aria-hidden="true" /> {copyingOnboarding ? "Đang tạo lệnh…" : copied === "deviceOnboarding" ? "Đã sao chép" : "Sao chép một lệnh nạp và nối"}</button>
                <button type="button" className="system-secondary-button" disabled={!deviceOptions || copyingOnboarding} onClick={copyDeviceTicket}><Copy size={14} aria-hidden="true" /> {copied === "deviceTicket" ? "Đã sao chép mã mới" : "Sao chép mã ghép mới"}</button>
                <span className="text-xs text-[#526f79]">Mật khẩu Wi-Fi có 8–63 ký tự và không chứa dấu |.</span>
              </div>
              {onboardingError && <p role="alert" className="mt-2 text-xs text-red-700">{onboardingError}</p>}
              {devicePreview && <details className="mt-2"><summary className="cursor-pointer text-sm text-[#13796e]">Xem luồng lệnh (mã ghép và mật khẩu được che)</summary><pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{devicePreview}</pre></details>}
            </div>}
            {(target || (kind === "device" && selectedProfile)) && kind !== "rail" && <details className="mt-3">
              <summary className="cursor-pointer text-sm text-[#13796e]">Lệnh riêng nếu cần nạp hoặc nối lại từng phần</summary>
              <details className="mt-4 rounded-lg border border-[#c9dfd9] p-3">
                <summary className="cursor-pointer text-sm font-semibold text-[#1f3a44]">Nạp firmware cho mạch</summary>
                {firmware ? (
                  <div className="mt-2">
                    <p className="text-xs text-[#526f79]">Dán vào <b>{firmware.where}</b>, cắm cáp USB vào mạch và đóng mọi cửa sổ monitor serial. Lệnh tải firmware {firmware.name} từ nhánh <b>{firmware.branch}</b>, build và nạp. Nạp xong, chạy lệnh nối Controller bên dưới.</p>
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
            </details>}
            {target && <p className="mt-3 text-xs text-[#526f79]">Khi Controller xuất hiện trong danh sách, bấm <strong>Duyệt</strong>. Khi RailCam đã trực tuyến, vào <Link className="text-[#13796e] underline" to="/system/rails">Khung ray camera</Link> để đăng ký khung.</p>}
          </div>
        </details>
        <details className={step}>
          <summary className={stepSummary}>Bước 4. Kiểm tra khi Controller chưa trực tuyến</summary>
          <div className="px-3 pb-3">
            <p className="mt-1 text-xs text-[#526f79]">Lệnh chỉ đọc, không sửa gì trên máy. Nó kiểm tra Kiosk, loại mạng Wi-Fi và tường lửa, mạch có trỏ đúng Kiosk không, và Kiosk có nhận tín hiệu của controller không, rồi chỉ ra chỗ cần xử lý.</p>
            <div className="mt-2 grid gap-3 md:grid-cols-3">
              <label className="text-sm">{kind === "rail" ? "IP của mạch (tự điền từ bảng, sửa được)" : "IP của mạch (không bắt buộc)"}
                <input className={field + " mt-1 w-full"} value={boardIpInput} placeholder={target?.ipAddress || "Ví dụ 192.168.10.10; để trống lệnh sẽ hỏi"} onChange={event => setBoardIpInput(event.target.value)} />
              </label>
            </div>
            {!boardIpOk && <p role="alert" className="mt-2 text-xs text-red-700">IP mạch phải có dạng 192.168.10.10.</p>}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button type="button" className="system-primary-button" disabled={!chosen || !expectedCode || !boardIpOk || !kindInfo.auto || !portOk} onClick={copyCheck}><Copy size={14} aria-hidden="true" /> {copied === "check" ? "Đã sao chép" : "Sao chép lệnh kiểm tra"}</button>
              <span className="text-xs text-[#526f79]">Chạy trên máy đang chạy Kiosk. Dán kết quả cho người hỗ trợ nếu còn lỗi.</span>
            </div>
            {target && <details className="mt-2">
              <summary className="cursor-pointer text-sm text-[#13796e]">Xem nội dung lệnh kiểm tra</summary>
              <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] p-3 text-xs">{checkText}</pre>
            </details>}
            <ul className="mt-3 flex flex-wrap gap-2 text-xs" aria-label="Tiến độ">
              {steps.filter(step => step.key !== "register").map(step => (
                <li key={step.key} className={"rounded-full border px-3 py-1 " + (step.done ? "border-[#13796e] text-[#13796e]" : "border-[#c9dfd9] text-[#6b858e]")}>
                  {(step.done ? "✓ " : "○ ") + titles[step.key]}
                </li>
              ))}
            </ul>
            {nextHint && <p role="status" className="mt-2 text-xs text-[#8a5a00]">{nextHint}</p>}
          </div>
        </details>
      </div>
    </Panel>
  );
}
ControllerConnectGuide.propTypes = {
  kiosks: PropTypes.array,
  controllers: PropTypes.array,
  initialKioskId: PropTypes.string,
  initialDeviceCode: PropTypes.string,
  initialControllerId: PropTypes.string,
  initialKind: PropTypes.string,
  reconnect: PropTypes.bool,
};
