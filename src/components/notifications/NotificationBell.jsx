import { useCallback, useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import useNotifications from "../../hooks/useNotifications";
import useSelectedArea from "../../hooks/useSelectedArea";
import useTranslation from "../../hooks/useTranslation";
import NotificationDropdown from "./NotificationDropdown";
import { badgeText, alertRoute } from "./notificationModel";
import styles from "./NotificationBell.module.css";

export default function NotificationBell() {
  const { selectedAreaId, areaState, scopeVersion } = useSelectedArea();
  const { key } = useLocation();
  if (areaState !== "ready") return <Bell size={21} className="m-2 text-[#7ba4a1]" aria-hidden="true" />;
  return <AreaBell key={JSON.stringify([selectedAreaId, key, scopeVersion])} />;
}

function AreaBell() {
  const { t } = useTranslation();
  const { selectedAreaId, selectedArea } = useSelectedArea();
  const inbox = useNotifications(selectedAreaId);
  const { changeView, open, unread, error } = inbox;
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const trigger = useRef(null);
  const panel = useRef(null);
  const id = useId();
  const close = useCallback(() => {
    changeView(false);
    trigger.current?.focus({ preventScroll: true });
  }, [changeView]);

  useLayoutEffect(() => {
    if (!open) return;
    const button = trigger.current;
    const dialog = panel.current;
    function position() {
      const rect = button.getBoundingClientRect();
      const center = rect.left + rect.width / 2;
      const width = dialog.getBoundingClientRect().width;
      const left = Math.max(12, Math.min(center - width * 0.46, document.documentElement.clientWidth - width - 12));
      dialog.style.left = left + "px";
      dialog.style.top = rect.bottom + 12 + "px";
      dialog.style.setProperty("--bottom-space", rect.bottom + 24 + "px");
      dialog.style.setProperty("--caret", Math.max(18, Math.min(width - 18, center - left)) + "px");
    }
    function outside(event) {
      if (!dialog.contains(event.target) && !button.contains(event.target)) changeView(false);
    }
    function escape(event) {
      if (event.key === "Escape") close();
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(button.closest("header") ?? button);
    dialog.focus({ preventScroll: true });
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("resize", position);
    return () => {
      observer.disconnect();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("resize", position);
    };
  }, [open, close, changeView]);

  async function select(item) {
    const dashboard = pathname === "/dashboard";
    const route = alertRoute(item, selectedAreaId, dashboard);
    if (await inbox.markRead(item) && panel.current && route) {
      changeView(false);
      const previous = new URLSearchParams(search);
      previous.set("farmingAreaId", selectedAreaId || "all");
      navigate(route, dashboard ? { state: { dashboardSearch: "?" + previous } } : undefined);
    }
  }

  const label = t("notifications.title") + (unread == null || error === "failed"
    ? error ? " · " + t("notifications.failed") : ""
    : " · " + unread + " " + t("notifications.count"));
  return (
    <>
      <button ref={trigger} type="button" className={styles.bell} title={label} aria-label={label}
        aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined}
        onClick={() => changeView(!open)}>
        <Bell size={21} aria-hidden="true" />
        {error !== "failed" && unread > 0 && <span className={styles.badge} aria-hidden="true">{badgeText(unread)}</span>}
        {error === "failed" && <span className={styles.warning} aria-hidden="true">!</span>}
      </button>
      {open && createPortal(
        <section id={id} role="dialog" aria-label={t("notifications.title")}
          className={styles.panel} tabIndex={-1} ref={panel}>
          <NotificationDropdown inbox={inbox} onClose={close} onSelect={select}
            area={selectedAreaId ? selectedArea?.code || selectedArea?.name || selectedAreaId : null} />
        </section>, document.body,
      )}
    </>
  );
}
