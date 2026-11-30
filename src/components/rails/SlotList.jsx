// 2026-11-30 23:04 (+07): bảng các hộp đã xếp trên khung, theo đúng thứ tự khung đi chụp theo lịch.
import PropTypes from "prop-types";
import { Pill } from "./RailUi";
import { cellName, crabText, formatMm, slotList, stopInfo } from "./railModel";

export default function SlotList({ slots, selected, onSelect }) {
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
              <td><button type="button" className="rail-link" onClick={() => onSelect(slot)}>{slot.boxCode}</button></td>
              <td>{crabText(slot)}</td>
              <td>{cellName(slot.tier, slot.column)}</td>
              <td><Pill tone={status.tone}>{status.label}</Pill></td>
              <td><Pill tone={stopInfo(slot.stopStatus).tone}>{stopInfo(slot.stopStatus).label}</Pill>{slot.stopX == null ? "" : " X " + formatMm(slot.stopX) + " · Z " + formatMm(slot.stopZ)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
SlotList.propTypes = {
  slots: PropTypes.array.isRequired,
  selected: PropTypes.string,
  onSelect: PropTypes.func.isRequired,
};
