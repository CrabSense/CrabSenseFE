import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import PropTypes from "prop-types";
import { ArrowRight, Box, ChevronRight, Clock3, CircleCheck, ScanLine, TriangleAlert, X } from "lucide-react";
import useTranslation from "../../../hooks/useTranslation";
import { cardFormat } from "../stats/dashboardCards";
import SectionState from "../states/SectionState";
import { filters, outcome, PAGE_SIZE, PREVIEW_SIZE } from "./moltingReview";
import useMoltingReview from "./useMoltingReview";
import MoltingReviewDrawer, { MoltingCountdown } from "./MoltingReviewDrawer";
import styles from "./MoltingReview.module.css";

const timeOptions = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };

export default function MoltingReviewPanel(props) {
  const { state, key } = useLocation();
  const focus = state?.review?.areaId === (props.areaId || null) ? state.review : null;
  return <ReviewQueue key={focus ? key : props.areaId || "all"} {...props} focus={focus} />;
}

function ReviewQueue({ initial, initialReceived, areaId, livingCrabs, focus }) {
  const { language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const { number, date } = cardFormat(language);
  const query = useMoltingReview(initial, areaId, focus, initialReceived);
  const { data, now, live, loading, failed, load } = query;
  const { status, rowId, size, page } = query.filters;
  const [selection, setSelection] = useState(null);
  const panel = useRef(null);
  const expanded = size === PAGE_SIZE;
  const pages = data && Math.max(1, Math.ceil(data.totalCount / size));
  const timed = status === "pending" || status === "urgent";
  const hasCases = data && (data.pendingCount || data.unverifiedCount || data.expiredTodayCount || data.reviewedTodayCount);
  const wide = !!(hasCases || selection || rowId || status !== "pending" || expanded);
  const title = tr("Cua nghi lột cần kiểm tra", "Suspected molts to review");
  const emptyText = {
    pending: livingCrabs === 0 ? tr("Chưa có cua đang nuôi", "No crabs in production")
      : tr("Chưa có trường hợp cần kiểm tra", "No pending reviews"),
    urgent: tr("Không có trường hợp sắp hết hạn", "No reviews due soon"),
    expiredToday: tr("Hôm nay chưa có trường hợp hết hạn", "No reviews expired today"),
    reviewedToday: tr("Hôm nay chưa có trường hợp đã xử lý", "No reviews completed today"),
    unverified: tr("Không có trường hợp cần xác minh", "No cases to verify"),
  };
  useEffect(() => {
    if (!focus) return;
    const frame = requestAnimationFrame(() => {
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView?.({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [focus]);

  return <section id="dashboard-molting" ref={panel} tabIndex={-1} className={styles.panel} data-wide={wide}
    data-open={!!selection} aria-labelledby="molting-heading" aria-busy={loading}>
    <div className={styles.header}>
      <h2 id="molting-heading"><ScanLine aria-hidden="true" />{title}</h2>
      {data && (expanded || data.totalCount > 0) &&
        <button type="button" aria-expanded={expanded} aria-controls="molting-table"
          onClick={() => load({ size: expanded ? PREVIEW_SIZE : PAGE_SIZE })}>
          {expanded ? tr("Thu gọn", "Collapse") : tr("Xem tất cả", "View all")} <ArrowRight size={17} />
        </button>}
    </div>
    {rowId && <button type="button" className={styles.rowFilter} onClick={() => load({ rowId: null })}>
      {data?.rowCode || tr("Đang lọc theo dãy", "Filtered by row")} · {tr("Bỏ lọc dãy", "Clear row filter")} <X size={14} />
    </button>}
    <SectionState query={query} />
    {!data && failed && !query.denied && (status !== "pending" || expanded) &&
      <button type="button" className={styles.rowFilter} onClick={() => load({ status: "pending", size: PREVIEW_SIZE })}>
        {tr("Quay lại danh sách chờ xác nhận", "Back to pending reviews")}
      </button>}
    {data && live && <>
      <div className={styles.summary} role="group" aria-label={title}>
        {["pending", "urgent", "expiredToday", "reviewedToday"].map(key =>
          <button key={key} type="button" data-filter={key} aria-pressed={status === key}
            aria-controls="molting-table" onClick={() => load({ status: key })}>
            <strong>{number(live[key])}</strong>{tr(...filters[key])}
          </button>)}
      </div>
      {(data.unverifiedCount > 0 || status === "unverified") &&
        <button type="button" className={styles.warning} data-filter="unverified" aria-pressed={status === "unverified"}
          onClick={() => load({ status: "unverified" })}>
          <TriangleAlert size={18} />{number(data.unverifiedCount)} {tr("trường hợp cần xác minh cua hoặc hộp",
            "cases need crab or box verification")} <ChevronRight size={16} />
        </button>}
      <div id="molting-table">
        {live.items.length ? <>
          <table className={styles.table} aria-label={tr(...filters[status])}>
            <thead><tr>
              <th>{tr("Hộp nuôi", "Box")}</th><th>{tr("Mã cua", "Crab ID")}</th>
              <th>{tr("Khu / Dãy", "Area / Row")}</th><th>{tr("AI phát hiện", "AI detected")}</th>
              <th>{timed ? tr("Còn lại", "Time left") : tr("Kết quả", "Outcome")}</th>
            </tr></thead>
            <tbody>{live.items.map(item => {
              const label = item.boxCode || "#" + item.alertId.slice(0, 8);
              return <tr key={item.alertId} data-selected={item.alertId === selection?.id}>
                <td><button type="button" className={styles.detailButton} aria-haspopup="dialog"
                  aria-label={tr("Xem chi tiết ", "View details for ") + label + " · " + (item.crabCode || "—")}
                  onClick={event => setSelection({ id: item.alertId, area: item.areaId,
                    status: item.reviewStatus, trigger: event.currentTarget })}>
                  <Box aria-hidden="true" size={18} />{label}
                </button></td>
                <td>{item.crabCode || "—"}</td>
                <td>{item.areaCode}<small>{item.rowCode || "—"}</small></td>
                <td><time dateTime={item.firstDetectedAt}>{date(item.firstDetectedAt, timeOptions)}</time></td>
                <td><div className={styles.timerCell}>
                  {timed ? <MoltingCountdown item={item} now={now} threshold={data.urgentThresholdMinutes} />
                    : <span className={styles.result} data-status={item.reviewStatus}>{outcome(item, tr)}</span>}
                  <ChevronRight aria-hidden="true" size={17} />
                </div></td>
              </tr>;
            })}</tbody>
          </table>
          {timed && <p className={styles.hint}><Clock3 size={16} />
            {tr("Ưu tiên trường hợp gần hết hạn nhất", "Earliest deadlines first")}</p>}
        </> : !failed && <div className={styles.clear} role="status">
          <span className={styles.mark}><img src={import.meta.env.BASE_URL + "icons/crab-living.svg"} alt="" />
            <CircleCheck size={19} /></span>
          <strong>{data.items.length ? tr("Đang cập nhật danh sách…", "Updating list…") : emptyText[status]}</strong>
          {status === "pending" && !data.hasDetectionData && livingCrabs !== 0 &&
            tr("Chưa ghi nhận kết quả nhận diện AI.", "No AI detection results recorded.")}
        </div>}
      </div>
      {expanded && pages > 1 && <div className={styles.pages}>
        <button type="button" disabled={page <= 1} onClick={() => load({ page: page - 1 })}>{tr("Trước", "Previous")}</button>
        <span>{page} / {pages}</span>
        <button type="button" disabled={!data.hasMore} onClick={() => load({ page: page + 1 })}>{tr("Sau", "Next")}</button>
      </div>}
    </>}
    {selection && <MoltingReviewDrawer key={selection.id} selection={selection} areaId={areaId}
      filters={query.filters} onClose={() => setSelection(null)} />}
  </section>;
}

MoltingReviewPanel.propTypes = {
  initial: PropTypes.object, initialReceived: PropTypes.number, areaId: PropTypes.string, livingCrabs: PropTypes.number,
};
ReviewQueue.propTypes = { ...MoltingReviewPanel.propTypes, focus: PropTypes.object };
