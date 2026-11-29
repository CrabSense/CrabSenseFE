// 2026-11-30 00:24 (+07): M04 hiệu chuẩn giới hạn và điểm dừng. Không có "Chụp thử" (BR-83).
// 2026-11-30 00:51 (+07): ghi rõ khi chưa đặt giới hạn.
import { useState } from "react";
import { Panel } from "../../../components/system/SystemChrome";
import railService from "../../../services/railService";
import { useRailAction } from "../../../components/rails/useRailData";
import { ActionMessage, ConfirmModal, Field, Pill, SlotGrid } from "../../../components/rails/RailUi";
import { cellName, checkLimits, checkStop, cornerCells, cornersReady, formatMm, stopInfo, STOP_STATUS } from "../../../components/rails/railModel";
import MovePanel from "./MovePanel";
import { tabProps } from "./railProps";

const text = value => (value == null ? "" : String(value));

export default function CalibrationTab({ rail, slots, reload }) {
  const [limits, setLimits] = useState({ x: text(rail.maxX || ""), z: text(rail.maxZ || "") });
  const [selected, setSelected] = useState(null);
  const [stop, setStop] = useState({ x: "", z: "" });
  const [confirm, setConfirm] = useState("");
  const limitAction = useRailAction(reload);
  const stopAction = useRailAction(reload);
  const fillAction = useRailAction(reload);

  const corners = cornerCells(rail.tiers, rail.columns);
  const slot = slots.find(item => item.boxId === selected);
  const limitError = checkLimits(limits.x, limits.z);
  const limitsChanged = Number(limits.x) !== Number(rail.maxX) || Number(limits.z) !== Number(rail.maxZ);
  const stopError = slot ? checkStop(stop.x, stop.z, rail.maxX, rail.maxZ) : "";
  const hasPosition = rail.homed && !rail.currentKind && rail.positionX != null && rail.positionZ != null;
  const ready = cornersReady(rail.tiers, rail.columns, slots);

  const select = cell => {
    setSelected(cell.slot.boxId);
    setStop({ x: text(cell.slot.stopX), z: text(cell.slot.stopZ) });
    stopAction.clear();
  };
  const saveStop = event => {
    event.preventDefault();
    if (!slot || stopError) return;
    stopAction.run(() => railService.saveStop(rail.id, slot.boxId, Number(stop.x), Number(stop.z)),
      "Đã lưu điểm dừng của hộp " + slot.boxCode + ".");
  };

  return (
    <div className="rail-stack">
      <Panel title="Bước 1 · Giới hạn hành trình">
        <div className="rail-stack">
          <form className="rail-form" onSubmit={event => { event.preventDefault(); if (!limitError) { limitAction.clear(); setConfirm("limits"); } }}>
            <Field label="Giới hạn X (mm)"><input type="number" step="0.1" min="0" value={limits.x} onChange={e => setLimits({ ...limits, x: e.target.value })} /></Field>
            <Field label="Giới hạn Z (mm)"><input type="number" step="0.1" min="0" value={limits.z} onChange={e => setLimits({ ...limits, z: e.target.value })} /></Field>
            <button type="submit" className="rail-button rail-button-primary" disabled={limitAction.busy || Boolean(limitError) || !limitsChanged}>Lưu giới hạn</button>
          </form>
          <p className="rail-note">{limitError || (rail.maxX > 0 ? "Đang lưu: X " + formatMm(rail.maxX) + " mm, Z " + formatMm(rail.maxZ) + " mm." : "Chưa đặt giới hạn.") + " Khung luôn cách mép ít nhất 10 mm."}</p>
          <ActionMessage error={confirm ? "" : limitAction.error} notice={limitAction.notice} />
        </div>
      </Panel>

      <MovePanel rail={rail} reload={reload} />

      <div className="rail-split">
        <Panel title="Bước 2 · Điểm dừng từng hộp">
          <div className="rail-stack">
            <div className="rail-legend">{Object.values(STOP_STATUS).map(item => <Pill key={item.label} tone={item.tone}>{item.label}</Pill>)}</div>
            {slots.length === 0 && <p className="rail-warning">Chưa có hộp nào trong ô. Quản trị viên trại cần xếp hộp vào ô trước.</p>}
            <SlotGrid tiers={rail.tiers} columns={rail.columns} slots={slots} onSelect={select}
              renderCell={cell => {
                const corner = corners.get(cell.key);
                if (!cell.slot) return { title: "Ô trống", lines: [corner], disabled: true, label: cellName(cell.tier, cell.column) + ", chưa có hộp" };
                const info = stopInfo(cell.slot.stopStatus);
                return {
                  title: cell.slot.boxCode, tone: info.tone, selected: cell.slot.boxId === selected,
                  lines: [info.label, cell.slot.stopX == null ? null : formatMm(cell.slot.stopX) + " · " + formatMm(cell.slot.stopZ), corner],
                  label: cellName(cell.tier, cell.column) + ", hộp " + cell.slot.boxCode + ", " + info.label,
                };
              }} />
            <div className="rail-actions">
              <button type="button" className="rail-button" disabled={!ready || fillAction.busy} onClick={() => { fillAction.clear(); setConfirm("fill"); }}>Nội suy từ 3 ô góc</button>
              {!ready && <p className="rail-note">Cần lưu điểm dừng hợp lệ cho ô góc trên trái, trên phải và dưới trái.</p>}
            </div>
            <ActionMessage error={confirm ? "" : fillAction.error} notice={fillAction.notice} />
          </div>
        </Panel>
        <Panel title={slot ? "Điểm dừng hộp " + slot.boxCode : "Sửa điểm dừng"}>
          {!slot ? <p className="rail-note">Chọn một hộp trong lưới để nhập hoặc lấy điểm dừng.</p> : (
            <form onSubmit={saveStop} className="rail-stack">
              <p className="rail-note">{cellName(slot.tier, slot.column)} · <Pill tone={stopInfo(slot.stopStatus).tone}>{stopInfo(slot.stopStatus).label}</Pill></p>
              <div className="rail-form">
                <Field label="X (mm)"><input type="number" step="0.01" value={stop.x} onChange={e => setStop({ ...stop, x: e.target.value })} /></Field>
                <Field label="Z (mm)"><input type="number" step="0.01" value={stop.z} onChange={e => setStop({ ...stop, z: e.target.value })} /></Field>
              </div>
              <div className="rail-actions">
                <button type="button" className="rail-button" disabled={!hasPosition}
                  onClick={() => setStop({ x: text(rail.positionX), z: text(rail.positionZ) })}>Lấy vị trí hiện tại</button>
                <button type="submit" className="rail-button rail-button-primary" disabled={stopAction.busy || Boolean(stopError)}>Lưu điểm dừng</button>
              </div>
              {!hasPosition && <p className="rail-note">Lấy vị trí hiện tại cần khung đã về gốc, không chạy việc và đã báo vị trí.</p>}
              <p className="rail-note">{stopError}</p>
              <ActionMessage error={stopAction.error} notice={stopAction.notice} />
            </form>
          )}
        </Panel>
      </div>

      {confirm === "limits" && (
        <ConfirmModal title="Lưu giới hạn mới?" confirmLabel="Lưu giới hạn" busy={limitAction.busy} error={limitAction.error}
          onClose={() => setConfirm("")}
          onConfirm={async () => { if (await limitAction.run(() => railService.setLimits(rail.id, Number(limits.x), Number(limits.z)), "Đã lưu giới hạn. Hãy kiểm tra lại điểm dừng.")) setConfirm(""); }}>
          X {formatMm(Number(limits.x))} mm, Z {formatMm(Number(limits.z))} mm. Mọi điểm dừng chuyển sang &quot;Cần kiểm tra&quot; và lịch chụp tạm dừng.
        </ConfirmModal>
      )}
      {confirm === "fill" && (
        <ConfirmModal title="Nội suy điểm dừng?" confirmLabel="Nội suy" busy={fillAction.busy} error={fillAction.error}
          onClose={() => setConfirm("")}
          onConfirm={async () => { if (await fillAction.run(() => railService.interpolate(rail.id), "Đã tính điểm dừng cho các hộp.")) setConfirm(""); }}>
          Điểm dừng của mọi hộp trong lưới được tính lại từ 3 ô góc và ghi đè giá trị đang có.
        </ConfirmModal>
      )}
    </div>
  );
}
CalibrationTab.propTypes = tabProps;
