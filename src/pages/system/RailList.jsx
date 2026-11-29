// 2026-11-30 00:24 (+07): M01 danh sách khung ray của Quản trị hệ thống.
import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, RefreshCw } from "lucide-react";
import { DataTable, KpiGrid, Panel, SystemPage, SystemState } from "../../components/system/SystemChrome";
import railService from "../../services/railService";
import useRailData from "../../components/rails/useRailData";
import { Field, Pill } from "../../components/rails/RailUi";
import { jobLabel, railState } from "../../components/rails/railModel";
import RailForm from "./rails/RailForm";

const FILTERS = [
  ["", "Tất cả", () => true],
  ["ready", "Sẵn sàng", rail => railState(rail).key === "ready"],
  ["busy", "Đang chạy", rail => Boolean(rail.currentKind)],
  ["unhomed", "Chưa về gốc", rail => !rail.homed],
  ["error", "Đang lỗi", rail => rail.error],
  ["offline", "Mất kết nối", rail => !rail.online],
  ["gap", "Có hụt ảnh", rail => rail.gap],
  ["paused", "Lịch đang dừng", rail => rail.schedulePaused],
];

export default function RailList() {
  const navigate = useNavigate();
  const load = useCallback(async signal => {
    const [rails, areas] = await Promise.all([railService.list(signal), railService.systemAreas(signal)]);
    return { rails, areas };
  }, []);
  const { data, loading, error, reload } = useRailData(load, 10000);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [adding, setAdding] = useState(false);

  const rails = useMemo(() => data?.rails || [], [data]);
  const areaNames = useMemo(() => new Map((data?.areas || []).map(area => [area.farmingAreaId, area.areaName])), [data]);
  const rows = useMemo(() => {
    const text = search.trim().toLocaleLowerCase("vi");
    const match = FILTERS.find(item => item[0] === filter)?.[2] || (() => true);
    return rails.filter(rail => match(rail) &&
      (!text || (rail.code + " " + (areaNames.get(rail.farmingAreaId) || "")).toLocaleLowerCase("vi").includes(text)));
  }, [rails, search, filter, areaNames]);

  const columns = [
    { key: "code", label: "Mã khung", render: rail => <Link className="font-semibold text-[#13796e]" to={"/system/rails/" + rail.id}>{rail.code}</Link> },
    { key: "area", label: "Khu", render: rail => areaNames.get(rail.farmingAreaId) || "—" },
    { key: "state", label: "Trạng thái", render: rail => {
      const state = railState(rail);
      return (
        <span className="rail-actions">
          <Pill tone={state.tone}>{state.label}</Pill>
          {rail.schedulePaused && <Pill tone="warn">Lịch dừng</Pill>}
          {rail.gap && <Pill tone="warn">Hụt ảnh</Pill>}
        </span>
      );
    } },
    { key: "job", label: "Việc đang làm", render: rail => jobLabel(rail.currentKind) },
    { key: "waiting", label: "Đang chờ", render: rail => rail.waiting },
    { key: "open", label: "", render: rail => <Link className="rail-button" to={"/system/rails/" + rail.id} aria-label={"Mở khung " + rail.code}>Mở</Link> },
  ];

  return (
    <SystemPage
      title="Khung ray camera"
      description="Đăng ký, theo dõi và cấu hình khung ray mang camera chụp từng hộp nuôi."
      actions={<>
        <button type="button" className="rail-button" onClick={reload}><RefreshCw size={16} aria-hidden="true" />Làm mới</button>
        <button type="button" className="rail-button rail-button-primary" onClick={() => setAdding(true)} disabled={!data}><Plus size={16} aria-hidden="true" />Đăng ký khung</button>
      </>}
    >
      <SystemState loading={loading} error={data ? "" : error} onRetry={reload}>
        <div className="rail-stack">
          {data && error && <p role="alert" className="rail-alert">Chưa làm mới được: {error}</p>}
          <KpiGrid items={[
            { label: "Tổng số khung", value: rails.length },
            { label: "Chưa về gốc", value: rails.filter(rail => !rail.homed).length },
            { label: "Đang lỗi", value: rails.filter(rail => rail.error).length },
            { label: "Có hụt ảnh", value: rails.filter(rail => rail.gap).length },
          ]} />
          <Panel title="Danh sách khung ray">
            <div className="rail-stack">
              <div className="rail-form">
                <Field label="Tìm theo mã hoặc khu"><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Ví dụ RAY-A" /></Field>
                <Field label="Lọc trạng thái">
                  <select value={filter} onChange={e => setFilter(e.target.value)}>
                    {FILTERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </Field>
              </div>
              <DataTable columns={columns} rows={rows} empty={rails.length ? "Không có khung phù hợp." : "Chưa có khung ray. Bấm Đăng ký khung để thêm."} />
            </div>
          </Panel>
        </div>
      </SystemState>
      {adding && data && (
        <RailForm rails={rails} areas={data.areas} onClose={() => setAdding(false)}
          onSaved={railId => { setAdding(false); navigate("/system/rails/" + railId); }} />
      )}
    </SystemPage>
  );
}
