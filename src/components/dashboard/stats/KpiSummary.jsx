import ProductionKpiDrawer from "./ProductionKpiDrawer";
import SectionState from "../states/SectionState";
import { useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUp, CalendarDays, ChartNoAxesCombined, ChevronDown, Clock3,
  Columns2, Heart, HeartPulse, Info, Layers, RefreshCw, Scale, ShoppingBasket } from "lucide-react";
import useTranslation from "../../../hooks/useTranslation";
import { cardFormat, cardIcons } from "./dashboardCards";
import { eligibleLots, kpiChange, kpiDate, kpiMetrics, kpiValue, kpiPath } from "./productionKpis";
import useProductionKpis from "./useProductionKpis";
import useDashboardLots from "../../../hooks/useDashboardLots";
import styles from "./ProductionKpis.module.css";

const icons = { survivalRate: HeartPulse, moltingRate: RefreshCw, harvestRate: ShoppingBasket,
  mortalityRate: Heart, totalHarvestWeightKg: Scale };

function Delta({ change, tr, unavailable }) {
  if (unavailable) return <span className={styles.badge}>{tr("Chưa thể so sánh", "Not comparable")}</span>;
  if (!change) return null;
  if (!change.amount) return <span className={styles.badge}>{tr("Không đổi", "No change")}</span>;
  const up = change.direction === "up";
  const Icon = up ? ArrowUp : ArrowDown;
  return <span className={styles.badge} data-tone={change.tone}>
    <Icon size={17} aria-hidden="true" />
    <span className={styles.sr}>{up ? tr("Tăng ", "Up ") : tr("Giảm ", "Down ")}</span>
    {change.amount.toLocaleString(tr("vi-VN", "en-GB"))}{change.relative ? "%" : tr(" điểm %", " pp")}
  </span>;
}

function KpiCard({ item, current, previous, format, tr, onOpen, selected, disabled }) {
  const { key, label, help, count } = item;
  const Icon = icons[key];
  const weight = key === "totalHarvestWeightKg";
  const before = key === "moltingAmongHarvestedRate";
  const pending = before && current.pendingReconciliationCount > 0;
  const measured = current.harvestedCrabs - current.missingWeightCount;
  const n = before ? current.harvestedCrabs : current.totalCrabs;
  const value = current[key];
  const last = previous?.[key];
  const delta = kpiChange(key, value, last);
  const { number } = format;
  const crabs = x => number(x) + tr(" con", x === 1 ? " crab" : " crabs");
  const [showHelp, setShowHelp] = useState(false);
  const showPrevious = previous?.totalCrabs > 0 && !pending;
  function detail() {
    if (!current.totalCrabs) return tr("Chưa có cua trong kỳ", "No crabs in period");
    if (pending) return crabs(current.pendingReconciliationCount) + tr(" cần đối soát", " to review");
    if (weight) return crabs(current.harvestedCrabs) + tr(" thu hoạch", " harvested");
    if (!n) return tr("Chưa thu hoạch", "No harvests");
    return number(current[count]) + "/" + crabs(n);
  }

  return <article className={styles.card} data-metric={key} data-selected={selected} data-pending={pending}>
    <div className={styles.cardHead}>
      <span className={styles.icon} aria-hidden="true">
        {Icon ? <Icon /> : <img alt="" src={import.meta.env.BASE_URL + "icons/" + cardIcons.crabs + ".svg"} />}
      </span>
      <h3>{label}</h3>
      <button type="button" className={styles.info} aria-label={tr("Cách tính ", "Formula for ") + label}
        aria-expanded={showHelp} aria-describedby={key + "-help"}
        onClick={() => setShowHelp(v => !v)} onBlur={() => setShowHelp(false)}
        onKeyDown={e => { if (e.key === "Escape") setShowHelp(false); }}>
        <Info size={17} />
      </button>
      <p id={key + "-help"} role="tooltip" data-open={showHelp} className={styles.tip}>{help}</p>
    </div>
    <div className={styles.result}>
      <strong>{kpiValue(format, key, value)}</strong>
      <Delta change={delta} tr={tr} unavailable={(showPrevious && !delta && value != null)} />
    </div>
    <div className={styles.context}>
      <span>{detail()}</span>
      {showPrevious && <span>{tr("Kỳ trước ", "Previous ")}{kpiValue(format, key, last)}</span>}
    </div>
    {pending ? <div className={styles.warn}><Clock3 size={17} />{tr("Kiểm tra thời điểm lột", "Check molting times")}</div>
      : weight && current.missingWeightCount > 0 ? <div className={styles.warn}>
        {tr("Thiếu cân nặng của ", "Missing weights for ")}{crabs(current.missingWeightCount)}</div>
      : weight && measured > 0 ? <div className={styles.average}><Scale size={17} />
        {tr("Trung bình ", "Average ")}{number(current.averageHarvestWeightGram)}{tr(" g/con", " g/crab")}</div>
      : !weight && value != null && <div className={styles.track} aria-hidden="true"><span style={{ width: value + "%" }} /></div>}
    <button type="button" className={styles.detail} aria-haspopup="dialog" disabled={disabled}
      aria-label={tr("Xem chi tiết ", "View details ") + label} onClick={e => onOpen({ item, trigger: e.currentTarget })}>
      {tr("Xem chi tiết", "View details")} <ArrowRight size={17} />
    </button>
  </article>;
}

export default function DashboardKpis(props) {
  const { areaId, periodType, periodValue, crabLotId } = props;
  const lots = useDashboardLots(areaId);
  return <KpiSummary key={JSON.stringify([areaId, periodType, periodValue, crabLotId])}
    {...props} lotsQuery={lots} crabLots={eligibleLots(lots.data ?? [], areaId)} />;
}

function KpiSummary({ areaId, areaCode, refreshKey, periodType, periodValue, periodMaxValue,
  crabLots, crabLotId, lotsQuery, onPeriodTypeChange, onPeriodValueChange, onCrabLotChange }) {
  const { language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const format = { ...cardFormat(language), tr };
  const [selection, select] = useState(null);
  const knownLot = !crabLotId || crabLots.some(lot => lot.id === crabLotId);
  // A retained list can still identify the same lot during a temporary outage.
  // Never substitute the all-lots request for an unverified selection.
  const blocked = !knownLot;
  const query = useProductionKpis(areaId, periodType, periodValue, blocked ? [] : [crabLotId], refreshKey);
  const { pages, invalid } = query;
  const data = pages?.[0];
  const current = data?.current;
  const previous = data?.previous;
  const disabled = query.readOnly || blocked || !!(crabLotId && lotsQuery.readOnly);
  const drawer = selection && data && !blocked;
  const scope = areaCode || (areaId ? tr("Khu đang chọn", "Selected area") : tr("Tất cả khu nuôi", "All areas"));
  const lot = crabLots.find(l => l.id === crabLotId)?.lotCode || tr("Tất cả lô", "All lots");
  return <div className={styles.layout} data-open={!!drawer}>
    <section className={styles.panel} aria-labelledby="kpi-title">
    <header className={styles.header}>
      <h2 id="kpi-title"><ChartNoAxesCombined />{tr("Chỉ số hiệu quả sản xuất", "Production KPIs")}</h2>
      {!disabled && current && <div className={styles.actions}>
        <Link className={styles.primary} to={kpiPath(areaId, crabLotId, periodType, periodValue, current, true)}>
          <Columns2 size={18} />{tr("So sánh lô cua", "Compare lots")}
        </Link>
        <Link to={kpiPath(areaId, crabLotId, periodType, periodValue, current)}>{tr("Xem phân tích", "View analytics")}<ArrowRight size={17} /></Link>
      </div>}
    </header>
    <div className={styles.filters}>
      <label><CalendarDays /><select aria-label={tr("Kỳ thống kê", "Period")} value={periodType}
        onChange={e => onPeriodTypeChange(e.target.value)}>
        <option value="all">{tr("Toàn thời gian", "All time")}</option>
        <option value="week">{tr("Tuần", "Week")}</option>
        <option value="month">{tr("Tháng", "Month")}</option>
      </select><ChevronDown /></label>
      {periodType !== "all" && <label className={styles.period}><CalendarDays />
        <span aria-hidden="true">{periodType === "month" ? periodValue.split("-").reverse().join("/") : periodValue}</span>
        <input type={periodType} value={periodValue}
        max={periodMaxValue} required aria-label={periodType === "month" ? tr("Chọn tháng", "Select month") : tr("Chọn tuần", "Select week")}
        onChange={e => onPeriodValueChange(e.target.value)} /><ChevronDown /></label>}
      <label className={styles.lots}><Layers /><select aria-label={tr("Lô cua nhập", "Crab lot")} value={crabLotId}
        disabled={lotsQuery.loading || lotsQuery.offline} onChange={e => onCrabLotChange(e.target.value)}>
        {!knownLot && <option disabled value={crabLotId}>{tr("Lô chưa xác minh", "Unverified lot")}</option>}
        <option value="">{tr("Tất cả lô", "All lots")}</option>
        {crabLots.map(lot => <option key={lot.id} value={lot.id} title={lot.name} disabled={lotsQuery.readOnly}>{lot.lotCode}</option>)}
      </select><ChevronDown /></label>
      {current && <span className={styles.count} title={tr(
        "Cua sống đầu kỳ và cua được đưa vào hộp trong kỳ, mỗi con chỉ tính một lần.",
        "Crabs alive at the start plus crabs placed in boxes during the period, counted once each.")}>
        <img alt="" src={import.meta.env.BASE_URL + "icons/" + cardIcons.crabs + ".svg"} />
        {format.number(current.totalCrabs)}{tr(" con tính KPI", " eligible crabs")}
      </span>}
    </div>
    {(!lotsQuery.loading || crabLotId) && <SectionState query={lotsQuery} label={tr("Danh sách lô", "Lot list")} />}
    {!knownLot && !lotsQuery.readOnly && <p role="alert" className={styles.notice}>
      {tr("Lô đã chọn không còn trong phạm vi này. Vui lòng chọn lại lô.", "The selected lot is outside this scope. Choose a lot again.")}
    </p>}
    {invalid && <p role="alert" className={styles.notice}>{tr("Vui lòng chọn kỳ hợp lệ.", "Choose a valid period.")}</p>}
    {!blocked && <SectionState query={query} />}
    {current && <>
      <p className={styles.caption} aria-live="polite">
        <span><CalendarDays size={17} />{current.fromDate ? kpiDate(current.fromDate) + " – " + kpiDate(current.toDate)
          : tr("Toàn thời gian", "All time")}</span>
        {previous && <span>{previous.totalCrabs
          ? tr("So với ", "Compared with ") + kpiDate(previous.fromDate) + " – " + kpiDate(previous.toDate)
          : tr("Chưa có dữ liệu kỳ trước", "No previous data")}</span>}
        {!current.totalCrabs && <span>{tr("Chưa có cua trong kỳ đã chọn", "No eligible crabs")}</span>}
      </p>
      <div className={styles.grid}>{kpiMetrics(tr).map(item =>
        <KpiCard key={item.key} selected={selection?.item.key === item.key} disabled={!!disabled} onOpen={select} item={item} current={current} previous={previous} format={format} tr={tr} />
      )}</div>
    </>}
  </section>
    {drawer && <ProductionKpiDrawer {...{ scope, lot, selection, query, format, periodValue }}
      readOnly={!!disabled} onClose={() => select(null)} />}
  </div>;
}

Delta.propTypes = { change: PropTypes.shape({ direction: PropTypes.string, amount: PropTypes.number,
  tone: PropTypes.string, relative: PropTypes.bool }), tr: PropTypes.func.isRequired, unavailable: PropTypes.bool };
KpiCard.propTypes = { onOpen: PropTypes.func.isRequired, selected: PropTypes.bool, disabled: PropTypes.bool, item: PropTypes.shape({ key: PropTypes.string, count: PropTypes.string,
  label: PropTypes.string, help: PropTypes.string }).isRequired, current: PropTypes.object.isRequired,
  previous: PropTypes.object, format: PropTypes.object.isRequired, tr: PropTypes.func.isRequired };
KpiSummary.propTypes = {
  areaId: PropTypes.string, areaCode: PropTypes.string, refreshKey: PropTypes.string, periodType: PropTypes.oneOf(["all", "week", "month"]).isRequired,
  periodValue: PropTypes.string, periodMaxValue: PropTypes.string, crabLots: PropTypes.array.isRequired,
  crabLotId: PropTypes.string, lotsQuery: PropTypes.object.isRequired,
  onPeriodTypeChange: PropTypes.func.isRequired, onPeriodValueChange: PropTypes.func.isRequired,
  onCrabLotChange: PropTypes.func.isRequired,
};
DashboardKpis.propTypes = {
  ...KpiSummary.propTypes,
  lotsQuery: PropTypes.object,
  crabLots: PropTypes.array,
};
