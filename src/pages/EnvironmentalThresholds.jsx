// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.

import PropTypes from "prop-types";
import { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw, Save, Trash2, X } from "lucide-react";
import alertThresholdService from "../services/alertThresholdService";
import farmingService from "../services/farmingService";
import authService from "../services/authService";
import {FARM_ADMINISTRATOR_ROLE} from "../constants/roles";
import {useSearchParams} from "react-router-dom";
import useSelectedArea from "../hooks/useSelectedArea";

const panel = "rounded-xl border border-[#dcebe8] bg-[#ffffff] p-5";
const field = "w-full rounded-lg border border-[#c9dfd9] bg-[#edf6f5] px-3 py-2 text-sm text-[#153b56] outline-none focus:border-[#147e75]";
const action = "rounded-lg bg-[#147e75] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40";

const emptyForm = {
  farmingAreaId: "",
  sensorType: "",
  minValue: "",
  maxValue: "",
  severity: "Warning",
  isActive: true,
};

function SensorOverrides({canEdit,initialId,areaId}){
  const [rows,setRows]=useState([]),[id,setId]=useState(initialId||""),[min,setMin]=useState(""),[max,setMax]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const load=useCallback(async()=>{setLoading(true);setError("");try{const all=await alertThresholdService.getSensors();const data=areaId?all.filter(s=>s.farmingAreaId===areaId):all;setRows(data);setId(old=>data.some(s=>s.id===old)?old:"");}catch(e){setError(e.message);}finally{setLoading(false);}},[areaId]);
  useEffect(()=>{load();},[load]);
  useEffect(()=>{let active=true;setMin("");setMax("");setError("");if(id)alertThresholdService.getSensorThreshold(id).then(v=>{if(active){setMin(v.minThreshold??"");setMax(v.maxThreshold??"");}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[id]);
  const save=async(reset=false)=>{if(!id||!canEdit||busy)return;if(reset&&!window.confirm("Bỏ ngưỡng riêng, sử dụng ngưỡng chung?"))return;const a=Number(min),b=Number(max);if(!reset&&(min===""||max===""||!Number.isFinite(a)||!Number.isFinite(b)||a>=b)){setError("Nhập đủ min/max và min < max.");return;}setBusy(true);setError("");setNotice("");try{const v=await alertThresholdService.setSensorThreshold(id,{minThreshold:reset?null:a,maxThreshold:reset?null:b});setMin(v.minThreshold??"");setMax(v.maxThreshold??"");setNotice("Đã lưu ngưỡng Sensor.");}catch(e){setError(e.message);}finally{setBusy(false);}};
  const selected=rows.find(s=>s.id===id);
  return <section className={panel}><h2 className="text-lg font-semibold">Ngưỡng riêng theo Sensor</h2><p className="my-2 text-sm text-[#416573]">Chỉ Sensor thuộc khu được phân quyền. Ngưỡng riêng ưu tiên hơn ngưỡng chung; bỏ cả hai giá trị để dùng ngưỡng chung.</p>{error&&<p role="alert" className="text-red-400">{error}</p>}{notice&&<p role="status" className="text-[#147e75]">{notice}</p>}<div className="grid gap-3 md:grid-cols-3"><label>Sensor<select className={field} disabled={loading||busy} value={id} onChange={e=>{setId(e.target.value);setNotice("");}}><option value="">Chọn Sensor</option>{rows.map(s=><option key={s.id} value={s.id}>{s.sensorCode} · {s.name||s.sensorType}</option>)}</select></label><label>Min ({selected?.unit||"—"})<input className={field} disabled={!id||!canEdit||busy} type="number" step="any" value={min} onChange={e=>setMin(e.target.value)}/></label><label>Max ({selected?.unit||"—"})<input className={field} disabled={!id||!canEdit||busy} type="number" step="any" value={max} onChange={e=>setMax(e.target.value)}/></label></div><div className="mt-3 flex flex-wrap gap-2">{canEdit&&<><button type="button" className={action} disabled={!id||busy} onClick={()=>save(false)}>Lưu ngưỡng riêng</button><button type="button" className="rounded-lg border border-[#c9dfd9] px-3 py-2" disabled={!id||busy} onClick={()=>save(true)}>Dùng ngưỡng chung</button></>}<button type="button" className="rounded-lg border border-[#c9dfd9] px-3 py-2" disabled={loading||busy} onClick={load}>Làm mới danh mục</button></div></section>;
}
SensorOverrides.propTypes={canEdit:PropTypes.bool.isRequired,initialId:PropTypes.string,areaId:PropTypes.string};
export default function EnvironmentalThresholds() {
  // 2026-12-02 (+07): theo khu đã chọn ở thanh trên: lọc danh sách ngưỡng, sensor, và tự chọn khu khi tạo ngưỡng mới.
  const { selectedAreaId } = useSelectedArea();
  const [params]=useSearchParams();
  const canEdit=[FARM_ADMINISTRATOR_ROLE,"FarmOwner"].includes(authService.getStoredUser()?.role);
  const [thresholds, setThresholds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  // 2026-12-01 13:56 (+07): loại cảm biến chọn từ cảm biến của trại (ngưỡng so khớp đúng từng chữ).
  const [sensors, setSensors] = useState([]);
  const [sensorError, setSensorError] = useState("");
  // 2026-12-01 14:00 (+07): máy chủ bắt buộc ngưỡng gắn khu, nên chọn khu rồi mới chọn loại.
  const [areas, setAreas] = useState([]);
  useEffect(() => {
    alertThresholdService.getSensors().then(setSensors).catch((e) => setSensorError(e.message));
    farmingService.getAreas().then(setAreas).catch((e) => setSensorError(e.message));
  }, []);
  const typeCounts = sensors
    .filter((s) => s.sensorType && s.farmingAreaId === form.farmingAreaId)
    .reduce((map, s) => map.set(s.sensorType, (map.get(s.sensorType) || 0) + 1), new Map());

  const shownThresholds = selectedAreaId ? thresholds.filter((item) => item.farmingAreaId === selectedAreaId) : thresholds;
  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await alertThresholdService.getAll();
      setThresholds(data);
    } catch (err) {
      setError(err.message || "Không tải được cấu hình.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const change = (name, value) => {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const startCreate = () => {
    setEditingId("new");
    setForm({ ...emptyForm, farmingAreaId: selectedAreaId || (areas.length === 1 ? areas[0].id : "") });
    setError("");
    setNotice("");
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setForm({
      farmingAreaId: item.farmingAreaId || "",
      sensorType: item.sensorType,
      minValue: String(item.minValue),
      maxValue: String(item.maxValue),
      severity: item.severity,
      isActive: Boolean(item.isActive),
    });
    setError("");
    setNotice("");
  };

  const handleSave = async (event) => {
    event.preventDefault();

    const minValue = Number(form.minValue);
    const maxValue = Number(form.maxValue);

    if (editingId === "new" && !form.farmingAreaId) {
      setError("Chọn khu nuôi.");
      return;
    }

    if (
      !form.sensorType.trim() ||
      form.minValue === "" ||
      form.maxValue === "" ||
      !Number.isFinite(minValue) ||
      !Number.isFinite(maxValue) ||
      minValue >= maxValue
    ) {
      setError("SensorType bắt buộc và Min phải nhỏ hơn Max.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");

    try {
      if (editingId === "new") {
        await alertThresholdService.create({
          farmingAreaId: form.farmingAreaId,
          sensorType: form.sensorType.trim(),
          minValue,
          maxValue,
          severity: form.severity,
        });
      } else {
        await alertThresholdService.update(editingId, {
          minValue,
          maxValue,
          severity: form.severity,
          isActive: form.isActive,
        });
      }

      setEditingId(null);
      await load();
      setNotice("Đã lưu cấu hình trên Backend.");
    } catch (err) {
      setError(err.message || "Không thể lưu cấu hình.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Xóa ngưỡng ${item.sensorType}?`)) {
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");

    try {
      await alertThresholdService.remove(item.id);
      await load();
      setNotice("Đã xóa cấu hình ngưỡng.");
    } catch (err) {
      setError(err.message || "Không thể xóa.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-[1500px] space-y-5 text-[#153b56]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">
            Environmental Thresholds
          </h1>
          <p className="mt-2 text-sm text-[#526f79]">
            Cấu hình ngưỡng cảnh báo cảm biến realtime.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            className={field}
            onClick={load}
            disabled={loading || busy}
          >
            <RefreshCw size={16} className="mr-2 inline" />
            Refresh
          </button>

          <button
            className={action}
            onClick={startCreate}
            disabled={busy||!canEdit}
          >
            <Plus size={16} className="mr-2 inline" />
            Add Threshold
          </button>
        </div>
      </div>

      <div className={`${panel} text-sm text-[#416573]`}>
        Các ngưỡng trong trang này áp dụng theo SensorType.
        Backend ưu tiên MinThreshold và MaxThreshold riêng
        của cảm biến nếu đã cấu hình.
      </div>

      <SensorOverrides canEdit={canEdit} initialId={params.get("sensorId")} areaId={selectedAreaId||""}/>

      {error && (
        <div role="alert" className="rounded-lg border border-red-500/40 p-3 text-red-400">
          {error}
        </div>
      )}

      {notice && (
        <div role="status" className="rounded-lg border border-[#147e75]/40 p-3 text-[#147e75]">
          {notice}
        </div>
      )}

      {editingId && (
        <form onSubmit={handleSave} className={`${panel} space-y-4`}>
          <div className="flex justify-between">
            <h2 className="text-lg font-semibold">
              {editingId === "new" ? "Create Threshold" : "Edit Threshold"}
            </h2>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-5">
            <label className="space-y-2 text-sm">
              <span>Khu nuôi</span>
              <select
                className={field}
                required={editingId === "new"}
                disabled={editingId !== "new"}
                value={form.farmingAreaId}
                onChange={(e) => setForm((old) => ({ ...old, farmingAreaId: e.target.value, sensorType: "" }))}
              >
                <option value="">{areas.length ? "Chọn khu" : "Chưa có khu nuôi"}</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name || a.code}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-2 text-sm">
              <span>Sensor Type</span>
              <select
                className={field}
                required
                disabled={editingId !== "new"}
                value={form.sensorType}
                onChange={(e) => change("sensorType", e.target.value)}
              >
                <option value="">
                  {typeCounts.size || !form.farmingAreaId ? "Chọn loại cảm biến" : "Khu chưa có cảm biến"}
                </option>
                {editingId !== "new" && form.sensorType && !typeCounts.has(form.sensorType) && (
                  <option value={form.sensorType}>{form.sensorType}</option>
                )}
                {[...typeCounts].map(([type, count]) => (
                  <option key={type} value={type}>
                    {type} · {count} cảm biến
                  </option>
                ))}
              </select>
              {sensorError && <span role="alert" className="block text-red-400">{sensorError}</span>}
            </label>

            <label className="space-y-2 text-sm">
              <span>Min Value</span>
              <input
                type="number"
                step="any"
                required
                className={field}
                value={form.minValue}
                onChange={(e) => change("minValue", e.target.value)}
              />
            </label>

            <label className="space-y-2 text-sm">
              <span>Max Value</span>
              <input
                type="number"
                step="any"
                required
                className={field}
                value={form.maxValue}
                onChange={(e) => change("maxValue", e.target.value)}
              />
            </label>

            <label className="space-y-2 text-sm">
              <span>Severity</span>
              <select
                className={field}
                value={form.severity}
                onChange={(e) => change("severity", e.target.value)}
              >
                <option value="Warning">Warning</option>
                <option value="Critical">Critical</option>
              </select>
            </label>
          </div>

          {editingId !== "new" && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => change("isActive", e.target.checked)}
              />
              Active
            </label>
          )}

          <button type="submit" className={action} disabled={busy}>
            <Save size={16} className="mr-2 inline" />
            Save Changes
          </button>
        </form>
      )}

      <section className={`${panel} overflow-x-auto`}>
        {loading ? (
          <p>Loading thresholds...</p>
        ) : shownThresholds.length === 0 ? (
          <p className="text-[#526f79]">
            Backend chưa có cấu hình ngưỡng nào.
          </p>
        ) : (
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#dcebe8] text-[#526f79]">
                <th className="p-3">Sensor Type</th>
                <th className="p-3">Min</th>
                <th className="p-3">Max</th>
                <th className="p-3">Severity</th>
                <th className="p-3">Status</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>

            <tbody>
              {shownThresholds.map((item) => (
                <tr key={item.id} className="border-b border-[#dcebe8]">
                  <td className="p-3 font-medium">{item.sensorType}</td>
                  <td className="p-3">{item.minValue}</td>
                  <td className="p-3">{item.maxValue}</td>
                  <td className="p-3">{item.severity}</td>
                  <td className="p-3">
                    <span className={item.isActive ? "text-[#147e75]" : "text-[#526f79]"}>
                      {item.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="space-x-4 whitespace-nowrap p-3">
                    <button
                      className="text-[#147e75]"
                      disabled={busy||!canEdit}
                      onClick={() => startEdit(item)}
                    >
                      Edit
                    </button>
                    <button
                      className="text-red-400"
                      disabled={busy||!canEdit}
                      onClick={() => handleDelete(item)}
                    >
                      <Trash2 size={15} className="inline" /> Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
