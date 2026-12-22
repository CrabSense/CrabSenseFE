import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Camera, Check, Columns2, Expand, ScanLine, Square, Trash2 } from "lucide-react";
import railService from "../../services/railService";
import { ConfirmModal, Pill } from "../../components/rails/RailUi";
import { formatMm } from "../../components/rails/railModel";
import { nextPreviewRound, previewBlocked, previewIssue, previewPairs, scanPreviews } from "../../components/rails/previewScan";
import PreviewPhotos from "./PreviewPhotos";
import usePreviewMolt from "./usePreviewMolt";
import { MoltPanel, MoltBadge } from "./PreviewMolt";
import "./previewScan.css";

const phases = { moving: "Đang đến", settling: "Chờ ray ổn định", waiting: "Chờ ảnh mới" };
const time = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
});
const coordinates = s => "X " + formatMm(s.stopX) + " · Z " + formatMm(s.stopZ) + " mm";

function Gallery({ rail, slots, step, items, open }) {
  const rows = new Map();
  const byBox = new Map(items.map(item => [item.slot.boxId, item]));
  for (const s of [...slots].sort((a, b) => b.tier - a.tier || a.column - b.column)) {
    if (!rows.has(s.tier)) rows.set(s.tier, []);
    rows.get(s.tier).push(s);
  }
  return [...rows].map(([tier, cells]) => (
    <section key={tier} className="scan-row" aria-label={"Tầng " + (tier + 1)}>
      <h3>Tầng {tier + 1}</h3>
      <div className="scan-cells" style={{ "--scan-count": Math.min(cells.length, 5) }}>
        {cells.map(s => {
          const item = byBox.get(s.boxId);
          const photo = item?.current ?? item?.previous;
          const paired = !!(item?.current && item.previous);
          const phase = step?.slot.boxId === s.boxId ? phases[step.phase] : "";
          const issue = !photo && previewIssue(rail, s);
          return (
            <button key={s.boxId} type="button" disabled={!photo} onClick={() => open(s.boxId)}
              className={"scan-cell" + (photo ? " has-image" : "") + (phase ? " is-active" : "")}
              aria-label={photo ? (paired ? "So sánh " : "Xem ảnh ") + s.boxCode : undefined}
              title={coordinates(s)}>
              <span className="scan-slot"><strong>{s.boxCode}</strong><span>Cột {s.column + 1}</span></span>
              {photo ? <>
                <img src={photo.src} alt={"Ảnh " + s.boxCode} className={item.current ? undefined : "scan-old"}/>
                <span className="scan-caption">
                  {item.current ? <>
                    <Check size={14}/>{time.format(new Date(photo.takenAt))}
                    {paired ? <span className="scan-compare-link"><Columns2 size={13}/>So sánh</span> : <Expand size={13}/>}
                  </> : <span>{phase || "Ảnh lượt trước"}</span>}
                </span>
                <MoltBadge result={item.ai}/>
              </> : <span className="scan-blank"><Camera size={19}/>{phase || issue || "Chờ quét"}</span>}
            </button>
          );
        })}
      </div>
    </section>
  ));
}
Gallery.propTypes = {
  rail: PropTypes.object.isRequired, slots: PropTypes.array.isRequired, step: PropTypes.object,
  items: PropTypes.array.isRequired, open: PropTypes.func.isRequired,
};

export default function PreviewScan({ rail, slots, reload }) {
  const active = useRef(null);
  const [session, setSession] = useState(null);
  const [step, setStep] = useState(null);
  const [stopping, setStopping] = useState(false);
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [selected, setSelected] = useState(null);
  const blocked = previewBlocked(rail, slots);
  const next = nextPreviewRound(session, rail, slots);
  const round = step?.round ?? session;
  const ai = usePreviewMolt(rail, previewPairs(round), !round || round.key === next.key);
  const { items } = ai;
  const pairs = items.filter(item => item.previous && item.current);
  const photos = round?.photos ?? [];
  const total = round?.slots.length ?? slots.length;
  const done = total > 0 && photos.length === total;
  const resume = next === session;
  const count = slots.length - next.photos.length;
  const label = resume ? "Quét tiếp " + count + " hộp" : (photos.length ? "Quét lại " : "Quét ") + count + " hộp";

  useEffect(() => () => {
    active.current?.abort();
    active.current = null;
  }, []);

  const start = async () => {
    if (active.current || blocked) return;
    const controller = new AbortController();
    active.current = controller;
    setConfirm(false);
    setStopping(false);
    setMessage("");
    let progress = next;
    let current;
    try {
      await scanPreviews({
        rail, slots, api: railService, signal: controller.signal, skip: next.photos.length,
        onStep: (slot, phase) => {
          current = slot;
          setStep({ slot, phase, round: progress });
        },
        onPhoto: photo => {
          progress = { ...progress, photos: [...progress.photos, photo] };
          setSession(progress);
        },
      });
    } catch (error) {
      if (active.current === controller) {
        setMessage(controller.signal.aborted && error.cause !== "stop" ? "Đã dừng quét. Kiểm tra trạng thái ray trước khi tiếp tục."
          : [current?.boxCode, error.message].filter(Boolean).join(" · "));
      }
    } finally {
      if (active.current === controller) {
        active.current = null;
        setStep(null);
        setStopping(false);
        reload();
      }
    }
  };

  const stopButton = step && (
    <button type="button" className="rail-button rail-button-danger" disabled={stopping}
      onClick={() => { setStopping(true); active.current?.abort(); }}>
      <Square size={14}/>{stopping ? "Đang dừng…" : "Dừng quét"}
    </button>
  );

  return (
    <div className="rail-panel rail-stack scan-panel">
      <div className="scan-head">
        <div className="rail-actions">
          <h2>{round ? "Lượt quét " + round.number : "Quét theo điểm dừng"}</h2>
          <Pill tone={done ? "ok" : step ? "busy" : "neutral"}>{photos.length}/{total} ảnh</Pill>
        </div>
        <div className="rail-actions">
          {!!photos.length && !step && (
            <button type="button" className="rail-button" onClick={() => {
              ai.clear(); setSession(null); setMessage(""); setSelected(null);
            }}><Trash2 size={15}/> Xóa ảnh tạm</button>
          )}
          {stopButton || (
            <button type="button" className="rail-button rail-button-primary" disabled={!!blocked}
              onClick={() => setConfirm(true)}><ScanLine size={16}/>{label}</button>
          )}
        </div>
      </div>
      <progress className="scan-progress" value={photos.length} max={total || 1} aria-label="Số ảnh đã nhận" />
      <div className="scan-head">
        <div>
          <p role="status" className="scan-status">
            {step ? [phases[step.phase], step.slot.boxCode, "Tầng " + (step.slot.tier + 1), "Cột " + (step.slot.column + 1), coordinates(step.slot)].join(" · ")
              : done && pairs.length ? "Chọn một hộp để đối chiếu lượt " + (round.number - 1) + " và lượt " + round.number + "."
                : done ? "Đã chụp đủ " + total + " hộp. Quét lại để so sánh từng hộp với lượt này."
                  : photos.length ? "Đã nhận " + photos.length + " ảnh. Chọn ảnh để xem lớn."
                    : "Ray đi từ tầng dưới lên, đổi chiều ở cuối mỗi tầng."}
          </p>
          <p className="rail-note">Chỉ giữ hai lượt gần nhất trong tab này. Rời tab hoặc tải lại trang sẽ xóa ảnh. Không lưu lên Drive.</p>
        </div>
        {!!pairs.length && (
          <button type="button" className="rail-button scan-compare" onClick={() => setSelected(pairs[0].slot.boxId)}>
            <Columns2 size={16}/> So sánh {pairs.length} hộp
          </button>
        )}
      </div>
      {message && <p className="rail-alert" role="alert">{message}</p>}
      {!step && blocked && <p className="rail-warning">{blocked}</p>}
      {!step && session && session.key !== next.key && <p className="rail-warning">Dãy, camera hoặc gốc ray đã đổi. Lần quét tới sẽ bắt đầu bộ ảnh mới.</p>}
      {(!round || round.key === next.key) && <MoltPanel summary={ai.summary} service={ai.service} retry={ai.retry} select={setSelected}/>}
      <Gallery rail={rail} slots={round?.slots ?? slots} items={items} step={step} open={setSelected}/>
      {confirm && !blocked && (
        <ConfirmModal title={label + " trên ray " + rail.code + "?"} confirmLabel="Bắt đầu quét"
          onClose={() => setConfirm(false)} onConfirm={start} error={blocked}>
          Camera sẽ di chuyển trên ray thật. Kiểm tra đường chạy thông thoáng trước khi bắt đầu.
          Từ lượt hai, hệ thống gửi hai ảnh của mỗi hộp tới dịch vụ AI đã cấu hình để so sánh tạm thời.
          {session && next.key !== session.key && " Bộ ảnh mới sẽ thay thế các lượt cũ."}
          {!resume && next.number === 2 && " Ảnh lượt đầu được giữ lại để so sánh."}
          {!resume && next.number > 2 && " Chỉ giữ ảnh lượt " + (next.number - 1) + " và lượt " + next.number + "."}
        </ConfirmModal>
      )}
      {selected != null && round && (
        <PreviewPhotos items={items} number={round.number} selected={selected} onSelect={setSelected}
          onClose={() => setSelected(null)} stopButton={stopButton}/>
      )}
    </div>
  );
}
PreviewScan.propTypes = { rail: PropTypes.object.isRequired, slots: PropTypes.array.isRequired, reload: PropTypes.func.isRequired };
