// 2026-12-03 01:46 (+07): nội dung trang cùng khung System Admin (mx-auto max-w-[1800px], px-4/sm:px-6, pt-5).
// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { Suspense, useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { useDashboardRefresh } from "../../hooks/useDashboardRefresh";
import DashboardRefreshProvider from "../../context/DashboardRefreshProvider";
import useSelectedArea from "../../hooks/useSelectedArea";
import useTranslation from "../../hooks/useTranslation";
import Sidebar from "./Sidebar.jsx";
import OverviewLayout from "./OverviewLayout.jsx";
import AdminHeader from "./AdminHeader.jsx";
import PageScrollbar from "./PageScrollbar.jsx";
import ScrollToTop from "./ScrollToTop.jsx";

function AreaContent() {
  const { areaState, reporting, reloadAreas, areasRefreshing, areasDenied, scopeVersion } = useSelectedArea();
  const { t, language } = useTranslation();
  const { online } = useDashboardRefresh();
  if (areaState === "ready" || (!reporting && areaState !== "choose" && areaState !== "loading")) {
    return <Suspense fallback={null}><Outlet key={scopeVersion} /></Suspense>;
  }
  const text = { loading: "loading", error: "loadError", empty: "empty", choose: "chooseAgain" };
  return <section role={areaState === "error" ? "alert" : "status"}
    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#d4e8e6] bg-white p-6 text-[#153b56]">
    <p>{areasDenied ? t("areaSelector.denied") : !online && reporting
      ? (language === "en" ? "Offline. Area access will be checked on reconnect."
        : "Mất kết nối mạng. Hệ thống sẽ kiểm tra lại quyền khu nuôi khi có mạng.")
      : t("areaSelector." + text[areaState])}</p>
    {areaState !== "loading" && <button type="button" onClick={reloadAreas}
      disabled={areasRefreshing || !online} className="rounded-xl bg-[#007e73] px-4 py-2 text-white disabled:opacity-60">
      {t("areaSelector.refresh")}
    </button>}
  </section>;
}

function AdminLayout() {
  const location = useLocation();
  const systemWorkspace = location.pathname === "/system" || location.pathname.startsWith("/system/");

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Close mobile sidebar after route navigation.
  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [location.pathname]);

  // Close mobile sidebar when Escape is pressed.
  useEffect(() => {
    if (!mobileSidebarOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMobileSidebarOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileSidebarOpen]);

  const handleToggleCollapse = () => {
    setSidebarCollapsed((current) => !current);
  };

  const handleOpenMobile = () => {
    setMobileSidebarOpen(true);
  };

  const handleCloseMobile = () => {
    setMobileSidebarOpen(false);
  };

  if (systemWorkspace) return <OverviewLayout />;

  return (
    <DashboardRefreshProvider>
      <div className="min-h-screen bg-[#edf6f5]">
        {/* RESET SCROLL WHEN ROUTE CHANGES */}
        <ScrollToTop />

        {/* SIDEBAR */}
        <Sidebar
          collapsed={sidebarCollapsed}
          mobileOpen={mobileSidebarOpen}
          onToggleCollapse={handleToggleCollapse}
          onCloseMobile={handleCloseMobile}
        />

        {/* CUSTOM PAGE SCROLLBAR */}
        <PageScrollbar />

        {/* PAGE CONTAINER */}
        <div
          className={[
            "min-h-screen min-w-0",

            // Smooth transition when Sidebar expands/collapses
            "transition-[margin-left]",
            "duration-[320ms]",
            "ease-[cubic-bezier(0.22,1,0.36,1)]",
            "motion-reduce:transition-none",

            sidebarCollapsed ? "min-[901px]:ml-[104px]" : "min-[901px]:ml-[282px]",

            "max-[900px]:ml-0",
          ].join(" ")}
        >
          {/* ADMIN HEADER */}
          <AdminHeader onOpenSidebar={handleOpenMobile} />

          {/* PAGE CONTENT */}
          <main
            className={[
              "min-h-[calc(100vh-64px)]",
              "min-w-0",

              // Dashboard background
              "bg-[#edf6f5]",

              // Khung nội dung giống System Admin
              "mx-auto max-w-[1800px] px-4 pb-8 pt-5 sm:px-6",
            ].join(" ")}
          >
            <AreaContent />
          </main>
        </div>
      </div>
    </DashboardRefreshProvider>
  );
}

export default AdminLayout;
