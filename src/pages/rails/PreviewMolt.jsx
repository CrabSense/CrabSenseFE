import PropTypes from "prop-types";
import { BellRing, CircleHelp, RefreshCw, ScanEye } from "lucide-react";
import { Pill } from "../../components/rails/RailUi";
import { isHarvest } from "../../components/rails/previewMolt";

const titles = {
  newMolt: "Dấu hiệu mới lột",
  stillMolt: "Vẫn có dấu hiệu lột",
  review: "Cần xem lại",
  normal: "Chưa thấy lột",
};

export function MoltBadge({ result }) {
  if (!result) return null;
  return <span className={"molt-badge " + result.decision}>
    {isHarvest(result) && <BellRing size={13}/>}{titles[result.decision]}
  </span>;
}
MoltBadge.propTypes = { result: PropTypes.object };

function BoxLinks({ items, select }) {
  return <div className="rail-actions">
    {items.map(({ slot, ai }) => (
      <button type="button" key={slot.boxId} onClick={() => select(slot.boxId)} className="molt-link">
        <strong>{slot.boxCode}</strong>
        <span>Tầng {slot.tier + 1} · Cột {slot.column + 1}</span>
        {ai.decision === "stillMolt" && <span>Có dấu hiệu ở cả hai lượt</span>}
      </button>
    ))}
  </div>;
}
BoxLinks.propTypes = { items: PropTypes.array.isRequired, select: PropTypes.func.isRequired };

export function MoltPanel({ summary, service, retry, select }) {
  const { total, processed, harvest, review, pending } = summary;
  return (
    <section className="molt-panel" aria-label="AI nhận diện cua lột xác">
      <div className="scan-head">
        <div className="rail-actions">
          <ScanEye size={18}/><strong>AI cua lột</strong>
          {total > 0 && <Pill tone={pending.length ? "neutral" : "ok"}>{processed}/{total} cặp ảnh</Pill>}
          <span className="rail-note" role="status">
            {!service ? "Đang kiểm tra kết nối…"
              : !service.ready ? service.message + " Bạn vẫn có thể đối chiếu ảnh thủ công."
                : !total ? "Tự so sánh từng hộp từ lượt quét thứ hai."
                  : pending.length ? "Đang phân tích " + pending[0].slot.boxCode + "…"
                    : !harvest.length ? "Chưa có cảnh báo thu hoạch." : "Đã đối chiếu các cặp ảnh hiện có."}
          </span>
        </div>
        {service && !service.ready && (
          <button type="button" className="rail-button" onClick={retry}><RefreshCw size={14}/>Thử lại AI</button>
        )}
      </div>
      {!!harvest.length && (
        <div className="molt-alert" role="alert">
          <div className="rail-actions">
            <BellRing size={17}/><strong>Cần kiểm tra thu hoạch · {harvest.length} hộp</strong>
            <span>Chọn hộp để kiểm tra ảnh và xác nhận tại chỗ trước khi thu hoạch.</span>
          </div>
          <BoxLinks items={harvest} select={select}/>
        </div>
      )}
      {!!review.length && (
        <div className="molt-review">
          <div className="rail-actions"><CircleHelp size={16}/><strong>Cần xem lại · {review.length} hộp</strong></div>
          <BoxLinks items={review} select={select}/>
        </div>
      )}
    </section>
  );
}
MoltPanel.propTypes = {
  summary: PropTypes.object.isRequired, service: PropTypes.object,
  retry: PropTypes.func.isRequired, select: PropTypes.func.isRequired,
};

function prediction(p) {
  if (!p.objectCount) return "Ảnh chưa nhận diện rõ cua";
  if (p.label === "uncertain") return "Cần xem lại ảnh";
  const text = { molt: "Có dấu hiệu lột", normal: "Chưa thấy lột" };
  return text[p.label] + " (" + Math.round(p.confidence * 100) + "%)";
}

export function MoltDetail({ result }) {
  if (!result) return null;
  return (
    <div className="rail-actions molt-detail">
      <MoltBadge result={result}/>
      {result.reason ? <span>{result.reason}</span> : (
        <span title={result.modelVersion}>AI · {prediction(result.previous)} → {prediction(result.current)}</span>
      )}
      {isHarvest(result) && <strong>Kiểm tra cua trước khi thu hoạch.</strong>}
    </div>
  );
}
MoltDetail.propTypes = { result: PropTypes.object };
