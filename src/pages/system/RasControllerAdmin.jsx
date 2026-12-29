import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import fetchAPI from "../../services/api";
import rasService from "../../services/rasService";
import PhysicalWiring from "../ras/PhysicalWiring";

export default function RasControllerAdmin({ embedded = false }) {
  const [areas, setAreas] = useState([]);
  const [areaId, setAreaId] = useState("");
  const [diagram, setDiagram] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async id => {
    if (!id) { setDiagram(null); return; }
    try { setError(""); setDiagram(await rasService.getDiagram(id)); }
    catch (cause) { setError(cause.message || "Không tải được RAS của khu."); }
  }, []);
  useEffect(() => {
    fetchAPI("/system/ras/areas", { cache: "no-store" }).then(response => {
      if (!response.success) throw new Error(response.message);
      setAreas(response.data ?? []);
    }).catch(cause => setError(cause.message || "Không tải được danh sách khu."));
  }, []);
  useEffect(() => { load(areaId); }, [areaId, load]);
  const execute = async operation => {
    setBusy(true); setError("");
    try { const updated = await operation(areaId); setDiagram(updated); return true; }
    catch (cause) { setError(cause.message || "Không lưu được bộ điều khiển."); return false; }
    finally { setBusy(false); }
  };
  return <main className={`${embedded ? "" : "mx-auto p-5"} max-w-5xl space-y-4 text-[#153b56]`}>
    <h1 className="text-2xl font-bold">Gán Controller vào hệ RAS</h1>
    <p className="text-sm text-[#526f79]">Mỗi khu dùng một hệ RAS và một Device Controller. Thiết bị chưa đấu kênh vẫn hiện trong sơ đồ.</p>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
    <label className="grid max-w-md gap-1 text-sm">Khu nuôi
      <select className="rounded-lg border border-[#c9dfd9] bg-white px-3 py-2" value={areaId}
        onChange={event => setAreaId(event.target.value)}><option value="">Chọn khu</option>
        {areas.map(area => <option key={area.id} value={area.id}>{area.code} · {area.name}</option>)}
      </select>
    </label>
    {!areas.length && !error && <p className="rounded-lg border border-[#c9dfd9] bg-white p-4 text-sm">Chưa có khu nuôi để ghép bộ điều khiển RAS.</p>}
    {diagram && <section className="rounded-xl border border-[#c9dfd9] bg-white p-5">
      <h2 className="font-semibold">{diagram.waterSystemName || "Khu chưa có hệ RAS"}</h2>
      <p className="mt-1 text-sm">{diagram.nodes?.length ?? 0} bể/cụm · {diagram.nodes?.flatMap(node => node.equipment ?? []).length ?? 0} thiết bị</p>
      {(!diagram.nodes?.some(node => node.equipment?.length) || !diagram.flows?.length) &&
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Hệ RAS chưa có đủ bể, thiết bị và đường nước. Quản trị trang trại cần hoàn thành cấu trúc hệ trước khi gắn Controller, SSR và phao.</p>}
      {!!diagram.nodes?.some(node => node.equipment?.length) && !!diagram.flows?.length &&
        <PhysicalWiring diagram={diagram} busy={busy} execute={execute} error={error} />}
    </section>}
  </main>;
}
RasControllerAdmin.propTypes = { embedded: PropTypes.bool };
