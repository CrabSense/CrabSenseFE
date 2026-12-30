import { useEffect, useRef } from "react";
import PropTypes from "prop-types";
import { Dialog } from "radix-ui";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Box, CircleCheck, Clock3, Info, ScanLine, TriangleAlert, X } from "lucide-react";
import useTranslation from "../../../hooks/useTranslation";
import useSelectedArea from "../../../hooks/useSelectedArea";
import { useDashboardQuery, useRefreshSchedule } from "../../../hooks/useDashboardRefresh";
import { responseScope } from "../../../hooks/refreshSchedule";
import dashboardService from "../../../services/dashboardService";
import { cardFormat } from "../stats/dashboardCards";
import SectionState from "../states/SectionState";
import { outcome, reviewClock, targetPath, validDetail } from "./moltingReview";
import { useReviewTime } from "./useMoltingReview";
import styles from "./MoltingReview.module.css";

export function MoltingCountdown({ item, now, threshold }) {
  const { text, tone } = reviewClock(item.reviewExpiresAt, now, threshold);
  return <span className={styles.countdown} data-tone={tone} role="timer">
    <Clock3 aria-hidden="true" size={16} />{text}
  </span>;
}

MoltingCountdown.propTypes = {
  item: PropTypes.object.isRequired, now: PropTypes.number.isRequired, threshold: PropTypes.number.isRequired,
};

export default function MoltingReviewDrawer({ selection, areaId, filters, onClose }) {
  const { language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const { date, number } = cardFormat(language);
  const { search } = useLocation();
  const { scopeVersion, areas } = useSelectedArea();
  const schedule = useRefreshSchedule();
  const previous = useRef(selection.status);
  const query = useDashboardQuery("moltDetail", [areaId, selection.id], async signal => {
    try {
      const data = await dashboardService.getMoltingReview(areaId, selection.id, signal);
      if (!responseScope(data, areaId) || !validDetail(data, selection.id, selection.area)
        || (areaId && selection.area !== areaId)) throw new Error("Invalid review detail");
      return data;
    } catch (error) {
      if (error.status !== 404) throw error;
      return { missing: true, scopeVersion: areaId ? "area:" + areaId : scopeVersion };
    }
  });
  const detail = query.data;
  const item = detail?.item;
  const status = item?.reviewStatus;
  const pending = status === "Pending";
  const now = useReviewTime(detail, pending ? Date.parse(item.reviewExpiresAt) : null, query.received);
  const clock = pending && reviewClock(item.reviewExpiresAt, now, detail.urgentThresholdMinutes);
  const expired = status === "Expired" || clock?.tone === "expired";
  const active = pending && !expired;
  const confirmed = status === "Confirmed";
  const reviewed = confirmed || status === "Rejected";
  const unverified = item?.requiresVerification || status === "Unverified";
  const timestamp = value => value && Number.isFinite(Date.parse(value))
    ? date(value, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) + " · " + date(value) : "—";
  const field = (label, value) => <div><dt>{label}</dt><dd>{value || "—"}</dd></div>;
  const position = [item?.rowCode, item?.tierNumber != null && tr("Tầng ", "Tier ") + number(item.tierNumber),
    item?.columnNumber != null && tr("Cột ", "Column ") + number(item.columnNumber)].filter(Boolean).join(" · ");
  const returnState = { dashboardSearch: search, allAreas: !areaId, fromMolting: true, review: { ...filters, areaId: areaId ?? null } };
  const canNavigate = areas.some(area => area.id === selection.area && area.isActive);
  const link = (card, label) => {
    const path = targetPath(item, card);
    return path && canNavigate && !query.readOnly ? <Link to={path} state={returnState}>{label}<ArrowUpRight size={17} /></Link>
      : <button type="button" disabled>{label}</button>;
  };
  const result = expired ? tr("Hết hạn", "Expired") : item && outcome(item, tr);
  const Icon = unverified ? TriangleAlert : reviewed ? CircleCheck : Info;
  const note = unverified ? tr("Thiếu liên kết hợp lệ giữa cua và hộp tại thời điểm phát hiện.",
    "The crab and box could not be verified at detection time.")
    : expired ? tr("Đã hết thời hạn xác nhận 3 giờ.", "The three-hour review window elapsed.")
    : active ? tr("AI phát hiện dấu hiệu nghi lột. Chưa có kết quả xác nhận.",
      "AI detected signs of molting. No decision has been recorded.")
    : status === "Rejected" ? tr("Quản lý đã bác bỏ cảnh báo AI.", "The manager rejected this detection.")
    : confirmed ? tr("Quản lý đã xác nhận tình trạng lột.", "The manager confirmed the molting condition.")
    : tr("Chu kỳ theo dõi đã kết thúc.", "Monitoring has ended for this cycle.");

  useEffect(() => {
    const next = detail?.missing ? "missing" : status;
    if (!next) return;
    if (previous.current && previous.current !== next) schedule.refresh(["overview", "areas", "molting", "activities"]);
    previous.current = next;
  }, [status, detail?.missing, schedule]);

  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className={styles.overlay} />
      <Dialog.Content className={styles.drawer} onCloseAutoFocus={event => {
        event.preventDefault();
        const target = selection.trigger?.isConnected ? selection.trigger : document.getElementById("dashboard-molting");
        target?.focus({ preventScroll: true });
      }}>
        <header><ScanLine aria-hidden="true" />
          <Dialog.Title>{tr("Chi tiết cua nghi lột", "Suspected molt details")}</Dialog.Title>
          <Dialog.Close aria-label={tr("Đóng", "Close")}><X size={21} /></Dialog.Close>
        </header>
        <Dialog.Description className="sr-only">{tr("Theo dõi kết quả kiểm tra của quản lý.", "View the manager's decision.")}</Dialog.Description>
        <div className={styles.body}>
          <SectionState query={query} />
          {detail?.missing && <p role="status">{tr("Không tìm thấy cảnh báo trong phạm vi hiện tại.",
            "This review is unavailable in the current area.")}</p>}
          {item && <>
            <div className={styles.hero}>
              <span><img src={import.meta.env.BASE_URL + "icons/crab-living.svg"} alt="" /></span>
              <div><h3>{item.boxCode || "#" + item.alertId.slice(0, 8)}</h3>
                <div className={styles.badges}>
                  <span data-status={expired ? "Expired" : status}>{result}</span>
                  {active && clock.tone === "urgent" && <span data-status="Urgent">{tr("Sắp hết hạn", "Due soon")}</span>}
                  {active && clock.tone === "soon" && <span data-status="Expired">{tr("Cần chú ý", "Due within an hour")}</span>}
                </div>
              </div>
            </div>
            {active && <div className={styles.remaining} data-tone={clock.tone}>
              <Clock3 size={21} /><span>{tr("Thời gian còn lại", "Time left")}</span><strong role="timer">{clock.text}</strong>
            </div>}
            <h4><Box />{tr("Thông tin cua và hộp", "Crab and box")}</h4>
            <dl>
              {field(tr("Mã cua", "Crab ID"), item.crabCode)}
              {field(tr("Khu nuôi", "Area"), item.areaCode)}
              {field(tr("Vị trí", "Position"), position)}
              {field(tr("Quản lý phụ trách", "Area manager"), detail.managers.join(", ") || tr("Chưa phân công quản lý", "No manager assigned"))}
            </dl>
            <h4><Clock3 />{tr("Thời gian phát hiện", "Detection timeline")}</h4>
            <dl>
              {field(tr("AI phát hiện lần đầu", "First detected"), timestamp(item.firstDetectedAt))}
              {field(tr("Ghi nhận gần nhất", "Last reported"), timestamp(item.lastOccurredAt))}
              {field(tr("Số lần ghi nhận", "Occurrences"), number(item.occurrenceCount) + tr(" lần", " times"))}
              {field(tr("Hạn xác nhận", "Review deadline"), <span data-tone={clock?.tone}>{timestamp(item.reviewExpiresAt)}</span>)}
              {item.resolvedAt && field(reviewed ? tr("Đã xử lý lúc", "Reviewed at") : tr("Đóng lúc", "Closed at"), timestamp(item.resolvedAt))}
              {reviewed && field(tr("Người xử lý", "Reviewed by"), detail.reviewedBy)}
            </dl>
            <div className={styles.notice} data-kind={unverified || expired ? "warning" : reviewed ? "done" : "pending"}>
              <Icon size={21} /><div><strong>{unverified ? tr("Cần xác minh", "Needs verification")
                : active ? tr("Chờ quản lý kiểm tra", "Awaiting manager review") : result}</strong><p>{note}</p></div>
            </div>
          </>}
        </div>
        {item && <footer>
          {link("boxes", tr("Xem hộp nuôi", "View box"))}
          {link("crabs", tr("Xem hồ sơ cua", "View crab profile"))}
        </footer>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

MoltingReviewDrawer.propTypes = {
  selection: PropTypes.object.isRequired, areaId: PropTypes.string, filters: PropTypes.object.isRequired, onClose: PropTypes.func.isRequired,
};
