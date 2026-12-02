// 2026-12-01 18:19 (+07): trong bảng của một hộp: đưa camera tới hộp, xem camera và lịch sử chụp của hộp.
import { useCallback } from "react";
import PropTypes from "prop-types";
import { Navigation, RefreshCw } from "lucide-react";
import CameraPreview from "../../components/rails/CameraPreview";
import { DataTable, LoadState } from "../../components/rails/RailPanels";
import { ActionMessage, Pill } from "../../components/rails/RailUi";
import useRailData from "../../components/rails/useRailData";
import railService from "../../services/railService";
import {
  boxLegs, boxMoveBlockReason, formatMm, formatWhen, jobLabel, phaseInfo, viewPose,
} from "../../components/rails/railModel";

const TAKE = 5;
const LEG_NAMES = { x: "ngang", z: "dọc" };

function planText(rail, slot) {
  const pose = viewPose(rail);
  const legs = boxLegs(rail, slot);
  if (!pose || !legs) return "";
  const here = "Camera đang ở X " + formatMm(pose.x) + " · Z " + formatMm(pose.z) + ".";
  if (!legs.length) return here + " Đã ở đúng điểm của hộp.";
  return here + " Sẽ đi " + legs.map(leg => LEG_NAMES[leg.axis] + " " + formatMm(Math.abs(leg.distance)) + " mm").join(" rồi ") + ".";
}

export function BoxCamera({ rail, slot, move }) {
  const blocked = boxMoveBlockReason(rail, slot);
  return (
    <section className="rail-section" aria-label="Camera">
      <h3>Camera</h3>
      <div className="rail-actions">
        <button type="button" className="rail-button rail-button-primary" disabled={move.moving || Boolean(blocked)} onClick={move.go}>
          <Navigation size={16} aria-hidden="true" />{move.moving ? "Đang đưa camera..." : "Đưa camera tới hộp"}
        </button>
        {move.moving && <button type="button" className="rail-button rail-button-danger" onClick={move.halt}>Dừng</button>}
      </div>
      {!move.moving && <p className="rail-note" data-testid="box-move-plan">{blocked || planText(rail, slot)}</p>}
      <ActionMessage error={move.error} notice={move.notice} />
      {rail && <CameraPreview rail={rail} />}
    </section>
  );
}
BoxCamera.propTypes = { rail: PropTypes.object, slot: PropTypes.object.isRequired, move: PropTypes.object.isRequired };

export function BoxHistory({ railId, boxId }) {
  const load = useCallback(signal => railService.runs(railId, { boxId, take: TAKE }, signal), [railId, boxId]);
  const runs = useRailData(load, 15000);
  const columns = [
    { key: "startedAt", label: "Lúc", render: run => formatWhen(run.startedAt) },
    { key: "kind", label: "Loại", render: run => jobLabel(run.kind) },
    { key: "phase", label: "Kết quả", render: run => <Pill tone={phaseInfo(run.phase).tone}>{phaseInfo(run.phase).label}</Pill> },
    { key: "reason", label: "Lý do", render: run => run.reason || "—" },
  ];
  return (
    <section className="rail-section" aria-label="Lịch sử chụp">
      <div className="rail-section-head">
        <h3>Lịch sử chụp</h3>
        <button type="button" className="rail-icon-button" aria-label="Làm mới lịch sử" onClick={runs.reload}><RefreshCw size={15} aria-hidden="true" /></button>
      </div>
      <LoadState loading={runs.loading} error={runs.data ? "" : runs.error} onRetry={runs.reload}>
        <DataTable columns={columns} rows={runs.data || []} empty="Hộp này chưa có lượt chụp nào." />
      </LoadState>
      {runs.data && runs.error && <p role="alert" className="rail-alert">Chưa làm mới được: {runs.error}</p>}
      <p className="rail-note">{TAKE} lượt gần nhất; xem đầy đủ ở thẻ Lịch sử chụp. Ảnh đã chụp chỉ quản lý trại và nhân viên được giao kiểm tra hộp xem được.</p>
    </section>
  );
}
BoxHistory.propTypes = { railId: PropTypes.string.isRequired, boxId: PropTypes.string.isRequired };
