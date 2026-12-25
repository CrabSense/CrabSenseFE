// 2026-12-01 14:53 (+07): sơ đồ 2D X/Z, gốc dưới trái, chấm camera và điểm đã dạy.
import PropTypes from "prop-types";
import { formatMm, planeDot, planeExtent, TEACH_POINTS, zoneFromPoints } from "./railModel";

const VIEW = { w: 440, h: 300 };
const PLOT = { left: 44, top: 18, width: 370, height: 250 };

export default function RailPlane({ rail, marks = {}, names = {}, slots = [], selected }) {
  const positionKnown = rail.homed === true && !rail.motorsReleased
    && !["release", "hold", "home"].includes(rail.currentKind);
  const extent = planeExtent(positionKnown ? rail : { ...rail, positionX: null, positionZ: null }, marks, slots);
  const at = positionKnown && rail.positionX != null && rail.positionZ != null
    ? planeDot(rail.positionX, rail.positionZ, extent, PLOT)
    : null;
  const origin = planeDot(0, 0, extent, PLOT);
  const end = planeDot(rail.maxX > 0 ? rail.maxX : extent.x, rail.maxZ > 0 ? rail.maxZ : extent.z, extent, PLOT);
  const frame = {
    a: planeDot(0, 0, extent, PLOT),
    b: planeDot(rail.maxX > 0 ? rail.maxX : extent.x, 0, extent, PLOT),
    c: planeDot(rail.maxX > 0 ? rail.maxX : extent.x, rail.maxZ > 0 ? rail.maxZ : extent.z, extent, PLOT),
    d: planeDot(0, rail.maxZ > 0 ? rail.maxZ : extent.z, extent, PLOT),
  };
  const zone = zoneFromPoints(marks);
  const zoneBox = zone ? {
    a: planeDot(0, 0, extent, PLOT),
    b: planeDot(zone.x, 0, extent, PLOT),
    c: planeDot(zone.x, zone.z, extent, PLOT),
    d: planeDot(0, zone.z, extent, PLOT),
  } : null;
  const path = TEACH_POINTS.map(key => marks[key]).filter(Boolean)
    .map(point => planeDot(point.x, point.z, extent, PLOT));
  return (
    <svg className="rail-plane" viewBox={"0 0 " + VIEW.w + " " + VIEW.h} role="img"
      aria-label={"Sơ đồ khung, gốc dưới trái. Rộng " + formatMm(extent.x) + " mm, cao " + formatMm(extent.z) + " mm."}>
      <rect x={PLOT.left} y={PLOT.top} width={PLOT.width} height={PLOT.height} className="rail-plane-frame" />
      <polygon points={[frame.a, frame.b, frame.c, frame.d].map(p => p.x + "," + p.y).join(" ")} className="rail-plane-zone" />
      <line x1={origin.x} y1={origin.y} x2={end.x} y2={origin.y} className="rail-plane-axis" />
      <line x1={origin.x} y1={origin.y} x2={origin.x} y2={end.y} className="rail-plane-axis" />
      <text x={PLOT.left + PLOT.width / 2} y={VIEW.h - 4} className="rail-plane-caption">X → {formatMm(extent.x)} mm</text>
      <text x="12" y={PLOT.top + PLOT.height / 2} className="rail-plane-caption" transform={"rotate(-90 12 " + (PLOT.top + PLOT.height / 2) + ")"}>Z ↑ {formatMm(extent.z)} mm</text>
      <circle cx={origin.x} cy={origin.y} r="5" className="rail-plane-home" />
      <text x={origin.x + 8} y={origin.y - 8} className="rail-plane-label">Gốc</text>
      {zoneBox && (
        <polygon
          points={[zoneBox.a, zoneBox.b, zoneBox.c, zoneBox.d].map(p => p.x + "," + p.y).join(" ")}
          className="rail-plane-zone" />
      )}
      {path.length >= 2 && (
        <polyline
          points={path.map(p => p.x + "," + p.y).join(" ") + (path.length === 4 ? " " + path[0].x + "," + path[0].y : "")}
          className="rail-plane-path" fill="none" />
      )}
      {slots.filter(slot => slot.stopX != null && slot.stopZ != null).map(slot => {
        const dot = planeDot(slot.stopX, slot.stopZ, extent, PLOT);
        return (
          <g key={slot.boxId}>
            <circle cx={dot.x} cy={dot.y} r="4"
              className={"rail-plane-box" + (slot.boxId === selected ? " is-selected" : "")} />
            <text x={dot.x + 6} y={dot.y - 6} className="rail-plane-label">{slot.boxCode}</text>
            <title>{slot.boxCode + " · X " + formatMm(slot.stopX) + " · Z " + formatMm(slot.stopZ)}</title>
          </g>
        );
      })}
      {at && (
        <g>
          <circle cx={at.x} cy={at.y} r="8" className="rail-plane-cam-ring" />
          <circle cx={at.x} cy={at.y} r="4.5" className="rail-plane-cam" />
          <text x={at.x + 10} y={at.y - 10} className="rail-plane-label">Cam</text>
        </g>
      )}
      {TEACH_POINTS.map(key => {
        const point = marks[key];
        if (!point) return null;
        const dot = planeDot(point.x, point.z, extent, PLOT);
        return (
          <g key={key}>
            <circle cx={dot.x} cy={dot.y} r="10" className="rail-plane-corner" />
            <text x={dot.x} y={dot.y + 4} textAnchor="middle" className="rail-plane-num">{key}</text>
            <title>{(names[key] || ("Điểm " + key)) + " · X " + formatMm(point.x) + " · Z " + formatMm(point.z)}</title>
          </g>
        );
      })}
    </svg>
  );
}
RailPlane.propTypes = {
  rail: PropTypes.object.isRequired,
  marks: PropTypes.object,
  names: PropTypes.object,
  slots: PropTypes.array,
  selected: PropTypes.string,
};
