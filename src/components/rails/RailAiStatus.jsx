import PropTypes from "prop-types";
import { Pill } from "./RailUi";
import { formatWhen } from "./railModel";

export default function RailAiStatus({ run }) {
  if (!run.mediaAssetId) return "—";
  const state = run.aiStatus || "pending";
  const labels = {
    pending: ["Đang chờ AI", "warn"],
    failed: ["AI lỗi, đang thử lại", "warn"],
    completed: ["Đã phân tích", "ok"],
    skipped: ["Chưa xác định cua lúc chụp", "warn"],
  };
  const [label, tone] = labels[state] || ["AI đang xử lý", "warn"];
  let detail = "";
  if (state === "failed" && run.aiError) {
    try { detail = JSON.parse(run.aiError).error || ""; } catch { detail = ""; }
  }
  const capture = run.capturedAtUtc ? formatWhen(run.capturedAtUtc) : "chưa rõ giờ chụp";
  return <div title={detail} aria-label={detail ? `${label}. ${detail}` : label}>
    <Pill tone={tone}>{label}</Pill>
    {run.aiCrabCode && <div className="rail-note">Ảnh cua {run.aiCrabCode} · hộp {run.boxCode || "—"} · {capture}</div>}
    {run.aiCrabMoved && <div role="status" className="rail-alert">
      Cua trong ảnh đã chuyển{run.aiCurrentBoxCode ? ` sang hộp ${run.aiCurrentBoxCode}` : " khỏi hộp này"}.
      {run.aiLabel === "molt" ? " AI nghi cua này lột, không phải cua hiện đang ở hộp lúc nhận kết quả." : " Kết quả ảnh không thuộc cua hiện đang ở hộp."}
    </div>}
    {run.aiUpdatedAt && <small className="rail-note">AI cập nhật {formatWhen(run.aiUpdatedAt)}</small>}
  </div>;
}
RailAiStatus.propTypes = { run: PropTypes.object.isRequired };
