// 2026-12-03 15:00 (+07): thêm nút xoay 90 độ và lật ngang hình camera, nhớ theo từng khung trên trình duyệt này.
// 2026-12-02 15:25 (+07): icon camera thay icon video (khung ray chỉ chụp ảnh).
// 2026-11-30 23:04 (+07): xem camera của khung đang thấy gì. Hình đi từ mạch qua Kiosk, không được lưu lại.
import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Camera, CameraOff, FlipHorizontal2, RotateCw } from "lucide-react";
import railService from "../../services/railService";
import { flipView, formatWhen, normalizeView, rotateView, viewSwapsSides, viewTransform } from "./railModel";

const WAIT_MS = 1000;
const viewKey = id => "crabsense.rail.camera.view." + id;
const loadView = id => { try { return normalizeView(JSON.parse(localStorage.getItem(viewKey(id)))); } catch { return normalizeView(null); } };
const saveView = (id, view) => { try { localStorage.setItem(viewKey(id), JSON.stringify(view)); } catch { /* không lưu được thì bỏ qua */ } };

function hint(rail, frame, live) {
  if (!rail.online) return "Khung đang mất kết nối nên không có hình mới.";
  if (live) return "";
  if (rail.currentKind) return "Khung đang chạy: hình cập nhật lại khi khung dừng.";
  return frame ? "Đang chờ hình mới..." : "Đang chờ hình từ Kiosk. Quá lâu không có thì kiểm tra Kiosk đã chạy bản mới và cáp camera.";
}

// Khung vừa với hình sau khi xoay: cao tối đa 420px, rộng tối đa bằng ô chứa.
function stageStyle(size, view) {
  const w = size ? (viewSwapsSides(view) ? size.h : size.w) : 4;
  const h = size ? (viewSwapsSides(view) ? size.w : size.h) : 3;
  return { aspectRatio: w + " / " + h, width: "min(100%, " + Math.round((420 * w) / h) + "px)" };
}

function Viewer({ rail }) {
  const [frame, setFrame] = useState(null);
  const [live, setLive] = useState(false);
  const [error, setError] = useState("");
  const [view, setView] = useState(() => loadView(rail.id));
  const [size, setSize] = useState(null);
  const change = next => { setView(next); saveView(rail.id, next); };

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    const ask = async () => {
      if (document.visibilityState === "visible") {
        try {
          const data = await railService.preview(rail.id, controller.signal);
          if (controller.signal.aborted) return;
          setError("");
          setLive(Boolean(data?.jpegBase64));
          if (data?.jpegBase64) setFrame({ src: "data:image/jpeg;base64," + data.jpegBase64, takenAt: data.takenAt });
        } catch (reason) {
          if (controller.signal.aborted) return;
          setLive(false);
          setError(reason?.message || "Không lấy được hình.");
        }
      }
      timer = setTimeout(ask, WAIT_MS);
    };
    ask();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [rail.id]);

  const note = hint(rail, frame, live);
  return (
    <>
      {frame && (
        <figure className={"rail-camera" + (live && rail.online ? "" : " is-old")}>
          <div className="rail-camera-tools">
            <button type="button" className="rail-button" onClick={() => change(rotateView(view))}><RotateCw size={14} aria-hidden="true" /> Xoay 90°</button>
            <button type="button" className="rail-button" aria-pressed={view.flip} onClick={() => change(flipView(view))}><FlipHorizontal2 size={14} aria-hidden="true" /> Lật ngang</button>
          </div>
          <div className="rail-camera-stage" style={stageStyle(size, view)}>
            <img
              src={frame.src}
              alt="Hình camera của khung đang thấy"
              onLoad={event => { const { naturalWidth: w, naturalHeight: h } = event.currentTarget; if (w && h && (size?.w !== w || size?.h !== h)) setSize({ w, h }); }}
              style={{ transform: viewTransform(view), width: viewSwapsSides(view) ? "100cqh" : "100cqw" }}
            />
          </div>
          <figcaption>{live && rail.online ? "Hình lúc " : "Hình cũ, chụp lúc "}{formatWhen(frame.takenAt)}</figcaption>
        </figure>
      )}
      {error && <p role="alert" className="rail-alert">{error}</p>}
      {note && <p className="rail-note">{note}</p>}
    </>
  );
}
Viewer.propTypes = { rail: PropTypes.object.isRequired };

// 2026-12-03 17:20 (+07): có thể điều khiển từ ngoài (open, onOpenChange) để bấm "Di chuyển tới hộp" xong tự mở camera.
export default function CameraPreview({ rail, open, onOpenChange }) {
  const [local, setLocal] = useState(false);
  const on = open ?? local;
  const setOn = update => {
    const next = typeof update === "function" ? update(on) : update;
    if (onOpenChange) onOpenChange(next); else setLocal(next);
  };
  return (
    <div className="rail-motor" data-testid="camera-preview">
      <div className="rail-actions">
        <button type="button" className={"rail-button" + (on ? "" : " rail-button-primary")} aria-pressed={on} onClick={() => setOn(value => !value)}>
          {on ? <CameraOff size={16} aria-hidden="true" /> : <Camera size={16} aria-hidden="true" />}{on ? "Tắt camera" : "Xem camera"}
        </button>
      </div>
      {on && <Viewer key={rail.id} rail={rail} />}
    </div>
  );
}
CameraPreview.propTypes = { rail: PropTypes.object.isRequired, open: PropTypes.bool, onOpenChange: PropTypes.func };
