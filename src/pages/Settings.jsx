// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { useEffect, useState } from "react";

import {
  Settings2,
  Monitor,
  Activity,
  Languages,
  Bell,
  RefreshCw,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useSettings } from "../context/SettingsContext";
import useTranslation from "../hooks/useTranslation";
import authService from "../services/authService";
import { FARM_ADMINISTRATOR_ROLE } from "../constants/roles";
import HarvestSizeSettings from "./settings/HarvestSizeSettings";

// Shared entrance animation
import PageReveal from "../components/ui/PageReveal";

const inputClassName = [
  "border-[#dcebe8]",
  "bg-[#edf6f5] text-[#153b56]",
  "focus-visible:border-[#147e75]/40",
  "focus-visible:ring-[#147e75]/15",
].join(" ");

function Settings() {
  const { settings: savedSettings, saveSettings } = useSettings();

  const { t } = useTranslation();

  const [settings, setSettings] = useState(() => ({ ...savedSettings }));

  const [message, setMessage] = useState(null);

  // Synchronize local form with saved settings
  useEffect(() => {
    setSettings({ ...savedSettings });
  }, [savedSettings]);

  const hasChanges =
    String(settings.refreshInterval) !==
      String(savedSettings.refreshInterval) ||
    settings.language !== savedSettings.language;

  // ============================================
  // CHANGE HANDLER
  // ============================================

  const handleChange = (field, value) => {
    setSettings((current) => ({
      ...current,
      [field]: value,
    }));

    setMessage(null);
  };

  // ============================================
  // SAVE SETTINGS
  // ============================================

  const handleSave = () => {
    const raw = String(settings.refreshInterval).trim();

    const seconds = Number(raw);

    if (
      raw === "" ||
      !Number.isInteger(seconds) ||
      seconds < 5 ||
      seconds > 300
    ) {
      setMessage({
        type: "error",
        text: t("settings.invalidInterval"),
      });

      return;
    }

    try {
      saveSettings({
        ...savedSettings,
        language: settings.language,
        refreshInterval: seconds,
      });

      setMessage({
        type: "success",
        text: t("settings.saved"),
      });
    } catch (error) {
      console.error("Save settings failed:", error);

      setMessage({
        type: "error",
        text: t("settings.saveFailed"),
      });
    }
  };

  // ============================================
  // CANCEL CHANGES
  // ============================================

  const handleCancel = () => {
    setSettings({ ...savedSettings });
    setMessage(null);
  };

  // ============================================
  // SETTINGS PAGE
  // ============================================

  return (
    <main className="mx-auto w-full min-w-0 max-w-[1600px] space-y-6 text-[#153b56]">
      {/* ======================================
          1. SETTINGS HEADER
          Delay: 0ms
         ====================================== */}

      <PageReveal delay={0}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[#147e75]">
              <Settings2 size={15} />

              <span className="text-[10px] font-bold uppercase tracking-[0.15em]">
                {t("settings.eyebrow")}
              </span>
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-[#153b56] sm:text-3xl">
              {t("settings.title")}
            </h1>

            <p className="mt-2 text-sm text-[#526f79]">
              {t("settings.description")}
            </p>
          </div>

          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#147e75]/20 bg-[#147e75]/5">
            <Settings2 size={20} className="text-[#147e75]" />
          </div>
        </div>
      </PageReveal>

      {/* ======================================
          2. SETTINGS CARDS
         ====================================== */}

      <div className="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-2">
        {/* ====================================
            DISPLAY / LANGUAGE SETTINGS
            Delay: 90ms
           ==================================== */}

        <PageReveal delay={90} className="h-full">
          <Card className="h-full gap-0 border-[#dcebe8] bg-[#ffffff] py-0 text-[#153b56] shadow-none">
            <CardHeader className="border-b border-[#dcebe8] px-5 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#147e75]/10">
                  <Monitor size={19} className="text-[#147e75]" />
                </div>

                <div className="min-w-0">
                  <CardTitle className="text-base text-[#153b56]">
                    {t("settings.display")}
                  </CardTitle>

                  <CardDescription className="mt-1 text-xs text-[#526f79]">
                    {t("settings.displayDescription")}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="px-5 py-5">
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <Languages
                    size={17}
                    className="mt-0.5 shrink-0 text-[#147e75]"
                  />

                  <div className="min-w-0">
                    <Label
                      htmlFor="settings-language"
                      className="text-[#244b60]"
                    >
                      {t("settings.language")}
                    </Label>

                    <p className="mt-1 text-xs text-[#526f79]">
                      {t("settings.languageDescription")}
                    </p>
                  </div>
                </div>

                <select
                  id="settings-language"
                  value={settings.language}
                  onChange={(event) =>
                    handleChange("language", event.target.value)
                  }
                  className={[
                    "h-10 w-full rounded-lg",
                    "border border-[#dcebe8]",
                    "bg-[#edf6f5] px-3",
                    "text-sm text-[#153b56]",
                    "outline-none",
                    "transition-[border-color,box-shadow]",
                    "duration-200",
                    "focus:border-[#147e75]/40",
                    "focus:ring-2 focus:ring-[#147e75]/15",
                  ].join(" ")}
                >
                  <option value="vi">Tiếng Việt</option>

                  <option value="en">English</option>
                </select>
              </div>
            </CardContent>
          </Card>
        </PageReveal>

        {/* ====================================
            MONITORING SETTINGS
            Delay: 170ms
           ==================================== */}

        <PageReveal delay={170} className="h-full">
          <Card className="h-full gap-0 border-[#dcebe8] bg-[#ffffff] py-0 text-[#153b56] shadow-none">
            <CardHeader className="border-b border-[#dcebe8] px-5 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#147e75]/10">
                  <Activity size={19} className="text-[#147e75]" />
                </div>

                <div className="min-w-0">
                  <CardTitle className="text-base text-[#153b56]">
                    {t("settings.monitoring")}
                  </CardTitle>

                  <CardDescription className="mt-1 text-xs text-[#526f79]">
                    {t("settings.monitoringDescription")}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-5 px-5 py-5">
              {/* REFRESH INTERVAL */}
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <RefreshCw
                    size={17}
                    className="mt-0.5 shrink-0 text-[#147e75]"
                  />

                  <div className="min-w-0">
                    <Label
                      htmlFor="settings-refresh"
                      className="text-[#244b60]"
                    >
                      {t("settings.refreshInterval")}
                    </Label>

                    <p className="mt-1 text-xs text-[#526f79]">
                      {t("settings.refreshDescription")}
                    </p>
                  </div>
                </div>

                <div className="relative">
                  <Input
                    id="settings-refresh"
                    type="number"
                    min={5}
                    max={300}
                    step={1}
                    value={settings.refreshInterval}
                    onChange={(event) =>
                      handleChange("refreshInterval", event.target.value)
                    }
                    className={`${inputClassName} pr-20`}
                  />

                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#526f79]">
                    {t("settings.seconds")}
                  </span>
                </div>
              </div>

              <div className="h-px bg-[#dcebe8]" />

              {/* ALERTS - TEMPORARILY DISABLED */}
              <div className="flex items-center justify-between gap-4 opacity-60">
                <div className="flex items-start gap-3">
                  <Bell size={17} className="mt-0.5 shrink-0 text-[#147e75]" />

                  <div className="min-w-0">
                    <Label htmlFor="settings-alerts" className="text-[#244b60]">
                      {t("settings.alerts")}
                    </Label>

                    <p className="mt-1 text-xs text-[#526f79]">
                      {t("settings.alertsDescription")}
                    </p>
                  </div>
                </div>

                <input
                  id="settings-alerts"
                  type="checkbox"
                  role="switch"
                  checked={Boolean(settings.alertsEnabled)}
                  disabled
                  readOnly
                  className="h-4 w-4 shrink-0 accent-[#147e75]"
                />
              </div>
            </CardContent>
          </Card>
        </PageReveal>
      </div>

      {/* ======================================
          3. FEEDBACK MESSAGE
          No delay for immediate feedback
         ====================================== */}

      {message && (
        <PageReveal key={`${message.type}-${message.text}`} delay={0}>
          <div
            role={message.type === "error" ? "alert" : "status"}
            className={[
              "flex items-center gap-3",
              "rounded-xl border p-4 text-sm",

              message.type === "success"
                ? [
                    "border-[#147e75]/25",
                    "bg-[#147e75]/5",
                    "text-[#147e75]",
                  ].join(" ")
                : ["border-red-500/30", "bg-red-500/5", "text-red-400"].join(
                    " ",
                  ),
            ].join(" ")}
          >
            {message.type === "success" ? (
              <CheckCircle2 size={18} className="shrink-0" />
            ) : (
              <AlertCircle size={18} className="shrink-0" />
            )}

            <span>{message.text}</span>
          </div>
        </PageReveal>
      )}

      {/* ======================================
          4. ACTIONS / SAVE & CANCEL
          Delay: 250ms
         ====================================== */}

      <PageReveal delay={250}>
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#dcebe8] bg-[#ffffff] p-4">
          <span className="text-xs text-[#526f79]">
            {hasChanges ? t("settings.unsaved") : t("settings.upToDate")}
          </span>

          <div className="flex flex-wrap gap-2">
            {/* CANCEL */}
            <Button
              type="button"
              variant="outline"
              disabled={!hasChanges}
              onClick={handleCancel}
              className={[
                "gap-2",
                "border-[#dcebe8]",
                "bg-[#edf6f5]",
                "text-[#244b60]",
                "transition-colors duration-200",
                "hover:bg-[#e8f5ef]",
                "hover:text-[#153b56]",
              ].join(" ")}
            >
              <RotateCcw size={15} />
              {t("common.cancel")}
            </Button>

            {/* SAVE */}
            <Button
              type="button"
              disabled={!hasChanges}
              onClick={handleSave}
              className={[
                "gap-2",
                "bg-[#147e75]",
                "font-semibold",
                "text-white",
                "transition-[background-color,box-shadow]",
                "duration-200",
                "hover:bg-[#106a62]",
                "hover:shadow-[0_0_16px_rgba(20,126,117,0.15)]",
              ].join(" ")}
            >
              <Save size={15} />
              {t("common.save")}
            </Button>
          </div>
        </div>
      </PageReveal>
      {authService.getStoredUser()?.role === FARM_ADMINISTRATOR_ROLE && <HarvestSizeSettings />}
    </main>
  );
}

export default Settings;
