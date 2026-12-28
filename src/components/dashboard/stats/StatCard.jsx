import { ArrowUpRight } from "lucide-react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import useTranslation from "@/hooks/useTranslation";
import { cardIcons } from "./dashboardCards";
import styles from "./StatsGrid.module.css";

export default function StatCard({ card, value, unit, visual, tone, children }) {
  const { t } = useTranslation();
  const label = t("dashboard.cards." + card);
  const target = card === "alerts" ? "/alerts" : "/dashboard/cards/" + card;

  return (
    <Link to={target} data-card={card} className={styles.card} data-tone={tone}>
      <div className={styles.heading}>
        <img src={import.meta.env.BASE_URL + "icons/" + cardIcons[card] + ".svg"}
          width="40" height="40" alt="" />
        <h3>{label}</h3>
        <ArrowUpRight className={styles.arrow} aria-hidden="true" />
      </div>
      <div className={styles.value} data-length={value.length}>
        <strong>{value}</strong>
        {unit && <span>{unit}</span>}
        {visual}
      </div>
      <div className={styles.meta}>{children}</div>
    </Link>
  );
}

StatCard.propTypes = {
  card: PropTypes.oneOf(Object.keys(cardIcons)).isRequired,
  value: PropTypes.string.isRequired,
  unit: PropTypes.string,
  visual: PropTypes.node,
  tone: PropTypes.oneOf(["warning", "critical"]),
  children: PropTypes.node,
};
