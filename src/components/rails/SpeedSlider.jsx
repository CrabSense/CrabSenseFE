// 2026-11-30 22:58 (+07): thanh kéo chọn tốc độ 1–100 %.
import { useId } from "react";
import PropTypes from "prop-types";
import { speedText } from "./railModel";

/** onCommit (nếu có) chạy khi thả chuột, nhấc ngón tay hoặc nhả phím. */
export default function SpeedSlider({ value, onChange, onCommit }) {
  const noteId = useId();
  const commit = onCommit ? event => onCommit(Number(event.currentTarget.value)) : undefined;
  return (
    <div className="rail-speed">
      <div className="rail-speed-head">
        <span id={noteId + "-label"}>Tốc độ di chuyển</span>
        <output>{value}%</output>
      </div>
      <input type="range" min="1" max="100" step="1" value={value} aria-labelledby={noteId + "-label"}
        aria-describedby={noteId} aria-valuetext={value + " phần trăm"} style={{ "--rail-speed-fill": ((value - 1) / 99) * 100 + "%" }}
        onChange={event => onChange(Number(event.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} />
      <div className="rail-speed-scale" aria-hidden="true"><span>1%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div>
      <p id={noteId} className="rail-note">{speedText(value)} 100% là mức cao nhất controller phát được; tăng dần, nhanh quá động cơ trượt bước thì vị trí bị sai.</p>
    </div>
  );
}
SpeedSlider.propTypes = {
  value: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
  onCommit: PropTypes.func,
};
