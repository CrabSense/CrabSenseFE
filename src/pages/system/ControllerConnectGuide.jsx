// 2026-12-02 21:42 (+07): thẻ hướng dẫn nối controller khung ray, có lệnh để sao chép và tự đánh dấu bước đã xong.
import { useMemo, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Check, Circle, Copy } from "lucide-react";
import { Panel } from "../../components/system/SystemChrome";
import { guideSteps, kioskCommand } from "./controllerGuide";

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
  const steps = useMemo(() => guideSteps(kiosks, controllers), [kiosks, controllers]);
  const state = Object.fromEntries(steps.map(step => [step.key, step]));
  const knownIp = (kiosks || []).find(kiosk => kiosk.status !== "Revoked" && kiosk.lanIp)?.lanIp || "";
  const [ip, setIp] = useState("");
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
  return (
    <Panel title="Hướng dẫn nối controller khung ray">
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
    </Panel>
  );
}
ControllerConnectGuide.propTypes = {
  kiosks: PropTypes.array,
  controllers: PropTypes.array,
};
