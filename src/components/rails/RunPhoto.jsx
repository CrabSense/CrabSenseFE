// 2026-12-03 17:50 (+07): nút "Xem ảnh" của một lượt chụp: tải ảnh có đăng nhập rồi mở trong hộp thoại.
import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Image as ImageIcon, X } from "lucide-react";
import railService from "../../services/railService";

export default function RunPhoto({ mediaId, label }) {
  const [state, setState] = useState({ open: false, loading: false, url: "", error: "" });
  const control = useRef(null);
  const urlRef = useRef("");

  const release = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = "";
  };
  useEffect(() => () => { release(); control.current?.abort(); }, []);

  async function open() {
    control.current?.abort();
    control.current = new AbortController();
    release();
    setState({ open: true, loading: true, url: "", error: "" });
    try {
      const blob = await railService.photo(mediaId, control.current.signal);
      urlRef.current = URL.createObjectURL(blob);
      setState({ open: true, loading: false, url: urlRef.current, error: "" });
    } catch (error) {
      if (error?.name === "AbortError") return;
      setState({ open: true, loading: false, url: "", error: error?.message || "Không tải được ảnh." });
    }
  }
  function close() {
    control.current?.abort();
    release();
    setState({ open: false, loading: false, url: "", error: "" });
  }

  if (!mediaId) return <span className="rail-note">Chưa có ảnh</span>;
  return (
    <>
      <button type="button" className="rail-link-button" onClick={open} aria-label={"Xem ảnh " + (label || "")}>
        <ImageIcon size={13} aria-hidden="true" /> Xem ảnh
      </button>
      {state.open && (
        <div className="rail-photo-backdrop" role="dialog" aria-modal="true" aria-label={"Ảnh " + (label || "")}
          onClick={close} onKeyDown={event => event.key === "Escape" && close()}>
          <div className="rail-photo-box" onClick={event => event.stopPropagation()}>
            <button type="button" className="rail-icon-button rail-photo-close" aria-label="Đóng ảnh" onClick={close} autoFocus>
              <X size={16} aria-hidden="true" />
            </button>
            {state.loading && <p className="rail-note">Đang tải ảnh…</p>}
            {state.error && <p role="alert" className="rail-alert">{state.error}</p>}
            {state.url && <img src={state.url} alt={"Ảnh chụp " + (label || "")} />}
          </div>
        </div>
      )}
    </>
  );
}
RunPhoto.propTypes = { mediaId: PropTypes.string, label: PropTypes.string };
RunPhoto.defaultProps = { mediaId: null, label: "" };
