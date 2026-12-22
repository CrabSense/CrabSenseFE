import { useState } from "react";
import PropTypes from "prop-types";
import { MoltDetail } from "./PreviewMolt";
import { ArrowLeftRight, ChevronLeft, ChevronRight, Columns2, ZoomIn, ZoomOut } from "lucide-react";
import { RailModal } from "../../components/rails/RailUi";
import { formatMm, formatWhen } from "../../components/rails/railModel";

function Stamp({ label, photo, number }) {
  return (
    <div className="scan-stamp">
      <strong>{label} · Lượt {number}</strong>
      <time dateTime={photo.takenAt}>{formatWhen(photo.takenAt)}</time>
    </div>
  );
}

Stamp.propTypes = {
  label: PropTypes.string.isRequired, photo: PropTypes.object.isRequired, number: PropTypes.number.isRequired,
};

function PhotoPair({ item, number, overlay, setOverlay }) {
  const [divider, setDivider] = useState(50);
  const [focus, setFocus] = useState(null);
  const { previous, current, slot } = item;
  const paired = !!(previous && current);
  const layers = [];
  if (previous) layers.push({ photo: previous, label: "Ảnh trước", number: number - 1 });
  if (current) layers.push({ photo: current, label: paired ? "Ảnh mới" : "Ảnh chụp", number });
  const zoom = focus ? "Thu nhỏ" : "Phóng to 2×";

  // Both views use the same relative centre so a detail stays aligned when magnified.
  const magnify = event => {
    if (focus) return setFocus(null);
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.detail ? (event.clientX - rect.left) / rect.width : 0.5;
    const y = event.detail ? (event.clientY - rect.top) / rect.height : 0.5;
    setFocus([x, y].map(v => Math.min(100, Math.max(0, v * 200 - 50)) + "%").join(" "));
  };
  const photoImage = ({ photo, label }) => (
    <img src={photo.src} alt={label + " của " + slot.boxCode} draggable={false} />
  );
  return (
    <div className={"scan-inspect" + (focus ? " is-zoomed" : "")} style={{ "--scan-origin": focus || "center", "--scan-scale": focus ? 2 : 1 }}>
      <div className="scan-head">
        {paired ? (
          <div className="scan-modes" role="group" aria-label="Kiểu so sánh">
            <button type="button" aria-pressed={!overlay} onClick={() => setOverlay(false)}>
              <Columns2 size={16}/> Cạnh nhau
            </button>
            <button type="button" aria-pressed={overlay} onClick={() => setOverlay(true)}>
              <ArrowLeftRight size={16}/> Kéo so sánh
            </button>
          </div>
        ) : <p className="rail-note">{current ? "Quét thêm một lượt để so sánh hộp này." : "Đang chờ ảnh lượt mới của hộp này."}</p>}
        <button type="button" className="rail-button" onClick={() => setFocus(focus ? null : "center")}>
          {focus ? <ZoomOut size={16}/> : <ZoomIn size={16}/>}{zoom}
        </button>
      </div>
      {paired && overlay ? (
        <>
          <div className="scan-stamps">
            {layers.map(layer => <Stamp key={layer.number} {...layer}/>)}
          </div>
          <div className="scan-wipe" style={{ "--scan-split": divider + "%" }}>
            <div className="scan-layer">{photoImage(layers[1])}</div>
            <div className="scan-layer scan-before">{photoImage(layers[0])}</div>
            <span aria-hidden="true" className="scan-divider"><ArrowLeftRight size={18}/></span>
            <input type="range" min="0" max="100" value={divider} aria-label="Ranh giới ảnh trước và ảnh mới"
              aria-valuetext={divider + "% ảnh trước, " + (100 - divider) + "% ảnh mới"}
              onChange={event => setDivider(Number(event.target.value))}/>
          </div>
          <p className="rail-note">Kéo vạch để đối chiếu mai, chân và phần vỏ còn lại trong hộp.</p>
        </>
      ) : (
        <>
          <div className={paired ? "scan-pair" : "scan-single"}>
            {layers.map(layer => (
              <div key={layer.number}>
                <Stamp {...layer}/>
                <button type="button" className="scan-detail" aria-label={zoom + " tại " + layer.label.toLowerCase()}
                  onClick={magnify}>{photoImage(layer)}</button>
              </div>
            ))}
          </div>
          {paired && <p className="rail-note">Chạm vào vùng cần xem để phóng to cùng vị trí trên cả hai ảnh. Chạm lại để thu nhỏ.</p>}
        </>
      )}
    </div>
  );
}

PhotoPair.propTypes = {
  item: PropTypes.object.isRequired, number: PropTypes.number.isRequired,
  overlay: PropTypes.bool.isRequired, setOverlay: PropTypes.func.isRequired,
};

export default function PreviewPhotos({ items, selected, onSelect, number, onClose, stopButton }) {
  const [overlay, setOverlay] = useState(false);
  const index = items.findIndex(item => item.slot.boxId === selected);
  if (index < 0) return null;
  const item = items[index];
  const { slot } = item;
  const compare = !!(item.previous && item.current);
  return (
    <RailModal title={slot.boxCode + " · Tầng " + (slot.tier + 1) + " · Cột " + (slot.column + 1)} onClose={onClose}>
      <MoltDetail result={item.ai}/>
      <PhotoPair key={slot.boxId} item={item} number={number} overlay={overlay} setOverlay={setOverlay}/>
      <div className="scan-head scan-photo-nav">
        <div className="rail-actions">
          <span className="rail-note">X {formatMm(slot.stopX)} · Z {formatMm(slot.stopZ)} mm</span>
          {stopButton}
        </div>
        <div className="rail-actions">
          <button type="button" className="rail-button" disabled={index === 0} onClick={() => onSelect(items[index - 1].slot.boxId)}>
            <ChevronLeft size={16}/>{compare ? "Hộp trước" : "Ảnh trước"}
          </button>
          <small>{index + 1}/{items.length}</small>
          <button type="button" className="rail-button" disabled={index === items.length - 1} onClick={() => onSelect(items[index + 1].slot.boxId)}>
            {compare ? "Hộp sau" : "Ảnh sau"}<ChevronRight size={16}/>
          </button>
        </div>
      </div>
    </RailModal>
  );
}

PreviewPhotos.propTypes = {
  items: PropTypes.array.isRequired, selected: PropTypes.string.isRequired,
  onSelect: PropTypes.func.isRequired, number: PropTypes.number.isRequired,
  onClose: PropTypes.func.isRequired, stopButton: PropTypes.node,
};
