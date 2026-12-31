import { Fragment, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Dialog } from "radix-ui";
import { ArrowUpRight, CalendarDays, ChevronDown, ChevronRight, Clock3, History, Search, X } from "lucide-react";
import { useDashboardQuery } from "../../../hooks/useDashboardRefresh";
import useTranslation from "../../../hooks/useTranslation";
import dashboardService from "../../../services/dashboardService";
import { useRevealActive } from "../../ui/PageReveal";
import { cardFormat } from "../stats/dashboardCards";
import SectionState from "../states/SectionState";
import ActivityIcon from "./ActivityIcon";
import ActivityDrawer from "./ActivityDrawer";
import { activityKey, activityText, appendActivities, categories, ranges } from "./activities";
import styles from "./RecentActivities.module.css";

function useActivityFeed(areaId, enabled, expanded) {
  const [filters, setFilters] = useState({ category: "all", range: "all", search: "" });
  const { category, range, search } = filters;
  const [inlineCount, setInlineCount] = useState(5);
  const [historyCount, setHistoryCount] = useState(20);
  const visible = expanded ? Math.max(inlineCount, historyCount) : inlineCount;
  const [keyword, setKeyword] = useState(search.trim());
  useEffect(() => {
    const timer = setTimeout(() => setKeyword(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const pending = keyword !== search.trim();
  const update = change => {
    setInlineCount(5);
    setHistoryCount(20);
    setFilters({ ...filters, ...change });
  };

  // Refresh the visible prefix together so inserts never shift an older page.
  const query = useDashboardQuery("activities", [areaId, category, range, keyword], async signal => {
    let page;
    for (let offset = 0; offset < visible; offset += 50) {
      const data = await dashboardService.getRecentActivities(
        areaId, category, Math.min(50, visible - offset), page?.nextCursor, signal, range, keyword);
      page = appendActivities(page, data, areaId, category, range, keyword);
      if (!page.nextCursor || signal.aborted) break;
    }
    return page;
  }, { pageLimit: visible, daily: range !== "all", enabled: enabled && !pending });
  return { filters, update, pending, query, inlineCount, visible,
    loadMore: () => expanded ? setHistoryCount(visible + 20) : setInlineCount(visible + 5) };
}

function ActivityList({ areaId, format, feed, expanded, onSelect, selected }) {
  const { tr } = format;
  const { filters, update, pending, query, inlineCount, visible, loadMore } = feed;
  const { category, range, search } = filters;
  const page = query.data;
  const limit = expanded ? visible : inlineCount;
  const rows = page?.items.slice(0, limit).map(item => ({ item, text: activityText(item, format) })) || [];
  const searchLabel = tr("Tìm theo mã hộp, cua, lô, phiếu hoặc thiết bị", "Search box, crab, lot, voucher or device");
  return <>
    <div className={styles.tools}>
      <label>
        <Search size={18} aria-hidden="true" />
        <input type="search" maxLength={80} value={search} onChange={event => update({ search: event.target.value })}
          placeholder={tr("Tìm kiếm hoạt động...", "Search activities...")} aria-label={searchLabel} title={searchLabel} />
      </label>
      <label>
        <CalendarDays size={18} aria-hidden="true" />
        <select value={range} aria-label={tr("Khoảng thời gian", "Time range")}
          onChange={event => update({ range: event.target.value })}>
          {Object.entries(ranges).map(([key, label]) => <option key={key} value={key}>{tr(...label)}</option>)}
        </select>
        <ChevronDown size={17} aria-hidden="true" />
      </label>
    </div>
    <div className={styles.filters} role="group" aria-label={tr("Lọc hoạt động", "Filter activities")}>
      {Object.entries(categories).map(([key, label]) =>
        <button type="button" key={key} aria-pressed={key === category} onClick={() => update({ category: key })}>
          {tr(...label)}
        </button>)}
    </div>
    <div aria-busy={pending || query.loading} className={styles.timeline}>
      {rows.map(({ item, text }, index) => <Fragment key={activityKey(item)}>
        {text.day !== rows[index - 1]?.text.day && <h3 className={styles.day}>
          <CalendarDays size={18} aria-hidden="true" />{text.day}
        </h3>}
        <button type="button" className={styles.row} disabled={query.readOnly} aria-haspopup="dialog"
          aria-expanded={selected?.key === activityKey(item)}
          onClick={event => onSelect({ item, key: activityKey(item), trigger: event.currentTarget, scope: page.scopeVersion })}>
          <ActivityIcon item={item} />
          <span className={styles.copy}><strong>{text.title}</strong><span>{text.summary}</span></span>
          <time dateTime={item.occurredAt}><Clock3 aria-hidden="true" size={15} />{text.time}</time>
          <ChevronRight className={styles.chevron} size={18} aria-hidden="true" />
        </button>
      </Fragment>)}
      {page && !rows.length && <p role="status" className={styles.message}>
        {tr("Không có hoạt động phù hợp với khu nuôi và bộ lọc đã chọn.", "No matching activity in the selected areas.")}
      </p>}
      <SectionState query={pending ? { loading: true } : query} />
      {(page?.nextCursor || page?.items.length > limit) && <div className={styles.footer}>
        <button type="button" disabled={query.refreshing || query.readOnly} onClick={loadMore}>
          {tr("Xem thêm hoạt động", "Load more activity")}<ChevronDown size={17} />
        </button>
      </div>}
    </div>
    {selected && <ActivityDrawer selection={selected} areaId={areaId} format={format}
      readOnly={query.readOnly} onClose={() => onSelect(null)} />}
  </>;
}

export default function RecentActivities({ areaId, areaCode }) {
  const visible = useRevealActive();
  const { language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const format = { ...cardFormat(language), tr };
  const [expanded, setExpanded] = useState(false);
  const feed = useActivityFeed(areaId, visible || expanded, expanded);
  const [selected, onSelect] = useState(null);
  const scope = areaId ? areaCode || tr("Khu nuôi đang chọn", "Selected area") :
    tr("Tất cả khu được phân công", "All assigned areas");
  const listProps = { areaId, format, feed, onSelect };
  return <div className={styles.layout} data-open={!!selected && !expanded}>
    <section className={styles.panel} aria-labelledby="activity-heading">
      <div className={styles.heading}>
        <h2 id="activity-heading"><History aria-hidden="true" />{tr("Hoạt động gần đây", "Recent activity")}</h2>
        <span className={styles.scope}>{scope}</span>
        <Dialog.Root open={expanded} onOpenChange={open => { setExpanded(open); onSelect(null); }}>
          <Dialog.Trigger className={styles.all}>
            {tr("Xem tất cả", "View all")}<ArrowUpRight size={18} aria-hidden="true" />
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className={styles.backdrop} />
            <Dialog.Content className={styles.history}>
              <div className={styles.heading}>
                <Dialog.Title><History aria-hidden="true" />{tr("Tất cả hoạt động", "All activities")}</Dialog.Title>
                <Dialog.Description className={styles.scope}>{scope}</Dialog.Description>
                <Dialog.Close aria-label={tr("Đóng", "Close")}><X size={21} /></Dialog.Close>
              </div>
              {expanded && <ActivityList {...listProps} expanded selected={selected} />}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
      {visible && <ActivityList {...listProps} selected={expanded ? null : selected} />}
    </section>
  </div>;
}

RecentActivities.propTypes = { areaId: PropTypes.string, areaCode: PropTypes.string };
ActivityList.propTypes = {
  areaId: PropTypes.string, format: PropTypes.object.isRequired, feed: PropTypes.object.isRequired,
  expanded: PropTypes.bool, selected: PropTypes.object, onSelect: PropTypes.func.isRequired,
};
