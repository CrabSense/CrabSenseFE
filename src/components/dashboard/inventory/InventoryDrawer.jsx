import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Dialog } from "radix-ui";
import { ArrowLeft, ArrowUpRight, Box, ChevronLeft, ChevronRight, RefreshCw, Search, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useDashboardQuery } from "../../../hooks/useDashboardRefresh";
import useTranslation from "../../../hooks/useTranslation";
import dashboardService from "../../../services/dashboardService";
import SectionState from "../states/SectionState";
import { cardFormat, cardIcons } from "../stats/dashboardCards";
import { listParams, validCardPage } from "../details/navigation";
import { emptyFilters, inventorySearch, isFiltered, matchesOverview, validInventoryDetail } from "./inventory";
import InventoryDetail from "./InventoryDetail";
import InventoryFilters from "./InventoryFilters";
import ui from "../production/ProductionDrawer.module.css";
import styles from "./Inventory.module.css";

function InventoryList({ areaId, areas, card, overview, format, filters, change, open, readOnly, reload }) {
  const { text, tr, number, percent } = format;
  const [input, setInput] = useState(filters.search);
  const pending = input.trim() !== filters.search;
  const [options, setOptions] = useState({});
  const boxes = card === "boxes";
  const filtered = isFiltered(filters);
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => change({ search: input.trim() }), 300);
    return () => clearTimeout(timer);
  }, [input, pending, change]);
  const query = useDashboardQuery("card", [areaId, card, filters], async signal => {
    const result = await dashboardService.getCard(card, areaId, filters.page, filters.state, signal, filters);
    if (!validCardPage(result, card, filters, areaId, areas) || !Array.isArray(result.rowOptions) ||
        (!boxes && !Array.isArray(result.lotOptions))) throw new Error("Invalid inventory page");
    return result;
  }, { enabled: !pending });
  const data = query.data;
  useEffect(() => {
    if (!data) return;
    setOptions({ rows: data.rowOptions, lots: data.lotOptions });
    if (!data.items.length && filters.page > 1) change({ page: 1 });
  }, [data, filters.page, change]);
  const mismatch = data && !filtered && !matchesOverview(data, card, overview);
  const labels = boxes ? ["allBoxes", "occupied", "available", "unavailable"] : ["allCrabs", "molted", "unmolted"];
  const counts = data?.stateCounts;
  const total = counts && Object.values(counts).reduce((sum, n) => sum + n, 0);
  const rate = total ? Math.round((counts.occupied ?? 0) * 1000 / total) / 10 : null;
  const placeholder = inventorySearch(card, tr);
  const updated = data && format.date(data.asOfUtc, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const pages = data && Math.ceil(data.totalCount / filters.pageSize);
  const toggle = state => change({ state: state === filters.state ? "" : state, reason: "" });
  return <>
    {data && <section className={styles.summary}>
      <div>{labels.map((key, i) => <button type="button" key={key}
        aria-pressed={filters.state === (i ? key : "")} onClick={() => toggle(i ? key : "")}>
        {text(key)}<strong>{number(i ? counts[key] ?? 0 : total)}</strong>
      </button>)}</div>
      {boxes && rate != null && <p><progress max="100" value={rate} aria-label={text("occupancy")} />{percent(rate)}</p>}
      {boxes && counts.unavailable > 0 && <small>{Object.entries(data.reasonCounts ?? {})
        .map(([key, n]) => text(key) + " · " + number(n)).join("  /  ")}</small>}
    </section>}
    <div className={styles.filters}>
      <label><Search size={17} /><input type="search" value={input} maxLength={80} placeholder={placeholder}
        aria-label={placeholder} onChange={event => setInput(event.target.value)} /></label>
      <InventoryFilters {...{ card, areaId, areas, filters, change, ...options }} />
    </div>
    {(filtered || pending) && <button type="button" className={styles.clear}
      onClick={() => { setInput(""); change(emptyFilters); }}>{text("reset")}</button>}
    <SectionState query={pending ? { loading: true } : query} />
    {mismatch && <button type="button" className={styles.review} onClick={() => { reload?.(); query.reload(); }}>
      <RefreshCw size={16} />{tr("Số liệu đã thay đổi. Cập nhật lại", "Counts changed. Refresh")}</button>}
    {data && <>
      <h3 className={styles.title}>{boxes ? text("boxesList") : tr("Danh sách cua", "Crabs")}
        <small>{number(data.totalCount)} · {updated}</small></h3>
      {!data.items.length && <p className={styles.vacant}>{text(filtered ? "empty" : "noData")}</p>}
      {data.items.map(row => {
        const crab = row.currentCrab;
        const location = [!areaId && areas.find(a => a.id === row.areaId)?.code, boxes ? row.rowCode : row.boxCode];
        const extra = [boxes && crab?.code, !boxes && row.lotCode, crab?.weightGram != null && number(crab.weightGram) + " g"];
        return <button type="button" key={row.id} className={styles.entry} disabled={readOnly || query.readOnly || !!mismatch}
          onClick={event => open({ card, id: row.id, trigger: event.currentTarget })}>
          <img alt="" src={import.meta.env.BASE_URL + "icons/" + cardIcons[card] + ".svg"} />
          <span><strong>{row.code}</strong>
            <small>{location.filter(Boolean).join(" · ")}</small>
            <small>{row.reasonCode ? text(row.reasonCode) : extra.filter(Boolean).join(" · ")}</small>
          </span>
          <span className={styles.badge} data-state={row.reviewReason ? "review" : row.state}>
            {row.reviewReason ? tr("Cần đối chiếu", "Review") : text(row.state)}</span>
          <ChevronRight size={16} />
        </button>;
      })}
      {pages > 1 && <nav className={styles.pages} aria-label={text("page")}>
        <button type="button" disabled={filters.page <= 1} aria-label={text("previous")}
          onClick={() => change({ page: filters.page - 1 })}><ChevronLeft size={18} /></button>
        <span>{filters.page} / {pages}</span>
        <button type="button" disabled={filters.page >= pages} aria-label={text("next")}
          onClick={() => change({ page: filters.page + 1 })}><ChevronRight size={18} /></button>
      </nav>}
    </>}
  </>;
}

InventoryList.propTypes = {
  areaId: PropTypes.string, areas: PropTypes.array.isRequired, card: PropTypes.string.isRequired, overview: PropTypes.object,
  format: PropTypes.object.isRequired, filters: PropTypes.object.isRequired, change: PropTypes.func.isRequired,
  open: PropTypes.func.isRequired, readOnly: PropTypes.bool, reload: PropTypes.func,
};

export default function InventoryDrawer({ selection, areaId, areas, overview, readOnly, reload, onClose }) {
  const { t, language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const text = key => t("dashboard.cards." + key);
  const format = { ...cardFormat(language), text, tr };
  const location = useLocation();
  const [filters, setFilters] = useState({ ...emptyFilters, page: 1, pageSize: 10 });
  const [stack, setStack] = useState(selection.id ? [selection] : []);
  const selected = stack.at(-1);
  const card = selected?.card ?? selection.card;
  const boxes = card === "boxes";
  const title = useRef(null);
  const list = useRef(null);
  const detail = useRef(null);
  const lastButton = useRef(null);
  const query = useDashboardQuery("inventoryDetail", [card, selected?.id, areaId], async signal => {
    const data = await dashboardService.getInventoryDetail(card, selected.id, areaId, signal);
    if (!validInventoryDetail(data, selected, areaId, areas)) throw new Error("Invalid inventory detail");
    return data;
  }, { enabled: !!selected });
  const item = query.data?.item;
  const locked = !!readOnly || query.readOnly;
  const scope = areas.find(a => a.id === areaId)?.code ?? tr("Tất cả khu nuôi", "All areas");
  const titleText = !selected ? text(card) : boxes ? text("boxesTitle") : tr("Chi tiết cua", "Crab details");
  const change = useCallback(update => {
    setFilters(previous => ({ ...previous, page: 1, ...update }));
    list.current?.scrollTo(0, 0);
  }, []);
  function open(next) {
    if (next.trigger) lastButton.current = next.trigger;
    setStack(previous => {
      const existing = previous.findIndex(x => x.card === next.card && x.id === next.id);
      return existing >= 0 ? previous.slice(0, existing + 1) : [...previous, next];
    });
  }
  useLayoutEffect(() => {
    if (selected) {
      detail.current?.scrollTo(0, 0);
      title.current?.focus({ preventScroll: true });
    } else lastButton.current?.focus({ preventScroll: true });
  }, [selected]);
  const all = "/dashboard/cards/" + card + "?" + listParams(areaId, filters, { page: filters.page });
  return <Dialog.Root open onOpenChange={value => { if (!value) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className={ui.overlay + " " + styles.overlay} />
      <Dialog.Content className={ui.drawer + " " + styles.drawer}
        onOpenAutoFocus={e => { e.preventDefault(); title.current?.focus(); }}
        onCloseAutoFocus={e => { e.preventDefault(); selection.trigger?.focus({ preventScroll: true }); }}>
        <header>
          {selected && <button type="button" className={styles.back} aria-label={tr("Quay lại", "Back")}
            onClick={() => stack.length === 1 && selection.id ? onClose() : setStack(stack.slice(0, -1))}>
            <ArrowLeft size={20} /></button>}
          {boxes ? <span className={styles.box}><Box size={24} /></span>
            : <img alt="" src={import.meta.env.BASE_URL + "icons/" + cardIcons.crabs + ".svg"} />}
          <div>
            <Dialog.Title ref={title} tabIndex={-1}>{titleText}</Dialog.Title>
            <Dialog.Description className={selected ? "sr-only" : ui.subtitle}>{scope}</Dialog.Description>
          </div>
          <Dialog.Close aria-label={text("close")}><X size={21} /></Dialog.Close>
        </header>
        {!selection.id && <div ref={list} hidden={!!selected} className={ui.body}>
          <InventoryList {...{ areaId, areas, overview, format, filters, change, open, readOnly, reload }} card={selection.card} />
        </div>}
        {selected && <div ref={detail} className={ui.body}>
          <SectionState query={query} />
          {item && <InventoryDetail {...{ card, areas, format, open, locked }} data={query.data} />}
        </div>}
        {!selected && <footer><Link to={all} state={{ dashboardSearch: location.search }}>
          {boxes ? tr("Xem tất cả hộp", "View all boxes") : tr("Xem tất cả cua", "View all crabs")} <ArrowUpRight size={17} />
        </Link></footer>}
        {selected && boxes && item && !locked && <footer><Link
          to={"/farm-management?" + new URLSearchParams({ farmingAreaId: item.areaId, rowId: item.rowId, search: item.code })}>
          {tr("Xem quản lý hộp nuôi", "Manage boxes")} <ArrowUpRight size={17} /></Link></footer>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
InventoryDrawer.propTypes = {
  selection: PropTypes.object.isRequired, areaId: PropTypes.string, areas: PropTypes.array.isRequired,
  overview: PropTypes.object, readOnly: PropTypes.bool, reload: PropTypes.func, onClose: PropTypes.func.isRequired,
};
