// 2026-12-03 01:40 (+07): sidebar trang trại cấu trúc giống System Admin: logo giữa to, nhóm menu có tiêu đề, footer gradient; bỏ thẻ không gian làm việc.
// 2026-12-03 00:50 (+07): icon menu: Quản lý trang trại = Warehouse, Khung ray = MoveHorizontal (cùng icon với System Admin).
// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import PropTypes from "prop-types";
import {
  BarChart3,
  Warehouse,
  MapPinned,
  Box,
  Gauge,
  MonitorDot,
  Settings,
  ChevronsLeft,
  X,
  Activity,
  UsersRound,
  Waves,
  BellRing,
  SlidersHorizontal,
  ClipboardList,
  FlaskConical,
  MoveHorizontal,
  Snowflake,
} from "lucide-react";

import { Button } from "@/components/ui/button";

import logo from "../../assets/LOGO2.png";
import SidebarNavItem from "./SidebarNavItem.jsx";
import useTranslation from "../../hooks/useTranslation";
import authService from "../../services/authService";

const NAV = {
  dashboard: { to: "/dashboard", labelKey: "nav.dashboard", icon: Gauge },
  monitoring: { to: "/monitoring", labelKey: "nav.monitoring", icon: MonitorDot },
  analytics: { to: "/analytics", labelKey: "nav.analytics", icon: BarChart3 },
  waterBench: { to: "/water-bench", labelKey: "nav.waterBench", icon: FlaskConical, adminOnly: true, end: false },
  farmManagement: { to: "/farm-management", labelKey: "nav.farmManagement", icon: Warehouse },
  frozenCabinets: { to: "/frozen-cabinets", labelKey: "nav.frozenCabinets", icon: Snowflake, adminOnly: true },
  farmMap: { to: "/farm-map", labelKey: "nav.farmMap", icon: MapPinned, adminOnly: true },
  simulation: { to: "/simulation-3d", labelKey: "nav.simulation", icon: Box, adminOnly: true },
  // 2026-11-30 00:25 (+07): Quản trị viên trại xếp hộp vào ô khung ray; cũng là nơi thiết lập và điều khiển khung.
  railSetup: { to: "/rail-setup", labelKey: "nav.railSetup", icon: MoveHorizontal, adminOnly: true },
  users: { to: "/farm-users", labelKey: "nav.employeeManagement", icon: UsersRound, adminOnly: true },
  ras: { to: "/ras-management", labelKey: "nav.rasManagement", icon: Waves, adminOnly: true },
  alerts: { to: "/alerts", labelKey: "nav.alertManagement", icon: BellRing, adminOnly: true },
  thresholds: { to: "/environmental-thresholds", labelKey: "nav.environmentalThresholds", icon: SlidersHorizontal, adminOnly: true },
  reports: { to: "/operational-reports", labelKey: "nav.operationalReports", icon: ClipboardList, adminOnly: true },
  settings: { to: "/settings", labelKey: "nav.settings", icon: Settings },
};

// Nhóm menu giống System Admin (tiêu đề nhóm + các mục).
const FARM_GROUPS = [
  { labelKey: "nav.farmGroupOverview", items: [NAV.dashboard] },
  { labelKey: "nav.farmGroupMonitoring", items: [NAV.monitoring, NAV.analytics, NAV.waterBench] },
  { labelKey: "nav.farmGroupOperations", items: [NAV.farmManagement, NAV.frozenCabinets, NAV.farmMap, NAV.simulation, NAV.railSetup, NAV.ras, NAV.users] },
  { labelKey: "nav.farmGroupAlerts", items: [NAV.alerts, NAV.thresholds, NAV.reports] },
  { labelKey: "nav.farmGroupPreferences", items: [NAV.settings] },
];

function Sidebar({
  collapsed = false,
  mobileOpen = false,
  onToggleCollapse,
  onCloseMobile,
}) {
  const { t } = useTranslation();
  const user = authService.getStoredUser();

  // Hide text immediately when collapsing.
  // Reveal it only after the sidebar has
  // almost completed expanding.
  const textMotion = [
    "transition-opacity",
    "duration-[180ms]",
    "ease-out",
    "motion-reduce:transition-none",
    collapsed
      ? [
          "min-[901px]:opacity-0",
          "min-[901px]:invisible",
          "min-[901px]:delay-0",
        ].join(" ")
      : [
          "min-[901px]:opacity-100",
          "min-[901px]:visible",
          "min-[901px]:delay-[270ms]",
        ].join(" "),
    "max-[900px]:opacity-100",
    "max-[900px]:visible",
  ].join(" ");

  return (
    <>
      {/* MOBILE OVERLAY */}
      {mobileOpen && (
        <button
          type="button"
          aria-label={t("nav.closeNavigation")}
          onClick={onCloseMobile}
          className={[
            "fixed inset-0 z-[90]",
            "bg-[#153b56]/40",
            "min-[901px]:hidden",
          ].join(" ")}
        />
      )}

      <aside
        id="crabsense-sidebar"
        aria-label={t("nav.mainNavigation")}
        className={[
          // 2026-12-03 00:58 (+07): sidebar nổi dạng thẻ bo tròn, giống System Admin.
          "fixed inset-y-3 left-3 z-[100]",
          "flex h-[calc(100dvh-24px)] flex-col",
          "overflow-visible",

          "rounded-[24px] border border-white",
          "bg-[#fffffa]",
          "shadow-[0_8px_30px_rgba(22,72,80,0.1)]",

          "transition-[width,transform]",
          "duration-[320ms]",
          "ease-[cubic-bezier(0.22,1,0.36,1)]",
          "motion-reduce:transition-none",

          collapsed ? "min-[901px]:w-[80px]" : "min-[901px]:w-[258px]",

          "max-[900px]:w-[258px]",

          mobileOpen
            ? "max-[900px]:translate-x-0"
            : "max-[900px]:-translate-x-[110%]",
        ].join(" ")}
      >
        {/* FLOATING TOGGLE */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onToggleCollapse}
          aria-label={
            collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")
          }
          aria-expanded={!collapsed}
          aria-controls="crabsense-sidebar"
          title={collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")}
          className={[
            "absolute -right-[14px] top-[86px] z-30",
            "flex h-9 w-7 shrink-0",
            "items-center justify-center rounded-lg",

            "border border-[#edf6f3]",
            "bg-[#f7fbfa] text-[#244b60]",
            "shadow-[0_4px_14px_rgba(22,72,80,0.12)]",

            "transition-[background-color,border-color,box-shadow,transform]",
            "duration-200 ease-out",

            "hover:scale-105",
            "hover:border-[#147e75]/60",
            "hover:bg-[#edf6f3]",
            "hover:text-[#147e75]",
            "active:scale-95",

            "focus-visible:ring-2",
            "focus-visible:ring-[#147e75]/40",
            "max-[900px]:hidden",
          ].join(" ")}
        >
          <ChevronsLeft
            size={17}
            strokeWidth={2}
            aria-hidden="true"
            className={[
              "transition-transform",
              "duration-[320ms]",
              "ease-in-out",
              "motion-reduce:transition-none",
              collapsed ? "rotate-180" : "rotate-0",
            ].join(" ")}
          />
        </Button>

        {/* BRAND HEADER — giống System Admin: logo giữa, tên, mô tả, vai trò */}
        <div className="relative shrink-0 rounded-t-[24px] border-b border-[#e2eeeb] px-4 pb-4 pt-5 text-center">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onCloseMobile}
            aria-label={t("nav.closeNavigation")}
            className="absolute right-2 top-2 hidden h-9 w-9 rounded-lg text-[#244b60] hover:bg-[#edf6f3] max-[900px]:inline-flex"
          >
            <X size={19} />
          </Button>

          {/* Thu gọn: chỉ logo nhỏ */}
          <div className={collapsed ? "hidden min-[901px]:block max-[900px]:hidden" : "hidden"}>
            <img src={logo} alt="CrabSense" className="mx-auto h-11 w-11 object-contain" />
          </div>

          {/* Mở rộng */}
          <div className={collapsed ? "min-[901px]:hidden" : ""}>
            <img src={logo} alt="CrabSense" className="mx-auto h-[76px] w-auto max-w-full object-contain" />
            <div className="mt-1 text-[26px] font-extrabold tracking-tight text-[#153b56]">CrabSense</div>
            <p className="mt-1 text-[11px] font-medium leading-snug text-[#526f79]">{t("login.farmTitle")}</p>
            <p className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-[#138779]">
              {t("nav.farmAdminRole")}
            </p>
          </div>
        </div>

        {/* SCROLLABLE NAVIGATION */}
        <div
          className={[
            "min-h-0 flex-1",
            "overflow-y-auto overflow-x-hidden",
            "p-3",

            // Prevent scrollbar flash.
            "[scrollbar-width:none]",
            "[-ms-overflow-style:none]",
            "[&::-webkit-scrollbar]:hidden",
          ].join(" ")}
        >
          {FARM_GROUPS.map((group) => {
            const items = group.items.filter(
              (item) => !item.adminOnly || user?.role === "FarmAdministrator",
            );
            if (!items.length) return null;
            return (
              <section key={group.labelKey} className="mb-4 last:mb-0">
                <h2
                  className={[
                    "overflow-hidden px-3 text-[10px] font-bold uppercase tracking-wider text-[#64818b]",
                    "transition-[max-height,margin,opacity] duration-[320ms] ease-in-out motion-reduce:transition-none",
                    collapsed
                      ? "min-[901px]:mb-0 min-[901px]:max-h-0 min-[901px]:opacity-0"
                      : "min-[901px]:mb-1.5 min-[901px]:max-h-8 min-[901px]:opacity-100",
                    "mb-1.5 max-h-8 max-[900px]:opacity-100",
                  ].join(" ")}
                >
                  <span className={["block whitespace-nowrap", textMotion].join(" ")}>{t(group.labelKey)}</span>
                </h2>
                <nav className="flex flex-col gap-1">
                  {items.map((item) => (
                    <SidebarNavItem
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      icon={item.icon}
                      label={t(item.labelKey)}
                      collapsed={collapsed}
                      onClick={onCloseMobile}
                    />
                  ))}
                </nav>
              </section>
            );
          })}
        </div>

        {/* FOOTER — thẻ gradient giống System Admin */}
        <div className="relative shrink-0 overflow-hidden rounded-b-[24px] border-t border-[#dceee8] bg-gradient-to-br from-[#e9f7ef] to-[#bce5d5] px-4 py-4">
          <div aria-hidden="true" className="absolute -bottom-16 -right-16 h-40 w-48 rounded-[50%] border-8 border-white/50" />
          <div className={["relative flex items-center gap-2 text-[#13796e]", collapsed ? "min-[901px]:justify-center" : ""].join(" ")}>
            <Activity size={19} />
            <span className={["text-xs font-bold", textMotion, collapsed ? "min-[901px]:hidden" : ""].join(" ")}>CrabSense</span>
          </div>
          <p className={["relative mt-1 text-[11px] leading-relaxed text-[#416d69]", collapsed ? "min-[901px]:hidden" : ""].join(" ")}>
            {t("login.tagline")}
          </p>
        </div>
      </aside>
    </>
  );
}

Sidebar.propTypes = {
  collapsed: PropTypes.bool,
  mobileOpen: PropTypes.bool,
  onToggleCollapse: PropTypes.func,
  onCloseMobile: PropTypes.func,
};

export default Sidebar;
