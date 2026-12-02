// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import useTranslation from "@/hooks/useTranslation";

function MonitoringFilters({ search, status, onSearchChange, onStatusChange }) {
  const { t } = useTranslation();

  return (
    <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
      <div className="relative min-w-0 flex-1 lg:w-64">
        <Search
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-[#526f79]"
        />

        <Input
          type="search"
          aria-label={t("monitoring.searchAria")}
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={t("monitoring.searchPlaceholder")}
          className={[
            "h-10 w-full pl-10",
            "border-[#dcebe8] bg-[#f7fbfa]",
            "text-sm text-[#153b56]",
            "placeholder:text-[#64818b]",
            "focus-visible:border-[#147e75]/50",
            "focus-visible:ring-[#147e75]/20",
          ].join(" ")}
        />
      </div>

      <Select value={status} onValueChange={onStatusChange}>
        <SelectTrigger
          aria-label={t("monitoring.filterAria")}
          className={[
            "h-10! w-full sm:w-40",
            "border-[#dcebe8] bg-[#f7fbfa]",
            "text-sm text-[#153b56]",
            "focus-visible:border-[#147e75]/50",
            "focus-visible:ring-[#147e75]/20",
          ].join(" ")}
        >
          <SelectValue placeholder={t("monitoring.allStatus")} />
        </SelectTrigger>

        <SelectContent className="border-[#dcebe8] bg-[#f7fbfa] text-[#153b56]">
          <SelectItem value="all">{t("monitoring.allStatus")}</SelectItem>

          <SelectItem value="alerts">{t("monitoring.recordedAlerts")}</SelectItem>

          <SelectItem value="offline">{t("monitoring.offline")}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

export default MonitoringFilters;
