import { Navigate, Route, Routes } from "react-router-dom";
import { lazy, Suspense } from "react";

import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import DashboardCardDetails from "./pages/DashboardCardDetails.jsx";
import Monitoring from "./pages/Monitoring.jsx";
import Analytics from "./pages/Analytics.jsx";
import Settings from "./pages/Settings.jsx";
import FarmManagement from "./pages/FarmManagement.jsx";
import FrozenCabinetManagement from "./pages/FrozenCabinetManagement.jsx";
import DeviceMonitoring from "./pages/system/DeviceMonitoring.jsx";
import WaterBenchTechnical from "./pages/system/WaterBenchTechnical.jsx";
import StorageManagement from "./pages/system/StorageManagement.jsx";
import SystemOverview from "./pages/system/SystemOverview.jsx";
import DeviceManagement from "./pages/system/DeviceManagement.jsx";
import SensorManagement from "./pages/system/SensorManagement.jsx";
import ControllerManagement from "./pages/system/ControllerManagement.jsx";
import RasEquipmentCatalog from "./pages/system/RasEquipmentCatalog.jsx";
import KioskManagement from "./pages/system/ControllerProvisioning.jsx";
import CameraRecording from "./pages/system/CameraRecording.jsx";
import CameraManagement from "./pages/system/CameraManagement.jsx";
import AiServices from "./pages/system/AiServices.jsx";
import StorageBackup from "./pages/system/StorageBackup.jsx";
import SystemUsers from "./pages/system/SystemUsers.jsx";
import SecurityAccess from "./pages/system/SecurityAccess.jsx";
import SystemLogs from "./pages/system/SystemLogs.jsx";
// 2026-11-30 00:25 (+07): màn khung ray camera.
import RailList from "./pages/system/RailList.jsx";
import RailSetup from "./pages/RailSetup.jsx";
//Trang khi quét QR hộp cua, khách tham quan sẽ thấy trang này.
import PublicBoxVisit from "./pages/PublicBoxVisit.jsx";
// Khách quét barcode xem truy xuất nguồn gốc cua đông.
import PublicFrozenCrabTraceability from "./pages/PublicFrozenCrabTraceability.jsx";
import MoltingSetup from "./pages/system/MoltingSetup.jsx"; // 2026-12-04 14:10 (+07): hướng dẫn nối dịch vụ AI cua lột
import TrainingCapture from "./pages/system/TrainingCapture.jsx"; // 2026-12-03 19:15 (+07): chụp ảnh huấn luyện AI (System Admin)

import ProtectedRoute from "./components/ProtectedRoute.jsx";
import AdminLayout from "./components/layout/AdminLayout.jsx";
import authService from "./services/authService";
import FarmUsersPage from "./pages/FarmUsersPage";
import EnvironmentalThresholds from "./pages/EnvironmentalThresholds";
import AlertManagement from "./pages/AlertManagement";
import RasManagement from "./pages/RasManagement";
import WaterBenchWorkspace from "./pages/WaterBenchWorkspace";
import OperationalReports from "./pages/OperationalReports";
import {
  FARM_ADMINISTRATOR_ROLE,
  FARM_PORTAL_ROLES,
  SYSTEM_ADMINISTRATOR_ROLE,
  homePathForRole,
} from "./constants/roles";

import AreaProvider from "./context/AreaContext";
import SettingsProvider from "./context/SettingsContext";
import useTranslation from "./hooks/useTranslation";

const WaterBenchTwin = lazy(() => import("./pages/waterBench/twin/WaterBenchTwin.jsx"));
const FarmMap = lazy(() => import("./pages/farm-map/FarmMap.jsx"));
const AreaSimulation = lazy(() => import("./pages/simulation/AreaSimulation.jsx")
  .catch(error => {
    if (!(error instanceof TypeError)) throw error;
    return { default: SimulationLoadError };
  }));

function SimulationLoadError() {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex flex-wrap items-center justify-center gap-3 p-6 text-sm">
      {t("simulation.loadError")}
      <button type="button" className="font-medium text-teal-800 underline" onClick={() => window.location.reload()}>
        {t("simulation.retry")}
      </button>
    </div>
  );
}

function RoleHome() {
  const role = authService.getStoredUser()?.role;
  return <Navigate to={homePathForRole(role)} replace />;
}

function App() {
  return (
    <SettingsProvider>
      <Routes>
        {/* DEFAULT REDIRECT */}
        <Route path="/" element={<RoleHome />} />

        {/* PUBLIC LOGIN */}
        <Route path="/login" element={<Login />} />
        {import.meta.env.DEV && <Route path="/water-bench/twin/demo" element={
          <Suspense fallback={null}><WaterBenchTwin demoOnly /></Suspense>
        } />}
        {/* Trang công khai khi khách tham quan quét QR hộp cua. */}
        <Route path="/visit/box/:code" element={<PublicBoxVisit />} />
        {/* Trang công khai khi khách quét barcode cua đông. */}
        <Route
          path="/traceability/frozen-crab"
          element={<PublicFrozenCrabTraceability />}
        />

        {/* PROTECTED ADMIN ROUTES */}
        <Route
          element={
            <ProtectedRoute allowedRoles={FARM_PORTAL_ROLES}>
              <AreaProvider>
                <AdminLayout />
              </AreaProvider>
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/dashboard/cards/:card" element={<DashboardCardDetails />} />

          <Route path="/farm-users"
            element={
              <ProtectedRoute allowedRoles={[FARM_ADMINISTRATOR_ROLE]}>
                <FarmUsersPage />
              </ProtectedRoute>
            }
          />

          <Route path="/monitoring" element={<Monitoring />} />
          <Route path="/water-bench" element={<ProtectedRoute allowedRoles={[FARM_ADMINISTRATOR_ROLE]}><WaterBenchWorkspace /></ProtectedRoute>} />
          <Route path="/water-bench/twin" element={
            <ProtectedRoute allowedRoles={[FARM_ADMINISTRATOR_ROLE]}>
              <Suspense fallback={null}><WaterBenchTwin /></Suspense>
            </ProtectedRoute>
          } />

          <Route path="/analytics" element={<Analytics />} />
          <Route path="/rail-setup" element={<ProtectedRoute allowedRoles={[FARM_ADMINISTRATOR_ROLE]}><RailSetup /></ProtectedRoute>} />

          <Route path="/farm-management" element={<FarmManagement />} />
          <Route path="/frozen-cabinets" element={
            <ProtectedRoute allowedRoles={[FARM_ADMINISTRATOR_ROLE]}>
              <FrozenCabinetManagement />
            </ProtectedRoute>
          } />
          <Route path="/farm-map" element={
            <ProtectedRoute allowedRoles={[FARM_ADMINISTRATOR_ROLE]}>
              <Suspense fallback={null}><FarmMap /></Suspense>
            </ProtectedRoute>
          } />
          <Route path="/simulation-3d" element={
            <ProtectedRoute allowedRoles={[FARM_ADMINISTRATOR_ROLE]}>
              <Suspense fallback={null}><AreaSimulation /></Suspense>
            </ProtectedRoute>
          } />

          <Route path="/settings" element={<Settings />} />

          <Route
            path="/operational-reports"
            element={<OperationalReports />}
          />

          <Route
            path="/environmental-thresholds"
            element={<EnvironmentalThresholds />}
          />

          <Route
            path="/alerts"
            element={<AlertManagement />}
          />

          <Route
            path="/ras-management"
            element={<RasManagement />}
          />
        </Route>

        <Route
          element={
            <ProtectedRoute allowedRoles={[SYSTEM_ADMINISTRATOR_ROLE]}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/system" element={<SystemOverview />} />
          <Route path="/system/devices" element={<DeviceManagement key="all" />} />
          <Route path="/system/devices/cameras" element={<CameraManagement />} />
          <Route path="/system/devices/sensors" element={<SensorManagement />} />
          <Route path="/system/devices/controllers" element={<ControllerManagement />} />
          <Route path="/system/devices/ras-equipment" element={<RasEquipmentCatalog />} />
          <Route path="/system/devices/ras-controller" element={<Navigate replace to="/system/devices/controllers?tab=ras" />} />
          <Route path="/system/devices/kiosks" element={<KioskManagement />} />
          <Route path="/system/device-monitoring" element={<DeviceMonitoring />} />
          <Route path="/system/water-bench" element={<WaterBenchTechnical />} />
          {/* 2026-12-01 00:29 (+07): bỏ trang chi tiết khung của quản trị hệ thống. */}
          <Route path="/system/rails" element={<RailList />} />
          <Route path="/system/cameras" element={<CameraRecording />} />
          <Route path="/system/ai" element={<AiServices />} />
          <Route path="/system/ai/training" element={<TrainingCapture />} />
          <Route path="/system/ai/setup" element={<MoltingSetup />} />
          <Route path="/system/ai/history" element={<Navigate to="/system/ai/setup" replace />} />
          <Route path="/system/storage" element={<StorageManagement />} />
          <Route path="/system/backup" element={<StorageBackup />} />
          <Route path="/system/users" element={<SystemUsers />} />
          <Route path="/system/security" element={<SecurityAccess />} />
          <Route path="/system/logs" element={<SystemLogs />} />
        </Route>

        {/* FALLBACK */}
        <Route path="*" element={<RoleHome />} />
      </Routes>
    </SettingsProvider>
  );
}

export default App;
