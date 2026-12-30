import PropTypes from "prop-types";
import styles from "./RasEquipmentOverview.module.css";

export default function EquipmentIcon({ group }) {
  return <span className={styles.icon} data-kind={group} aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
      strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="7" width="16" height="12" rx="3" />
      <path d="M5 10H2v6h3M12 7V3h4v4M10 3h8M8 21h10M8 7v12" />
      {group === "SETTLING_PUMP" && <path d="M12 11v4m4-4v4" />}
    </svg>
  </span>;
}

EquipmentIcon.propTypes = { group: PropTypes.string.isRequired };
