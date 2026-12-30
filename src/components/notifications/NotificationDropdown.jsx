import SectionState from "../dashboard/states/SectionState";
import PropTypes from "prop-types";
import {
  Activity, Bell, CameraOff, Check, CheckCheck, ChevronDown, MapPin, MonitorCheck,
  MonitorX, Power, Waves, Wifi, X,
} from "lucide-react";
import useTranslation from "../../hooks/useTranslation";
import { notificationTime, notificationView } from "./notificationModel";
import styles from "./NotificationBell.module.css";

const icons = { device: Wifi, kiosk: MonitorX, sensor: Activity, camera: CameraOff, tank: Waves, relay: Power, general: Bell };

function NotificationRow({ item, showArea, disabled, onSelect }) {
  const { t } = useTranslation();
  const view = notificationView(item, t, showArea);
  const DeviceState = view.recovered ? Check : X;
  const Icon = view.recovered && view.kind === "kiosk" ? MonitorCheck : icons[view.kind];
  return (
    <li>
      <button type="button" className={styles.row} data-unread={!item.isRead}
        disabled={disabled} onClick={() => onSelect(item)}>
        <span aria-hidden="true" className={styles.icon} data-tone={view.iconTone}>
          <Icon size={27} strokeWidth={1.9} />
          {view.kind === "device" && <DeviceState className={styles.signalState} size={16} strokeWidth={2.6} />}
        </span>
        <span className={styles.content}>
          <span className={styles.rowTitle}>
            <span>{view.title}</span>
            {!item.isRead && <span className={styles.dot}><span className="sr-only">{t("notifications.unread")}</span></span>}
          </span>
          {view.detail && <span className={styles.detail} title={view.detail}>{view.detail}</span>}
          <span className={styles.meta}>
            {view.label && <span className={styles.status} data-tone={view.tone}>{view.label}</span>}
            <time dateTime={item.createdAt}>{notificationTime(item.createdAt)}</time>
          </span>
        </span>
      </button>
    </li>
  );
}

NotificationRow.propTypes = {
  item: PropTypes.object.isRequired, showArea: PropTypes.bool.isRequired,
  disabled: PropTypes.bool.isRequired, onSelect: PropTypes.func.isRequired,
};

export default function NotificationDropdown({ area, inbox, onClose, onSelect }) {
  const { t } = useTranslation();
  const { rows, unread, more, loading, saving, error, unreadOnly, changeView, query, next, markRead } = inbox;
  const text = key => t("notifications." + key);
  return (
    <>
      <div className={styles.heading}>
        <h2>{text("title")}</h2>
        {unread != null && <span role="status" className={styles.count}>{unread} {text("count")}</span>}
        <button type="button" className={styles.close} onClick={onClose} aria-label={text("close")}><X size={20} /></button>
      </div>
      <div className={styles.scope}>
        <span><MapPin size={21} aria-hidden="true" />{area || text("allAreas")}</span>
        <button type="button" disabled={!unread || saving || loading || error === "failed"} onClick={() => markRead()}>
          <CheckCheck size={18} aria-hidden="true" />{text("readAll")}
        </button>
      </div>
      <div className={styles.filters}>
        {[false, true].map(filter => (
          <button key={String(filter)} type="button" aria-pressed={unreadOnly === filter} disabled={saving}
            onClick={() => { if (filter !== unreadOnly) changeView(true, filter); }}>
            {text(filter ? "unread" : "all")}{filter && unread != null ? " (" + unread + ")" : ""}
          </button>
        ))}
      </div>
      <SectionState query={query} />
      {error && error !== "failed" && <p role="alert" className={styles.error}>{text(error)}</p>}
      <div className={styles.scroll} key={String(unreadOnly)} aria-busy={loading || saving}>
        {rows.length > 0
          ? <ul>{rows.map(item =>
              <NotificationRow key={item.id} item={item} showArea={!area} disabled={saving || query.readOnly} onSelect={onSelect} />
            )}</ul>
          : !loading && !saving && !error && <p role="status" className={styles.empty}>
              {text(loading ? "loading" : unreadOnly ? "caughtUp" : "empty")}
            </p>}
      </div>
      {more && <button type="button" className={styles.more} disabled={query.readOnly || saving} onClick={next}>
        {text(loading ? "loading" : "more")} <ChevronDown size={18} aria-hidden="true" />
      </button>}
    </>
  );
}

NotificationDropdown.propTypes = {
  area: PropTypes.string, inbox: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired, onSelect: PropTypes.func.isRequired,
};
