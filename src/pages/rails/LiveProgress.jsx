// 2026-12-03 17:30 (+07): khung đang làm gì (từng bước) và nhật ký các lượt gần nhất: di chuyển, chờ ổn định, chụp, lưu ảnh thành công hay không.
import { useCallback } from "react";
import PropTypes from "prop-types";
import { Check, Circle, Loader2 } from "lucide-react";
import { Pill } from "../../components/rails/RailUi";
import RunPhoto from "../../components/rails/RunPhoto";
import useRailData from "../../components/rails/useRailData";
import railService from "../../services/railService";
import { formatWhen, jobLabel, jobSteps, runOutcome } from "../../components/rails/railModel";

const TAKE = 6;

function seconds(run) {
  if (!run.finishedAt) return "";
  const ms = new Date(run.finishedAt) - new Date(run.startedAt);
  return Number.isFinite(ms) && ms >= 0 ? Math.max(1, Math.round(ms / 1000)) + " giây" : "";
}

export default function LiveProgress({ rail, slots }) {
  const live = jobSteps(rail, slots);
  if (!live) return null;
  return (
    <div className="rail-live" data-testid="live-progress">
      <h3 className="rail-live-title">{"Đang làm: " + live.title}</h3>
      <ol className="rail-steps" aria-label="Các bước đang chạy">
        {live.steps.map(step => (
          <li key={step.label} className={"rail-step rail-step-" + step.state}>
            {step.state === "done" ? <Check size={14} aria-hidden="true" />
              : step.state === "active" ? <Loader2 size={14} className="rail-spin" aria-hidden="true" />
                : <Circle size={12} aria-hidden="true" />}
            <span>{step.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function RunHistory({ rail }) {
  const busy = Boolean(rail.currentKind);
  const load = useCallback(signal => railService.runs(rail.id, { take: TAKE }, signal), [rail.id]);
  // Đang chạy thì làm mới nhanh để thấy bước chuyển.
  const runs = useRailData(load, busy ? 4000 : 15000);
  const rows = runs.data || [];
  return (
    <div className="rail-live" data-testid="rail-run-history">
      <h3 className="rail-live-title">Lịch sử lượt chạy</h3>
      {!!rows.length && <p className="rail-log-help">Các lượt gần nhất, gồm cả lỗi đã xảy ra.</p>}
      {runs.error && !runs.data && <p className="rail-note">Chưa tải được nhật ký: {runs.error}</p>}
      {runs.data && !rows.length && <p className="rail-note">Chưa có lượt nào.</p>}
      <ul className="rail-log">
        {rows.map(run => {
          const out = runOutcome(run);
          return (
            <li key={run.id} className="rail-log-row">
              <span className="rail-log-time">{formatWhen(run.startedAt)}</span>
              <span className="rail-log-what">
                {jobLabel(run.kind)}{run.boxCode ? " · " + run.boxCode : ""}
              </span>
              <span className="rail-log-result">
                <Pill tone={out.tone}>{out.text}</Pill>
                {seconds(run) && <span className="rail-note"> · {seconds(run)}</span>}
                {run.attempts > 0 && <span className="rail-note"> · thử lại {run.attempts} lần</span>}
                {run.reason && <span className="rail-log-reason">{run.reason}</span>}
                {run.mediaAssetId && <> · <RunPhoto mediaId={run.mediaAssetId} label={(run.boxCode || "") + " " + formatWhen(run.startedAt)} /></>}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
LiveProgress.propTypes = { rail: PropTypes.object.isRequired, slots: PropTypes.array };
LiveProgress.defaultProps = { slots: [] };

RunHistory.propTypes = { rail: PropTypes.object.isRequired };
