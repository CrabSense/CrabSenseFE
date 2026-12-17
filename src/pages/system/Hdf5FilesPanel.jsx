import PropTypes from "prop-types";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DataTable, Panel, SystemState } from "../../components/system/SystemChrome";
import api from "../../services/systemAdminService";
import { formatBytes } from "./deviceModel";

const displayArchiveDate = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short", timeStyle: "medium", timeZone: "Asia/Ho_Chi_Minh",
});
function formatArchiveDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : displayArchiveDate.format(date);
}

const field = "mt-1 w-full rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] px-3 py-2";
const localIso = value => value ? new Date(value).toISOString() : "";
const sourceLabels = {
  sensor: "Cảm biến", ups: "UPS", "edge-v2": "Edge V2", waterbench: "WaterBench",
  rail: "RailCam", relay: "Trạng thái relay", "waterbench-diagnostic": "Chẩn đoán WaterBench",
};
const dataColumns = [
  { key: "measuredAt", label: "Thời gian", render: row => formatArchiveDate(row.measuredAt) },
  { key: "source", label: "Nguồn", render: row => sourceLabels[row.source] ?? row.source },
  { key: "deviceCode", label: "Thiết bị" },
  { key: "sensorCode", label: "Mã trường dữ liệu" },
  { key: "value", label: "Giá trị", render: row => row.unit === "text" ? "—" : row.value },
  { key: "unit", label: "Đơn vị", render: row => row.unit === "text" ? "—" : row.unit },
  { key: "detail", label: "Chi tiết thiết bị", render: row => <span className="break-words">{row.detail || "—"}</span> },
  { key: "pin", label: "Chân", render: row => row.pin < 0 ? "—" : row.pin },
  { key: "eventId", label: "ID mẫu", render: row => <span className="break-all">{row.eventId}</span> },
];

function ArchivePreview({ file, download, backupAction, actionBusy, actionFeedback, reloadToken }) {
  const [seriesKey, setSeriesKey] = useState("");
  const [offset, setOffset] = useState(0);
  const [mode, setMode] = useState("table");
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [column, setColumn] = useState("sensorCode");
  const [match, setMatch] = useState("");
  const [filter, setFilter] = useState({ from: "", to: "", column: "", match: "" });
  const [confirmRestore, setConfirmRestore] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    const [source, deviceCode, sensorCode, unit] = seriesKey ? JSON.parse(seriesKey) : [];
    setPreview(null);
    setLoading(true);
    setError("");
    api.previewKioskArchiveFile(file.id, {
      source, deviceCode, sensorCode, unit, unitless: unit === "", offset, ...filter, from: localIso(filter.from), to: localIso(filter.to),
    }, abort.signal)
      .then(value => { if (!abort.signal.aborted) setPreview(value); })
      .catch(err => { if (!abort.signal.aborted) setError(err.message); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [file.id, seriesKey, offset, filter, reloadToken]);
  const groups = preview?.available
    .filter((item, index, all) => all.findIndex(other =>
      other.source === item.source && other.deviceCode === item.deviceCode && other.sensorCode === item.sensorCode && other.unit === item.unit) === index) ?? [];
  const columns = preview?.structure?.some(group => group.fields.some(item => item.name === "detail"))
    ? dataColumns
    : dataColumns.filter(item => item.key !== "detail" || item.key === column);
  const visibleGroups = mode === "chart" ? groups.filter(item => item.unit !== "text") : groups;

  return <section className="mt-4 space-y-3 rounded-lg border border-[#c9dfd9] p-4" aria-label="Nội dung file HDF5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="break-all font-semibold">{file.fileName}</h3>
      <button type="button" className="system-secondary-button" onClick={() => download(file)}>Tải file gốc</button>
      {file.backupStatus === "verified" &&
        <button type="button" className="system-secondary-button" onClick={() => download(file, true)}>Tải bản sao Drive</button>}
      {file.backupStatus === "failed" &&
        <button type="button" className="system-secondary-button" disabled={actionBusy}
          onClick={() => backupAction(file, "retry")}>Thử lại sao lưu</button>}
      {file.backupStatus === "verified" &&
        <button type="button" className="system-secondary-button" disabled={actionBusy}
          onClick={() => setConfirmRestore(true)}>Khôi phục về MinIO</button>}
    </div>
    {confirmRestore && <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#f7fbfa] p-3">
      <p>Ghi bản sao Drive đã xác minh vào vị trí file này trên MinIO?</p>
      <button type="button" className="system-primary-button" disabled={actionBusy} onClick={() => {
        setConfirmRestore(false);
        backupAction(file, "restore");
      }}>Xác nhận khôi phục</button>
      <button type="button" className="system-secondary-button" onClick={() => setConfirmRestore(false)}>Hủy</button>
    </div>}
    {actionBusy && <p role="status" className="text-sm">Đang xử lý bản sao Drive…</p>}
    {actionFeedback?.id === file.id && <p role={actionFeedback.error ? "alert" : "status"}
      className={actionFeedback.error ? "text-sm text-red-700" : "text-sm"}>{actionFeedback.message}</p>}
    <div className="flex flex-wrap items-end gap-2">
      <label className="min-w-52">Trường dữ liệu<select className={field} value={seriesKey}
        onChange={event => { setSeriesKey(event.target.value); setOffset(0); }}>
        <option value="">Tất cả trường</option>
        {visibleGroups.map(item => {
          const key = JSON.stringify([item.source, item.deviceCode, item.sensorCode, item.unit]);
          return <option key={key} value={key}>{sourceLabels[item.source]} · {item.deviceCode} · {item.sensorCode} · {item.unit === "text" ? "Văn bản" : item.unit || "—"}</option>;
        })}
      </select></label>
      <button type="button" className="system-secondary-button" aria-pressed={mode === "table"}
        onClick={() => setMode("table")}>Bảng dữ liệu</button>
      <button type="button" className="system-secondary-button" aria-pressed={mode === "chart"}
        onClick={() => {
          if (seriesKey && JSON.parse(seriesKey)[3] === "text") {
            setSeriesKey("");
            setOffset(0);
          }
          setMode("chart");
        }}>Biểu đồ</button>
      <button type="button" className="system-secondary-button" aria-pressed={mode === "structure"}
        onClick={() => setMode("structure")}>Cấu trúc HDF5</button>
    </div>
    {mode !== "structure" && <form className="flex flex-wrap items-end gap-3" onSubmit={event => {
      event.preventDefault();
      setOffset(0);
      setFilter({ from, to, column, match });
    }}>
      <label>Mẫu từ<input className={field} type="datetime-local" value={from} max={to || undefined}
        onChange={event => setFrom(event.target.value)} /></label>
      <label>Mẫu đến<input className={field} type="datetime-local" value={to} min={from || undefined}
        onChange={event => setTo(event.target.value)} /></label>
      <label>Cột dữ liệu<select className={field} value={column} onChange={event => setColumn(event.target.value)}>
        {columns.slice(1).map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
      </select></label>
      <label>Giá trị lọc<input className={field} value={match} maxLength={256}
        onChange={event => setMatch(event.target.value)} /></label>
      <button type="submit" className="system-primary-button">Áp dụng lọc</button>
    </form>}
    <SystemState loading={loading} error={error}>
      {preview && mode === "structure" && <DataTable
        rows={(preview.structure ?? []).flatMap(group => group.fields.map(item => ({
          ...item, path: group.path, id: group.path + "/" + item.name,
        })))} empty="Chưa có thông tin cấu trúc file." columns={[
          { key: "path", label: "Nhóm" },
          { key: "name", label: "Tên trường" },
          { key: "type", label: "Kiểu dữ liệu", render: row => row.encoding ? row.type + " · " + row.encoding : row.type },
          { key: "dimensions", label: "Kích thước", render: row => row.dimensions.length ? row.dimensions.join(" × ") : "Vô hướng" },
        ]} />}
      {preview && mode !== "structure" && (mode === "table" ? <>
        <DataTable rows={preview.rows.map((row, index) => ({ ...row, id: row.eventId + ":" + index }))}
          empty="Không có dữ liệu phù hợp." columns={columns} />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span>{preview.count ? offset + 1 : 0}–{offset + preview.rows.length} / {preview.count} mẫu</span>
          <button type="button" className="system-secondary-button" disabled={offset === 0}
            onClick={() => setOffset(previous => Math.max(0, previous - preview.pageSize))}>Trước</button>
          <button type="button" className="system-secondary-button" disabled={offset + preview.pageSize >= preview.count}
            onClick={() => setOffset(previous => previous + preview.pageSize)}>Sau</button>
        </div>
      </> : <div className="space-y-4">
        {!preview.series.length && <p>Không có số đo để vẽ biểu đồ.</p>}
        {!seriesKey && visibleGroups.length > preview.series.length &&
          <p className="text-sm text-[#526f79]">Chọn trường dữ liệu để xem chuỗi chưa hiện bên dưới.</p>}
        {preview.series.map(series => <div key={JSON.stringify([series.source, series.deviceCode, series.sensorCode, series.unit])}>
          <p className="text-sm font-semibold">{sourceLabels[series.source]} · {series.deviceCode} · {series.sensorCode} {series.unit && " · " + series.unit}</p>
          {series.sampled && <p className="text-xs text-[#526f79]">Biểu đồ hiển thị mẫu rút gọn. Bảng và file gốc chứa đủ số đo.</p>}
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series.points.map(point => ({ ...point, time: Date.parse(point.measuredAt) }))}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" type="number" domain={["dataMin", "dataMax"]}
                  tickFormatter={time => new Date(time).toLocaleTimeString("vi-VN")} />
                <YAxis unit={series.unit ? " " + series.unit : ""} />
                <Tooltip labelFormatter={time => formatArchiveDate(new Date(time).toISOString())} />
                <Line type="linear" dataKey="value" name="Giá trị" stroke="#13796e"
                  dot={series.points.length === 1} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>)}
      </div>)}
    </SystemState>
  </section>;
}

ArchivePreview.propTypes = {
  file: PropTypes.shape({
    id: PropTypes.string.isRequired,
    fileName: PropTypes.string.isRequired,
    backupStatus: PropTypes.string,
  }).isRequired,
  download: PropTypes.func.isRequired,
  backupAction: PropTypes.func.isRequired,
  actionBusy: PropTypes.bool.isRequired,
  actionFeedback: PropTypes.shape({ id: PropTypes.string, message: PropTypes.string, error: PropTypes.bool }),
  reloadToken: PropTypes.number.isRequired,
};

export default function Hdf5FilesPanel() {
  const [params] = useSearchParams();
  const [areaId, setAreaId] = useState(() => params.get("areaId") ?? "");
  const [areas, setAreas] = useState([]);
  const [kiosks, setKiosks] = useState([]);
  const [kioskId, setKioskId] = useState(() => params.get("kioskId") ?? "");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [source, setSource] = useState("");
  const [receivedFrom, setReceivedFrom] = useState("");
  const [receivedTo, setReceivedTo] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [downloadError, setDownloadError] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);
  const [previewReload, setPreviewReload] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    api.getDeviceLocations().then(value => {
      if (active) setAreas(value);
    }).catch(err => { if (active) setLookupError(err.message); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!areaId) return;
    const abort = new AbortController();
    api.getKiosks(areaId, abort.signal).then(value => {
      if (!abort.signal.aborted) setKiosks(value);
    }).catch(err => { if (!abort.signal.aborted) setLookupError(err.message); });
    return () => abort.abort();
  }, [areaId]);
  useEffect(() => {
    if (!areaId) return;
    const abort = new AbortController();
    setError("");
    if ((from && to && from > to) || (receivedFrom && receivedTo && receivedFrom > receivedTo)) {
      setError("Thời điểm bắt đầu phải trước hoặc bằng thời điểm kết thúc.");
      setLoading(false);
      return;
    }
    setLoading(true);
    api.getKioskArchiveFiles({
      farmingAreaId: areaId, kioskId, source, from: localIso(from), to: localIso(to), page,
      receivedFrom: localIso(receivedFrom), receivedTo: localIso(receivedTo),
    }, abort.signal).then(value => {
      if (!abort.signal.aborted) setResult(value);
    }).catch(err => {
      if (!abort.signal.aborted) setError(err.message);
    }).finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [areaId, kioskId, source, from, to, receivedFrom, receivedTo, page, revision]);

  function resetList() {
    setPage(1);
    setSelected(null);
    setResult(null);
  }

  async function download(file, backup = false) {
    setDownloadError("");
    try {
      const blob = await api.downloadKioskArchiveFile(file.id, backup);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { setDownloadError(err.message); }
  }

  async function backupAction(file, action) {
    setActionBusy(true);
    setActionFeedback(null);
    try {
      if (action === "retry") {
        await api.retryKioskArchiveBackup(file.id);
        setSelected(current => current?.id === file.id ? { ...current, backupStatus: "pending" } : current);
        setActionFeedback({ id: file.id, message: "Đã đưa file vào hàng đợi sao lưu Drive." });
      } else {
        await api.restoreKioskArchiveBackup(file.id);
        setActionFeedback({ id: file.id, message: "Đã khôi phục và xác minh file trên MinIO." });
        setPreviewReload(value => value + 1);
      }
      setRevision(value => value + 1);
    } catch (err) { setActionFeedback({ id: file.id, message: err.message, error: true }); }
    finally { setActionBusy(false); }
  }

  const selectedFile = result?.items.find(row => row.id === selected?.id) ?? selected;

  return <Panel title="File HDF5 của Kiosk">
    <div className="grid gap-3 md:grid-cols-4">
      <label>Khu nuôi<select className={field} value={areaId}
        onChange={event => {
          setAreaId(event.target.value); setKioskId(""); setKiosks([]);
          setLookupError(""); setError(""); resetList();
        }}>
        <option value="">Chọn khu</option>
        {areas.map(area => <option value={area.id} key={area.id}>{area.name || area.code}</option>)}
      </select></label>
      <label>Kiosk<select className={field} value={kioskId} disabled={!areaId}
        onChange={event => { setKioskId(event.target.value); resetList(); }}>
        <option value="">Tất cả Kiosk</option>
        {kiosks.map(kiosk => <option value={kiosk.id} key={kiosk.id}>{kiosk.code} · {kiosk.name}</option>)}
      </select></label>
      <label>Nguồn dữ liệu<select className={field} value={source}
        onChange={event => { setSource(event.target.value); resetList(); }}>
        <option value="">Tất cả nguồn</option>
        {Object.entries(sourceLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label>Mẫu từ<input className={field} type="datetime-local" value={from}
        onChange={event => { setFrom(event.target.value); resetList(); }} /></label>
      <label>Mẫu đến<input className={field} type="datetime-local" value={to}
        onChange={event => { setTo(event.target.value); resetList(); }} /></label>
      <label>Nhận file từ<input className={field} type="datetime-local" value={receivedFrom}
        onChange={event => { setReceivedFrom(event.target.value); resetList(); }} /></label>
      <label>Nhận file đến<input className={field} type="datetime-local" value={receivedTo}
        onChange={event => { setReceivedTo(event.target.value); resetList(); }} /></label>
    </div>
    {lookupError && <p role="alert" className="mt-2 text-sm text-red-700">{lookupError}</p>}
    {downloadError && <p role="alert" className="mt-2 text-sm text-red-700">{downloadError}</p>}
    {areaId && <div className="mt-3">
      <button type="button" className="mb-2 system-secondary-button" disabled={loading}
        onClick={() => setRevision(value => value + 1)}>Làm mới danh sách</button>
      <SystemState loading={loading} error={error} onRetry={() => setRevision(value => value + 1)}>
        {result && <>
          {source && result.hasUnindexedFiles && <p className="mb-2 text-sm text-[#526f79]">
            Hệ thống đang cập nhật nguồn của một số file cũ. Làm mới để xem thêm kết quả.
          </p>}
          <DataTable rows={result.items} empty="Chưa có file HDF5 trong khoảng đã chọn." columns={[
            { key: "fileName", label: "File", render: row => <span className="break-all">{row.fileName}</span> },
            { key: "kioskCode", label: "Kiosk" },
            { key: "fromUtc", label: "Từ", render: row => formatArchiveDate(row.fromUtc) },
            { key: "toUtc", label: "Đến", render: row => formatArchiveDate(row.toUtc) },
            { key: "createdAt", label: "BE nhận lúc", render: row => formatArchiveDate(row.createdAt) },
            { key: "sources", label: "Nguồn", render: row => row.sourceIndexed
              ? row.sources.map(key => sourceLabels[key] ?? key).join(", ") : "Chờ xác định" },
            { key: "sampleCount", label: "Số mẫu" },
            { key: "fileSizeBytes", label: "Dung lượng", render: row => formatBytes(row.fileSizeBytes) },
            { key: "backupStatus", label: "Sao lưu Drive", render: row => ({
              verified: "Đã kiểm tra bản sao", failed: "Lỗi · sẽ thử lại",
              pending: "Đang chờ", disabled: "Chưa bật",
            })[row.backupStatus] ?? "—" },
            { key: "actions", label: "Thao tác", render: row => <div className="flex gap-2">
              <button type="button" className="system-secondary-button" onClick={() => setSelected(row)}>Xem</button>
              <button type="button" className="system-secondary-button" onClick={() => download(row)}>Tải</button>
            </div> },
          ]} />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span>Trang {page} · {result.count} file</span>
            <button type="button" className="system-secondary-button" disabled={page === 1}
              onClick={() => setPage(value => value - 1)}>Trước</button>
            <button type="button" className="system-secondary-button" disabled={page * result.pageSize >= result.count}
              onClick={() => setPage(value => value + 1)}>Sau</button>
          </div>
        </>}
      </SystemState>
      {selectedFile && <ArchivePreview key={selectedFile.id} file={selectedFile} download={download}
        backupAction={backupAction} actionBusy={actionBusy} actionFeedback={actionFeedback} reloadToken={previewReload} />}
    </div>}
  </Panel>;
}
