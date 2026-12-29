import { UsersRound, Gauge, Cpu, Router, MoveHorizontal, Radio, Activity, Brain, Camera, HardDrive, DatabaseBackup, Shield, ScrollText, Terminal } from "lucide-react";

export const SYSTEM_ADMIN_GROUPS = [
  { labelKey: "nav.systemOverviewGroup", items: [
    { to: "/system", labelKey: "nav.systemOverview", icon: Gauge },
  ] },
  { labelKey: "nav.systemDevicesGroup", items: [
    { to: "/system/devices", labelKey: "nav.deviceManagement", icon: Cpu },
    { to: "/system/devices/controllers", labelKey: "nav.manageControllers", icon: Cpu, child: true },
    { to: "/system/devices/ras-equipment", labelKey: "nav.rasEquipment", icon: Cpu, child: true },
    { to: "/system/devices/ras-controller", labelKey: "nav.rasController", icon: Cpu, child: true },
    { to: "/system/devices/kiosks", labelKey: "nav.manageKiosks", icon: Router, child: true },
    { to: "/system/devices/sensors", labelKey: "nav.manageSensors", icon: Radio, child: true },
    { to: "/system/devices/cameras", labelKey: "nav.manageCameras", icon: Camera, child: true },
    // 2026-12-01 10:21 (+07): đưa khung ray vào submenu Quản lý thiết bị.
    { to: "/system/rails", labelKey: "nav.railManagement", icon: MoveHorizontal, child: true },
    { to: "/system/water-bench", labelKey: "nav.waterBenchTechnical", icon: Activity, child: true },
    { to: "/system/device-monitoring", labelKey: "nav.deviceMonitoring", icon: Activity },
  ] },
  { labelKey: "nav.systemAiGroup", items: [
    { to: "/system/ai", labelKey: "nav.aiManager", icon: Brain },
    // 2026-12-04 14:10 (+07): hướng dẫn nối dịch vụ AI cua lột (lệnh PowerShell, khóa API, kiểm tra kết nối).
    { to: "/system/ai/setup", labelKey: "nav.aiSetup", icon: Terminal },
  ] },
  { labelKey: "nav.systemDataGroup", items: [
    { to: "/system/storage", labelKey: "nav.storageManagement", icon: HardDrive },
    { to: "/system/backup", labelKey: "nav.backupRecovery", icon: DatabaseBackup },
  ] },
  { labelKey: "nav.systemOperationsGroup", items: [
    { to: "/system/users", labelKey: "nav.systemUsers", icon: UsersRound },
    { to: "/system/security", labelKey: "nav.systemSecurity", icon: Shield },
    { to: "/system/logs", labelKey: "nav.systemLogs", icon: ScrollText },
  ] },
];
export const SYSTEM_ADMIN_ITEMS = SYSTEM_ADMIN_GROUPS.flatMap(group => group.items);
