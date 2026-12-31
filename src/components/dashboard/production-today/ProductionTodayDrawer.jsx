import { useState } from "react";
import PropTypes from "prop-types";
import { Dialog } from "radix-ui";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, ChevronLeft, ChevronRight, FileText, Scale, Search, TriangleAlert, X } from "lucide-react";
import useTranslation from "../../../hooks/useTranslation";
import SectionState from "../states/SectionState";
import ActivityDrawer from "../activities/ActivityDrawer";
import { cardFormat, cardIcons } from "../stats/dashboardCards";
import { cardPath } from "../details/navigation";
import { analysisPath, blankFilters, categoryTitles, causes, matchesCard, sources } from "./productionToday";
import useProductionToday from "./useProductionToday";
import ProductionTodayList from "./ProductionTodayList";
import ui from "../production/ProductionDrawer.module.css";
import styles from "./ProductionToday.module.css";

function DaySummary({ data, format, onReview }) {
  const { tr, number, kg } = format;
  const { summary: s, filter: { category } } = data;
  const stock = category === "stocking", molt = category === "molting";
  const count = n => number(n) + tr(" con", n === 1 ? " crab" : " crabs");
  const mass = s.totalWeightKg == null ? "—" : kg(s.totalWeightKg);
  const stats = {
    stocking: [[tr("Thả mới", "Stocked"), count(s.totalCrabs)], [tr("Lô nuôi", "Lots"), number(s.lotCount)],
      [tr("Hộp được thả", "Boxes stocked"), number(s.boxCount)]],
    molting: [[tr("Thành công", "Successful"), count(s.totalCrabs)], [tr("Từ thu hoạch", "At harvest"), count(s.harvestObservationCount)],
      [tr("Cần đối soát", "To review"), count(s.pendingReconciliationCount)]],
    harvest: [[tr("Thu hoạch", "Harvested"), count(s.totalCrabs)], [tr("Khối lượng", "Weight"), mass],
      [tr("Số phiếu", "Vouchers"), number(s.voucherCount) + tr(" phiếu", "")]],
    mortality: [[tr("Đã xác nhận", "Confirmed"), count(s.totalCrabs)], [tr("Chưa rõ nguyên nhân", "Unknown cause"), count(s.unknownCauseCount)],
      [tr("Khối lượng", "Weight"), mass]],
  };
  return <>
    <section className={ui.summary}>
      <div className={ui.stats}>{stats[category].map(([label, value]) =>
        <div key={label}>{label}<strong>{value}</strong></div>)}</div>
      {!stock && !molt && s.averageWeightGram != null && <p>{tr("Trung bình ", "Average ")}
        {number(s.averageWeightGram)}{tr(" g/con", " g/crab")}</p>}
    </section>
    {s.pendingReconciliationCount > 0 && <button type="button" className={styles.notice} onClick={onReview}
      aria-pressed={data.filter.status === "review"}>
      <TriangleAlert size={17} />{number(s.pendingReconciliationCount)}
      {tr(" con cần đối soát thời gian lột", " requiring molt time review")}<ChevronRight size={16} /></button>}
    {s.missingWeightCount > 0 && <div className={styles.notice}><TriangleAlert size={17} />
      {number(s.missingWeightCount)}{tr(" con thiếu số cân", " missing weights")}</div>}
    {s.unknownCauseCount > 0 && <div className={styles.notice}><TriangleAlert size={17} />
      {number(s.unknownCauseCount)}{tr(" con chưa xác định nguyên nhân chết", " with an unknown cause of death")}</div>}
  </>;
}
DaySummary.propTypes = { data: PropTypes.object.isRequired, format: PropTypes.object.isRequired, onReview: PropTypes.func.isRequired };

function Filters({ controls, tr }) {
  const { query: { data }, filter, change, input, setInput } = controls;
  const card = filter.category;
  const harvest = card === "harvest", molt = card === "molting";
  const dropdown = (name, label, options) => <select aria-label={label} value={filter[name]}
    onChange={e => change({ [name]: e.target.value })}>
    <option value="">{label}</option>
    {options?.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
  </select>;
  const statuses = [
    ["all", tr("Tất cả", "All")], ["valid", tr("Hợp lệ", "Verified")],
    ["review", tr("Cần đối soát", "Review")], ["unharvested", tr("Chưa thu hoạch", "Not harvested")],
  ];
  const options = list => list?.map(v => [v.id, v.code]);
  const labels = (list, dictionary) => list?.map(key => [key, Object.hasOwn(dictionary, key)
    ? tr(...dictionary[key]) : tr("Chưa xác định", "Unknown")]);
  const hint = harvest || molt ? tr("Tìm mã cua, hộp, lô, phiếu...", "Find crab, box, lot or voucher...")
    : tr("Tìm mã cua, hộp, lô...", "Find crab, box or lot...");
  return <>
    {molt && <div className={ui.tabs}>{statuses.map(([key, label]) =>
      <button key={key} type="button" aria-pressed={filter.status === key} onClick={() => change({ status: key })}>
        {label}</button>)}</div>}
    <div className={styles.filters}>
      <label className={ui.search}><Search size={17} />
        <input type="search" aria-label={hint} placeholder={hint} maxLength={80} value={input}
          onChange={e => setInput(e.target.value)} /></label>
      {harvest && dropdown("voucherId", tr("Tất cả phiếu", "All vouchers"), options(data?.vouchers))}
      {molt && dropdown("source", tr("Tất cả nguồn", "All sources"), labels(data?.sources, sources))}
      {card === "mortality" && dropdown("cause", tr("Tất cả nguyên nhân", "All causes"), labels(data?.causes, causes))}
      {(card === "stocking" || filter.crabLotId || data?.lots.length > 1) &&
        dropdown("crabLotId", tr("Tất cả lô", "All lots"), options(data?.lots))}
    </div>
    {harvest && (data?.summary.missingWeightCount > 0 || filter.status !== "all") && <div className={ui.tabs}>
      {[...statuses.slice(0, 3), ["unweighed", tr("Thiếu số cân", "Missing weight")]].map(([key, label]) =>
        <button key={key} type="button" aria-pressed={filter.status === key}
          onClick={() => change({ status: key })}>{label}</button>)}
    </div>}
  </>;
}
Filters.propTypes = { controls: PropTypes.object.isRequired, tr: PropTypes.func.isRequired };

export default function ProductionTodayDrawer({ selection, areaId, areas, overview, readOnly, reload, onClose }) {
  const { language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const format = { ...cardFormat(language), tr };
  const { search, state } = useLocation();
  const { card } = selection;
  const controls = useProductionToday(areaId, areas, selection);
  const { query, filter, change, clear } = controls;
  const { data } = query;
  const [voucher, setVoucher] = useState(null);
  const mismatch = data && !matchesCard(data, overview);
  const locked = !!(readOnly || query.readOnly || !data || mismatch);
  const scope = areas.find(a => a.id === areaId)?.code ?? tr("Tất cả khu nuôi", "All areas");
  const filtered = Object.entries(blankFilters).some(([key, value]) => filter[key] !== value);
  const paging = data && Math.ceil(data.totalCount / filter.pageSize);
  const single = data?.lots.length === 1 && data.summary.lotCount === 1 ? data.lots[0] : null;
  const openVoucher = (row, trigger) => setVoucher({ trigger, scope: data.scopeVersion,
    item: { category: "harvest", id: row.voucher.id, areaId: row.areaId } });
  const onlyVoucher = card === "harvest" && data?.summary.voucherCount === 1 && data.items.find(row => row.voucher);
  const list = <Link to={cardPath(card, areaId)} state={{ dashboardSearch: state?.dashboardSearch ?? search }}>
    {tr("Xem toàn bộ", "View all")} <ArrowUpRight size={16} /></Link>;
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className={ui.overlay} />
      <Dialog.Content className={ui.drawer + " " + styles.drawer}
        onOpenAutoFocus={e => { e.preventDefault(); e.currentTarget.focus(); }}
        onCloseAutoFocus={e => { e.preventDefault(); selection.trigger?.focus({ preventScroll: true }); }}>
        <header>
          <span className={ui.icon} data-card-icon={card}>{card === "harvest" ? <Scale size={27} />
            : <img src={import.meta.env.BASE_URL + "icons/" + cardIcons[card] + ".svg"} alt="" />}</span>
          <div><Dialog.Title>{tr(...categoryTitles[card])}</Dialog.Title>
            <Dialog.Description className={ui.subtitle}>{scope} · {format.date(data?.asOfUtc || overview?.lastUpdated)}</Dialog.Description>
            {single && <div className={styles.lot}>{single.code}</div>}
          </div>
          <Dialog.Close aria-label={tr("Đóng chi tiết", "Close details")}><X size={21} /></Dialog.Close>
        </header>
        <div className={ui.body}>
          {mismatch && <div className={ui.caution} role="status">{tr("Số liệu đã thay đổi.", "Data changed.")}
            <button type="button" onClick={() => { reload?.(); query.reload(); }}>{tr("Cập nhật cả hai", "Refresh both")}</button>
          </div>}
          {data && !mismatch && <DaySummary data={data} format={format}
            onReview={() => change({ status: filter.status === "review" ? "all" : "review" })} />}
          <Filters controls={controls} tr={tr} />
          <SectionState query={query} />
          {data && !mismatch && <>
            {filtered && <div className={styles.result}>
              {format.number(data.totalCount)} / {format.number(data.summary.totalCrabs)} {tr("con", "crabs")}
              <button type="button" onClick={clear}>{tr("Xóa bộ lọc", "Clear filters")}</button>
            </div>}
            {data.items.length === 0 ? <p className={ui.message} role="status">{filtered
              ? tr("Không có cua phù hợp.", "No matching crabs.") : tr("Hôm nay chưa có bản ghi.", "No records yet today.")}</p>
              : <ProductionTodayList key={JSON.stringify(filter)} {...{ data, locked, openVoucher, format }}
                initialId={filter.search === selection.code ? selection.eventId : null} />}
            {paging > 1 && <nav className={ui.paging} aria-label={tr("Phân trang", "Pagination")}>
              <button type="button" disabled={locked || filter.page <= 1} onClick={() => change({ page: filter.page - 1 })}
                aria-label={tr("Trang trước", "Previous page")}><ChevronLeft size={18} /></button>
              {filter.page} / {paging}
              <button type="button" disabled={locked || !data.hasMore} onClick={() => change({ page: filter.page + 1 })}
                aria-label={tr("Trang sau", "Next page")}><ChevronRight size={18} /></button>
            </nav>}
            {!locked && onlyVoucher && !selection.code && <div className={styles.all}>{list}</div>}
          </>}
        </div>
        {!locked && <footer>
          {onlyVoucher ? <button type="button" onClick={e => openVoucher(onlyVoucher, e.currentTarget)}>
            <FileText size={17} />{tr("Xem phiếu ", "Voucher ")}{onlyVoucher.voucher.code}</button> : !selection.code && list}
          <Link to={analysisPath(areaId, data.date, filter.crabLotId || single?.id)}>
            {tr("Xem phân tích", "View analytics")} <ArrowUpRight size={17} /></Link>
        </footer>}
        {voucher && !locked && <ActivityDrawer selection={voucher} areaId={areaId} format={format}
          readOnly={locked} onClose={() => setVoucher(null)} />}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

ProductionTodayDrawer.propTypes = { selection: PropTypes.object.isRequired, areaId: PropTypes.string,
  areas: PropTypes.array.isRequired, overview: PropTypes.object, readOnly: PropTypes.bool,
  reload: PropTypes.func, onClose: PropTypes.func.isRequired };
