import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import useSelectedArea from "../hooks/useSelectedArea";
import moltingHistoryService from "../services/moltingHistoryService";

const panel = "rounded-xl border border-[#dcebe8] bg-white p-5";
const field = "rounded-lg border border-[#c9dfd9] bg-[#edf6f5] px-3 py-2 text-sm text-[#153b56]";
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

export default function MoltingAiHistory() {
  const { areas, selectedAreaId, setSelectedAreaId } = useSelectedArea();
  const today = dayInput(new Date());
  const monthAgo = dayInput(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000));
  const [from, setFrom] = useState(monthAgo);
  const [to, setTo] = useState(today);
  const [outcome, setOutcome] = useState("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!selectedAreaId) {
      setRows([]);
      setError("");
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
    <main className="mx-auto max-w-[1500px] space-y-5 text-[#153b56]">
      <div>
        <h1 className="text-2xl font-semibold text-[#153b56]">Lịch sử AI cua lột</h1>
        <p className="mt-1 text-sm text-[#526f79]">
          AI tạo cảnh báo chờ xác nhận. Trạng thái cua đổi khi quản lý chọn Đang lột hoặc Cua lột mềm.
        </p>
      </div>

      <div className={`${panel} flex flex-wrap items-end gap-3`}>
        <label className="text-sm text-[#244b60]">Khu trại
          <select className={`${field} mt-1 block min-w-56`} value={selectedAreaId || ""} onChange={(event) => setSelectedAreaId(event.target.value)}>
            <option value="">Chọn khu</option>
            {areas.map((area) => (
              <option key={area.id} value={area.id}>{[area.code, area.name].filter(Boolean).join(" — ")}</option>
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
        <button type="button" className={button} onClick={() => {
          const next = search.trim();
          if (next === appliedSearch) load();
          else setAppliedSearch(next);
        }} disabled={loading || !selectedAreaId}>
          <RefreshCw className="mr-1 inline h-4 w-4" /> Xem
        </button>
      </div>

      {!selectedAreaId && <p className="text-sm text-[#526f79]">Chọn một khu trại để xem lịch sử.</p>}
      {error && <p className="text-sm text-[#b91c1c]">{error}</p>}
      {loading && <p className="text-sm text-[#526f79]">Đang tải...</p>}

      {selectedAreaId && !loading && !error && (
        <div className={`${panel} overflow-x-auto`}>
          {rows.length === 0 ? <p className="text-sm text-[#526f79]">Không có kết quả AI cua lột trong khoảng này.</p> : (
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
          )}
        </div>
      )}
    </main>
  );
}
