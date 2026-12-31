import SectionState from "../components/dashboard/states/SectionState";
import { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { ArrowDown, ArrowLeft, ArrowUp, Check, CircleCheck, Clock3, RefreshCw, Search, Wrench } from "lucide-react";
import { Link, Navigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import useSelectedArea from "../hooks/useSelectedArea";
import { useDashboardQuery, useDashboardRefresh } from "../hooks/useDashboardRefresh";
import useTranslation from "../hooks/useTranslation";
import dashboardService from "../services/dashboardService";
import { cardFormat, cardIcons } from "../components/dashboard/stats/dashboardCards";
import { cardPath, cardStates, dashboardPath, isDaily, listParams, readFilters, sortable, validCardPage }
  from "../components/dashboard/details/navigation";
import CardTable, { Pagination } from "../components/dashboard/details/CardTable";
import InventoryDrawer from "../components/dashboard/inventory/InventoryDrawer";
import InventoryFilters from "../components/dashboard/inventory/InventoryFilters";
import { emptyFilters, inventorySearch, isFiltered } from "../components/dashboard/inventory/inventory";
import ProductionTodayDrawer from "../components/dashboard/production-today/ProductionTodayDrawer";
import { loadToday } from "../components/dashboard/production-today/useProductionToday";
import { blankFilters } from "../components/dashboard/production-today/productionToday";
import styles from "../components/dashboard/details/CardDetails.module.css";

const icon = card => import.meta.env.BASE_URL + "icons/" + cardIcons[card] + ".svg";

export default function DashboardCardDetails() {
  const { card } = useParams();
  const { selectedAreaId, areas } = useSelectedArea();
  const { state } = useLocation();
  if (!Object.hasOwn(cardIcons, card)) return <Navigate to={dashboardPath(selectedAreaId)} replace />;
  if (card === "alerts") return <Navigate to={cardPath(card, selectedAreaId)} state={state} replace />;
  return <CardList key={card + (selectedAreaId || "all")} card={card} areaId={selectedAreaId} areas={areas} />;
}

function Summary({ card, counts, selected, onSelect }) {
  const { t, language } = useTranslation();
  const { number } = cardFormat(language);
  const text = key => t("dashboard.cards." + key);
  const total = counts && Object.values(counts).reduce((sum, n) => sum + n, 0);
  const totalLabel = card === "boxes" ? "allBoxes" : "allCrabs";
  return <div className={styles.summary}>
    {["", ...cardStates[card]].map(key => {
      const value = key ? counts && (counts[key] ?? 0) : total;
      const image = key === "occupied" ? "crabs" : key === "molted" ? "molting" : card;
      return <button key={key} type="button" aria-pressed={key === selected}
        data-state={key} onClick={() => onSelect(key)}>
        {key === "available" ? <CircleCheck /> : key === "unavailable" ? <Wrench />
          : <img alt="" src={icon(image)} />}
        <span>{text(key || totalLabel)}<strong>{number(value)}</strong></span>
        {selected === key && <Check className={styles.check} size={18} aria-hidden="true" />}
      </button>;
    })}
  </div>;
}
Summary.propTypes = {
  card: PropTypes.string, counts: PropTypes.object, selected: PropTypes.string, onSelect: PropTypes.func,
};

function CardList({ card, areaId, areas }) {
  const { t, language } = useTranslation();
  const { online, denied } = useDashboardRefresh();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const filters = readFilters(card, params);
  const { search, page, rowId, sort } = filters;
  const daily = isDaily(card);
  const boxes = card === "boxes";
  const devices = card === "devices";
  const text = key => t("dashboard.cards." + key);
  const { date } = cardFormat(language);
  const [input, setInput] = useState(search);
  const [selection, select] = useState(null);
  const [options, setOptions] = useState({});
  const [dismissed, setDismissed] = useState(null);
  const fromLink = filters.itemId && filters.itemId !== dismissed && !selection && { id: filters.itemId, card };
  const inventory = sortable(card);
  const inputRef = useRef(null);
  const change = useCallback(changes => {
    const next = changes.state !== undefined && changes.state !== "unavailable" ? { ...changes, reason: "" } : changes;
    setParams(listParams(areaId, readFilters(card, params), next), { replace: true, state });
  }, [areaId, card, params, setParams, state]);

  useEffect(() => { setInput(search); }, [search]);
  useEffect(() => {
    if (search === input.trim()) return;
    const timer = setTimeout(() => change({ search: input.trim() }), 300);
    return () => clearTimeout(timer);
  }, [search, input, change]);

  const query = useDashboardQuery("card", [card, areaId, filters],
    async signal => {
      if (daily) {
        const result = await loadToday(areaId, areas,
          { ...blankFilters, category: card, page, pageSize: filters.pageSize, search }, signal);
        return { ...result, page, pageSize: filters.pageSize,
          items: result.items.map(row => ({ ...row, id: row.crabId, code: row.crabCode })) };
      }
      const result = await dashboardService.getCard(card, areaId, page, filters.state, signal, filters);
      if (!validCardPage(result, card, filters, areaId, areas)) throw new Error("Invalid dashboard details");
      return result;
    }, { daily });
  const { data, refreshing, reload } = query;

  useEffect(() => {
    if (data?.rowOptions) setOptions({ rows: data.rowOptions, lots: data.lotOptions });
    if (data && page > 1 && !data.items.length) change({ page: 1 });
  }, [data, page, change]);
  const filtered = isFiltered(filters) || !!filters.itemId;
  function reset() {
    setInput("");
    change(emptyFilters);
    inputRef.current?.focus();
  }
  const placeholder = inventory ? inventorySearch(card, (vi, en) => language === "en" ? en : vi) : daily ? (language === "en" ? "Find crab, box, lot…" : "Tìm mã cua, hộp, lô…")
    : text(boxes ? "searchBoxes" : devices ? "searchDevices" : "searchCrabs");
  const title = text(boxes ? "boxesTitle" : devices ? "deviceDetails" : card);
  const SortIcon = sort === "asc" ? ArrowUp : ArrowDown;
  const toggleSort = () => change({ sort: sort === "asc" ? "desc" : "asc" });
  return <section className={styles.page} aria-label={title}>
    <Link to={dashboardPath(state?.areaView ? state.areaView.areaId :
      state?.fromMolting && state?.allAreas ? null : areaId, state?.dashboardSearch)}
      state={state?.areaView ? { areaView: state.areaView } :
        state?.fromMolting ? { review: state.review } : undefined} className={styles.back}>
      <ArrowLeft size={18} />{text("back")}
    </Link>
    <header className={styles.heading}>
      <h1><img src={icon(card)} alt="" />{title}</h1>
      {daily && <span>{text("today")} · {date(data?.asOfUtc)}</span>}
      <span className={styles.time}><Clock3 size={17} />{text("updated")}{" "}
        <time dateTime={data?.asOfUtc}>{date(data?.asOfUtc, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}</time>
      </span>
      <button className={styles.refresh} type="button" onClick={reload} disabled={!online || refreshing || denied}>
        <RefreshCw size={17} />{t("dashboard.refresh")}
      </button>
    </header>
    {sortable(card) && <Summary card={card} counts={data?.stateCounts}
      selected={filters.state} onSelect={state => change({ state })} />}
    <section className={styles.panel} aria-busy={refreshing}>
      <div className={styles.toolbar}>
        <h2>{text(boxes ? "boxesList" : "list")}</h2>
        {devices && rowId && <button type="button" onClick={() => change({ rowId: "" })}>
          {language === "en" ? "Clear row filter" : "Bỏ lọc dãy"} ×
        </button>}
        {sortable(card) && <button type="button" className={styles.mobileSort} onClick={toggleSort}>
          {text(boxes ? "boxCode" : "crabCode")} <SortIcon size={16} />
        </button>}
        <label className={styles.search}>
          <Search size={18} aria-hidden="true" />
          <input ref={inputRef} type="search" placeholder={placeholder} aria-label={placeholder}
            maxLength={80} value={input} onChange={e => setInput(e.target.value)} />
        </label>
        {cardStates[card] && <select aria-label={text("status")} value={filters.state}
          onChange={e => change({ state: e.target.value })}>
          <option value="">{text("allStates")}</option>
          {cardStates[card].map(key => <option key={key} value={key}>{text(key)}</option>)}
        </select>}
        {inventory && <InventoryFilters {...{ card, areaId, areas, filters, change, ...options }} />}
        {filtered && inventory && <button type="button" className={styles.action} onClick={reset}>{text("reset")}</button>}
      </div>
      <SectionState query={query} />
      {query.failed && filtered && !inventory && <button type="button" onClick={reset}>{text("reset")}</button>}
      {data && !denied && <>
        {data.items.length ? <CardTable key={params.toString()} card={card} data={data} areas={areas} sort={sort} itemId={filters.itemId}
          onSort={toggleSort} onDetail={daily || inventory ? select : undefined} locked={query.readOnly} />
          : <div className={styles.message} role="status">
            {text(filtered ? "empty" : "noData")}
            {filtered && !inventory && <button type="button" onClick={reset}>{text("reset")}</button>}
          </div>}
        <Pagination data={data} card={card} change={change} />
        {inventory && (selection || (fromLink && data.items.length > 0)) && <InventoryDrawer
          selection={selection || fromLink} areaId={areaId} areas={areas} readOnly={query.readOnly}
          onClose={() => { select(null); setDismissed(filters.itemId); }} />}
        {daily && selection && <ProductionTodayDrawer {...{ selection, areaId, areas }} readOnly={query.readOnly}
          onClose={() => select(null)} />}
      </>}
    </section>
  </section>;
}
CardList.propTypes = { card: PropTypes.string.isRequired, areaId: PropTypes.string, areas: PropTypes.array.isRequired };
