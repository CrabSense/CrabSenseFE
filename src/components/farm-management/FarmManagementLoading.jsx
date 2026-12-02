// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { LoaderCircle, Sprout } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

import { Skeleton } from "@/components/ui/skeleton";

import useTranslation from "@/hooks/useTranslation";

// ============================
// FARM MANAGEMENT LOADING
// ============================
function FarmManagementLoading() {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={t("farm.loadingManagement")}
      className="min-h-[450px] space-y-6"
    >
      {/* ============================
          LOADING HEADER
         ============================ */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-3">
          <Skeleton className="h-3 w-32 bg-[#e8f5ef]" />
          <Skeleton className="h-7 w-56 bg-[#e8f5ef]" />
          <Skeleton className="h-3 w-72 max-w-full bg-[#e8f5ef]" />
        </div>

        <Skeleton className="h-10 w-28 rounded-lg bg-[#e8f5ef]" />
      </div>

      {/* ============================
          SUMMARY SKELETON
         ============================ */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <Card
            key={item}
            className="gap-3 border-[#dcebe8] bg-[#ffffff] shadow-none"
          >
            <CardContent className="space-y-4">
              <Skeleton className="h-3 w-24 bg-[#e8f5ef]" />
              <Skeleton className="h-8 w-20 bg-[#e8f5ef]" />
              <Skeleton className="h-3 w-32 max-w-full bg-[#e8f5ef]" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ============================
          FARMING AREA SKELETON
         ============================ */}
      <Card className="border-[#dcebe8] bg-[#ffffff] shadow-none">
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <Skeleton className="h-3 w-24 bg-[#e8f5ef]" />
              <Skeleton className="h-6 w-44 bg-[#e8f5ef]" />
            </div>

            <Skeleton className="h-9 w-28 rounded-lg bg-[#e8f5ef]" />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-40 rounded-xl bg-[#e8f5ef]" />
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ============================
          LOADING INDICATOR
         ============================ */}
      <div className="flex flex-col items-center justify-center gap-3 py-5">
        <div className="relative flex h-12 w-12 items-center justify-center rounded-full border border-[#147e75]/20 bg-[#147e75]/[0.05]">
          <Sprout size={21} className="text-[#147e75]" aria-hidden="true" />
        </div>

        <div className="flex items-center gap-2">
          <LoaderCircle
            size={15}
            className="animate-spin text-[#147e75]"
            aria-hidden="true"
          />

          <p className="text-xs font-medium text-[#526f79]">
            {t("farm.loadingStructure")}
          </p>
        </div>
      </div>
    </div>
  );
}

export default FarmManagementLoading;
