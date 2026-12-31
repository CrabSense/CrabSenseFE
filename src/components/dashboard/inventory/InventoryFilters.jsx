import PropTypes from "prop-types";
import useTranslation from "../../../hooks/useTranslation";
import { conditions, reasons } from "./inventory";

export default function InventoryFilters({ card, areaId, areas, filters, change, rows = [], lots = [] }) {
  const { t, language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const text = key => t("dashboard.cards." + key);
  const rowLabel = option => [!areaId && areas.find(a => a.id === option.areaId)?.code,
    option.name || option.code, option.name && option.name !== option.code && option.code].filter(Boolean).join(" · ");
  return <>
    <select aria-label={text("row")} value={filters.rowId} onChange={e => change({ rowId: e.target.value })}>
      <option value="">{text("allRows")}</option>
      {rows.map(row => <option key={row.id} value={row.id}>{rowLabel(row)}</option>)}
    </select>
    {card === "boxes" ? <select aria-label={text("reason")} value={filters.reason}
      onChange={e => change({ reason: e.target.value, state: e.target.value ? "unavailable" : "" })}>
      <option value="">{tr("Tất cả lý do", "All reasons")}</option>
      {reasons.map(key => <option key={key} value={key}>{text(key)}</option>)}
    </select> : <>
      <select aria-label={text("lotCode")} value={filters.crabLotId} onChange={e => change({ crabLotId: e.target.value })}>
        <option value="">{tr("Tất cả lô cua", "All lots")}</option>
        {lots.map(lot => <option key={lot.id} value={lot.id}>{lot.code}</option>)}
      </select>
      <select aria-label={tr("Tình trạng cua", "Crab condition")} value={filters.condition}
        onChange={e => change({ condition: e.target.value })}>
        <option value="">{tr("Tất cả tình trạng", "All conditions")}</option>
        {Object.entries(conditions).map(([key, label]) => <option key={key} value={key}>{tr(...label)}</option>)}
      </select>
    </>}
  </>;
}
InventoryFilters.propTypes = {
  card: PropTypes.string.isRequired, areaId: PropTypes.string, areas: PropTypes.array.isRequired,
  filters: PropTypes.object.isRequired, change: PropTypes.func.isRequired, rows: PropTypes.array, lots: PropTypes.array,
};
