import { Clock3, RefreshCw } from "lucide-react";
import PropTypes from "prop-types";
import { Button } from "@/components/ui/button";
import useTranslation from "@/hooks/useTranslation";
import { cardFormat } from "./stats/dashboardCards";

export default function DashboardHeader({ lastUpdated, onRefresh, refreshing = false }) {
  const { t, language } = useTranslation();
  const { date } = cardFormat(language);
  return (
    <section className="grid grid-cols-[1fr_auto] items-center gap-x-3 rounded-2xl border border-[#dcebe8] bg-white px-3 py-2 sm:grid-cols-[1fr_auto_auto] sm:gap-x-4 sm:px-5 sm:py-3">
      <h1 className="text-lg font-semibold tracking-tight text-[#2e4a62] sm:text-2xl">
        {t("dashboard.overviewTitle")}
      </h1>
      <span className="flex items-center gap-1.5 text-xs text-[#486479] sm:gap-2 sm:text-sm" title={date(lastUpdated)}>
        <Clock3 size={16} className="text-[#0b8378]" aria-hidden="true" />
        {t("dashboard.cards.updated")} {date(lastUpdated, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}
      </span>
      <Button type="button" onClick={onRefresh} disabled={refreshing}
        className="col-start-2 row-span-2 row-start-1 h-10 rounded-lg bg-[#078478] px-3 font-medium text-white hover:bg-[#106a62] sm:col-start-3 sm:row-span-1 sm:h-9 sm:px-4"
        aria-label={t("dashboard.refreshAria")}>
        <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
        <span className="hidden min-[380px]:inline">{refreshing ? t("dashboard.refreshing") : t("dashboard.refresh")}</span>
      </Button>
    </section>
  );
}

DashboardHeader.propTypes = {
  lastUpdated: PropTypes.string,
  onRefresh: PropTypes.func.isRequired,
  refreshing: PropTypes.bool,
};
