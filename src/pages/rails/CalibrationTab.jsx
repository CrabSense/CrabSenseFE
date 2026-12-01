// 2026-11-30 00:24 (+07): M04 hiệu chuẩn giới hạn và điểm dừng. Không có "Chụp thử" (BR-83).
// 2026-11-30 00:51 (+07): ghi rõ khi chưa đặt giới hạn.
// 2026-11-30 17:11 (+07): đặt vùng an toàn bằng cách lưu 4 góc; khung điều khiển đưa lên trên cùng.
// 2026-11-30 17:17 (+07): bỏ khung điều khiển bị lặp.
// 2026-11-30 23:04 (+07): hiện cua trong từng hộp và bảng hộp đã xếp.
// 2026-11-30 23:52 (+07): chuyển sang trang của quản trị viên trại.
// 2026-12-01 10:38 (+07): thêm nút đưa camera tới điểm dừng của hộp đang chọn.
import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Panel } from "../../components/rails/RailPanels";
import railService from "../../services/railService";
import { useRailAction } from "../../components/rails/useRailData";
import { ActionMessage, ConfirmModal, Field, Pill, SlotGrid } from "../../components/rails/RailUi";
import SlotList from "../../components/rails/SlotList";
import {
  cellName, checkLimits, checkStop, checkTarget, cornerCells, cornersReady, crabText, formatMm, moveBlockReason, stopInfo,
  STOP_STATUS, ZONE_CORNERS, zoneFromCorners,
} from "../../components/rails/railModel";
import MovePanel from "./MovePanel";
import { tabProps } from "./railProps";

const text = value => (value == null ? "" : String(value));

// 2026-12-01 10:42 (+07): focusBox là hộp được chọn sẵn khi bấm "Gán điểm" ở thẻ Cấu trúc và hộp.
export default function CalibrationTab({ rail, slots, reload, focusBox }) {
  const focused = slots.find(item => item.boxId === focusBox);
  const [limits, setLimits] = useState({ x: text(rail.maxX || ""), z: text(rail.maxZ || "") });
  const [selected, setSelected] = useState(focused?.boxId ?? null);
  const [stop, setStop] = useState({ x: text(focused?.stopX), z: text(focused?.stopZ) });
  const stopPanel = useRef(null);
  useEffect(() => {
    if (focusBox) stopPanel.current?.scrollIntoView?.({ block: "center" });
  }, [focusBox]);
  const [confirm, setConfirm] = useState("");
  const [marks, setMarks] = useState({});
  const limitAction = useRailAction(reload);
  const stopAction = useRailAction(reload);
  const fillAction = useRailAction(reload);
  const goTo = useRailAction(reload);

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
    goTo.clear();
  };
  const markCorner = key => {
    const next = { ...marks, [key]: { x: Number(rail.positionX), z: Number(rail.positionZ) } };
    setMarks(next);
    const zone = zoneFromCorners(next);
    if (zone) setLimits({ x: text(zone.x), z: text(zone.z) });
  };
  const zone = zoneFromCorners(marks);
  const targetProblem = slot ? moveBlockReason(rail) || checkTarget(stop.x, stop.z, rail.maxX, rail.maxZ) : "";
  const goToStop = () => goTo.run(() => railService.moveTo(rail.id, Number(stop.x), Number(stop.z)),
    "Đã gửi lệnh đưa camera tới điểm của hộp " + slot.boxCode + ".");
  const saveStop = event => {
    event.preventDefault();
    if (!slot || stopError) return;
    stopAction.run(() => railService.saveStop(rail.id, slot.boxId, Number(stop.x), Number(stop.z)),
      "Đã lưu điểm dừng của hộp " + slot.boxCode + ".");
  };

  return (
    <div className="rail-stack">
      <MovePanel rail={rail} reload={reload} />

      <Panel title="Bước 1 · Vùng an toàn (4 góc)">
        <div className="rail-stack">
          <p className="rail-note">Góc 1 là gốc. Dùng mũi tên đưa camera tới từng góc còn lại, vẫn ở trong khung, rồi bấm &quot;Lưu góc này&quot;. Vùng được tính là hình chữ nhật không vượt góc nào.</p>
          <ul className="rail-corners">
            <li><span>Góc 1 · gốc</span><strong>X 0 · Z 0</strong></li>
            {ZONE_CORNERS.map(([key, label]) => (
              <li key={key}>
                <span>{label}</span>
                <span className="rail-actions">
                  <strong>{marks[key] ? "X " + formatMm(marks[key].x) + " · Z " + formatMm(marks[key].z) : "Chưa lưu"}</strong>
                  <button type="button" className="rail-button" aria-label={"Lưu " + label} disabled={!hasPosition} onClick={() => markCorner(key)}>Lưu góc này</button>
                </span>
              </li>
            ))}
          </ul>
          {!hasPosition && <p className="rail-note">Lưu góc cần khung đã có gốc, không chạy việc và đã báo vị trí.</p>}
          {zone && <p className="rail-notice">Vùng tính được: X 0 đến {formatMm(zone.x)} mm, Z 0 đến {formatMm(zone.z)} mm. Bấm &quot;Lưu giới hạn&quot; để áp dụng. Muốn khóa cứng trên controller, gõ qua cáp: zone {zone.x} {zone.z}</p>}
          <p className="rail-note">Mũi tên không đi quá giới hạn đang lưu. Chưa tới được góc thì nhập giới hạn tạm lớn hơn, lưu, rồi đo lại.</p>
          <form className="rail-form" onSubmit={event => { event.preventDefault(); if (!limitError) { limitAction.clear(); setConfirm("limits"); } }}>
            <Field label="Giới hạn X (mm)"><input type="number" step="0.1" min="0" value={limits.x} onChange={e => setLimits({ ...limits, x: e.target.value })} /></Field>
            <Field label="Giới hạn Z (mm)"><input type="number" step="0.1" min="0" value={limits.z} onChange={e => setLimits({ ...limits, z: e.target.value })} /></Field>
            <button type="submit" className="rail-button rail-button-primary" disabled={limitAction.busy || Boolean(limitError) || !limitsChanged}>Lưu giới hạn</button>
          </form>
          <p className="rail-note">{limitError || (rail.maxX > 0 ? "Đang lưu: X " + formatMm(rail.maxX) + " mm, Z " + formatMm(rail.maxZ) + " mm." : "Chưa đặt giới hạn.") + " Khung luôn cách mép ít nhất 10 mm."}</p>
          <ActionMessage error={confirm ? "" : limitAction.error} notice={limitAction.notice} />
        </div>
      </Panel>

      <div className="rail-split">
        <Panel title="Bước 2 · Điểm dừng từng hộp">
          <div className="rail-stack">
            <div className="rail-legend">{Object.values(STOP_STATUS).map(item => <Pill key={item.label} tone={item.tone}>{item.label}</Pill>)}</div>
            {slots.length === 0 && <p className="rail-warning">Chưa có hộp nào trong ô. Xếp hộp ở thẻ Xếp hộp trước.</p>}
            <SlotGrid tiers={rail.tiers} columns={rail.columns} slots={slots} onSelect={select}
              renderCell={cell => {
                const corner = corners.get(cell.key);
                if (!cell.slot) return { title: "Ô trống", lines: [corner], disabled: true, label: cellName(cell.tier, cell.column) + ", chưa có hộp" };
                const info = stopInfo(cell.slot.stopStatus);
                return {
                  title: cell.slot.boxCode, tone: info.tone, selected: cell.slot.boxId === selected,
                  lines: [crabText(cell.slot), info.label, cell.slot.stopX == null ? null : formatMm(cell.slot.stopX) + " · " + formatMm(cell.slot.stopZ), corner],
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
        <div ref={stopPanel}>
        <Panel title={slot ? "Điểm dừng hộp " + slot.boxCode : "Sửa điểm dừng"}>
          {!slot ? <p className="rail-note">Chọn một hộp trong lưới để nhập hoặc lấy điểm dừng.</p> : (
            <form onSubmit={saveStop} className="rail-stack">
              <p className="rail-note">{cellName(slot.tier, slot.column)} · Cua: {crabText(slot)} · <Pill tone={stopInfo(slot.stopStatus).tone}>{stopInfo(slot.stopStatus).label}</Pill></p>
              <div className="rail-form">
                <Field label="X (mm)"><input type="number" step="0.01" value={stop.x} onChange={e => setStop({ ...stop, x: e.target.value })} /></Field>
                <Field label="Z (mm)"><input type="number" step="0.01" value={stop.z} onChange={e => setStop({ ...stop, z: e.target.value })} /></Field>
              </div>
              <div className="rail-actions">
                <button type="button" className="rail-button" disabled={!hasPosition}
                  onClick={() => setStop({ x: text(rail.positionX), z: text(rail.positionZ) })}>Lấy vị trí hiện tại</button>
                <button type="button" className="rail-button" disabled={goTo.busy || Boolean(targetProblem)} onClick={goToStop}>Đưa camera tới điểm này</button>
                <button type="submit" className="rail-button rail-button-primary" disabled={stopAction.busy || Boolean(stopError)}>Lưu điểm dừng</button>
              </div>
              {targetProblem && targetProblem !== stopError && <p className="rail-note">{targetProblem}</p>}
              {!hasPosition && <p className="rail-note">Lấy vị trí hiện tại cần khung đã về gốc, không chạy việc và đã báo vị trí.</p>}
              <p className="rail-note">{stopError}</p>
              <ActionMessage error={stopAction.error} notice={stopAction.notice} />
              <ActionMessage error={goTo.error} notice={goTo.notice} />
            </form>
          )}
        </Panel>
        </div>
      </div>

      <Panel title={"Hộp đã xếp trên khung (" + slots.length + ")"}>
        <SlotList slots={slots} selected={selected} onSelect={item => select({ slot: item })} />
      </Panel>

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
CalibrationTab.propTypes = { ...tabProps, focusBox: PropTypes.string };
