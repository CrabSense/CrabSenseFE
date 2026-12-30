import { useState } from "react";
import { AlertCircle, Clock3, RefreshCw, RefreshCcw } from "lucide-react";
import PropTypes from "prop-types";
import { Button } from "@/components/ui/button";
import useTranslation from "@/hooks/useTranslation";
import { useDashboardRefresh } from "../../hooks/useDashboardRefresh";
import { cardFormat } from "./stats/dashboardCards";
import styles from "./DashboardHeader.module.css";

const labels = {
  boxes: ["Hộp nuôi", "Boxes"], crabs: ["Cua đang nuôi", "Living crabs"],
  alerts: ["Cảnh báo", "Alerts"], moltingReview: ["Cua nghi lột", "Molting reviews"],
  stocking: ["Thả mới", "Stocked"], molted: ["Lột thành công", "Molted"],
  harvest: ["Thu hoạch", "Harvest"], mortality: ["Cua chết", "Deaths"],
  card: ["Chi tiết", "Details"],
  scope: ["Danh sách khu nuôi", "Farming areas"],
  overview: ["Tổng quan và cảnh báo", "Overview and alerts"],
  areas: ["Tình trạng khu nuôi", "Area status"],
  devices: ["Thiết bị IoT", "IoT devices"],
  activities: ["Hoạt động gần đây", "Recent activity"],
  molting: ["Cua nghi lột", "Molting reviews"],
  notifications: ["Thông báo", "Notifications"],
  lots: ["Danh sách lô cua", "Crab lots"],
  trends: ["Biểu đồ sản xuất", "Production trends"],
  kpis: ["KPI sản xuất", "Production KPIs"],
  water: ["Chất lượng nước", "Water quality"],
  ras: ["Thiết bị RAS", "RAS equipment"],
};

export default function DashboardHeader({ lastUpdated, onRefresh, unavailable = [], loading }) {
  const { t, language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const { date } = cardFormat(language);
  const { busy, failures, disconnected, online, seconds, denied, refresh: retry } = useDashboardRefresh();
  const [manual, setManual] = useState(false);
  const affected = new Set(failures.flatMap(name => name === "overview" && unavailable.length
    ? unavailable.map(key => key === "molting" ? "molted" : key) : [name]));
  const issue = denied || disconnected || failures.length > 0;
  const state = denied || disconnected ? "offline" : failures.length ? "partial" : loading ? "loading" : "connected";
  const status = denied ? tr("Quyền truy cập đã thay đổi", "Access changed")
    : disconnected ? tr("Mất kết nối", "Disconnected")
    : failures.length ? tr("Cập nhật một phần", "Partially updated")
    : loading ? tr("Đang kết nối…", "Connecting…")
    : tr("Đã kết nối API", "API connected");
  const warning = denied ? tr("Vui lòng kiểm tra lại khu nuôi được phân công.", "Check your assigned areas.")
    : disconnected ? tr("Đang chờ kết nối lại. Dữ liệu đã tải có thể đã cũ.", "Waiting to reconnect. Saved readings may be outdated.")
    : failures.length ? tr("Chưa cập nhật được ", "Could not update ") +
      affected.size + tr(" mục · ", " sections · ") + [...affected].map(name => tr(...(labels[name] ?? [name, name]))).join(", ") + "." : null;
  async function refresh() {
    if (manual) return;
    setManual(true);
    try { await (failures.length && !denied ? retry(failures) : onRefresh()); } finally { setManual(false); }
  }
  return (
    <section className={styles.header} aria-label={t("dashboard.overviewTitle")}>
      <div className={styles.bar}>
        <h1>{t("dashboard.overviewTitle")}</h1>
        <div className={styles.info}>
          <span role="status" className={styles.badge} data-state={state}>
            <span aria-hidden="true" />{status}
          </span>
          <span className={styles.stamp} title={date(lastUpdated)}>
            <Clock3 size={17} aria-hidden="true" />
            {issue ? tr("Tổng quan lúc", "Overview at") : t("dashboard.cards.updated")}
            <time dateTime={lastUpdated}>{date(lastUpdated, { hour: "2-digit", minute: "2-digit",
              second: "2-digit", hourCycle: "h23" })}</time>
          </span>
          <span className={styles.period} title={tr("Chu kỳ tổng quan trong Cài đặt", "Overview interval in Settings")}>
            <RefreshCcw size={17} aria-hidden="true" className={busy && !manual ? "animate-spin" : ""} />
            {tr("Tự động " + seconds + " giây", "Every " + seconds + " seconds")}
          </span>
        </div>
        <Button type="button" className={styles.action} onClick={refresh} disabled={manual || !online}
          aria-label={t("dashboard.refreshAria")} aria-busy={manual}>
          <RefreshCw size={16} className={manual ? "animate-spin" : ""} aria-hidden="true" />
          {manual ? t("dashboard.refreshing") : issue ? tr("Thử lại", "Retry") : t("dashboard.refresh")}
        </Button>
      </div>
      {warning && <p role="alert" className={styles.warning} data-state={state}>
        <AlertCircle size={16} aria-hidden="true" />{warning}
      </p>}
    </section>
  );
}

DashboardHeader.propTypes = {
  unavailable: PropTypes.arrayOf(PropTypes.string), loading: PropTypes.bool,
  lastUpdated: PropTypes.string, onRefresh: PropTypes.func.isRequired,
};
