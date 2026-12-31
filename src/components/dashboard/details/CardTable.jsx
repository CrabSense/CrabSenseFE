import PropTypes from "prop-types";
import { Dialog } from "radix-ui";
import { ArrowDown, ArrowUp, Box, Camera, ChevronLeft, ChevronRight, Cpu, X } from "lucide-react";
import { cardFormat, devicePresentation, displayName } from "../stats/dashboardCards";
import useTranslation from "../../../hooks/useTranslation";
import { isDaily, pageSizes, sortable, visiblePages } from "./navigation";
import styles from "./CardDetails.module.css";

function fields(card) {
  if (card === "boxes") return ["boxCode", "area", "row", "position", "crabCode", "status"];
  if (card === "devices") return ["device", "area", "status", "lastSignal", "notes"];
  return ["crabCode", "area", "box", "lotCode", isDaily(card) ? "time" : "status",
    ...(card === "harvest" ? ["mass"] : [])];
}

function Detail({ title, values, text, autoOpen }) {
  return <Dialog.Root defaultOpen={autoOpen}>
    <Dialog.Trigger className={styles.action} aria-label={text("details") + " " + title}>
      {text("details")} <ChevronRight size={17} aria-hidden="true" />
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className={styles.overlay} />
      <Dialog.Content className={styles.drawer} aria-describedby={undefined}>
        <div>
          <Dialog.Title>{text("details")} · {title}</Dialog.Title>
          <Dialog.Close aria-label={text("close")}><X size={20} /></Dialog.Close>
        </div>
        <dl>{values.map(([label, value]) =>
          <div key={label}><dt>{text(label)}</dt><dd>{value || "—"}</dd></div>)}</dl>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
Detail.propTypes = { title: PropTypes.string, values: PropTypes.array, text: PropTypes.func, autoOpen: PropTypes.bool };

export default function CardTable({ card, data, areas, sort, onSort, itemId, onDetail, locked }) {
  const { t, language } = useTranslation();
  const { number, date } = cardFormat(language);
  const text = key => t("dashboard.cards." + key);
  const columns = fields(card);
  const Arrow = sort === "desc" ? ArrowDown : ArrowUp;
  const sortOrder = sort === "desc" ? "descending" : "ascending";
  const moment = value => date(value, { dateStyle: "short", timeStyle: "medium" });

  return <div className={styles.scroller} tabIndex={0} role="region" aria-label={text(card)}>
    <table>
      <thead><tr>
        {columns.map((key, index) => index === 0 && sortable(card)
          ? <th key={key} scope="col" aria-sort={sortOrder}>
            <button type="button" onClick={onSort}>{text(key)} <Arrow size={16} aria-hidden="true" /></button>
          </th>
          : <th key={key} scope="col">{text(key)}</th>)}
        <th scope="col">{text("actions")}</th>
      </tr></thead>
      <tbody>{data.items.map(item => {
        const area = areas.find(a => a.id === item.areaId);
        const device = devicePresentation(item);
        const reason = device.note ? text(device.note) : null;
        const Icon = item.deviceKind === "camera" ? Camera : Cpu;
        const values = {
          boxCode: <span className={styles.code}><Box size={19} />{item.code}</span>,
          crabCode: card === "boxes" ? item.currentCrab?.code : item.code, area: area?.code || area?.name, box: item.boxCode,
          row: item.rowName || item.rowCode, rowCode: item.rowCode, lotCode: item.lotCode,
          position: item.tierNumber == null && item.columnNumber == null ? (language === "en" ? "Position not configured" : "Chưa thiết lập vị trí") :
            (item.tierNumber ?? "—") + " / " + (item.columnNumber ?? "—"),
          status: item.state && <span className={styles.pill} data-state={item.state}>{text(device.status)}</span>,
          time: moment(item.occurredAt), mass: item.weightGram == null ? "—" : number(item.weightGram) + " g",
          device: card === "devices" && <span className={styles.code}><Icon size={18} />{displayName(item)}</span>,
          lastSignal: moment(item.occurredAt), notes: reason, reason,
        };
        const details = [
          ...columns.map(key => [device.camera && key === "lastSignal" ? "lastVerifiedFrame" : key,
            key === "area" ? [area?.code, area?.name].filter(Boolean).join(" · ") : values[key]]),
          ...(device.camera ? [["lastCameraCheck", moment(item.cameraProbedAt)]] : []),
          ...(card !== "boxes" && card !== "devices" ? [["row", values.row], ["position", values.position]] : []),
          ...(item.rowCode && item.rowCode !== values.row ? [["rowCode", item.rowCode]] : []),
          ...(card === "boxes" && reason ? [["reason", reason]] : []),
          ["updated", moment(data.asOfUtc)],
        ];
        return <tr key={item.id}>
          {columns.map((key, index) => index === 0
            ? <th scope="row" key={key}>{values[key]}</th>
            : <td key={key} data-label={text(key)}>{values[key] || "—"}</td>)}
          <td>{onDetail ? <button type="button" className={styles.action} disabled={locked}
            aria-haspopup="dialog" aria-label={text("details") + " " + item.code}
            onClick={e => onDetail({ card, id: item.id, code: item.code, eventId: item.eventId, trigger: e.currentTarget })}>
            {text("details")} <ChevronRight size={17} aria-hidden="true" /></button>
            : <Detail title={item.code} text={text} values={details} autoOpen={itemId === item.id} />}</td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
CardTable.propTypes = {
  onDetail: PropTypes.func, locked: PropTypes.bool,
  itemId: PropTypes.string,
  card: PropTypes.string.isRequired, data: PropTypes.object.isRequired, areas: PropTypes.array.isRequired,
  sort: PropTypes.string, onSort: PropTypes.func.isRequired,
};

export function Pagination({ data, card, change }) {
  const { t, language } = useTranslation();
  const { number } = cardFormat(language);
  const text = key => t("dashboard.cards." + key);
  const { totalCount, pageSize, page, items } = data;
  const last = Math.max(1, Math.ceil(totalCount / pageSize));
  const offset = (page - 1) * pageSize;
  const unit = card === "boxes" ? text("boxUnit") : "";
  return <footer className={styles.footer}>
    <span aria-live="polite">{text("showing")} {items.length ? number(offset + 1) + "–" + number(offset + items.length) : "0"} / {number(totalCount)} {unit}</span>
    <select value={pageSize} aria-label={text("perPage")} onChange={e => change({ pageSize: Number(e.target.value) })}>
      {pageSizes.map(n => <option key={n} value={n}>{n} {text("perPage")}</option>)}
    </select>
    <nav aria-label={text("page")}>
      <button type="button" aria-label={text("previous")} disabled={page <= 1} onClick={() => change({ page: page - 1 })}>
        <ChevronLeft size={17} /></button>
      {visiblePages(page, last).map(n => typeof n === "string"
        ? <span key={n}>…</span>
        : <button key={n} type="button" aria-current={page === n ? "page" : undefined}
          onClick={() => change({ page: n })}>{n}</button>)}
      <button type="button" aria-label={text("next")} disabled={!data.hasMore} onClick={() => change({ page: page + 1 })}>
        <ChevronRight size={17} /></button>
    </nav>
  </footer>;
}
Pagination.propTypes = { data: PropTypes.object.isRequired, card: PropTypes.string, change: PropTypes.func.isRequired };
