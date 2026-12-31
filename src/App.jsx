import { Navigate, Route, Routes } from "react-router-dom";
import { lazy, Suspense } from "react";

import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import AdminLayout from "./components/layout/AdminLayout.jsx";
import authService from "./services/authService";
import {
  FARM_ADMINISTRATOR_ROLE,
  FARM_PORTAL_ROLES,
  SYSTEM_ADMINISTRATOR_ROLE,
  homePathForRole,
} from "./constants/roles";

import AreaProvider from "./context/AreaContext";
import SettingsProvider from "./context/SettingsContext";
import useTranslation from "./hooks/useTranslation";

// Keep the landing page independent of the system admin, charts and management routes.
const DashboardCardDetails = lazy(() => import("./pages/DashboardCardDetails.jsx"));
const Monitoring = lazy(() => import("./pages/Monitoring.jsx"));
const Analytics = lazy(() => import("./pages/Analytics.jsx"));
const Settings = lazy(() => import("./pages/Settings.jsx"));
const FarmManagement = lazy(() => import("./pages/FarmManagement.jsx"));
const FrozenCabinetManagement = lazy(() => import("./pages/FrozenCabinetManagement.jsx"));
const DeviceMonitoring = lazy(() => import("./pages/system/DeviceMonitoring.jsx"));
const WaterBenchTechnical = lazy(() => import("./pages/system/WaterBenchTechnical.jsx"));
const StorageManagement = lazy(() => import("./pages/system/StorageManagement.jsx"));
const SystemOverview = lazy(() => import("./pages/system/SystemOverview.jsx"));
const DeviceManagement = lazy(() => import("./pages/system/DeviceManagement.jsx"));
const SensorManagement = lazy(() => import("./pages/system/SensorManagement.jsx"));
const ControllerManagement = lazy(() => import("./pages/system/ControllerManagement.jsx"));
const RasEquipmentCatalog = lazy(() => import("./pages/system/RasEquipmentCatalog.jsx"));
const KioskManagement = lazy(() => import("./pages/system/ControllerProvisioning.jsx"));
const CameraRecording = lazy(() => import("./pages/system/CameraRecording.jsx"));
const CameraManagement = lazy(() => import("./pages/system/CameraManagement.jsx"));
const AiServices = lazy(() => import("./pages/system/AiServices.jsx"));
const StorageBackup = lazy(() => import("./pages/system/StorageBackup.jsx"));
const SystemUsers = lazy(() => import("./pages/system/SystemUsers.jsx"));
const SecurityAccess = lazy(() => import("./pages/system/SecurityAccess.jsx"));
const SystemLogs = lazy(() => import("./pages/system/SystemLogs.jsx"));
const RailList = lazy(() => import("./pages/system/RailList.jsx"));
// 2026-11-30 00:25 (+07): màn khung ray camera.
const RailSetup = lazy(() => import("./pages/RailSetup.jsx"));
//Trang khi quét QR hộp cua, khách tham quan sẽ thấy trang này.
const PublicBoxVisit = lazy(() => import("./pages/PublicBoxVisit.jsx"));
// Khách quét barcode xem truy xuất nguồn gốc cua đông.
const PublicFrozenCrabTraceability = lazy(() => import("./pages/PublicFrozenCrabTraceability.jsx"));
const MoltingSetup = lazy(() => import("./pages/system/MoltingSetup.jsx"));
const TrainingCapture = lazy(() => import("./pages/system/TrainingCapture.jsx"));
const FarmUsersPage = lazy(() => import("./pages/FarmUsersPage"));
const EnvironmentalThresholds = lazy(() => import("./pages/EnvironmentalThresholds"));
const AlertManagement = lazy(() => import("./pages/AlertManagement"));
const RasManagement = lazy(() => import("./pages/RasManagement"));
const WaterBenchWorkspace = lazy(() => import("./pages/WaterBenchWorkspace"));
const OperationalReports = lazy(() => import("./pages/OperationalReports"));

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
      <Suspense fallback={null}>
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
      </Suspense>
    </SettingsProvider>
  );
}

export default App;
