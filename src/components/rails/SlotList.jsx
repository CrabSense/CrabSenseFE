// 2026-11-30 23:04 (+07): bảng các hộp đã xếp trên khung, theo đúng thứ tự khung đi chụp theo lịch.
// 2026-12-01 10:42 (+07): bật tắt chụp và mở điểm dừng ngay trên dòng của hộp.
import PropTypes from "prop-types";
import { Pill } from "./RailUi";
// 2026-12-01 19:25 (+07): cột vị trí ô ghi theo chỗ hộp nằm thật.
import { crabText, formatMm, slotCellName, slotList, stopInfo } from "./railModel";

export default function SlotList({ tiers, columns, slots, selected, onSelect, onToggle, onStop, busy = false }) {
  if (!slots.length) return <p className="rail-note">Chưa có hộp nào được xếp vào ô.</p>;
  return (
    <div className="rail-grid-scroll" role="region" aria-label="Danh sách hộp đã xếp" tabIndex={0}>
      <table className="rail-table">
        <thead>
          <tr><th scope="col">Lượt chụp</th><th scope="col">Hộp</th><th scope="col">Cua</th><th scope="col">Vị trí ô</th><th scope="col">Chụp</th><th scope="col">Điểm dừng</th></tr>
        </thead>
        <tbody>
          {slotList(slots).map(({ slot, order, status }) => (
            <tr key={slot.boxId} className={slot.boxId === selected ? "is-selected" : ""}>
              <td>{order || "—"}</td>
              <td>{onSelect ? <button type="button" className="rail-link" onClick={() => onSelect(slot)}>{slot.boxCode}</button> : slot.boxCode}</td>
              <td>{crabText(slot)}</td>
              <td>{slotCellName(tiers, columns, slots, slot)}</td>
              <td>
                <span className="rail-actions">
                  <Pill tone={status.tone}>{status.label}</Pill>
                  {onToggle && (
                    <button type="button" className="rail-button" disabled={busy} onClick={() => onToggle(slot)}
                      aria-label={(slot.enabled ? "Tắt" : "Bật") + " chụp hộp " + slot.boxCode}>{slot.enabled ? "Tắt" : "Bật"}</button>
                  )}
                </span>
              </td>
              <td>
                <span className="rail-actions">
                  <span><Pill tone={stopInfo(slot.stopStatus).tone}>{stopInfo(slot.stopStatus).label}</Pill>{slot.stopX == null ? "" : " X " + formatMm(slot.stopX) + " · Z " + formatMm(slot.stopZ)}</span>
                  {onStop && (
                    <button type="button" className="rail-button" onClick={() => onStop(slot)}
                      aria-label={"Gán điểm dừng hộp " + slot.boxCode}>{slot.stopX == null ? "Gán điểm" : "Sửa điểm"}</button>
                  )}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
SlotList.propTypes = {
  tiers: PropTypes.number.isRequired,
  columns: PropTypes.number.isRequired,
  slots: PropTypes.array.isRequired,
  selected: PropTypes.string,
  onSelect: PropTypes.func,
  onToggle: PropTypes.func,
  onStop: PropTypes.func,
  busy: PropTypes.bool,
};
