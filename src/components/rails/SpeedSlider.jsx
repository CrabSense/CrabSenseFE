// 2026-11-30 22:58 (+07): thanh kéo chọn tốc độ 1–100 %.
import { useId } from "react";
import PropTypes from "prop-types";
/** onCommit (nếu có) chạy khi thả chuột, nhấc ngón tay hoặc nhả phím. */
export default function SpeedSlider({ value, onChange, onCommit }) {
  const noteId = useId();
  const commit = onCommit ? event => onCommit(Number(event.currentTarget.value)) : undefined;
  return (
    <div className="rail-speed">
      <div className="rail-speed-head">
        <span id={noteId + "-label"}>Tốc độ</span>
        <label className="rail-speed-num">
          <input type="number" min="1" max="100" step="1" value={value} aria-labelledby={noteId + "-label"}
            onChange={event => {
              const next = Number(event.target.value);
              if (!Number.isFinite(next)) return;
              onChange(Math.min(100, Math.max(1, Math.round(next))));
            }}
            onBlur={commit} onKeyUp={event => { if (event.key === "Enter") commit?.(event); }} />
          <span>%</span>
        </label>
      </div>
      <input type="range" min="1" max="100" step="1" value={value} aria-labelledby={noteId + "-label"}
        aria-valuetext={value + " phần trăm"} style={{ "--rail-speed-fill": ((value - 1) / 99) * 100 + "%" }}
        onChange={event => onChange(Number(event.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} />
    </div>
  );
}
SpeedSlider.propTypes = {
  value: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
  onCommit: PropTypes.func,
};
