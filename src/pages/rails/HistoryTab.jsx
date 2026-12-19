// 2026-11-30 00:24 (+07): M08 lịch sử chụp.
// 2026-11-30 23:52 (+07): quản trị viên trại xem lịch sử, không xem ảnh hộp.
import { useCallback, useState } from "react";
import { RefreshCw } from "lucide-react";
import { DataTable, LoadState, Panel } from "../../components/rails/RailPanels";
import railService from "../../services/railService";
import RunPhoto from "../../components/rails/RunPhoto";
import RailAiStatus from "../../components/rails/RailAiStatus";
import useRailData from "../../components/rails/useRailData";
import { Field, Pill } from "../../components/rails/RailUi";
import { formatWhen, jobLabel, phaseInfo, PHASES } from "../../components/rails/railModel";
import { tabProps } from "./railProps";

const TAKE = 100;

export default function HistoryTab({ rail, slots }) {
  const [filter, setFilter] = useState({ boxId: "", phase: "", from: "", to: "" });
  const set = (key, value) => setFilter(current => ({ ...current, [key]: value }));
  const wrongRange = filter.from && filter.to && filter.from > filter.to;
  const load = useCallback(signal => (wrongRange ? Promise.resolve([]) : railService.runs(rail.id, {
    boxId: filter.boxId, phase: filter.phase, take: TAKE,
    // Không ghi múi giờ: máy chủ hiểu là giờ tại trại.
    from: filter.from && filter.from + "T00:00:00", to: filter.to && filter.to + "T23:59:59.999",
  }, signal)), [rail.id, filter, wrongRange]);
  const runs = useRailData(load, 15000);

  const columns = [
    { key: "startedAt", label: "Bắt đầu", render: run => formatWhen(run.startedAt) },
    { key: "finishedAt", label: "Kết thúc", render: run => formatWhen(run.finishedAt) },
    { key: "box", label: "Hộp", render: run => run.boxCode || "—" },
    { key: "kind", label: "Loại", render: run => jobLabel(run.kind) },
    { key: "phase", label: "Kết quả", render: run => <span className="rail-actions"><Pill tone={phaseInfo(run.phase).tone}>{phaseInfo(run.phase).label}</Pill>{run.gap && run.phase !== "gap" && <Pill tone="warn">Hụt ảnh</Pill>}</span> },
    { key: "attempts", label: "Lần lỗi", render: run => run.attempts },
    { key: "reason", label: "Lý do", render: run => run.reason || "—" },
    // 2026-12-03 17:50 (+07): xem ảnh của lượt chụp.
    { key: "photo", label: "Ảnh", render: run => <RunPhoto mediaId={run.mediaAssetId} label={(run.boxCode || "") + " " + formatWhen(run.startedAt)} /> },
    { key: "ai", label: "Phân tích AI", render: run => <RailAiStatus run={run} /> },
  ];

  return (
    <Panel title="Lịch sử chụp và di chuyển">
      <div className="rail-stack">
        <div className="rail-form">
          <Field label="Hộp">
            <select value={filter.boxId} onChange={e => set("boxId", e.target.value)}>
              <option value="">Tất cả hộp</option>
              {slots.map(slot => <option key={slot.boxId} value={slot.boxId}>{slot.boxCode}</option>)}
            </select>
          </Field>
          <Field label="Kết quả">
            <select value={filter.phase} onChange={e => set("phase", e.target.value)}>
              <option value="">Tất cả</option>
              {Object.entries(PHASES).filter(([key]) => key !== "received").map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}
            </select>
          </Field>
          <Field label="Từ ngày"><input type="date" value={filter.from} onChange={e => set("from", e.target.value)} /></Field>
          <Field label="Đến ngày"><input type="date" value={filter.to} onChange={e => set("to", e.target.value)} /></Field>
          <button type="button" className="rail-button" onClick={runs.reload}><RefreshCw size={16} aria-hidden="true" />Làm mới</button>
        </div>
        {wrongRange && <p role="alert" className="rail-alert">Ngày bắt đầu phải trước ngày kết thúc.</p>}
        <LoadState loading={runs.loading} error={runs.data ? "" : runs.error} onRetry={runs.reload}>
          <DataTable columns={columns} rows={runs.data || []} empty="Không có lượt nào phù hợp." />
        </LoadState>
        {runs.data && runs.error && <p role="alert" className="rail-alert">Chưa làm mới được: {runs.error}</p>}
        <p className="rail-note">Hiển thị tối đa {TAKE} lượt gần nhất. Quản trị viên trại, quản lý trại và nhân viên được giao kiểm tra hộp có thể xem ảnh trong phạm vi được phân quyền.</p>
      </div>
    </Panel>
  );
}
HistoryTab.propTypes = tabProps;
