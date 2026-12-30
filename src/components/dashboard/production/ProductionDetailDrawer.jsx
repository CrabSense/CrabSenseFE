import { useState } from "react";
import PropTypes from "prop-types";
import { Dialog } from "radix-ui";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Box, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleAlert,
  FileText, Scale, Search, TrendingUp, X } from "lucide-react";
import SectionState from "../states/SectionState";
import ActivityDrawer from "../activities/ActivityDrawer";
import { analysisPath, dateLabel, matchesPoint, timeOf } from "./productionTrends";
import useProductionDetails from "./useProductionDetails";
import ProductionEventList from "./ProductionEventList";
import styles from "./ProductionDrawer.module.css";

function HarvestSummary({ summary, voucherCount, format }) {
  const { number, kg, tr } = format;
  const measured = summary.harvestedCount - summary.missingWeightCount;
  return <section className={styles.summary}>
    <div className={styles.total}>{tr("Tổng khối lượng", "Total weight")}<strong>{kg(summary.harvestWeightKg)}</strong></div>
    <div className={styles.stats}>
      <div>{tr("Đã thu hoạch", "Harvested")}<strong>{number(summary.harvestedCount)} {tr("con", "crabs")}</strong></div>
      <div>{tr("Trung bình", "Average")}<strong>
        {measured ? number(summary.averageWeightGram) + tr(" g/con", " g/crab") : "—"}
      </strong></div>
      <div>{tr("Số phiếu", "Vouchers")}<strong>{number(voucherCount)}</strong></div>
    </div>
    {summary.harvestedCount > 0 && (summary.missingWeightCount ?
      <p className={styles.caution}><CircleAlert size={16} />
        {tr(`Thiếu cân nặng của ${summary.missingWeightCount} con. Trung bình tính trên ${measured} con đã cân.`,
          `${summary.missingWeightCount} missing weights. Average based on ${measured} weighed crabs.`)}
      </p> : <p className={styles.complete}><CheckCircle2 size={16} />
        {tr(`Đã cân đủ ${measured}/${measured} con`, `All ${measured} crabs weighed`)}
      </p>)}
  </section>;
}

function VoucherInfo({ data, format }) {
  const { number, tr, date } = format;
  const voucher = data.items.find(r => r.voucher)?.voucher;
  if (data.voucherCount > 1) return <p className={styles.note}>
    {number(data.voucherCount)} {tr("phiếu hoàn thành trong kỳ", "completed vouchers in this period")}
  </p>;
  if (!voucher) return null;
  const lots = [...new Set(data.items.map(r => r.lotCode))];
  const complete = data.summary.harvestedCount === data.items.length && data.items.every(r => r.voucher);
  return <section className={styles.group}>
    <h3>{tr("Thông tin phiếu thu hoạch", "Harvest voucher")}</h3>
    <dl>
      <div><dt>{tr("Mã phiếu", "Voucher code")}</dt><dd>{voucher.code}</dd></div>
      <div><dt>{tr("Trạng thái", "Status")}</dt><dd className={styles.pill}>{tr("Hoàn thành", "Completed")}</dd></div>
      {complete && lots.length === 1 && lots[0] && <div><dt>{tr("Lô cua", "Lot")}</dt><dd>{lots[0]}</dd></div>}
      <div><dt>{tr("Hoàn tất lúc", "Completed at")}</dt><dd>
        {date(voucher.completedAt) !== date(data.items[0].occurredAt) || data.fromDate !== data.toDate
          ? date(voucher.completedAt) + " · " : ""}{timeOf(date, voucher.completedAt)}
      </dd></div>
    </dl>
  </section>;
}

export default function ProductionDetailDrawer({ areaId, scope, range, selection, period, chart, series, format,
  onClose, onDate }) {
  const { tr, number } = format;
  const { search } = useLocation();
  const [voucher, setVoucher] = useState(null);
  const [firstPage, setFirstPage] = useState(null);
  const { query, category, page, setPage, input, changeCategory, changeSearch } =
    useProductionDetails(areaId, range, selection, period);
  const { data } = query;
  const harvest = selection.weight;
  // The drawer is keyed by scope, range and date. Keep the period header steady
  // while typing, but never reuse event rows or enable actions from an old page.
  const rememberHeader = () => {
    if (harvest && data && !data.filter.search && data.filter.page === 1) setFirstPage(data);
  };
  const sameVoucher = data && firstPage && data.scopeVersion === firstPage.scopeVersion
    && data.voucherCount === 1 && firstPage.voucherCount === 1
    && data.items[0]?.voucher?.id && data.items[0].voucher.id === firstPage.items[0]?.voucher?.id
    && matchesPoint(data.summary, firstPage.summary);
  const header = query.loading || (data?.filter.search && sameVoucher) ? firstPage || data : data;
  const Icon = harvest ? Scale : TrendingUp;
  const summary = data?.summary || period.summary;
  const mismatch = data && !matchesPoint(summary, period.summary);
  const locked = Boolean(!data || chart.readOnly || query.readOnly || mismatch);
  const current = data?.items.find(row => row.voucher);
  const viewVoucher = (row, trigger) => setVoucher({
    trigger, scope: data.scopeVersion, item: { category: "harvest", id: row.voucher.id, areaId: row.areaId },
  });
  const month = range === "12m";
  const allDates = dateLabel(chart.data.fromDate) + " – " + dateLabel(chart.data.toDate);
  const pageCount = data && Math.ceil(data.totalCount / data.filter.pageSize);
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className={styles.overlay} />
      <Dialog.Content className={styles.drawer} onOpenAutoFocus={e => {
        e.preventDefault();
        e.currentTarget.focus();
      }} onCloseAutoFocus={e => {
        e.preventDefault();
        selection.trigger?.focus?.({ preventScroll: true });
      }}>
        <header>
          <span className={styles.icon}><Icon size={28} aria-hidden="true" /></span>
          <div>
            <Dialog.Title>{harvest ? tr("Chi tiết thu hoạch", "Harvest details") :
              tr("Chi tiết sản xuất", "Production details")}</Dialog.Title>
            <Dialog.Description asChild>
              <div className={styles.subtitle}>{scope} ·
                <label>
                  {selection.date ? dateLabel(selection.date, month) : allDates}<ChevronDown size={15} />
                  <select aria-label={tr("Chọn mốc thời gian", "Select period")} value={selection.date || ""}
                    onChange={e => onDate(e.target.value || null)}>
                    <option value="">{tr("Toàn kỳ", "Entire range")} · {allDates}</option>
                    {chart.data.points.map(p => <option key={p.date} value={p.date}>{dateLabel(p.date, month)}</option>)}
                  </select>
                </label>
              </div>
            </Dialog.Description>
          </div>
          <Dialog.Close aria-label={tr("Đóng chi tiết", "Close details")}><X size={21} /></Dialog.Close>
        </header>
        <div className={styles.body}>
          {mismatch && <div role="status" className={styles.caution}>
            {tr("Số liệu đã thay đổi.", "Data has changed.")}
            <button type="button" onClick={() => { chart.reload(); query.reload(); }}>
              {tr("Cập nhật cả hai", "Refresh both")}
            </button>
          </div>}
          {harvest ? <>
            {header && <HarvestSummary summary={summary} voucherCount={header.voucherCount} format={format} />}
            {header && <VoucherInfo data={header} format={format} />}
          </> : <>
            <div className={styles.summary}>
              <div className={styles.stats}>
                {series.map(item => <div key={item.key}>{item.label}
                  <strong style={{ color: item.color }}>{number(summary[item.key])} {tr("con", "crabs")}</strong>
                </div>)}
              </div>
            </div>
            <div className={styles.tabs} role="group" aria-label={tr("Loại sự kiện", "Event type")}>
              {[{ category: "all", label: tr("Tất cả", "All") }, ...series].map(item =>
                <button type="button" key={item.category} aria-pressed={category === item.category}
                  onClick={() => changeCategory(item.category)}>{item.label}</button>)}
            </div>
          </>}
          <section className={styles.group}>
            <h3>{harvest ? tr("Danh sách cua thu hoạch", "Harvested crabs") : tr("Danh sách sự kiện", "Events")}
              {data && <span className={styles.pill}>{number(data.totalCount)}</span>}
            </h3>
            <label className={styles.search}>
              <Search size={18} aria-hidden="true" />
              <input type="search" value={input} onChange={e => { rememberHeader(); changeSearch(e.target.value); }} maxLength={80}
                placeholder={harvest ? tr("Tìm mã cua hoặc hộp nuôi...", "Search crab or box...") :
                  tr("Tìm mã cua, hộp, lô, phiếu...", "Search crab, box, lot, voucher...")}
                aria-label={tr("Tìm mã cua, hộp, lô hoặc phiếu", "Search crab, box, lot or voucher")} />
            </label>
            <SectionState query={query} />
            {data && <ProductionEventList {...{ data, harvest, format, series }} showArea={!areaId}
              showDay={period.fromDate !== period.toDate} readOnly={locked} onVoucher={viewVoucher} />}
            {pageCount > 1 && <nav className={styles.paging} aria-label={tr("Phân trang", "Pagination")}>
              <button type="button" aria-label={tr("Trang trước", "Previous page")} disabled={locked || page <= 1}
                onClick={() => setPage(page - 1)}><ChevronLeft size={19} /></button>
              {page} / {pageCount}
              <button type="button" aria-label={tr("Trang sau", "Next page")} disabled={locked || !data.hasMore}
                onClick={() => { rememberHeader(); setPage(page + 1); }}><ChevronRight size={19} /></button>
            </nav>}
          </section>
        </div>
        {!locked && <footer>
          {harvest && data.voucherCount === 1 && current && <button type="button"
            onClick={e => viewVoucher(current, e.currentTarget)}><FileText size={17} />{tr("Xem phiếu", "View voucher")}</button>}
          {!harvest && <Link to={"/dashboard/cards/boxes?" + new URLSearchParams({ farmingAreaId: areaId || "all" })}
            state={{ dashboardSearch: search }}><Box size={17} />{tr("Xem hộp nuôi", "View boxes")}</Link>}
          <Link to={analysisPath(areaId, period)}>{tr("Xem phân tích", "View analytics")}<ArrowUpRight size={17} /></Link>
        </footer>}
        {voucher && <ActivityDrawer selection={voucher} areaId={areaId} format={format}
          readOnly={locked} onClose={() => setVoucher(null)} />}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

HarvestSummary.propTypes = {
  summary: PropTypes.object.isRequired, voucherCount: PropTypes.number.isRequired, format: PropTypes.object.isRequired,
};
VoucherInfo.propTypes = { data: PropTypes.object.isRequired, format: PropTypes.object.isRequired };
ProductionDetailDrawer.propTypes = {
  areaId: PropTypes.string, scope: PropTypes.string.isRequired, range: PropTypes.string.isRequired,
  selection: PropTypes.object.isRequired, period: PropTypes.object.isRequired, chart: PropTypes.object.isRequired,
  series: PropTypes.array.isRequired, format: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired, onDate: PropTypes.func.isRequired,
};
