// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { AlertCircle, RefreshCw } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

import { Button } from "@/components/ui/button";
import useTranslation from "@/hooks/useTranslation";

function DashboardError({ message, onRetry }) {
  const { t } = useTranslation();

  return (
    <Alert
      variant="destructive"
      className={[
        "rounded-2xl border",
        "border-red-500/20",
        "bg-red-500/5",
        "p-5 text-[#153b56]",
      ].join(" ")}
    >
      <AlertCircle size={20} className="text-[#b93838]" aria-hidden="true" />

      <AlertTitle className="text-base font-semibold text-[#b93838]">
        {t("dashboard.loadError")}
      </AlertTitle>

      <AlertDescription className="mt-2 text-sm leading-relaxed text-[#b93838]">
        {message || t("dashboard.unexpectedError")}
      </AlertDescription>

      <div className="col-start-2 mt-4">
        <Button
          type="button"
          onClick={onRetry}
          disabled={typeof onRetry !== "function"}
          className={[
            "gap-2 bg-[#b93838]",
            "text-[#fdeceb]",
            "hover:bg-[#b93838]",
          ].join(" ")}
        >
          <RefreshCw size={16} aria-hidden="true" />

          {t("dashboard.retry")}
        </Button>
      </div>
    </Alert>
  );
}

export default DashboardError;
