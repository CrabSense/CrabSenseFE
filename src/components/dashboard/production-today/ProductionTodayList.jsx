import { useState } from "react";
import PropTypes from "prop-types";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, ChevronDown, ChevronRight, FileText } from "lucide-react";
import { cardIcons, farmTimeZone } from "../stats/dashboardCards";
import { timeOf } from "../production/productionTrends";
import { causes, sources } from "./productionToday";
import ui from "../production/ProductionDrawer.module.css";
import styles from "./ProductionToday.module.css";

const day = new Intl.DateTimeFormat("sv-SE", { timeZone: farmTimeZone });

function EventRow({ row, format, open, toggle, locked, showArea, showLot, openVoucher, calendar }) {
  const { tr, number, date } = format;
  const location = useLocation();
  const stamp = value => !value ? "—" : day.format(Date.parse(value)) === calendar
    ? timeOf(date, value) : date(value) + " · " + timeOf(date, value);
  const grams = n => n == null ? "—" : number(n) + " g";
  const stock = row.category === "stocking", molt = row.category === "molting";
  const harvest = row.category === "harvest", death = row.category === "mortality";
  const voucher = row.voucher, summary = row.stockingSummary;
  const cause = tr(...(Object.hasOwn(causes, row.cause) ? causes[row.cause] : causes.Unknown));
  const source = Object.hasOwn(sources, row.source) ? tr(...sources[row.source]) : tr("Chưa xác định", "Unknown");
  const delta = "+" + number(row.timeDifferenceSeconds) + tr(" giây", " s");
  const dimensions = row.carapaceLengthMm != null || row.carapaceWidthMm != null
    ? number(row.carapaceLengthMm) + " × " + number(row.carapaceWidthMm) + " mm" : null;
  const details = [
    [tr("Khu nuôi", "Area"), showArea && row.areaCode],
    [tr("Lô cua", "Crab lot"), showLot && (row.lotCode || "—")],
    [tr("Thời gian thả", "Stocked at"), stock && stamp(row.occurredAt)],
    [tr("Khối lượng ban đầu", "Initial weight"), stock && grams(row.weightGram)],
    [tr("Thu hoạch", "Harvested"), row.harvestedAt && stamp(row.harvestedAt)],
    [tr("Ghi nhận lột", "Molt recorded"), (molt || harvest) && stamp(row.moltedAt)],
    [tr("Lần lột hợp lệ trước đó", "Prior eligible molt"), row.earlierMoltAt && stamp(row.earlierMoltAt)],
    [tr("Nguồn", "Source"), molt && source],
    [tr("Trước khi lột", "Before molt"), molt && grams(row.weightBeforeGram)],
    [tr("Sau khi lột", "After molt"), molt && grams(row.weightAfterGram)],
    [tr("Thời điểm chết", "Time of death"), death && stamp(row.occurredAt)],
    [tr("Ghi nhận lúc", "Recorded at"), death && stamp(row.recordedAt)],
    [tr("Xác nhận lúc", "Confirmed at"), death && stamp(row.confirmedAt)],
    [tr("Nguyên nhân", "Cause"), death && cause],
    [tr("Khối lượng", "Weight"), death && grams(row.weightGram)],
    [tr("Kích thước mai", "Shell length × width"), dimensions],
    [tr("Người ghi nhận", "Recorded by"), row.recordedByName],
    [tr("Người xác nhận", "Confirmed by"), row.confirmedByName],
    [tr("Phiếu thu hoạch", "Voucher"), harvest && !voucher && tr("Chưa xác minh", "Unverified")],
    [tr("Cần đối soát", "Needs review"), row.requiresReview && <span className={styles.warning}>{delta}</span>],
  ];
  const box = new URLSearchParams({ farmingAreaId: row.areaId, itemId: row.boxId });
  return <details className={ui.row} open={open}>
    <summary onClick={e => { e.preventDefault(); toggle(); }}>
      <span className={ui.icon}><img src={import.meta.env.BASE_URL + "icons/" + cardIcons.crabs + ".svg"} alt="" /></span>
      <span className={ui.identity}><strong>{row.crabCode}</strong>
        {[row.boxCode, harvest && row.grade, molt && voucher?.code, showArea && row.areaCode].filter(Boolean).join(" · ")}
      </span>
      <span className={molt && row.requiresReview ? styles.warning : styles.value}>
        {molt ? (row.requiresReview ? delta : stamp(row.occurredAt))
          : death ? tr("Đã xác nhận", "Confirmed") : grams(row.weightGram)}
      </span><ChevronRight size={17} />
    </summary>
    {open && <div className={ui.expanded}>
      <dl>{details.filter(([, value]) => value).map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {stock && summary && <details className={styles.stock}>
        <summary>{tr("Xem tổng hợp thả", "Stocking summary")} · {tr("Đã duyệt", "Approved")}</summary>
        <dl>
          <div><dt>{tr("Lô cua", "Crab lot")}</dt><dd>{row.lotCode} · v{summary.revision}</dd></div>
          <div><dt>{tr("Đăng ký", "Registered")}</dt><dd>{number(summary.registeredCount)} {tr("con", "crabs")} · {number(summary.boxCount)} {tr("hộp", "boxes")}</dd></div>
          <div><dt>{tr("Tổng khối lượng", "Total weight")}</dt><dd>{grams(summary.totalInitialWeightGram)}</dd></div>
          {summary.reviewedAt && <div><dt>{tr("Ngày duyệt", "Approved")}</dt><dd>{date(summary.reviewedAt)}</dd></div>}
        </dl>
      </details>}
      {!locked && <div className={ui.links}>
        <Link to={"/dashboard/cards/boxes?" + box} state={{ dashboardSearch: location.state?.dashboardSearch ?? location.search }}>
          {tr("Xem hộp nuôi", "View box")} <ArrowUpRight size={15} />
        </Link>
        {voucher && !harvest && <button type="button" onClick={e => openVoucher(row, e.currentTarget)}>
          <FileText size={15} />{tr("Xem phiếu", "View voucher")}</button>}
      </div>}
    </div>}
  </details>;
}

export default function ProductionTodayList({ data, format, locked, openVoucher, initialId }) {
  const { tr } = format;
  const { items, filter, lots } = data;
  const [expanded, setExpanded] = useState(initialId || items[0]?.eventId);
  const render = row => <EventRow key={row.eventId} {...{ row, format, locked, openVoucher }}
    open={row.eventId === expanded} toggle={() => setExpanded(row.eventId === expanded ? null : row.eventId)}
    showArea={!data.farmingAreaId} showLot={lots.length !== 1 || !row.lotId} calendar={data.date} />;
  if (filter.category !== "harvest") return items.map(render);
  const groups = new Map();
  for (const row of items) {
    const key = row.voucher?.id || "";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return Array.from(groups, ([key, rows]) => {
    const first = rows[0], v = first.voucher;
    return <details key={key} className={ui.voucherGroup} open>
      <summary><FileText size={18} />{v?.code || tr("Chưa xác minh phiếu", "Unverified voucher")}
        {v && <span className={ui.pill}>{tr("Hoàn tất", "Completed")}</span>}<ChevronDown size={18} />
      </summary>
      {rows.map(render)}
      {v && <div className={styles.voucherTime}>
        <span>{tr("Hoàn tất", "Completed")} · {format.date(v.completedAt)} {timeOf(format.date, v.completedAt)}</span>
        {v.confirmedAt && <span>{tr("Xác nhận", "Confirmed")} · {format.date(v.confirmedAt)} {timeOf(format.date, v.confirmedAt)}</span>}
        {!locked && data.summary.voucherCount > 1 && <button type="button" onClick={e => openVoucher(first, e.currentTarget)}>
          {tr("Xem phiếu", "View voucher")} {v.code} ↗</button>}
      </div>}
    </details>;
  });
}

EventRow.propTypes = { row: PropTypes.object.isRequired, format: PropTypes.object.isRequired, open: PropTypes.bool,
  toggle: PropTypes.func.isRequired, locked: PropTypes.bool, showArea: PropTypes.bool, showLot: PropTypes.bool,
  openVoucher: PropTypes.func.isRequired, calendar: PropTypes.string.isRequired };
ProductionTodayList.propTypes = { data: PropTypes.object.isRequired, format: PropTypes.object.isRequired, locked: PropTypes.bool,
  openVoucher: PropTypes.func.isRequired, initialId: PropTypes.string };
