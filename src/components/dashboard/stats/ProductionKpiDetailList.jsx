import { useState } from "react";
import PropTypes from "prop-types";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, ChevronRight, Clock3, FileText } from "lucide-react";
import { cardIcons } from "./dashboardCards";
import { timeOf } from "../production/productionTrends";
import { weightMetric } from "./productionKpis";
import ui from "../production/ProductionDrawer.module.css";
import styles from "./ProductionKpiDrawer.module.css";

const status = {
  alive: ["Còn sống", "Alive"], harvested: ["Đã thu hoạch", "Harvested"], dead: ["Đã chết", "Dead"],
  missing: ["Thất lạc", "Missing"], other: ["Ngoài nhóm sống", "Outside surviving group"],
  molted: ["Đã lột", "Molted"], unrecorded: ["Chưa ghi nhận lột", "No molt recorded"],
  before: ["Lột trước", "Molted before"], review: ["Cần đối soát", "To review"],
  weighed: ["Đã cân", "Weighed"], unweighed: ["Chưa cân", "Unweighed"],
};
const sourceLabels = {
  "harvest-assignment": ["Quan sát khi thu hoạch", "Harvest observation"],
  "mortality-observation": ["Quan sát khi ghi nhận chết", "Mortality observation"],
  manual: ["Thủ công", "Manual"], ai: ["AI", "AI"],
};
const causes = {
  Unknown: ["Chưa xác định", "Unknown"], Disease: ["Bệnh", "Disease"], WaterQuality: ["Chất lượng nước", "Water quality"],
  Cannibalism: ["Ăn thịt lẫn nhau", "Cannibalism"], Temperature: ["Nhiệt độ", "Temperature"],
  Feeding: ["Cho ăn", "Feeding"], Handling: ["Vận chuyển hoặc xử lý", "Handling"], Other: ["Khác", "Other"],
};

export default function ProductionKpiDetailList({ items, item, format, locked, showArea, singleLot, openVoucher }) {
  const { tr, number, date } = format;
  const { search } = useLocation();
  const [expanded, setExpanded] = useState(() => items[0]?.status === "review" ? items[0].crabId : null);
  const grams = n => n == null ? "—" : number(n) + " g";
  const stamp = value => value && date(value) + " · " + timeOf(date, value);
  if (!items.length) return <p className={ui.message}>{tr("Không có cua phù hợp.", "No matching crabs.")}</p>;
  return items.map(row => {
    const review = row.status === "review";
    const delta = Math.round((Date.parse(row.moltedAt) - Date.parse(row.harvestedAt)) / 1000);
    const label = Object.hasOwn(status, row.status) ? tr(...status[row.status]) : "—";
    const details = [
      [tr("Thu hoạch", "Harvested"), stamp(row.harvestedAt)],
      [tr("Ghi nhận lột", "Molt recorded"), stamp(row.moltedAt)],
      [tr("Nguồn", "Source"), Object.hasOwn(sourceLabels, row.source) && tr(...sourceLabels[row.source])],
      [tr("Trước khi lột", "Before molt"), row.moltedAt && item.key === "moltingRate" && grams(row.weightBeforeGram)],
      [tr("Sau khi lột", "After molt"), row.moltedAt && item.key === "moltingRate" && grams(row.weightAfterGram)],
      [tr("Thời điểm chết", "Mortality"), stamp(row.diedAt)],
      [tr("Xác nhận lúc", "Confirmed at"), stamp(row.confirmedAt)],
      [tr("Nguyên nhân", "Cause"), row.diedAt && item.key === "mortalityRate" &&
        (Object.hasOwn(causes, row.cause) ? tr(...causes[row.cause]) : "—")],
      [tr("Khối lượng", "Weight"), !review && (row.harvestedAt || row.diedAt) && grams(row.weightGram)],
      [tr("Lô cua", "Crab lot"), !singleLot && row.lotCode],
    ];
    const box = new URLSearchParams({ farmingAreaId: row.areaId, itemId: row.boxId });
    return <details key={row.crabId} className={ui.row} open={expanded === row.crabId}>
      <summary onClick={e => { e.preventDefault(); setExpanded(expanded === row.crabId ? null : row.crabId); }}>
        <span className={ui.icon}><img alt="" src={import.meta.env.BASE_URL + "icons/" + cardIcons.crabs + ".svg"} /></span>
        <span className={ui.identity}>
          <strong>{row.crabCode}</strong>
          <span>{[row.boxCode, row.voucher?.code || row.rowCode, showArea && row.areaCode].filter(Boolean).join(" · ")}</span>
        </span>
        {review ? <span className={styles.late}><Clock3 size={15} />
          {delta < 1 ? "<1" : "+" + number(delta >= 3600 ? delta / 3600 : delta)}
          {delta >= 3600 ? tr(" giờ", " h") : tr(" giây", " s")}</span>
          : <span className={styles.label} data-status={row.status}>
            {item.key === weightMetric && row.weightGram != null ? grams(row.weightGram) : label}
          </span>}
        <ChevronRight size={18} aria-hidden="true" />
      </summary>
      <div className={ui.expanded}>
        <dl>{details.filter(([, value]) => value).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {!locked && <div className={ui.links}>
          <Link to={"/dashboard/cards/boxes?" + box} state={{ dashboardSearch: search }}>
            {tr("Xem hộp nuôi", "View box")}<ArrowUpRight size={16} /></Link>
          {row.voucher && <button type="button" onClick={e => openVoucher(row, e.currentTarget)}>
            <FileText size={15} />{tr("Xem phiếu", "View voucher")}</button>}
        </div>}
      </div>
    </details>;
  });
}
ProductionKpiDetailList.propTypes = {
  items: PropTypes.array.isRequired, item: PropTypes.object.isRequired, format: PropTypes.object.isRequired,
  locked: PropTypes.bool.isRequired, showArea: PropTypes.bool, singleLot: PropTypes.bool, openVoucher: PropTypes.func.isRequired,
};
