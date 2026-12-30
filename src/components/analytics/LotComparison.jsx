import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, ChevronDown, Columns2, RefreshCw } from "lucide-react";
import useSelectedArea from "../../hooks/useSelectedArea";
import useTranslation from "../../hooks/useTranslation";
import useDashboardLots from "../../hooks/useDashboardLots";
import { currentDashboardPeriodValue } from "../../utils/dashboardPeriod";
import { cardFormat } from "../dashboard/stats/dashboardCards";
import { eligibleLots, kpiMetrics, kpiValue, kpiPath } from "../dashboard/stats/productionKpis";
import useProductionKpis from "../dashboard/stats/useProductionKpis";
import styles from "../dashboard/stats/ProductionKpis.module.css";

export default function LotComparison() {
  const { language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const format = cardFormat(language);
  const { selectedAreaId } = useSelectedArea();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const requestedType = params.get("periodType") || state?.periodType;
  const type = ["week", "all"].includes(requestedType) ? requestedType : "month";
  const value = type === "all" ? "" : params.get("period") ?? state?.periodValue ?? currentDashboardPeriodValue(type);
  const requested = params.get("lot") ?? state?.crabLotId ?? "";
  const selected = [...new Set(requested.split(",").filter(Boolean))].slice(0, 5);
  const change = (kind, period, ids) => {
    const next = new URLSearchParams(kpiPath(selectedAreaId, null, kind, period, null, true).split("?")[1]);
    next.set("lot", ids.join(","));
    setParams(next, { replace: true });
  };
  const { data: lots, failed: error, reload: reloadLots } = useDashboardLots(selectedAreaId);

  const available = eligibleLots(lots || [], selectedAreaId);
  const chosen = available.filter(lot => selected.includes(lot.id));
  const ids = chosen.map(lot => lot.id);
  const invalidLot = !!lots && ids.length !== selected.length;
  const { pages, loading, failed, invalid, reload } =
    useProductionKpis(selectedAreaId, type, value, !invalidLot && ids.length >= 2 ? ids : []);
  const range = pages?.[0]?.current;
  const back = kpiPath(selectedAreaId, ids[0], type, value, range);

  return <main className={styles.panel}>
    <header className={styles.header}>
      <h2><Columns2 />{tr("So sánh lô cua", "Compare crab lots")}</h2>
      <div className={styles.actions}>
        <Link to={back}><ArrowLeft size={17} />{tr("Tổng quan phân tích", "Analytics overview")}</Link>
      </div>
    </header>
    <div className={styles.filters}>
      <label><CalendarDays /><select aria-label={tr("Kỳ thống kê", "Period")} value={type}
        onChange={e => {
          const next = e.target.value;
          change(next, next === "all" ? "" : currentDashboardPeriodValue(next), ids);
        }}>
        <option value="all">{tr("Toàn thời gian", "All time")}</option>
        <option value="week">{tr("Tuần", "Week")}</option>
        <option value="month">{tr("Tháng", "Month")}</option>
      </select><ChevronDown /></label>
      {type !== "all" && <label><CalendarDays /><input aria-label={tr("Chọn kỳ", "Select period")}
        type={type} value={value} required max={currentDashboardPeriodValue(type)} onChange={e => change(type, e.target.value, ids)} /></label>}
    </div>
    {lots && <section className={styles.compare}>
      <fieldset>
        <legend>{tr("Chọn từ 2 đến 5 lô để so sánh", "Choose 2 to 5 lots to compare")} ({ids.length}/5)</legend>
        {available.map(lot => <label key={lot.id}>
          <input type="checkbox" checked={ids.includes(lot.id)} disabled={ids.length >= 5 && !ids.includes(lot.id)}
            onChange={e => change(type, value, e.target.checked ? [...ids, lot.id] : ids.filter(id => id !== lot.id))} />
          {lot.lotCode}
        </label>)}
      </fieldset>
      {invalidLot && <p className={styles.notice} role="alert">
        {tr("Có lô ngoài khu nuôi đã chọn.", "A lot is outside this area.")}
        <button type="button" onClick={() => change(type, value, ids)}>{tr("Bỏ lô không hợp lệ", "Remove unavailable lots")}</button>
      </p>}
      {available.length < 2 && <p className={styles.caption}>
        {tr("Khu này chưa đủ hai lô. Hãy chọn khu khác hoặc tất cả khu nuôi.",
          "Fewer than two lots in this area. Select another area or all areas.")}
      </p>}
      {invalid && <p className={styles.notice} role="alert">{tr("Vui lòng chọn kỳ hợp lệ.", "Choose a valid period.")}</p>}
      {pages && <div className={styles.scroll}>
        <table aria-label={tr("So sánh chỉ số sản xuất", "Production KPI comparison")}>
          <thead><tr><th scope="col">{tr("Chỉ số", "Metric")}</th>
            {chosen.map(lot => <th key={lot.id} scope="col">{lot.lotCode}</th>)}</tr></thead>
          <tbody>
            <tr><th scope="row">{tr("Số cua tính KPI", "Eligible crabs")}</th>
              {pages.map(p => <td key={p.crabLotId}>{format.number(p.current.totalCrabs)}</td>)}</tr>
            {kpiMetrics(tr).map(item => <tr key={item.key}><th scope="row">{item.label}</th>
              {pages.map(({ crabLotId, current }) => <td key={crabLotId}>
                {item.key === "moltingAmongHarvestedRate" && current.pendingReconciliationCount > 0
                  ? tr("Cần đối soát", "Needs review")
                  : item.key === "totalHarvestWeightKg" && current.missingWeightCount > 0
                    ? tr("Thiếu cân nặng", "Missing weights") : kpiValue(format, item.key, current[item.key])}
              </td>)}
            </tr>)}
          </tbody>
        </table>
        {pages.some(p => !p.current.totalCrabs) && <p className={styles.caption}>
          {tr("Lô chưa có cua trong kỳ hiển thị dấu —.", "Lots without eligible crabs display —.")}
        </p>}
      </div>}
    </section>}
    {(loading || (!lots && !error)) && <div className={styles.status} role="status">{tr("Đang tải…", "Loading…")}</div>}
    {(error || failed) && <div className={styles.status} role="alert">{tr("Không tải được dữ liệu.", "Could not load data.")}
      <button type="button" onClick={error ? reloadLots : reload}>
        <RefreshCw size={16} />{tr("Thử lại", "Retry")}
      </button></div>}
  </main>;
}
