import { ArrowRight, ArrowUpRight, ChevronDown, ChevronUp } from "lucide-react";
import PropTypes from "prop-types";
import { Link, useLocation } from "react-router-dom";
import useSelectedArea from "../../../hooks/useSelectedArea";
import { cardPath } from "../details/navigation";
import useTranslation from "@/hooks/useTranslation";
import { cardIcons } from "./dashboardCards";
import styles from "./StatsGrid.module.css";

export default function StatCard({ card, value, unit, visual, tone, children, expanded, onToggle, onDetail, disabled }) {
  const { t, language } = useTranslation();
  const { selectedAreaId } = useSelectedArea();
  const { search } = useLocation();
  const label = t("dashboard.cards." + card);
  const ToggleIcon = expanded ? ChevronUp : ChevronDown;
  const toggleLabel = language === "en" ? (expanded ? "Collapse " : "Preview ") : (expanded ? "Thu gọn " : "Xem nhanh ");

  return (
    <div data-card={card} className={styles.card} data-tone={tone} data-expanded={expanded}>
      <div className={styles.heading}>
        <img src={import.meta.env.BASE_URL + "icons/" + cardIcons[card] + ".svg"}
          width="40" height="40" alt="" />
        <h3>{onDetail ? label : <Link className={styles.detailLink} to={cardPath(card, selectedAreaId)}
          state={{ dashboardSearch: search }}>{label}</Link>}</h3>
        {onToggle ? <button className={styles.toggle} type="button" aria-label={toggleLabel + label}
          aria-controls={"dashboard-" + card} aria-expanded={expanded} onClick={onToggle}>
          <ToggleIcon size={18} aria-hidden="true" /></button> : <ArrowUpRight className={styles.arrow} aria-hidden="true" />}
      </div>
      <div className={styles.value} data-length={value.length}>
        <strong>{value}</strong>
        {unit && <span>{unit}</span>}
        {visual}
      </div>
      <div className={styles.meta}>{children}</div>
      {onDetail && <button type="button" className={styles.detailLink + " " + styles.openDaily}
        aria-haspopup="dialog" aria-expanded={expanded} disabled={disabled}
        aria-label={(language === "en" ? "View details " : "Xem chi tiết ") + label}
        onClick={e => onDetail({ card, trigger: e.currentTarget })}>
        {language === "en" ? "View details" : "Xem chi tiết"} <ArrowRight size={16} aria-hidden="true" />
      </button>}
    </div>
  );
}

StatCard.propTypes = {
  card: PropTypes.oneOf(Object.keys(cardIcons)).isRequired,
  value: PropTypes.string.isRequired,
  unit: PropTypes.string,
  visual: PropTypes.node,
  expanded: PropTypes.bool,
  onToggle: PropTypes.func,
  onDetail: PropTypes.func,
  disabled: PropTypes.bool,
  tone: PropTypes.oneOf(["warning", "critical"]),
  children: PropTypes.node,
};
