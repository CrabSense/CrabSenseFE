import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Panel, SystemPage } from "../../components/system/SystemChrome";
import systemAdminService from "../../services/systemAdminService";
import moltingHistoryService from "../../services/moltingHistoryService";

const field = "rounded-lg border border-[#c9dfd9] bg-white px-3 py-2 text-sm text-[#153b56]";
const button = "rounded-lg border border-[#c9dfd9] px-3 py-2 text-sm text-[#244b60] hover:border-[#147e75] disabled:opacity-40";

function dayInput(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function formatWhen(value) {
  return value ? new Date(value).toLocaleString("vi-VN") : "—";
}

function detectionLabel(type) {
  const value = String(type || "").toLowerCase();
  if (value === "molt") return "Nghi lột";
  if (value === "uncertain") return "Chưa chắc";
  return type || "—";
}

function percent(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return `${Math.round(number * 100)}%`;
}

function areaIdOf(row) {
  return String(row.farmingAreaId ?? row.FarmingAreaId ?? "");
}

function areaNameOf(row) {
  return String(row.areaName ?? row.AreaName ?? "").trim() || areaIdOf(row);
}

export default function MoltingAiHistory() {
  const today = dayInput(new Date());
  const monthAgo = dayInput(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000));
  const [areas, setAreas] = useState([]);
  const [selectedAreaId, setSelectedAreaId] = useState("");
  const [from, setFrom] = useState(monthAgo);
  const [to, setTo] = useState(today);
  const [outcome, setOutcome] = useState("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    systemAdminService.getMonitoringAreas()
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        const mapped = list
          .map((row) => ({ id: areaIdOf(row), name: areaNameOf(row) }))
          .filter((row) => row.id);
        setAreas(mapped);
        if (mapped.length && !selectedAreaId) setSelectedAreaId(mapped[0].id);
      })
      .catch((err) => {
        if (active) setError(err.message || "Không tải được danh sách khu.");
      });
    return () => { active = false; };
  }, []);

  const load = useCallback(async () => {
    if (!selectedAreaId) {
      setRows([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      setRows(await moltingHistoryService.list({
        farmingAreaId: selectedAreaId,
        from,
        to,
        outcome,
        search: appliedSearch,
      }));
    } catch (err) {
      setRows([]);
      setError(err.message || "Không tải được lịch sử AI cua lột.");
    } finally {
      setLoading(false);
    }
  }, [selectedAreaId, from, to, outcome, appliedSearch]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <SystemPage
      title="Lịch sử AI cua lột"
      description="Xem kết quả AI nghi lột và kết quả xác nhận của quản lý: chờ xác nhận, đang lột, cua lột mềm, báo sai hoặc hết 3 giờ."
    >
      <Panel title="Bộ lọc">
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-sm text-[#244b60]">Khu trại
            <select className={`${field} mt-1 block min-w-56`} value={selectedAreaId} onChange={(event) => setSelectedAreaId(event.target.value)}>
              {!areas.length && <option value="">Chưa có khu</option>}
              {areas.map((area) => (
                <option key={area.id} value={area.id}>{area.name}</option>
              ))}
            </select>
          </label>
          <label className="text-sm text-[#244b60]">Từ ngày
            <input className={`${field} mt-1 block`} type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label className="text-sm text-[#244b60]">Đến ngày
            <input className={`${field} mt-1 block`} type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} />
          </label>
          <label className="text-sm text-[#244b60]">Kết quả
            <select className={`${field} mt-1 block`} value={outcome} onChange={(event) => setOutcome(event.target.value)}>
              <option value="">Mọi kết quả</option>
              <option value="pending">Chờ xác nhận</option>
              <option value="molting">Đang lột</option>
              <option value="softshell">Cua lột mềm</option>
              <option value="rejected">Báo sai</option>
              <option value="expired">Hết 3 giờ, giữ nguyên</option>
              <option value="recorded">Không tạo cảnh báo</option>
            </select>
          </label>
          <label className="text-sm text-[#244b60]">Mã cua hoặc hộp
            <input className={`${field} mt-1 block`} value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") setAppliedSearch(search.trim()); }} />
          </label>
          <button
            type="button"
            className={button}
            disabled={loading || !selectedAreaId}
            onClick={() => {
              const next = search.trim();
              if (next === appliedSearch) load();
              else setAppliedSearch(next);
            }}
          >
            <RefreshCw className="mr-1 inline h-4 w-4" /> Xem
          </button>
        </div>
      </Panel>

      {error && <p className="mb-3 mt-3 text-sm text-[#b91c1c]">{error}</p>}
      {loading && <p className="mb-3 mt-3 text-sm text-[#526f79]">Đang tải...</p>}

      <div className="mt-4">
      <Panel title="Kết quả">
        {!selectedAreaId ? <p className="text-sm text-[#526f79]">Chưa có khu để xem.</p>
          : !loading && !error && rows.length === 0 ? <p className="text-sm text-[#526f79]">Không có kết quả AI cua lột trong khoảng này.</p>
          : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm text-[#153b56]">
                <thead className="text-[#526f79]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Thời điểm</th>
                    <th className="py-2 pr-3 font-medium">Hộp</th>
                    <th className="py-2 pr-3 font-medium">Cua</th>
                    <th className="py-2 pr-3 font-medium">AI</th>
                    <th className="py-2 pr-3 font-medium">Độ tin cậy</th>
                    <th className="py-2 pr-3 font-medium">Kết quả</th>
                    <th className="py-2 font-medium">Xử lý lúc</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.detectionId} className="border-t border-[#dcebe8]">
                      <td className="py-2 pr-3">{formatWhen(row.detectedAt)}</td>
                      <td className="py-2 pr-3">{row.boxCode || "—"}</td>
                      <td className="py-2 pr-3">{row.crabCode || "—"}</td>
                      <td className="py-2 pr-3">{detectionLabel(row.detectionType)}</td>
                      <td className="py-2 pr-3">{percent(row.confidence)}</td>
                      <td className="py-2 pr-3">{row.outcomeLabel || "—"}</td>
                      <td className="py-2">{formatWhen(row.reviewedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </Panel>
      </div>
    </SystemPage>
  );
}
