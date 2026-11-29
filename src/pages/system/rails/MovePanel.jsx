// 2026-11-30 00:24 (+07): về gốc, dịch khung và hủy việc đang chạy (M03; dùng lại khi hiệu chuẩn).
import { useState } from "react";
import PropTypes from "prop-types";
import { Panel } from "../../../components/system/SystemChrome";
import railService from "../../../services/railService";
import { useRailAction } from "../../../components/rails/useRailData";
import { ActionMessage, Field } from "../../../components/rails/RailUi";
import { checkJog, formatMm, jobLabel, jogBlockReason, phaseInfo } from "../../../components/rails/railModel";

export default function MovePanel({ rail, reload }) {
  const { busy, run, error, notice } = useRailAction(reload);
  const [axis, setAxis] = useState("x");
  const [distance, setDistance] = useState("10");
  const blocked = jogBlockReason(rail);
  const invalid = checkJog(distance);
  const jog = event => {
    event.preventDefault();
    if (blocked || invalid) return;
    run(() => railService.jog(rail.id, axis, Number(distance)),
      "Đã gửi lệnh dịch trục " + axis.toUpperCase() + " " + formatMm(Number(distance)) + " mm.");
  };
  return (
    <Panel title="Điều khiển khung">
      <div className="rail-stack">
        <p className="rail-note" data-testid="current-job">
          Việc đang chạy: <strong>{jobLabel(rail.currentKind)}</strong>
          {rail.currentKind ? " · " + phaseInfo(rail.currentPhase).label : ""}
          {" · "}Vị trí: {rail.positionX == null ? "chưa rõ" : "X " + formatMm(rail.positionX) + " mm, Z " + formatMm(rail.positionZ) + " mm"}
        </p>
        {!rail.online && <p className="rail-warning">Khung đang mất kết nối. Lệnh chỉ chạy khi Kiosk nhận được, quá 5 phút sẽ bị bỏ.</p>}
        <div className="rail-actions">
          <button type="button" className="rail-button rail-button-primary" disabled={busy || rail.currentKind === "home"}
            onClick={() => run(() => railService.home(rail.id), "Đã gửi lệnh về gốc. Chờ mạch báo xong.")}>Về gốc</button>
          <button type="button" className="rail-button rail-button-danger" disabled={busy || !rail.currentKind}
            onClick={() => run(() => railService.cancel(rail.id), "Đã hủy việc đang chạy.")}>Hủy việc đang chạy</button>
        </div>
        {rail.currentKind && rail.currentKind !== "home" && <p className="rail-note">Về gốc được ưu tiên: bấm Về gốc sẽ hủy việc đang chạy.</p>}
        <form onSubmit={jog} className="rail-form">
          <Field label="Trục">
            <select value={axis} onChange={e => setAxis(e.target.value)}>
              <option value="x">X (ngang)</option>
              <option value="z">Z (dọc)</option>
            </select>
          </Field>
          <Field label="Quãng đi (mm)">
            <input type="number" step="0.1" value={distance} onChange={e => setDistance(e.target.value)} />
          </Field>
          <button type="submit" className="rail-button" disabled={busy || Boolean(blocked) || Boolean(invalid)}>Dịch khung</button>
        </form>
        <p className="rail-note">{blocked || invalid || "Số dương đi xa gốc, số âm đi về phía gốc."}</p>
        <ActionMessage error={error} notice={notice} />
        <p className="rail-note">Mạch từ chối lệnh (ví dụ vượt giới hạn) thì lý do nằm ở thẻ Lịch sử chụp.</p>
        <p className="rail-warning">Hủy việc không phải nút dừng khẩn cấp. Cần dừng ngay thì ngắt nguồn động cơ.</p>
      </div>
    </Panel>
  );
}
MovePanel.propTypes = { rail: PropTypes.object.isRequired, reload: PropTypes.func.isRequired };
