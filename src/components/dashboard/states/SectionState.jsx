import PropTypes from "prop-types";
import { AlertCircle, Clock3, RefreshCw, WifiOff } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import useTranslation from "@/hooks/useTranslation";
import { cardFormat } from "../stats/dashboardCards";
import styles from "./SectionState.module.css";

// Render next to, rather than in place of, a retained same-scope result.
export default function SectionState({ query, label, children }) {
  const { language, t } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const { denied, offline, stale, failed, loading, refreshing, data, reload, asOfUtc } = query;
  if (loading) return children ?? <div role="status" className={styles.placeholder} aria-label={t("dashboard.loading")}>
    <Skeleton className="h-4 w-1/3" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-2/3" />
  </div>;
  if (!(offline || denied || failed || stale)) return refreshing ?
    <span role="status" className="sr-only">{t("dashboard.refreshing")}</span> : null;
  const Icon = offline ? WifiOff : stale ? Clock3 : AlertCircle;
  const when = cardFormat(language).date(asOfUtc, {
    hour: "2-digit", minute: "2-digit", hourCycle: "h23", day: "2-digit", month: "2-digit",
  });
  return <div className={styles.notice} role={offline || stale ? "status" : "alert"} data-error={!data}>
    <Icon size={17} aria-hidden="true" />
    <span>{label && <strong>{label} · </strong>}
      {denied ? tr("Quyền truy cập đã thay đổi.", "Access changed.") :
        offline ? tr("Mất kết nối mạng.", "Offline.") :
        stale ? tr("Dữ liệu quá hạn.", "Data is outdated.") :
        data ? tr("Chưa cập nhật được.", "Refresh failed.") : tr("Không tải được dữ liệu.", "Could not load data.")}
      {data && !denied && <> {tr("Dữ liệu lúc ", "Showing data from ")}<time dateTime={asOfUtc}>{when}</time>.</>}
      {offline && tr(" Sẽ tự cập nhật khi có mạng.", " Will refresh when online.")}
    </span>
    {!denied && !offline && reload && <button type="button" disabled={refreshing} onClick={() => reload()}>
      <RefreshCw size={15} aria-hidden="true" />{tr("Thử lại", "Retry")}
    </button>}
  </div>;
}

SectionState.propTypes = { query: PropTypes.object.isRequired, label: PropTypes.string, children: PropTypes.node };
