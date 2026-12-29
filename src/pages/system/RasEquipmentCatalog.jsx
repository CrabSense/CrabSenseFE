import { useCallback, useEffect, useState } from "react";
import fetchAPI from "../../services/api";

const blank = { code: "", name: "", type: "PUMP", model: "", voltageV: "", ratedPowerW: "", ratedFlowLph: "", speedLevels: "", isActive: true };
const kinds = ["PUMP", "AIR_PUMP", "WASH_PUMP", "SKIMMER_PUMP", "DRUM_MOTOR", "INLET_VALVE", "DRAIN_VALVE", "VALVE", "UV", "OZONE", "HEATER", "OTHER"];
const kindNames = { PUMP: "Bơm nước", AIR_PUMP: "Máy sục khí", WASH_PUMP: "Bơm xịt rửa", SKIMMER_PUMP: "Bơm tách bọt", DRUM_MOTOR: "Động cơ drum", INLET_VALVE: "Van cấp nước", DRAIN_VALVE: "Van xả nước", VALVE: "Van", UV: "Đèn UV", OZONE: "Máy ozone", HEATER: "Bộ gia nhiệt", OTHER: "Thiết bị khác" };
const field = "min-w-0 w-full rounded-lg border border-[#c9dfd9] bg-white px-3 py-2 text-sm outline-none focus:border-[#147e75] focus:ring-2 focus:ring-[#147e75]/15";
const formGrid = { gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))" };

export default function RasEquipmentCatalog() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const response = await fetchAPI("/ras/equipment-catalog", { cache: "no-store" });
      if (!response.success) throw new Error(response.message);
      setItems(response.data ?? []);
      setError("");
    } catch (cause) { setError(cause.response?.status === 404
      ? "BE đang kết nối chưa có API danh mục thiết bị RAS. Cần triển khai BE theo kế hoạch trước khi cấu hình thiết bị."
      : cause.message || "Không tải được danh mục thiết bị RAS."); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      const payload = { ...form,
        voltageV: form.voltageV === "" ? null : Number(form.voltageV),
        ratedPowerW: form.ratedPowerW === "" ? null : Number(form.ratedPowerW),
        ratedFlowLph: form.ratedFlowLph === "" ? null : Number(form.ratedFlowLph),
        speedLevels: form.speedLevels === "" ? null : Number(form.speedLevels) };
      const response = await fetchAPI("/ras/equipment-catalog" + (editing ? "/" + editing : ""), {
        method: editing ? "PUT" : "POST", body: JSON.stringify(payload),
      });
      if (!response.success) throw new Error(response.message);
      setEditing(null); setForm(blank); await load();
    } catch (cause) { setError(cause.message || "Không lưu được thiết bị."); }
    finally { setBusy(false); }
  }

  async function remove(item) {
    if (busy || !window.confirm(`Xóa ${item.code}?`)) return;
    setBusy(true); setError("");
    try {
      const response = await fetchAPI(`/ras/equipment-catalog/${item.id}`, { method: "DELETE" });
      if (!response.success) throw new Error(response.message);
      await load();
    } catch (cause) { setError(cause.message || "Không xóa được thiết bị."); }
    finally { setBusy(false); }
  }

  const set = (key, value) => setForm(old => ({ ...old, [key]: value }));
  return <main className="mx-auto w-full min-w-0 max-w-6xl space-y-5 px-4 py-5 text-[#153b56] sm:px-5">
    <h1 className="text-2xl font-bold">Danh mục thiết bị RAS</h1>
    <p className="text-sm text-[#526f79]">Quản trị hệ thống khai báo mã và thông số. Quản trị trang trại chọn thiết bị để bố trí vào bể.</p>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
    <form onSubmit={save} className="min-w-0 space-y-5 rounded-xl border border-[#c9dfd9] bg-white p-4 sm:p-5">
      <section className="space-y-3">
        <h2 className="font-semibold">Thông tin thiết bị</h2>
        <div className="grid min-w-0 gap-3" style={formGrid}>
          <label className="grid min-w-0 gap-1 text-sm">Mã thiết bị<input className={field} required maxLength={64} value={form.code} onChange={e => set("code", e.target.value)} /></label>
          <label className="grid min-w-0 gap-1 text-sm">Tên thiết bị<input className={field} required maxLength={128} value={form.name} onChange={e => set("name", e.target.value)} /></label>
          <label className="grid min-w-0 gap-1 text-sm">Loại<select className={field} value={form.type} onChange={e => set("type", e.target.value)}>{kinds.map(kind => <option key={kind} value={kind}>{kindNames[kind]}</option>)}</select></label>
          <label className="grid min-w-0 gap-1 text-sm">Model<input className={field} maxLength={128} value={form.model} onChange={e => set("model", e.target.value)} /></label>
        </div>
      </section>
      <section className="space-y-3 border-t border-[#dcebe8] pt-4">
        <h2 className="font-semibold">Thông số kỹ thuật</h2>
        <div className="grid min-w-0 gap-3" style={formGrid}>
          {[["voltageV", "Điện áp (V)"], ["ratedPowerW", "Công suất (W)"], ["ratedFlowLph", "Lưu lượng (L/h)"], ["speedLevels", "Số cấp tốc độ"]].map(([key, label]) =>
            <label key={key} className="grid min-w-0 gap-1 text-sm">{label}<input className={field} type="number" min="0" step={key === "speedLevels" ? "1" : "0.01"} value={form[key]} onChange={e => set(key, e.target.value)} /></label>)}
        </div>
      </section>
      <div className="flex flex-wrap items-center gap-3 border-t border-[#dcebe8] pt-4">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={e => set("isActive", e.target.checked)} />Đang sử dụng</label>
        <button disabled={busy} className="rounded-lg bg-[#147e75] px-4 py-2 text-white disabled:opacity-50">{editing ? "Lưu sửa" : "Thêm thiết bị"}</button>
        {editing && <button type="button" className="rounded-lg border px-4 py-2" onClick={() => { setEditing(null); setForm(blank); }}>Hủy</button>}</div>
    </form>
    <div className="max-w-full overflow-x-auto rounded-xl border border-[#c9dfd9] bg-white"><table className="w-full min-w-[900px] text-left text-sm"><thead><tr className="bg-[#edf6f5]">{["Mã", "Tên", "Loại", "Model", "Điện áp", "Công suất", "Lưu lượng", "Cấp", "Trạng thái", "Thao tác"].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>
      {items.map(item => <tr key={item.id} className="border-t"><td className="p-3 font-semibold">{item.code}</td><td className="p-3">{item.name}</td><td className="p-3">{kindNames[item.type] || item.type}</td><td className="p-3">{item.model || "—"}</td><td className="p-3">{item.voltageV ?? "—"}</td><td className="p-3">{item.ratedPowerW ?? "—"}</td><td className="p-3">{item.ratedFlowLph ?? "—"}</td><td className="p-3">{item.speedLevels ?? "—"}</td><td className="p-3">{item.isAssigned ? "Đã bố trí" : item.isActive ? "Sẵn sàng" : "Ngừng dùng"}</td><td className="whitespace-nowrap p-3"><button className="mr-3 text-[#147e75]" onClick={() => { setEditing(item.id); setForm(Object.fromEntries(Object.keys(blank).map(key => [key, item[key] ?? (key === "isActive" ? true : "")]))); }}>Sửa</button><button className="text-red-700" onClick={() => remove(item)}>Xóa</button></td></tr>)}
      {!items.length && !error && <tr><td colSpan={10} className="p-6 text-center text-[#526f79]">Chưa khai báo thiết bị RAS.</td></tr>}
    </tbody></table></div>
  </main>;
}
