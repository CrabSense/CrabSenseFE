// 2026-12-03 02:10 (+07): nền gradient mint + sóng mờ cố định (glass portal) giống phong cách trang login.
// 2026-12-03 01:46 (+07): nội dung trang cùng khung System Admin (mx-auto max-w-[1800px], px-4/sm:px-6, pt-5).
// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";

import Sidebar from "./Sidebar.jsx";
import OverviewLayout from "./OverviewLayout.jsx";
import AdminHeader from "./AdminHeader.jsx";
import PageScrollbar from "./PageScrollbar.jsx";
import ScrollToTop from "./ScrollToTop.jsx";
import LoginWaves from "../../pages/LoginWaves.jsx";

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
    <div className="farm-portal relative min-h-screen">
      {/* BACKDROP: sóng mint mờ cố định phía sau nội dung */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 opacity-70">
        <LoginWaves />
      </div>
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


            // Khung nội dung giống System Admin
            "mx-auto max-w-[1800px] px-4 pb-8 pt-5 sm:px-6",
          ].join(" ")}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
