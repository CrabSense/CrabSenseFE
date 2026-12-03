// 2026-12-03 19:15 (+07): Quản trị hệ thống chụp ảnh huấn luyện AI nhận diện cua lột: mở camera khung ray,
// 2026-12-03 19:35 (+07): 3 nhãn: "Cua đã lột", "Bình thường", "Không thấy cua"; bấm để lưu hình đang thấy lên Drive (thư mục 11_DuLieuHuanLuyen), xem danh sách,
// đổi nhãn, xóa, và nút test model khi đã nối dịch vụ AI.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { FlaskConical, RefreshCw, Repeat2, Trash2, X } from "lucide-react";
import { Panel, SystemPage, SystemState } from "../../components/system/SystemChrome";
import useRailData from "../../components/rails/useRailData";
import { ActionMessage, ConfirmModal, Field, Pill } from "../../components/rails/RailUi";
import { formatWhen } from "../../components/rails/railModel";
import railService from "../../services/railService";
import trainingImageService from "../../services/trainingImageService";
import {
  LABEL_LIST, LABELS, TARGETS, base64ToBytes, cleanNote, frameProblem, isJpeg, needMore, progress,
} from "./trainingCaptureModel";
import "./training-capture.css";

const PAGE = 24;
const FRAME_EVERY_MS = 1000;

/** Hình camera mới nhất của khung; hỏi mỗi giây khi tab đang mở. */
function useLiveFrame(railId) {
  const [state, setState] = useState({ frame: null, error: "" });
  useEffect(() => {
    if (!railId) return undefined;
    const controller = new AbortController();
    let timer;
    const ask = async () => {
      if (document.visibilityState === "visible") {
        try {
          const data = await trainingImageService.preview(railId, controller.signal);
          if (controller.signal.aborted) return;
          setState(old => ({
            error: "",
            frame: data?.jpegBase64 ? { base64: data.jpegBase64, takenAt: data.takenAt } : old.frame,
          }));
        } catch (reason) {
          if (controller.signal.aborted) return;
          setState(old => ({ ...old, error: reason?.message || "Không lấy được hình." }));
        }
      }
      timer = setTimeout(ask, FRAME_EVERY_MS);
    };
    setState({ frame: null, error: "" });
    ask();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [railId]);
  return state;
}

function Thumb({ image, onOpen }) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let url = "";
    trainingImageService.picture(image.id, controller.signal)
      .then(blob => { if (!controller.signal.aborted) { url = URL.createObjectURL(blob); setSrc(url); } })
      .catch(error => { if (error?.name !== "AbortError") setFailed(true); });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [image.id]);
  return (
    <button type="button" className="tc-thumb" onClick={() => src && onOpen(src)} aria-label={"Xem ảnh " + image.fileName}>
      {src ? <img src={src} alt={LABELS[image.label].title + " " + formatWhen(image.createdAt)} loading="lazy" />
        : <span className="rail-note">{failed ? "Không tải được" : "Đang tải…"}</span>}
    </button>
  );
}
Thumb.propTypes = { image: PropTypes.object.isRequired, onOpen: PropTypes.func.isRequired };

function CountButton({ label, count, highlight, busy, disabled, onSave }) {
  const info = progress(count, TARGETS[label.id]); // 2026-12-03 19:35: mỗi nhãn một mục tiêu riêng
  return (
    <button type="button" className={"tc-save tc-save-" + label.id + (highlight ? " is-next" : "")} onClick={() => onSave(label.id)}
      disabled={busy || disabled} aria-label={"Lưu hình hiện tại là " + label.title}>
      <span className="tc-save-title">{label.title}</span>
      <span className="tc-save-count">{info.count}<small> / {info.target}</small></span>
      <span className="tc-bar" role="progressbar" aria-valuenow={info.percent} aria-valuemin={0} aria-valuemax={100}><i style={{ width: info.percent + "%" }} /></span>
      <span className="tc-save-hint">{info.finished ? "Đủ số lượng" : "Còn " + info.left + " ảnh"} · phím {label.key.toUpperCase()}</span>
    </button>
  );
}
CountButton.propTypes = {
  label: PropTypes.object.isRequired, count: PropTypes.number.isRequired, highlight: PropTypes.bool,
  busy: PropTypes.bool, disabled: PropTypes.bool, onSave: PropTypes.func.isRequired,
};

export default function TrainingCapture() {
  const rails = useRailData(railService.platformList);
  const [railId, setRailId] = useState("");
  const summary = useRailData(trainingImageService.summary, 15000);
  const model = useRailData(trainingImageService.model, 20000);
  const { frame, error: frameError } = useLiveFrame(railId || rails.data?.[0]?.id);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ error: "", notice: "" });
  const lastSaved = useRef(null);
  const lock = useRef(false);

  const [filter, setFilter] = useState("");
  const [take, setTake] = useState(PAGE);
  const [version, setVersion] = useState(0);
  const [list, setList] = useState({ items: [], loading: true, error: "" });
  const [viewing, setViewing] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [relabelTo, setRelabelTo] = useState("");
  const [acting, setActing] = useState({ busy: false, error: "" });

  const refresh = useCallback(() => { setVersion(value => value + 1); summary.reload(); }, [summary]);
  useEffect(() => {
    const controller = new AbortController();
    trainingImageService.list(filter, 0, take, controller.signal)
      .then(items => { if (!controller.signal.aborted) setList({ items: items || [], loading: false, error: "" }); })
      .catch(error => { if (error?.name !== "AbortError") setList(old => ({ ...old, loading: false, error: error?.message || "Không tải được danh sách." })); });
    return () => controller.abort();
  }, [filter, take, version]);

  const counts = useMemo(() => ({ normal: summary.data?.normal ?? 0, molt: summary.data?.molt ?? 0, none: summary.data?.none ?? 0 }), [summary.data]);
  const next = needMore(counts);
  const currentRail = (rails.data || []).find(item => item.id === railId) || rails.data?.[0];

  const save = useCallback(async labelId => {
    if (lock.current) return;
    const problem = frameProblem(frame, lastSaved.current);
    if (problem) { setMessage({ error: problem, notice: "" }); return; }
    const bytes = base64ToBytes(frame.base64);
    if (!isJpeg(bytes)) { setMessage({ error: "Hình từ camera không phải JPEG.", notice: "" }); return; }
    lock.current = true;
    setBusy(true);
    setMessage({ error: "", notice: "" });
    try {
      await trainingImageService.upload(labelId, cleanNote(note), new Blob([bytes], { type: "image/jpeg" }));
      lastSaved.current = frame.takenAt;
      setMessage({ error: "", notice: "Đã lưu ảnh " + LABELS[labelId].title + " lên Drive." });
      refresh();
    } catch (error) {
      setMessage({ error: error?.message || "Không lưu được ảnh.", notice: "" });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [frame, note, refresh]);

  // Phím tắt: M = cua đã lột, N = bình thường, K = không thấy cua (không áp dụng khi đang gõ hoặc đang mở hộp thoại).
  useEffect(() => {
    const onKey = event => {
      if (event.ctrlKey || event.metaKey || event.altKey || viewing || confirm) return;
      if (/^(input|textarea|select)$/i.test(event.target?.tagName || "")) return;
      const label = LABEL_LIST.find(item => item.key === event.key.toLowerCase());
      if (label) { event.preventDefault(); save(label.id); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save, viewing, confirm]);

  async function act(task, notice) {
    setActing({ busy: true, error: "" });
    try {
      await task();
      setConfirm(null);
      setMessage({ error: "", notice });
      refresh();
      setActing({ busy: false, error: "" });
    } catch (error) {
      setActing({ busy: false, error: error?.message || "Thao tác thất bại." });
    }
  }

  const fresh = frame && !frameProblem(frame, null);
  const modelReady = Boolean(model.data?.connected);

  return (
    <SystemPage title="Chụp ảnh huấn luyện AI"
      description="Lấy hình từ camera khung ray, gán nhãn cua lột hoặc không lột. Ảnh lưu trên Drive, thư mục 11_DuLieuHuanLuyen.">
      <SystemState loading={rails.loading} error={rails.data ? "" : rails.error} onRetry={rails.reload}>
        <div className="tc-layout">
          <Panel title="Camera">
            <div className="tc-stack">
              <Field label="Khung ray" hint="Di chuyển camera tới đúng hộp ở trang của quản trị viên trại, rồi chụp ở đây.">
                <select value={currentRail?.id || ""} onChange={event => { lastSaved.current = null; setRailId(event.target.value); }} disabled={!rails.data?.length}>
                  {!rails.data?.length && <option value="">Chưa có khung ray</option>}
                  {(rails.data || []).map(item => <option key={item.id} value={item.id}>{item.code} · {item.farmingAreaName || "—"}</option>)}
                </select>
              </Field>
              <div className="tc-stage">
                {frame ? <img src={"data:image/jpeg;base64," + frame.base64} alt="Hình camera khung ray đang thấy" />
                  : <p className="rail-note">{frameError || "Đang chờ hình từ Kiosk. Khung phải đang kết nối."}</p>}
              </div>
              <p className="rail-note">
                {frame ? (fresh ? "Hình lúc " : "Hình cũ, chụp lúc ") + formatWhen(frame.takenAt) : ""}
                {currentRail && !currentRail.online ? " · Khung đang mất kết nối." : ""}
              </p>
              {frameError && frame && <p role="alert" className="rail-alert">{frameError}</p>}
              <Field label="Ghi chú (mã hộp hoặc cua, không bắt buộc)" hint="Chỉ chữ, số, gạch; đi vào tên file.">
                <input value={note} maxLength={40} onChange={event => setNote(event.target.value)} placeholder="BOX-0084" />
              </Field>
            </div>
          </Panel>

          <Panel title="Gán nhãn và lưu">
            <div className="tc-stack">
              <div className="tc-saves">
                {LABEL_LIST.map(item => (
                  <CountButton key={item.id} label={item} count={counts[item.id]} highlight={next === item.id}
                    busy={busy} disabled={!fresh} onSave={save} />
                ))}
              </div>
              {next && <p className="rail-note">Nhãn &ldquo;{LABELS[next].title}&rdquo; đang ít hơn, nên chụp thêm để hai nhãn cân bằng.</p>}
              <ActionMessage error={message.error} notice={message.notice} />
              <div className="tc-model">
                <button type="button" className="rail-button" disabled={!modelReady}
                  title={modelReady ? "" : "Chưa nối dịch vụ AI đang chạy"}
                  onClick={() => setMessage({ error: "", notice: "Đã nối dịch vụ " + (model.data?.service || "AI") + " (phiên bản " + (model.data?.version || "?") + "). Chạy thử trên ảnh sẽ nối ở bước sau." })}>
                  <FlaskConical size={15} aria-hidden="true" /> Test model
                </button>
                <Pill tone={modelReady ? "ok" : "neutral"}>{modelReady ? "Đã nối model" : "Chưa nối model"}</Pill>
              </div>
            </div>
          </Panel>
        </div>

        <Panel title={"Ảnh đã lưu (" + (counts.molt + counts.normal + counts.none) + ")"}>
          <div className="tc-stack">
            <div className="tc-toolbar">
              <nav className="rail-tabs" aria-label="Lọc theo nhãn">
                {[["", "Tất cả"], ...LABEL_LIST.map(item => [item.id, item.title])].map(([id, text]) => (
                  <button key={id || "all"} type="button" aria-current={filter === id ? "page" : undefined}
                    onClick={() => { setFilter(id); setTake(PAGE); setList(old => ({ ...old, loading: true })); }}>{text}</button>
                ))}
              </nav>
              <button type="button" className="rail-icon-button" aria-label="Làm mới danh sách" onClick={refresh}><RefreshCw size={15} aria-hidden="true" /></button>
            </div>
            {list.error && <p role="alert" className="rail-alert">{list.error}</p>}
            {!list.loading && !list.items.length && !list.error && <p className="rail-empty">Chưa có ảnh nào.</p>}
            <ul className="tc-grid">
              {list.items.map(image => (
                <li key={image.id} className="tc-card">
                  <Thumb image={image} onOpen={setViewing} />
                  <div className="tc-card-info">
                    <Pill tone={image.label === "molt" ? "warn" : image.label === "none" ? "neutral" : "ok"}>{LABELS[image.label].title}</Pill>
                    <small>{formatWhen(image.createdAt)}{image.note ? " · " + image.note : ""}</small>
                  </div>
                  <div className="rail-actions">
                    <button type="button" className="rail-button" aria-label={"Đổi nhãn " + image.fileName}
                      onClick={() => { setActing({ busy: false, error: "" }); setConfirm({ kind: "relabel", image }); }}>
                      <Repeat2 size={14} aria-hidden="true" /> Đổi nhãn
                    </button>
                    <button type="button" className="rail-button rail-button-danger" aria-label={"Xóa " + image.fileName}
                      onClick={() => { setActing({ busy: false, error: "" }); setConfirm({ kind: "delete", image }); }}>
                      <Trash2 size={14} aria-hidden="true" /> Xóa
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            {list.items.length >= take && (
              <button type="button" className="rail-button" onClick={() => setTake(value => value + PAGE)}>Tải thêm</button>
            )}
          </div>
        </Panel>
      </SystemState>

      {viewing && (
        <div className="rail-photo-backdrop" role="dialog" aria-modal="true" aria-label="Ảnh huấn luyện"
          onClick={() => setViewing("")} onKeyDown={event => event.key === "Escape" && setViewing("")}>
          <div className="rail-photo-box" onClick={event => event.stopPropagation()}>
            <button type="button" className="rail-icon-button rail-photo-close" aria-label="Đóng ảnh" onClick={() => setViewing("")} autoFocus>
              <X size={16} aria-hidden="true" />
            </button>
            <img src={viewing} alt="Ảnh huấn luyện phóng to" />
          </div>
        </div>
      )}

      {confirm?.kind === "delete" && (
        <ConfirmModal title="Xóa ảnh huấn luyện?" theme="light" danger confirmLabel="Xóa ảnh" busy={acting.busy} error={acting.error}
          onClose={() => setConfirm(null)} onConfirm={() => act(() => trainingImageService.remove(confirm.image.id), "Đã xóa ảnh.")}>
          Ảnh {LABELS[confirm.image.label].title.toLowerCase()} chụp lúc {formatWhen(confirm.image.createdAt)} sẽ bị xóa cả trên Drive và không khôi phục được.
        </ConfirmModal>
      )}
      {confirm?.kind === "relabel" && (() => {
        // 2026-12-03 19:35 (+07): có 3 nhãn nên cho chọn nhãn đích (mặc định nhãn đầu tiên khác nhãn hiện tại).
        const options = LABEL_LIST.filter(item => item.id !== confirm.image.label);
        const other = options.some(item => item.id === relabelTo) ? relabelTo : options[0].id;
        return (
          <ConfirmModal title="Đổi nhãn ảnh?" theme="light" confirmLabel={"Đổi sang " + LABELS[other].title} busy={acting.busy} error={acting.error}
            onClose={() => setConfirm(null)} onConfirm={() => act(() => trainingImageService.relabel(confirm.image.id, other), "Đã đổi nhãn sang " + LABELS[other].title + ".")}>
            Chuyển ảnh từ &ldquo;{LABELS[confirm.image.label].title}&rdquo; sang nhãn khác. Ảnh được chuyển sang thư mục tương ứng trên Drive.
            <nav className="rail-tabs" aria-label="Nhãn mới">
              {options.map(item => (
                <button key={item.id} type="button" aria-current={other === item.id ? "page" : undefined}
                  onClick={() => setRelabelTo(item.id)}>{item.title}</button>
              ))}
            </nav>
          </ConfirmModal>
        );
      })()}
    </SystemPage>
  );
}
