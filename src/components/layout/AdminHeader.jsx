// 2026-12-03 01:45 (+07): header giống System Admin: tiêu đề lớn bên trái, chuông, avatar tròn + tên + vai trò, nút đăng xuất dạng icon; giữ bộ chọn khu nuôi.
// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import PropTypes from "prop-types";
import { useState } from "react";

import { ChevronRight, LogOut, Menu } from "lucide-react";

import { Link, useLocation, useNavigate } from "react-router-dom";
import { cardFromPath, dashboardPath } from "../dashboard/details/navigation";
import useSelectedArea from "../../hooks/useSelectedArea";

import { Button } from "@/components/ui/button";

import NotificationBell from "../notifications/NotificationBell";
import AccountMenu from "./AccountMenu";
import FrozenCapacityNoticeLink from "./FrozenCapacityNoticeLink";
import authService from "../../services/authService";
import { FARM_ADMINISTRATOR_ROLE, isFarmPortalRole, isSystemAdministratorRole } from "../../constants/roles";
import FarmingAreaSelector from "../filters/FarmingAreaSelector";
import useTranslation from "../../hooks/useTranslation";

// ============================================
// PAGE TITLE MAPPING
// ============================================

import { SYSTEM_ADMIN_ITEMS } from "./systemAdminNav";

const PAGE_TITLE_KEYS = {
  "/dashboard": "nav.dashboard",
  "/monitoring": "nav.monitoring",
  "/analytics": "nav.analytics",
  "/farm-management": "nav.farmManagement",
  "/farm-map": "nav.farmMap",
  "/simulation-3d": "nav.simulation",
  // 2026-11-30 00:25 (+07): tiêu đề trang xếp hộp khung ray.
  "/rail-setup": "nav.railSetup",
  "/frozen-cabinets": "nav.frozenCabinets",
  "/settings": "nav.settings",
  // 2026-12-03 02:00 (+07): bổ sung tiêu đề cho các trang còn lại để header không hiện "CrabSense".
  "/alerts": "nav.alertManagement",
  "/farm-users": "nav.employeeManagement",
  "/ras-management": "nav.rasManagement",
  "/water-bench": "nav.waterBench",
  "/water-bench/twin": "nav.waterBench",
  "/environmental-thresholds": "nav.environmentalThresholds",
  "/operational-reports": "nav.operationalReports",
  ...Object.fromEntries(SYSTEM_ADMIN_ITEMS.map(item => [item.to, item.labelKey])),
};

// ============================================
// ADMIN HEADER
// ============================================

function AdminHeader({ onOpenSidebar }) {
  const navigate = useNavigate();
  const location = useLocation();

  const { t } = useTranslation();

  const [loggingOut, setLoggingOut] = useState(false);

  const user = authService.getStoredUser();
  const isSystemAdmin = isSystemAdministratorRole(user?.role);

  const titleKey = PAGE_TITLE_KEYS[location.pathname];

  const { selectedAreaId } = useSelectedArea();
  const card = cardFromPath(location.pathname);
  const pageTitle = card ? <span className="flex items-center gap-2 text-base xl:text-xl">
    <Link className="hidden font-medium text-[#587185] hover:text-[#008475] min-[1100px]:inline"
      to={dashboardPath(selectedAreaId, location.state?.dashboardSearch)}>{t("nav.dashboard")}</Link>
    <ChevronRight className="hidden text-[#6b8795] min-[1100px]:inline" size={17} aria-hidden="true" />
    <span aria-current="page">{t("dashboard.cards." + card)}</span>
  </span> : titleKey ? t(titleKey) : "CrabSense";

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await authService.logout();
    } catch (error) {
      console.error("Logout failed:", error);
    } finally {
      navigate("/login", {
        replace: true,
      });
    }
  };

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <header
      className={[
        // Sticky header
        "sticky top-0 z-[100]",

        // Dropdown must be able to overflow
        "overflow-visible",

        // Layout
        "flex flex-wrap items-center gap-3",

        // Giống header System Admin
        "border-b border-[#dcebe9]",
        "bg-[#f8fcfb]/95",
        "backdrop-blur-lg",

        // Header transition
        "transition-[background-color,border-color]",
        "duration-[240ms]",

        // Responsive
        "px-4 py-3 sm:px-6",
      ].join(" ")}
    >
      {/* ======================================
          LEFT: PAGE IDENTITY
         ====================================== */}

      <div
        className={["flex min-w-0 shrink-0", "items-center gap-3"].join(" ")}
      >
        {/* MOBILE SIDEBAR BUTTON */}
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={onOpenSidebar}
          aria-label={t("nav.openNavigation")}
          aria-controls="crabsense-sidebar"
          className={[
            "hidden h-10 w-10 shrink-0",

            "rounded-xl",

            "border-[#147e75]/15",
            "bg-[#147e75]/[0.05]",
            "text-[#147e75]",

            "transition-[background-color,border-color,box-shadow]",
            "duration-200",

            "hover:border-[#147e75]/30",
            "hover:bg-[#147e75]/10",
            "hover:shadow-[0_0_18px_rgba(20,126,117,0.06)]",

            "focus-visible:ring-2",
            "focus-visible:ring-[#147e75]/30",

            "max-[900px]:inline-flex",
          ].join(" ")}
        >
          <Menu size={20} aria-hidden="true" />
        </Button>

        {/* TITLE GROUP */}
        <div className="min-w-0">
          {/* ANIMATED PAGE TITLE */}
          <h2
            key={location.pathname}
            className={[
              "admin-header-title-reveal",

              "truncate text-lg sm:text-[24px]",
              "font-extrabold",
              "tracking-tight",
              "text-[#153b56]",
            ].join(" ")}
          >
            {pageTitle}
          </h2>
        </div>
      </div>

      {/* ======================================
          CENTER: FARMING AREA SELECTOR
         ====================================== */}

      <div
        className={[
          "relative z-20",

          "flex min-w-0 flex-1",
          "items-center justify-center",

          "overflow-visible",
          "px-3",

          "max-[760px]:order-3",
          "max-[760px]:w-full",
          "max-[760px]:basis-full",
          "max-[760px]:px-0",
        ].join(" ")}
      >
        <div
          className={[
            "relative w-full min-w-0",
            "max-w-[470px]",
            "overflow-visible",
          ].join(" ")}
        >
          {isSystemAdmin ? null : <FarmingAreaSelector />}
        </div>
      </div>

      {/* ======================================
          RIGHT: USER AND LOGOUT
         ====================================== */}

      <div
        className={[
          "relative z-10",

          "flex shrink-0",
          "items-center gap-3",
        ].join(" ")}
      >
        {isFarmPortalRole(user?.role) && !loggingOut && <NotificationBell key={"notifications-" + user?.id} />}

        {user?.role === FARM_ADMINISTRATOR_ROLE && !loggingOut && <FrozenCapacityNoticeLink key={"capacity-" + user.id} />}
        <AccountMenu />

        {/* LOGOUT */}
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          aria-label={loggingOut ? t("common.loggingOut") : t("common.logout")}
          title={t("common.logout")}
          className="rounded-xl p-2 text-[#54737d] hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
        >
          <LogOut size={19} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}

AdminHeader.propTypes = { onOpenSidebar: PropTypes.func };

export default AdminHeader;
