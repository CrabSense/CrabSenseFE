import PropTypes from "prop-types";
import { useEffect, useState } from "react";
import { archiveWarnings } from "./archiveHealth";
import { Link } from "react-router-dom";
import api from "../../services/systemAdminService";
import { Panel, SystemState } from "../../components/system/SystemChrome";
import { formatBytes, formatWhen } from "./deviceModel";

const field = "mt-1 w-full rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] px-3 py-2";
const periods = [5, 15, 30, 60, 120, 360, 720, 1440];

KioskHdf5PolicyPanel.propTypes = {
  areaId: PropTypes.string,
  kiosks: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string.isRequired, code: PropTypes.string, name: PropTypes.string,
  })).isRequired,
  areaPicker: PropTypes.node.isRequired,
  loading: PropTypes.bool.isRequired,
  loadError: PropTypes.string,
  onRetry: PropTypes.func,
};

export default function KioskHdf5PolicyPanel({ areaId, kiosks, areaPicker, loading, loadError, onRetry }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const [kioskId, setKioskId] = useState("");
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [revision, setRevision] = useState(0);
  const selected = kiosks.some(kiosk => kiosk.id === kioskId) ? kioskId : "";

  useEffect(() => {
    if (!selected) return;
    const abort = new AbortController();
    api.getKioskArchivePolicy(selected, abort.signal).then(value => {
      if (!abort.signal.aborted) { setForm(value); setDirty(false); }
    }).catch(err => {
      if (!abort.signal.aborted) setError(err.message);
    });
    return () => abort.abort();
  }, [selected, revision]);

  const change = (name, value) => {
    setForm(current => ({ ...current, [name]: value }));
    setDirty(true);
  };
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { enabled, includeSensors, includeUps, includeWaterBench, intervalMinutes, maxFileMiB, keepLocalDays, version } = form;
      setForm(await api.saveKioskArchivePolicy(selected, {
        enabled, includeSensors, includeUps, includeWaterBench, intervalMinutes, maxFileMiB, keepLocalDays, expectedVersion: version,
      }));
      setDirty(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function testFile() {
    setBusy(true);
    setError("");
    try { setForm(await api.requestKioskArchiveTest(selected)); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  const activeForm = form?.kioskId === selected ? form : null;
  const applied = activeForm?.version === activeForm?.appliedVersion;
  const failed = Boolean(activeForm?.failedVersion && activeForm.failedVersion === activeForm.version);
  return <Panel title="Cấu hình lưu trữ theo Kiosk">
    <div className="mb-3 flex flex-wrap items-end gap-3">
      <div className="w-full sm:w-64">{areaPicker}</div>
      <label className="w-full sm:w-72">Kiosk<select className={field} value={selected} disabled={busy || !kiosks.length}
        onChange={event => { setKioskId(event.target.value); setForm(null); setError(""); }}>
        <option value="">Chọn Kiosk</option>
        {kiosks.map(kiosk => <option key={kiosk.id} value={kiosk.id}>{kiosk.code} · {kiosk.name}</option>)}
      </select></label>
      {selected && <button type="button" className="system-secondary-button" disabled={busy}
        onClick={() => { setError(""); setRevision(value => value + 1); }}>Kiểm tra trạng thái</button>}
      {selected && <Link className="system-secondary-button"
        to={"/system/storage?" + new URLSearchParams({ areaId, kioskId: selected })}>Xem file HDF5</Link>}
    </div>
    <SystemState loading={loading && !kiosks.length} error={loadError} onRetry={areaId ? onRetry : undefined}>
      {areaId && !kiosks.length && <p className="text-sm text-[#526f79]">Khu này chưa có Kiosk để cấu hình lưu trữ.</p>}
    </SystemState>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {selected && !activeForm && !error && <p role="status">Đang tải cấu hình…</p>}
    {activeForm && <form onSubmit={save} className="space-y-3">
      <p className="text-sm text-[#526f79]">{activeForm.version === "00000000-0000-0000-0000-000000000000"
        ? "Chưa cấu hình"
        : failed ? "Lỗi áp dụng trên Kiosk"
        : applied ? "Kiosk đã áp dụng · " + formatWhen(activeForm.appliedAt) : "Chờ Kiosk phản hồi"}</p>
      {activeForm.lastApplyError && <p className={failed ? "text-sm text-red-700" : "text-sm text-[#526f79]"}
        role={failed ? "alert" : undefined}>
        Lỗi gần nhất · {formatWhen(activeForm.lastApplyErrorAt)} · {activeForm.lastApplyError}
      </p>}
      {archiveWarnings(activeForm, now).map(text =>
        <p key={text} role="status" className="text-sm text-amber-800">{text}</p>)}
      {activeForm.lastReportAt && <dl className="grid gap-2 rounded-lg bg-[#f7fbfa] p-3 text-sm md:grid-cols-3">
        <div><dt>Ổ đĩa còn trống</dt><dd>{activeForm.localFreeBytes == null ? "—" : formatBytes(activeForm.localFreeBytes)}</dd></div>
        <div><dt>File chờ gửi / mẫu đang giữ</dt><dd>{activeForm.pendingFiles ?? "—"} / {activeForm.queuedSamples ?? "—"}</dd></div>
        <div><dt>Mẫu chờ cũ nhất</dt><dd>{formatWhen(activeForm.oldestSampleAt)}</dd></div>
        <div><dt>Gửi file gần nhất</dt><dd>{formatWhen(activeForm.lastUploadAt)}</dd></div>
        <div><dt>Số liệu báo về lúc</dt><dd>{formatWhen(activeForm.lastReportAt)}</dd></div>
      </dl>}
      <fieldset disabled={busy} className="grid gap-3 md:grid-cols-3">
        {[
          ["enabled", "Bật lưu HDF5"], ["includeSensors", "Cảm biến, Edge V2, RailCam và relay"], ["includeUps", "Dữ liệu UPS"],
          ["includeWaterBench", "Số đo và chẩn đoán WaterBench"],
        ].map(([name, label]) => <label key={name} className="flex items-center gap-2">
          <input type="checkbox" checked={Boolean(activeForm[name])} onChange={event => change(name, event.target.checked)} />{label}
        </label>)}
        <label>Chu kỳ đóng file<select className={field} value={activeForm.intervalMinutes}
          onChange={event => change("intervalMinutes", Number(event.target.value))}>
          {periods.map(minutes => <option value={minutes} key={minutes}>{minutes} phút</option>)}
        </select></label>
        <label>Giới hạn mỗi file (MiB)<input required type="number" min="1" max="32" className={field}
          value={activeForm.maxFileMiB} onChange={event => change("maxFileMiB", event.target.valueAsNumber)} /></label>
        <label>Giữ trên Kiosk sau khi gửi (ngày)<input required type="number" min="1" max="90" className={field}
          value={activeForm.keepLocalDays} onChange={event => change("keepLocalDays", event.target.valueAsNumber)} /></label>
      </fieldset>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy || (activeForm.enabled && !activeForm.includeSensors && !activeForm.includeUps && !activeForm.includeWaterBench)}
          className="system-primary-button">{busy ? "Đang xử lý…" : "Lưu cấu hình"}</button>
        <button type="button" className="system-secondary-button" onClick={testFile}
          disabled={busy || dirty || !activeForm.enabled || !applied || failed ||
            (activeForm.requestedSealId && !activeForm.testFileReceived)}>Đóng file thử từ mẫu đang chờ</button>
        {activeForm.requestedSealId && <span role="status" className="text-sm">
          {activeForm.testFileReceived ? "BE đã nhận file thử." : "Đang chờ Kiosk có mẫu và gửi file thử."}
        </span>}
      </div>
    </form>}
  </Panel>;
}
