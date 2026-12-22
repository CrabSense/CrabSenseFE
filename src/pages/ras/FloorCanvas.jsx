import { useId, useRef, useState } from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import PropTypes from "prop-types";
import { rack } from "../../lib/rowFrame";
import { bounds, RAS, walkway } from "../simulation/floorPlan";

const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const scaleLabel = mm => (mm / 1000).toLocaleString("vi", { maximumFractionDigits: 3 }) + " m";

export default function FloorCanvas({ room, items, selected, select, move, issues, locked }) {
  const drag = useRef(null);
  const svg = useRef(null);
  const uid = useId().replaceAll(":", "");
  const { width, depth } = room;
  const overview = { x: width / 2, z: depth / 2, zoom: 1 };
  const [view, setView] = useState(overview);
  const unit = Math.max(width / 660, depth / 435) / view.zoom;
  const viewWidth = width / view.zoom + 84 * unit;
  const viewDepth = depth / view.zoom + 84 * unit;
  const ras = items.find(item => item.id === RAS);
  const racks = items.filter(item => item.id !== RAS);

  function focus({ x, z }, zoom) {
    const inset = span => span / (2 * zoom);
    const clip = (value, span) => Math.min(span - inset(span), Math.max(inset(span), value));
    setView({ x: clip(x, width), z: clip(z, depth), zoom });
  }

  function start(event, item) {
    if (locked || !event.isPrimary || event.button !== 0 || (!item && view.zoom === 1)) return;
    event.stopPropagation();
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    if (item) {
      event.currentTarget.focus({ preventScroll: true });
      select(item.id);
    }
    const { x, z } = item || view;
    drag.current = { id: item?.id, pointer: event.pointerId, x, z, left: event.clientX, top: event.clientY,
      scale: svg.current.getScreenCTM().a };
  }

  function pan(event) {
    const d = drag.current;
    if (!d || event.pointerId !== d.pointer || locked) return;
    const dx = (event.clientX - d.left) / d.scale;
    const dz = (event.clientY - d.top) / d.scale;
    if (!d.id) return focus({ x: d.x - dx, z: d.z - dz }, view.zoom);
    const snap = delta => Math.round(delta / 10) * 10;
    move(d.id, d.x + snap(dx), d.z + snap(dz));
  }

  function keyAction(event, item) {
    if (locked) return;
    const dir = directions[event.key];
    if (!dir && event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    select(item.id);
    const step = event.shiftKey ? 100 : 10;
    if (dir) move(item.id, item.x + dir[0] * step, item.z + dir[1] * step);
  }

  const aisle = racks.map(item => {
    const b = walkway(item);
    return "M" + b.left + " " + b.top + "H" + b.right + "V" + b.bottom + "H" + b.left + "Z";
  }).join(" ");
  const pair = racks.length === 2 && racks[0].angle === 90 && racks[1].angle === 270;
  const a = pair && bounds(racks[0]), b = pair && bounds(racks[1]);
  const corridor = pair && b.left - a.right;
  const mid = pair && (Math.max(a.top, b.top) + Math.min(a.bottom, b.bottom)) / 2;

  return (
    <div className="relative size-full">
    <svg ref={svg} viewBox={[view.x - viewWidth/2, view.z - viewDepth/2, viewWidth, viewDepth].join(" ")}
      className={"block h-full w-full select-none " + (view.zoom > 1 ? "cursor-move touch-none" : "")}
      aria-label="Mặt bằng nhìn từ trên xuống" role="group" onPointerDown={e => start(e, null)}
      onPointerMove={pan} onLostPointerCapture={() => { drag.current = null; }}>
      <defs>
        <pattern id={uid + "grid"} width="100" height="100" patternUnits="userSpaceOnUse">
          <path d="M0 100V0H100" fill="none" stroke="#dfebef" strokeWidth={Math.min(16, unit * 1.3)} />
        </pattern>
        <pattern id={uid + "major"} width="500" height="500" patternUnits="userSpaceOnUse">
          <rect width="500" height="500" fill={"url(#" + uid + "grid)"} />
          <path d="M0 500V0H500" fill="none" stroke="#c6dbdf" strokeWidth={Math.min(25, unit * 1.8)} />
        </pattern>
        <pattern id={uid + "hatch"} width="95" height="95" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="95" height="95" fill="#fff4de" />
          <path d="M0 0V95" stroke="#f3d7a5" strokeWidth="20" />
        </pattern>
        <clipPath id={uid + "floor"}><rect width={width} height={depth}/></clipPath>
      </defs>
      <rect width={width} height={depth} fill="white" />
      <rect width={width} height={depth} fill={"url(#" + uid + "major)"} stroke="#537587" strokeWidth={unit * 2.5} />
      <g stroke="#86a1ae" strokeWidth={unit} transform={`translate(0 ${-unit * 22})`}>
        <path d={`M0 0H${width} M0 ${-5*unit}v${10*unit} M${width} ${-5*unit}v${10*unit}`}/>
        <path transform={`translate(${-22*unit} ${22*unit}) rotate(90)`} d={`M0 0H${depth} M0 ${-5*unit}v${10*unit} M${depth} ${-5*unit}v${10*unit}`}/>
      </g>
      <g fill="#38586d" fontSize={unit * 13} fontWeight="600" textAnchor="middle">
        <g transform={`translate(${width/2} ${-unit * 22})`}>
          <rect x={-39*unit} y={-10*unit} width={78*unit} height={20*unit} fill="#f6fafb"/>
          <text dy=".34em">{scaleLabel(width)}</text>
        </g>
        <g transform={`translate(${-unit * 22} ${depth/2}) rotate(-90)`}>
          <rect x={-39*unit} y={-10*unit} width={78*unit} height={20*unit} fill="#f6fafb"/>
          <text dy=".34em">{scaleLabel(depth)}</text>
        </g>
        <text x={width/2} y={depth + 26*unit} fontSize={unit*11} letterSpacing={unit*2}>LỐI VÀO</text>
      </g>
      <g clipPath={"url(#" + uid + "floor)"}>
        <path d={aisle} fill="#4bc9b2" fillOpacity=".17" stroke="#50b5a4" strokeWidth={unit} strokeDasharray="46 35"/>
        {corridor >= 800 && mid >= Math.max(a.top, b.top) && (
          <g transform={`translate(${(a.right + b.left)/2} ${mid})`} pointerEvents="none">
            <path d={`M${-corridor/2+30} 0h${corridor-60}`} stroke="#178171" strokeWidth={unit * 1.5} />
            <rect x="-370" y="-106" width="740" height="212" rx="68" fill="#f7fffc"/>
            <text dy=".35em" textAnchor="middle" fill="#13796b" fontSize="111" fontWeight="700">{corridor/10} cm</text>
          </g>
        )}
      </g>
      {[ras, ...racks].map(item => {
        const { id, x, z, angle, width: w, depth: d } = item;
        const filter = id === RAS;
        const color = issues.has(id) ? "#bd3b38" : filter ? "#a56314" : "#26658a";
        const label = filter ? "RAS CHUNG" : (item.code || item.name);
        const font = Math.min(15*unit, d*0.36, w / (label.length * .73 + 1.6));
        return (
          <g key={id} role="button" aria-label={item.name} tabIndex={locked ? -1 : 0} aria-pressed={id === selected}
            data-object={id} transform={`translate(${x} ${z}) rotate(${-angle})`}
            className="cursor-grab touch-none outline-offset-4 active:cursor-grabbing"
            onKeyDown={e => keyAction(e, item)} onPointerDown={e => start(e, item)}>
            <title>{item.name}</title>
            {selected === id && <rect x={-w/2-unit*4} y={-d/2-unit*4} width={w+8*unit} height={d+8*unit}
              rx={unit*6} stroke={issues.has(id) ? color : "#0e9785"} strokeWidth={unit*2} fill="none"/>}
            <rect x={-w/2} y={-d/2} width={w} height={d} rx="21" fill={issues.has(id) ? "#ffe7e3" :
              filter ? "url(#"+uid+"hatch)" : "#dbeef9"} stroke={color} strokeWidth={unit * 1.6}/>
            {!filter && <>
              {Array.from({length:item.frame.columns-1},(_,i) => {
                const col = (i+1-item.frame.columns/2)*(rack.boxWidth + rack.gap);
                return <path key={i} d={`M${col} ${-d/2}v${d}`} stroke={color} opacity=".24" strokeWidth={unit}/>;
              })}
              <rect x={-w/2} y={d/2-54} width={w} height="54" rx="14" fill={color}/>
              <path d={`M-70 ${d/2+17}h140l-70 70z`} fill={color}/>
            </>}
            <g transform={angle >= 180 ? "rotate(180)" : undefined}>
              <rect x={-font*(label.length*.35+.45)} y={-font*.89} width={font*(label.length*.7+.9)} height={font*1.78}
                fill={filter ? "#fff7e8" : "#eff8ff"} rx={font*.35}/>
              <text dy=".34em" textAnchor="middle" fontSize={font} fontWeight="700" fill={color}>{label}</text>
            </g>
          </g>
        );
      })}
    </svg>
    <div className="absolute bottom-1 right-1 flex items-center rounded-lg border border-[#d6e4e8] bg-white shadow-sm [&_button]:rounded-lg [&_button]:p-2 [&_button:hover]:bg-teal-50 [&_button:disabled]:opacity-40">
      <button title="Thu nhỏ" aria-label="Thu nhỏ" disabled={view.zoom === 1}
        onClick={() => focus(view, view.zoom / 2)}><Minus size={16}/></button>
      <button title="Xem toàn khu" aria-label="Xem toàn khu" onClick={() => setView(overview)}><Maximize size={15}/></button>
      <button title="Phóng to vị trí đã chọn" aria-label="Phóng to vị trí đã chọn" disabled={view.zoom >= 8}
        onClick={() => focus(items.find(i => i.id === selected), view.zoom * 2)}><Plus size={16}/></button>
    </div>
    </div>
  );
}

FloorCanvas.propTypes = {
  room: PropTypes.object.isRequired, items: PropTypes.array.isRequired, selected: PropTypes.string,
  select: PropTypes.func.isRequired, move: PropTypes.func.isRequired, issues: PropTypes.instanceOf(Map).isRequired,
  locked: PropTypes.bool,
};
