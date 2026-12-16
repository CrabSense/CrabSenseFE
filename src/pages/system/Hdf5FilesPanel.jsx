import PropTypes from "prop-types";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DataTable, Panel, SystemState } from "../../components/system/SystemChrome";
import api from "../../services/systemAdminService";
import { formatBytes, formatWhen } from "./deviceModel";

const field = "mt-1 w-full rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] px-3 py-2";
const localIso = value => value ? new Date(value).toISOString() : "";
const sourceLabels = { sensor: "Cảm biến", ups: "UPS", "edge-v2": "Edge V2", waterbench: "WaterBench" };

function ArchivePreview({ file, download }) {
  const [seriesKey, setSeriesKey] = useState("");
  const [offset, setOffset] = useState(0);
  const [mode, setMode] = useState("table");
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const abort = new AbortController();
    const [source, deviceCode, sensorCode, unit] = seriesKey ? JSON.parse(seriesKey) : [];
    setPreview(null);
    setLoading(true);
    setError("");
    api.previewKioskArchiveFile(file.id, { source, deviceCode, sensorCode, unit, unitless: unit === "", offset }, abort.signal)
      .then(value => { if (!abort.signal.aborted) setPreview(value); })
      .catch(err => { if (!abort.signal.aborted) setError(err.message); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [file.id, seriesKey, offset]);
  const groups = preview?.available
    .filter((item, index, all) => all.findIndex(other =>
      other.source === item.source && other.deviceCode === item.deviceCode && other.sensorCode === item.sensorCode && other.unit === item.unit) === index) ?? [];

  return <section className="mt-4 space-y-3 rounded-lg border border-[#c9dfd9] p-4" aria-label="Nội dung file HDF5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="break-all font-semibold">{file.fileName}</h3>
      <button type="button" className="system-secondary-button" onClick={() => download(file)}>Tải file gốc</button>
      {file.backupStatus === "verified" &&
        <button type="button" className="system-secondary-button" onClick={() => download(file, true)}>Tải bản sao Drive</button>}
    </div>
    <div className="flex flex-wrap items-end gap-2">
      <label className="min-w-52">Cảm biến<select className={field} value={seriesKey}
        onChange={event => { setSeriesKey(event.target.value); setOffset(0); }}>
        <option value="">Tất cả cảm biến</option>
        {groups.map(item => {
          const key = JSON.stringify([item.source, item.deviceCode, item.sensorCode, item.unit]);
          return <option key={key} value={key}>{sourceLabels[item.source]} · {item.deviceCode} · {item.sensorCode} · {item.unit || "—"}</option>;
        })}
      </select></label>
      <button type="button" className="system-secondary-button" aria-pressed={mode === "table"}
        onClick={() => setMode("table")}>Bảng dữ liệu</button>
      <button type="button" className="system-secondary-button" aria-pressed={mode === "chart"}
        onClick={() => setMode("chart")}>Biểu đồ</button>
    </div>
    <SystemState loading={loading} error={error}>
      {preview && (mode === "table" ? <>
        <DataTable rows={preview.rows.map((row, index) => ({ ...row, id: row.eventId + ":" + index }))}
          empty="Không có số đo phù hợp." columns={[
            { key: "measuredAt", label: "Thời gian", render: row => formatWhen(row.measuredAt) },
            { key: "source", label: "Nguồn", render: row => sourceLabels[row.source] ?? row.source },
            { key: "deviceCode", label: "Thiết bị" },
            { key: "sensorCode", label: "Mã cảm biến" },
            { key: "value", label: "Giá trị" },
            { key: "unit", label: "Đơn vị" },
            { key: "pin", label: "Chân", render: row => row.pin < 0 ? "—" : row.pin },
            { key: "eventId", label: "ID mẫu", render: row => <span className="break-all">{row.eventId}</span> },
          ]} />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span>{preview.count ? offset + 1 : 0}–{offset + preview.rows.length} / {preview.count} mẫu</span>
          <button type="button" className="system-secondary-button" disabled={offset === 0}
            onClick={() => setOffset(previous => Math.max(0, previous - preview.pageSize))}>Trước</button>
          <button type="button" className="system-secondary-button" disabled={offset + preview.pageSize >= preview.count}
            onClick={() => setOffset(previous => previous + preview.pageSize)}>Sau</button>
        </div>
      </> : <div className="space-y-4">
        {!preview.series.length && <p>Không có số đo để vẽ biểu đồ.</p>}
        {!seriesKey && groups.length > preview.series.length &&
          <p className="text-sm text-[#526f79]">Chọn cảm biến để xem nhóm dữ liệu chưa hiện bên dưới.</p>}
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
                <Tooltip labelFormatter={time => formatWhen(new Date(time).toISOString())} />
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

export default function Hdf5FilesPanel() {
  const [params] = useSearchParams();
  const [areaId, setAreaId] = useState(() => params.get("areaId") ?? "");
  const [areas, setAreas] = useState([]);
  const [kiosks, setKiosks] = useState([]);
  const [kioskId, setKioskId] = useState(() => params.get("kioskId") ?? "");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [downloadError, setDownloadError] = useState("");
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
    if (from && to && from > to) {
      setError("Thời điểm bắt đầu phải trước hoặc bằng thời điểm kết thúc.");
      setLoading(false);
      return;
    }
    setLoading(true);
    api.getKioskArchiveFiles({
      farmingAreaId: areaId, kioskId, from: localIso(from), to: localIso(to), page,
    }, abort.signal).then(value => {
      if (!abort.signal.aborted) setResult(value);
    }).catch(err => {
      if (!abort.signal.aborted) setError(err.message);
    }).finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [areaId, kioskId, from, to, page, revision]);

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
      <label>Từ thời điểm<input className={field} type="datetime-local" value={from}
        onChange={event => { setFrom(event.target.value); resetList(); }} /></label>
      <label>Đến thời điểm<input className={field} type="datetime-local" value={to}
        onChange={event => { setTo(event.target.value); resetList(); }} /></label>
    </div>
    {lookupError && <p role="alert" className="mt-2 text-sm text-red-700">{lookupError}</p>}
    {downloadError && <p role="alert" className="mt-2 text-sm text-red-700">{downloadError}</p>}
    {areaId && <div className="mt-3">
      <button type="button" className="mb-2 system-secondary-button" disabled={loading}
        onClick={() => setRevision(value => value + 1)}>Làm mới danh sách</button>
      <SystemState loading={loading} error={error} onRetry={() => setRevision(value => value + 1)}>
        {result && <>
          <DataTable rows={result.items} empty="Chưa có file HDF5 trong khoảng đã chọn." columns={[
            { key: "fileName", label: "File", render: row => <span className="break-all">{row.fileName}</span> },
            { key: "kioskCode", label: "Kiosk" },
            { key: "fromUtc", label: "Từ", render: row => formatWhen(row.fromUtc) },
            { key: "toUtc", label: "Đến", render: row => formatWhen(row.toUtc) },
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
      {selected && <ArchivePreview key={selected.id} file={selected} download={download} />}
    </div>}
  </Panel>;
}

ArchivePreview.propTypes = {
  file: PropTypes.shape({
    id: PropTypes.string.isRequired, fileName: PropTypes.string.isRequired, backupStatus: PropTypes.string,
  }).isRequired,
  download: PropTypes.func.isRequired,
};
