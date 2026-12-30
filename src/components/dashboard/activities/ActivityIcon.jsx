import PropTypes from "prop-types";
import { ClipboardList, Wifi, WifiOff } from "lucide-react";
import { cardIcons } from "../stats/dashboardCards";
import styles from "./RecentActivities.module.css";

export default function ActivityIcon({ item }) {
  const { category, connectionStatus } = item;
  const Icon = category === "devices" ? (connectionStatus === "Offline" ? WifiOff : Wifi)
    : category === "care" ? ClipboardList : null;
  return <span className={styles.icon} data-kind={connectionStatus || category} aria-hidden="true">
    {Icon ? <Icon /> : <img alt="" src={import.meta.env.BASE_URL + "icons/" + cardIcons[category] + ".svg"} />}
  </span>;
}

ActivityIcon.propTypes = { item: PropTypes.object.isRequired };
