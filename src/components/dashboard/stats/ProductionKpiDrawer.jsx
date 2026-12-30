import { useState } from "react";
import PropTypes from "prop-types";
import { Dialog } from "radix-ui";
import { Link } from "react-router-dom";
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, FileText, Search, TriangleAlert, X } from "lucide-react";
import ActivityDrawer from "../activities/ActivityDrawer";
import SectionState from "../states/SectionState";
import { cardIcons } from "./dashboardCards";
import { beforeMetric, weightMetric, kpiDate, kpiMatches, kpiPath, kpiValue } from "./productionKpis";
import useProductionKpiDetails from "./useProductionKpiDetails";
import ProductionKpiDetailList from "./ProductionKpiDetailList";
import ui from "../production/ProductionDrawer.module.css";
import styles from "./ProductionKpiDrawer.module.css";

function Overview({ item, summary: s, format, voucherCount }) {
  const { tr, number } = format;
  const before = item.key === beforeMetric;
  const weight = item.key === weightMetric;
  const review = before && s.pendingReconciliationCount;
  const measured = s.harvestedCrabs - s.missingWeightCount;
  const count = n => number(n) + tr(" con", n === 1 ? " crab" : " crabs");
  const stats = before ? [
    [tr("Đã thu hoạch", "Harvested"), count(s.harvestedCrabs)],
    [tr("Lột trước", "Molted before"), count(s.moltedBeforeHarvestCount)],
    [tr("Cần đối soát", "To review"), count(s.pendingReconciliationCount)],
  ] : weight ? [
    [tr("Đã cân", "Weighed"), number(measured) + "/" + count(s.harvestedCrabs)],
    [tr("Trung bình", "Mean"), measured ? number(s.averageHarvestWeightGram) + tr(" g/con", " g/crab") : "—"],
    [tr("Số phiếu", "Vouchers"), voucherCount == null ? "—" : number(voucherCount)],
  ] : [
    [tr("Cua tính KPI", "Eligible"), count(s.totalCrabs)],
    [tr("Được tính", "Included"), count(s[item.count])],
    [tr("Còn lại", "Remaining"), count(s.totalCrabs - s[item.count])],
  ];
  return <>
    {review ? <div className={styles.warning}>
      <TriangleAlert size={24} />
      <div><strong>{tr("Chưa đủ dữ liệu xác định", "Insufficient evidence")}</strong>
        {tr(`${count(review)} có giờ ghi nhận lột muộn hơn giờ thu hoạch.`,
          `A molt was recorded after harvest for ${count(review)}.`)}
      </div>
    </div> : <div className={ui.summary}>
      <div className={ui.total}>{item.label}<strong>{kpiValue(format, item.key, s[item.key])}</strong></div>
      <p className={styles.explain}>{!s.totalCrabs ? tr("Chưa có cua trong kỳ", "No eligible crabs")
        : before && !s.harvestedCrabs ? tr("Chưa có cua thu hoạch", "No harvested crabs")
        : weight && s.missingWeightCount ? tr(`Thiếu cân nặng của ${count(s.missingWeightCount)}.`,
          `Missing weights for ${count(s.missingWeightCount)}.`) : item.help}</p>
    </div>}
    <div className={styles.stats} data-review={!!review}>
      {stats.map(([key, value]) => <div key={key}>{key}<strong>{value}</strong></div>)}
    </div>
  </>;
}

function tabs(item, s, tr) {
  const all = ["all", tr("Tất cả", "All")];
  if (item.key === beforeMetric) {
    const list = [all, ["included", tr("Hợp lệ", "Verified")],
      ["review", tr("Cần đối soát", "To review") + " (" + s.pendingReconciliationCount + ")"]];
    if (s.harvestedCrabs > s.pendingReconciliationCount + s.moltedBeforeHarvestCount)
      list.push(["unrecorded", tr("Chưa ghi nhận", "No record")]);
    return list;
  }
  if (item.key === weightMetric) return [all, ["included", tr("Đã cân", "Weighed")], ["unweighed", tr("Chưa cân", "Unweighed")]];
  return [all, ["included", tr("Được tính", "Included")], ["excluded", tr("Còn lại", "Remaining")]];
}

export default function ProductionKpiDrawer({ scope, lot, selection, query, format, periodValue, readOnly, onClose }) {
  const { item } = selection;
  const { tr } = format;
  const base = query.pages[0];
  const { filter, input, setPage, result, changePeriod, changeStatus, changeSearch } =
    useProductionKpiDetails(base, query.range, item);
  const { data } = result;
  const [voucher, setVoucher] = useState(null);
  const s = base[filter.period];
  const mismatch = data && !kpiMatches(s, data.summary);
  const locked = !!(readOnly || !data || result.readOnly || mismatch);
  const voucherRow = data?.voucherCount === 1 && data.items.find(r => r.voucher);
  const openVoucher = (row, trigger) => setVoucher({ trigger, scope: base.scopeVersion,
    item: { category: "harvest", id: row.voucher.id, areaId: row.areaId } });
  const name = item.key === beforeMetric ? tr("Chi tiết lột trước thu hoạch", "Pre-harvest molt details")
    : tr("Chi tiết ", "Details · ") + item.label;
  const caption = p => base.periodType === "all" ? tr("Toàn thời gian", "All time") :
    base.periodType === "month" ? tr("Tháng ", "Month ") + kpiDate(p.fromDate).slice(3) :
      kpiDate(p.fromDate) + " – " + kpiDate(p.toDate);
  const pageCount = data && Math.ceil(data.totalCount / filter.pageSize);
  const previous = filter.period === "previous";
  const canAnalyze = !previous || !s.isPartial;
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className={ui.overlay} />
      <Dialog.Content className={ui.drawer + " " + styles.drawer} onOpenAutoFocus={e => {
        e.preventDefault();
        e.currentTarget.focus();
      }} onCloseAutoFocus={e => {
        e.preventDefault();
        selection.trigger?.focus?.({ preventScroll: true });
      }}>
        <header>
          <span className={ui.icon}><img alt="" src={import.meta.env.BASE_URL + "icons/" + cardIcons.crabs + ".svg"} /></span>
          <div>
            <Dialog.Title>{name}</Dialog.Title>
            <Dialog.Description asChild>
              <div className={ui.subtitle}>{scope} ·
                {base.previous ? <label>{caption(s)}<ChevronDown size={15} />
                  <select aria-label={tr("Chọn kỳ xem chi tiết", "Detail period")} value={filter.period}
                    onChange={e => changePeriod(e.target.value)}>
                    <option value="current">{tr("Kỳ đã chọn", "Current")} · {caption(base.current)}</option>
                    <option value="previous">{tr("Kỳ trước", "Previous")} · {caption(base.previous)}</option>
                  </select>
                </label> : caption(s)}
              </div>
            </Dialog.Description>
            <p className={styles.lot}>{lot}</p>
          </div>
          <Dialog.Close aria-label={tr("Đóng chi tiết", "Close details")}><X size={21} /></Dialog.Close>
        </header>
        <div className={ui.body}>
          {s.isPartial && previous && <p className={styles.explain}>{tr("So sánh đến ", "Compared up to ")}
            {format.date(s.endUtcExclusive, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} (UTC+7)</p>}
          {mismatch && <div className={ui.caution} role="status">
            {tr("Số liệu đã thay đổi.", "Data changed.")}
            <button type="button" onClick={() => { query.reload(); result.reload(); }}>
              {tr("Cập nhật cả hai", "Refresh both")}</button>
          </div>}
          <Overview {...{ item, format }} summary={s} voucherCount={data?.voucherCount} />
          <div className={ui.tabs} role="group" aria-label={tr("Lọc trạng thái", "Filter status")}>
            {tabs(item, s, tr).map(([key, label]) => <button type="button" key={key}
              aria-pressed={key === filter.status} onClick={() => changeStatus(key)}>{label}</button>)}
          </div>
          <label className={ui.search}>
            <Search size={18} aria-hidden="true" />
            <input type="search" value={input} maxLength={80} onChange={e => changeSearch(e.target.value)}
              placeholder={tr("Tìm mã cua, hộp nuôi...", "Search crab or box...")}
              aria-label={tr("Tìm mã cua, hộp, lô hoặc phiếu", "Find crab, box, lot or voucher")} />
          </label>
          <SectionState query={result} />
          {data && !mismatch && <ProductionKpiDetailList key={JSON.stringify(filter)} items={data.items} singleLot={!!base.crabLotId}
            {...{ format, item, openVoucher, locked }} showArea={!base.farmingAreaId} />}
          {pageCount > 1 && <nav className={ui.paging} aria-label={tr("Phân trang", "Pagination")}>
            <button type="button" disabled={locked || filter.page <= 1} onClick={() => setPage(filter.page - 1)}
              aria-label={tr("Trang trước", "Previous page")}><ChevronLeft size={18} /></button>
            {filter.page} / {pageCount}
            <button type="button" disabled={locked || !data.hasMore} onClick={() => setPage(filter.page + 1)}
              aria-label={tr("Trang sau", "Next page")}><ChevronRight size={18} /></button>
          </nav>}
        </div>
        {!locked && <footer>
          {voucherRow && <button type="button" onClick={e => openVoucher(voucherRow, e.currentTarget)}>
            <FileText size={18} />{tr("Xem phiếu", "View voucher")}</button>}
          {canAnalyze && <Link to={kpiPath(base.farmingAreaId, base.crabLotId, base.periodType, previous ? null : periodValue, s)}>
            {tr("Xem phân tích", "View analytics")} <ArrowUpRight size={17} /></Link>}
        </footer>}
        {voucher && <ActivityDrawer selection={voucher} areaId={base.farmingAreaId} format={format}
          readOnly={locked} onClose={() => setVoucher(null)} />}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

Overview.propTypes = { item: PropTypes.object.isRequired, summary: PropTypes.object.isRequired,
  format: PropTypes.object.isRequired, voucherCount: PropTypes.number };
ProductionKpiDrawer.propTypes = { scope: PropTypes.string.isRequired, lot: PropTypes.string.isRequired,
  selection: PropTypes.object.isRequired, query: PropTypes.object.isRequired, format: PropTypes.object.isRequired,
  periodValue: PropTypes.string, readOnly: PropTypes.bool, onClose: PropTypes.func.isRequired };
