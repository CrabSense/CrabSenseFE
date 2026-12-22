import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Camera, ChevronLeft, ChevronRight, Crosshair, Images, Pause, Play, ScanEye, X } from "lucide-react";
import useTranslation from "../../hooks/useTranslation";
import { hasLiveCrab, hasShell } from "./crab/stock.js";

const button = "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-default disabled:opacity-40";
const field = "min-w-0 truncate rounded-lg border border-slate-200 bg-white px-2 py-2 font-medium text-slate-700";

function PhotoViewer({ photos, initial, close }) {
  const dialog = useRef(null);
  const [index, setIndex] = useState(initial);
  const { language } = useTranslation();
  const en = language === "en";
  const { src, box, time } = photos[index];
  const step = delta => setIndex(i => (i + delta + photos.length) % photos.length);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} aria-label={box.code} onCancel={close} onKeyDown={event => {
    if (event.key === "ArrowLeft") step(-1);
    if (event.key === "ArrowRight") step(1);
  }} className="m-auto w-[min(94vw,760px)] rounded-2xl bg-white p-3 text-sm text-slate-700 shadow-xl backdrop:bg-slate-950/60">
    <div className="mb-2 flex items-center justify-between gap-3">
      <div><strong>{box.code}</strong> {hasLiveCrab(box) && (box.crabTag || box.crabId)}
        <p className="text-xs text-slate-500">{time.toLocaleString(en ? "en-US" : "vi-VN")}</p>
      </div>
      <button type="button" className={button} aria-label={en ? "Close photo" : "Đóng ảnh"} onClick={close}><X size={17}/></button>
    </div>
    <img src={src} alt={box.code} className="max-h-[66dvh] w-full rounded-lg bg-slate-950 object-contain"/>
    <div className="mt-3 flex items-center justify-center gap-4">
      <button type="button" className={button} aria-label={en ? "Previous photo" : "Ảnh trước"} disabled={photos.length === 1} onClick={() => step(-1)}><ChevronLeft size={16}/></button>
      <span className="tabular-nums">{index + 1} / {photos.length}</span>
      <button type="button" className={button} aria-label={en ? "Next photo" : "Ảnh sau"} disabled={photos.length === 1} onClick={() => step(1)}><ChevronRight size={16}/></button>
    </div>
  </dialog>;
}
PhotoViewer.propTypes = { photos: PropTypes.array.isRequired, initial: PropTypes.number.isRequired, close: PropTypes.func.isRequired };

export default function RailScanner({ view, scan, places, open, close, inspect }) {
  const { language } = useTranslation();
  const en = language === "en";
  const output = useRef(null);
  const [state, setState] = useState(scan.state);
  const [photos, setPhotos] = useState([]);
  const [photoIndex, setPhotoIndex] = useState(null);
  const { phase, paused, box, auto, count } = state;
  const active = !["home", "ready", "done"].includes(phase);
  const total = scan.route.length;
  const status = {
    moving: en ? "Moving" : "Đang di chuyển",
    settling: en ? "Focusing" : "Đang lấy nét",
    holding: en ? "Captured" : "Đã chụp",
    ready: en ? "Captured" : "Đã chụp",
    home: en ? "At home" : "Tại gốc",
    returning: en ? "Returning" : "Đang về gốc",
    done: en ? "Complete" : "Quét xong",
  };

  useEffect(() => {
    const canvas = output.current;
    // Local session only. Keep one frame per box, release all on unmount.
    return view.current?.watchRail(scan, canvas, setState, target => {
      const shot = { box: target, time: new Date(), src: canvas.toDataURL("image/jpeg", .92) };
      setPhotos(old => [...old.filter(p => p.box.id !== target.id), shot]);
    });
  }, [view, scan]);

  return <aside data-rail-scanner={scan.place.rail.id} className="absolute inset-y-0 right-0 flex w-[340px] flex-col gap-3 overflow-y-auto border-l border-slate-200 bg-white p-4 text-xs text-[#153b56] @max-[820px]:inset-x-0 @max-[820px]:top-auto @max-[820px]:h-[min(412px,56%)] @max-[820px]:w-full @max-[820px]:gap-2 @max-[820px]:border-t @max-[820px]:p-3">
    <div className="flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-base font-semibold"><Camera size={18} className="text-teal-700"/>{en ? "Rail camera" : "Camera ray"}</h3>
      {!!photos.length && <button type="button" onClick={() => setPhotoIndex(photos.length - 1)}
        className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-teal-50 px-2 py-1 font-semibold text-teal-800 hover:bg-teal-100">
        <Images size={14}/>{en ? "Photos" : "Xem ảnh"} · {photos.length}
      </button>}
      <button type="button" aria-label={en ? "Close rail camera" : "Đóng camera ray"} className="rounded-md p-1 hover:bg-slate-100" onClick={close}><X size={17}/></button>
    </div>
    <div className="flex min-h-9 gap-2">
      <select className={field + " flex-1"} aria-label={en ? "Rail" : "Chọn ray"} value={scan.place.rail.id}
        onChange={e => open(places.find(p => p.rail.id === e.target.value))}>
        {places.map(p => <option key={p.rail.id} value={p.rail.id}>{p.row.code} · {p.rail.code}</option>)}
      </select>
      <select className={field} aria-label={en ? "Speed" : "Tốc độ"} defaultValue="1" onChange={e => scan.setSpeed(Number(e.target.value))}>
        {[.5, 1, 2, 4].map(speed => <option key={speed} value={speed}>{speed}×</option>)}
      </select>
    </div>
    <div className="relative shrink-0 overflow-hidden rounded-xl bg-slate-950">
      <canvas ref={output} width="640" height="400" aria-label={en ? "Live 3D view" : "Góc nhìn trực tiếp 3D"}
        className="mx-auto block w-full max-h-[36dvh] object-contain @max-[820px]:max-h-[135px]"/>
      <span className="absolute left-2 top-2 flex items-center gap-1.5 rounded-md bg-slate-950/75 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
        <span className="size-1.5 rounded-full bg-emerald-400"/>{en ? "Live 3D" : "Trực tiếp 3D"}
      </span>
    </div>
    <div className="flex items-center justify-between gap-2" role="status" data-phase={paused ? "paused" : phase}>
      <span className="truncate font-semibold">{paused ? (en ? "Paused" : "Đã tạm dừng") : status[phase]}{box && " · " + box.code}</span>
      {auto && <span className="text-teal-700 tabular-nums">{count} / {total}</span>}
    </div>
    <div className="flex min-h-9 gap-2">
      <select className={field + " flex-1"} aria-label={en ? "Go to box" : "Đến hộp"} value={box?.id ?? ""} disabled={!scan.boxes.length}
        onChange={e => scan.move(e.target.value)}>
        <option disabled value="">{en ? "Select box" : "Chọn hộp"}</option>
        {scan.boxes.map(b => <option key={b.id} value={b.id}>{b.code} · T{b.tierNumber} C{b.columnNumber} · {hasLiveCrab(b) ? b.crabTag || (en ? "Stocked" : "Có cua") : hasShell(b) ? (en ? "Old shell" : "Còn vỏ") : en ? "Empty" : "Trống"}
          {b.hasMoltAlert && hasLiveCrab(b) && (en ? " · AI molt alert" : " · AI báo lột")}</option>)}
      </select>
      <button type="button" className={button} disabled={!box || active} onClick={() => scan.move(box.id)}>
        <Camera size={15}/>{en ? "Capture" : "Chụp"}
      </button>
    </div>
    <div className="flex min-h-9 gap-2">
      <button type="button" data-scan-action className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-2 font-semibold text-white hover:bg-teal-800 disabled:bg-slate-300"
        disabled={!active && !total} onClick={() => {
          if (active) scan.pause();
          else { setPhotos([]); scan.start(); }
        }}>
        {active && !paused ? <Pause size={15}/> : <Play size={15}/>}
        {active ? paused ? (en ? "Resume" : "Tiếp tục") : (en ? "Pause" : "Tạm dừng")
          : !total ? (en ? "Auto scan" : "Quét tự động")
          : en ? "Scan " + total + " stocked boxes" : "Quét " + total + " hộp có cua"}
      </button>
      <button type="button" className={button} onClick={() => scan.home()}><Crosshair size={15}/>{en ? "Home" : "Về gốc"}</button>
    </div>
    {!total && <p>{en ? "No stocked boxes on this rack." : "Dãy này chưa có hộp có cua."}</p>}
    {phase === "home" && !!scan.boxes.length && <p className="text-slate-500">{en ? "Pick a box on the rack to move there and capture it." : "Bấm vào hộp trên kệ để camera đến và tự chụp."}</p>}
    {!active && box && hasLiveCrab(box) && <button type="button" className="flex items-center gap-1.5 font-semibold text-teal-700 hover:underline"
      onClick={() => inspect(box.id)}><ScanEye size={15}/>{en ? "Close camera and inspect crab" : "Đóng camera và xem cua"} · {box.crabTag || box.code}</button>}
    <div className="border-t border-slate-200 pt-2">
      <div className="flex items-center justify-between">
        <strong>{en ? "Temporary photos" : "Ảnh tạm"} · {photos.length}</strong>
        {!!photos.length && <button type="button" className="text-teal-700 hover:underline" onClick={() => setPhotos([])}>{en ? "Clear photos" : "Xóa ảnh"}</button>}
      </div>
      <p className="mt-1 leading-4 text-slate-500">{en ? "Only in this view. Closing, switching rails or starting a new scan clears the photos." : "Chỉ xem tại đây. Ảnh tự xóa khi đóng camera, đổi ray hoặc quét lại."}</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {photos.map(({ box: b, src, time }, i) => <button type="button" key={b.id} data-shot={b.id} title={time.toLocaleString(en ? "en-US" : "vi-VN")} className="min-w-0 overflow-hidden rounded-lg border border-slate-200 text-left hover:border-teal-600" onClick={() => setPhotoIndex(i)}>
          <img src={src} alt="" className="w-full"/>
          <span className="block truncate px-1.5 py-1 text-[11px] font-semibold">{b.code}</span>
        </button>)}
      </div>
    </div>
    {photoIndex !== null && <PhotoViewer initial={photoIndex} photos={photos} close={() => setPhotoIndex(null)}/>}
  </aside>;
}
RailScanner.propTypes = {
  view: PropTypes.object.isRequired, scan: PropTypes.object.isRequired, places: PropTypes.array.isRequired,
  open: PropTypes.func.isRequired, close: PropTypes.func.isRequired, inspect: PropTypes.func.isRequired,
};
