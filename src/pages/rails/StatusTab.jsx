// 2026-11-30 00:24 (+07): M07 trạng thái khung ray.
// 2026-11-30 00:51 (+07): đổi chữ trạng thái lịch cho đúng khi chưa có mốc lịch.
import { RefreshCw } from "lucide-react";
import { Panel } from "../../components/rails/RailPanels";
import { Pill } from "../../components/rails/RailUi";
import { formatMm, formatWhen, jobLabel, motorMode, phaseInfo, railFaultHelp, railStatusNotes } from "../../components/rails/railModel";
import { linkLabel } from "../../components/rails/connectionModel";
import { tabProps } from "./railProps";

export default function StatusTab({ rail, slots, reload, loadedAt }) {
  const box = slots.find(slot => slot.boxId === rail.currentBoxId);
  // 2026-11-30 22:58 (+07): thêm dòng chế độ động cơ.
  const mode = motorMode(rail);
  const fault = railFaultHelp(rail);
  const notes = railStatusNotes(rail);
  const limitNames = ["Trái", "Phải", "Dưới", "Trên"];
  const limitState = rail.limitsEnabled == null ? "Mạch chưa báo" : rail.limitsEnabled ? "Đã bật trên ESP" : "Chưa bật trên ESP";
  const connection = linkLabel(rail.connection?.state || (rail.online ? "Online" : "Offline"));
  const facts = [
    ["Kết nối", <Pill key="online" tone={connection.tone}>{connection.label}</Pill>],
    ["Thấy lần cuối", formatWhen(rail.lastSeenAt)],
    ["Về gốc", <Pill key="homed" tone={rail.homed ? "ok" : "warn"}>{rail.homed ? "Đã về gốc" : "Chưa về gốc"}</Pill>],
    ["Về gốc lần cuối", formatWhen(rail.lastHomedAt)],
    ["Công tắc hành trình", <Pill key="limits" tone={rail.limitsEnabled ? "ok" : "warn"}>{limitState}</Pill>],
    ...limitNames.map((name, index) => ["Biên " + name.toLowerCase(),
      rail.limitsEnabled == null ? "Chưa có dữ liệu" : !rail.limitsEnabled ? "Chưa bật bảo vệ" :
        <Pill key={name} tone={(rail.limitOpen ?? 0) & (1 << index) ? "bad" : "ok"}>
          {(rail.limitOpen ?? 0) & (1 << index) ? "Đang tác động hoặc dây hở" : "Bình thường"}
        </Pill>]),
    ...(rail.farmingRowId ? [["Điểm dừng đã hiệu chuẩn", slots.filter(s => s.stopStatus === "valid").length + "/" + slots.length + " hộp"]] : []),
    ["Lỗi chuyển động", fault
      ? <span key="error">{fault.why} {fault.fix}</span>
      : <Pill key="error" tone="ok">Không lỗi</Pill>],
    ["Lịch chụp", <Pill key="schedule" tone={rail.schedulePaused ? "warn" : "ok"}>{rail.schedulePaused ? "Đang dừng" : "Không tạm dừng"}</Pill>],
    ["Động cơ", <Pill key="motor" tone={mode.tone}>{mode.label}</Pill>],
    ["Việc hiện tại", jobLabel(rail.currentKind)],
    ["Giai đoạn", rail.currentKind ? phaseInfo(rail.currentPhase).label : "—"],
    ["Hộp đang xử lý", box ? box.boxCode : rail.currentBoxId ? "Hộp ngoài lưới" : "—"],
    ["Yêu cầu đang chờ", rail.waiting],
    ["Hụt ảnh", <Pill key="gap" tone={rail.gap ? "warn" : "ok"}>{rail.gap ? "Có" : "Không"}</Pill>],
    ["Vị trí hiện tại", rail.positionX == null ? "Chưa rõ" : "X " + formatMm(rail.positionX) + " mm · Z " + formatMm(rail.positionZ) + " mm"],
  ];
  return (
    <Panel title="Trạng thái khung">
      <div className="rail-stack">
        {notes.map(note => (
          <p key={note.key} role="status" className={note.tone === "bad" ? "rail-alert" : "rail-warning"}>
            <strong>{note.title}.</strong> {note.why} {note.fix}
          </p>
        ))}
        <dl className="rail-facts">
          {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <div className="rail-actions">
          <button type="button" className="rail-button" onClick={reload}><RefreshCw size={16} aria-hidden="true" />Làm mới</button>
          <p className="rail-note">Cập nhật lúc {formatWhen(loadedAt)}. Trang tự làm mới khi đang mở.</p>
        </div>
      </div>
    </Panel>
  );
}
StatusTab.propTypes = tabProps;
