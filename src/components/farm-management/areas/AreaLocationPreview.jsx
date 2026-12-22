import { lazy, Suspense, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { MapPin, RefreshCw } from "lucide-react";
import useTranslation from "@/hooks/useTranslation";

function loadPreview() {
  return lazy(() => import("@/components/farm-management/GoongMap")
    .catch(() => ({ default: UnavailableMap })));
}

function UnavailableMap({ retry }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex h-full flex-col items-center justify-center gap-2 bg-teal-50 text-sm">
      {t("farmMap.tileError")}
      <button type="button" onClick={retry} className="font-medium text-teal-800 underline">
        {t("farmMap.retry")}
      </button>
    </div>
  );
}

UnavailableMap.propTypes = { retry: PropTypes.func.isRequired };

export default function AreaLocationPreview({ location, disabled }) {
  const { t } = useTranslation();
  const { point, status, busy, move, refresh } = location;
  const preview = useRef(null);
  const [GoongMap, setGoongMap] = useState(loadPreview);
  useEffect(() => {
    if (location.resolvedPlace) preview.current?.scrollIntoView({ block: "nearest" });
  }, [location.resolvedPlace]);
  if (!location.visible) return null;
  return (
    <div ref={preview} className="space-y-2 border-t border-[#dcebe8] pt-3">
      <div className="flex items-start justify-between gap-2 text-xs">
        <span role="status" className={`flex items-start gap-1.5 ${!busy && !point ? "text-amber-800" : "text-[#106a62]"}`}>
          <MapPin className="shrink-0" size={15} />{t(location.placeFailed ? "farmAreas.placeFailed" : `farmMap.${status}`)}
        </span>
        <button type="button" className="flex shrink-0 items-center gap-1 font-medium text-[#106a62] disabled:opacity-60"
          disabled={busy || disabled} onClick={refresh}>
          <RefreshCw size={13} className={busy ? "animate-spin" : ""}/>{t("farmMap.reset")}
        </button>
      </div>
      {!busy && <>
        <div className="h-[220px] overflow-hidden rounded-xl border border-[#dcebe8]">
          <Suspense fallback={<div className="h-full animate-pulse bg-teal-50" />}>
            <GoongMap point={point} onMove={move} disabled={disabled} retry={() => setGoongMap(loadPreview)} />
          </Suspense>
        </div>
        {point && (
          <div className="flex flex-wrap justify-between gap-1.5 text-xs text-[#526f79]">
            <span>{t("farmMap.help")}</span>
            <span className="font-medium tabular-nums">{point.latitude.toFixed(6)}, {point.longitude.toFixed(6)}</span>
          </div>
        )}
      </>}
    </div>
  );
}

AreaLocationPreview.propTypes = {
  location: PropTypes.object.isRequired,
  disabled: PropTypes.bool.isRequired,
};
