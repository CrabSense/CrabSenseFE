import { useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, CalendarDays, ChartColumnIncreasing, Scale, TrendingUp } from "lucide-react";
import useTranslation from "../../../hooks/useTranslation";
import SectionState from "../states/SectionState";
import { cardFormat } from "../stats/dashboardCards";
import { analysisPath, dateLabel, ranges, selectedPeriod } from "./productionTrends";
import useProductionTrends from "./useProductionTrends";
import ProductionCharts from "./ProductionCharts";
import ProductionDetailDrawer from "./ProductionDetailDrawer";
import styles from "./ProductionTrends.module.css";

export default function ProductionTrendsPanel({ areaId, areaCode, range, onRangeChange, refreshKey }) {
  const { language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const format = { ...cardFormat(language), tr };
  const { number, kg } = format;
  const query = useProductionTrends(areaId, range, refreshKey);
  const { data, readOnly } = query;
  const [selection, select] = useState(null);
  const active = selection && data && data.fromDate === selection.start ? selection : null;
  const period = active && selectedPeriod(data, active.date);
  const summary = data?.summary;
  const measured = summary ? summary.harvestedCount - summary.missingWeightCount : 0;
  const scope = areaId ? areaCode || tr("Khu đang chọn", "Selected area") : tr("Tất cả khu nuôi", "All areas");
  const periods = { "7d": tr("7 ngày", "7 days"), "30d": tr("30 ngày", "30 days"), "12m": tr("12 tháng", "12 months") };
  const series = [
    { key: "moltedCount", category: "molting", label: tr("Lột thành công", "Molted"), color: "#8029d7" },
    { key: "harvestedCount", category: "harvest", label: tr("Thu hoạch", "Harvested"), color: "#008a53" },
    { key: "deathCount", category: "mortality", label: tr("Cua chết", "Deaths"), color: "#d52a3b" },
  ];
  const count = n => number(n) + tr(" con", n === 1 ? " crab" : " crabs");
  const open = (weight, category, date, trigger) => {
    if (!readOnly) select({ weight, category, date, trigger, start: data.fromDate });
  };
  const chartProps = { data, format, tr, series, scope, selected: active?.date,
    onPick: readOnly ? null : (weight, date, trigger) => open(weight, weight ? "harvest" : "all", date, trigger) };
  const button = (weight, label, category = weight ? "harvest" : "all") =>
    <button type="button" className={styles.detailLink} aria-haspopup="dialog" disabled={readOnly}
      aria-label={label} onClick={e => open(weight, category, null, e.currentTarget)}>
      {tr("Xem chi tiết", "View details")}<ArrowRight size={17} />
    </button>;

  return <div className={styles.layout} data-open={!!period}>
    <section aria-labelledby="production-title" className={styles.panel}>
      <header className={styles.heading}>
        <h2 id="production-title"><TrendingUp aria-hidden="true" />{tr("Hiệu quả sản xuất", "Production performance")}
          <span className={styles.scope}>{scope}</span>
        </h2>
        {data && !readOnly && <Link to={analysisPath(areaId, data)}>
          {tr("Xem phân tích", "View analytics")} <ArrowUpRight size={18} aria-hidden="true" />
        </Link>}
        <div className={styles.dates} aria-live="polite">
          {data && <><CalendarDays size={17} aria-hidden="true" />{dateLabel(data.fromDate)} – {dateLabel(data.toDate)}</>}
        </div>
        <div role="group" aria-label={tr("Khoảng thời gian sản xuất", "Production range")} className={styles.ranges}>
          {Object.entries(periods).map(([key, label]) => <button key={key} type="button"
            aria-pressed={range === key} onClick={() => onRangeChange(key)}>{label}</button>)}
        </div>
      </header>
      <SectionState query={query} />
      {data && <div className={styles.grid}>
        <article className={styles.card}>
          <h3><TrendingUp aria-hidden="true" />{tr("Biến động sản xuất", "Production trends")}</h3>
          <div className={styles.metrics}>
            {series.map(item => <button key={item.key} type="button" disabled={readOnly} aria-haspopup="dialog"
              onClick={e => open(false, item.category, null, e.currentTarget)}>
              {item.label}<strong style={{ color: item.color }}>{count(summary[item.key])}</strong>
            </button>)}
          </div>
          <ProductionCharts {...chartProps} />
          {button(false, tr("Xem chi tiết sản xuất", "View production details"))}
        </article>
        <article className={styles.card}>
          <h3><ChartColumnIncreasing aria-hidden="true" />{tr("Sản lượng thu hoạch", "Harvest yield")}</h3>
          <div className={styles.yield}>
            <button type="button" disabled={readOnly} aria-haspopup="dialog"
              onClick={e => open(true, "harvest", null, e.currentTarget)}>
              {tr("Tổng khối lượng", "Total weight")}<strong>{kg(summary.harvestWeightKg)}</strong>
            </button>
            <button type="button" disabled={readOnly} aria-haspopup="dialog"
              onClick={e => open(true, "harvest", null, e.currentTarget)}>
              {tr("Đã thu hoạch", "Harvested")}<strong>{count(summary.harvestedCount)}</strong>
            </button>
          </div>
          <ProductionCharts {...chartProps} weight />
          {summary.missingWeightCount > 0 && <p className={styles.warning}>
            {tr(`Thiếu cân nặng của ${count(summary.missingWeightCount)}. Chỉ hiển thị cột có đủ số cân.`,
              `Missing weights for ${count(summary.missingWeightCount)}. Only complete bars are shown.`)}
          </p>}
          <div className={styles.mean}>
            <Scale size={17} aria-hidden="true" />{tr("Trung bình", "Average")}
            <strong>{measured ? number(summary.averageWeightGram) + tr(" g/con", " g/crab") : "—"}
              {measured > 0 && summary.missingWeightCount > 0 && tr(` (${measured} con đã cân)`, ` (${measured} weighed)`)}
            </strong>
          </div>
          <div className={styles.mean}>
            <CalendarDays size={17} aria-hidden="true" />{tr("Số ngày thu hoạch", "Harvest days")}
            <strong>{number(summary.harvestDays)} {tr("ngày", summary.harvestDays === 1 ? "day" : "days")}</strong>
          </div>
          {button(true, tr("Xem chi tiết thu hoạch", "View harvest details"))}
        </article>
      </div>}
    </section>
    {period && <ProductionDetailDrawer key={active.date || "range"} {...{ areaId, scope, range, period, format, series }}
      selection={active} chart={query} onDate={date => select({ ...active, date })} onClose={() => select(null)} />}
  </div>;
}

ProductionTrendsPanel.propTypes = {
  areaId: PropTypes.string, areaCode: PropTypes.string, range: PropTypes.oneOf(Object.keys(ranges)).isRequired,
  onRangeChange: PropTypes.func.isRequired, refreshKey: PropTypes.string,
};
