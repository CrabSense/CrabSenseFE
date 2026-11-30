// 2026-11-30 23:04 (+07): xem camera của khung đang thấy gì. Hình đi từ mạch qua Kiosk, không được lưu lại.
import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Video, VideoOff } from "lucide-react";
import railService from "../../services/railService";
import { formatWhen } from "./railModel";

const WAIT_MS = 1000;

function hint(rail, frame, live) {
  if (!rail.online) return "Khung đang mất kết nối nên không có hình mới.";
  if (live) return "";
  if (rail.currentKind) return "Khung đang chạy: hình cập nhật lại khi khung dừng.";
  return frame ? "Đang chờ hình mới..." : "Đang chờ hình từ Kiosk. Quá lâu không có thì kiểm tra Kiosk đã chạy bản mới và cáp camera.";
}

function Viewer({ rail }) {
  const [frame, setFrame] = useState(null);
  const [live, setLive] = useState(false);
  const [error, setError] = useState("");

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
          <img src={frame.src} alt="Hình camera của khung đang thấy" />
          <figcaption>{live && rail.online ? "Hình lúc " : "Hình cũ, chụp lúc "}{formatWhen(frame.takenAt)}</figcaption>
        </figure>
      )}
      {error && <p role="alert" className="rail-alert">{error}</p>}
      {note && <p className="rail-note">{note}</p>}
    </>
  );
}
Viewer.propTypes = { rail: PropTypes.object.isRequired };

export default function CameraPreview({ rail }) {
  const [on, setOn] = useState(false);
  return (
    <div className="rail-motor" data-testid="camera-preview">
      <div className="rail-actions">
        <button type="button" className={"rail-button" + (on ? "" : " rail-button-primary")} aria-pressed={on} onClick={() => setOn(value => !value)}>
          {on ? <VideoOff size={16} aria-hidden="true" /> : <Video size={16} aria-hidden="true" />}{on ? "Tắt camera" : "Xem camera"}
        </button>
        <span className="rail-note">Hình cập nhật khoảng 1–2 giây một lần, không lưu lại.</span>
      </div>
      {on && <Viewer key={rail.id} rail={rail} />}
    </div>
  );
}
CameraPreview.propTypes = { rail: PropTypes.object.isRequired };
