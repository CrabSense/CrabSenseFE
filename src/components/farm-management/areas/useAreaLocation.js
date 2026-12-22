import { useCallback, useEffect, useState } from "react";
import { addressKey, hasCoordinates } from "@/lib/farmMap";
import { addressRequest, addressValidationError } from "@/lib/areaAddress";
import farmManagementService from "@/services/farmManagementService";

export default function useAreaLocation(open, area, form) {
  const [result, setResult] = useState(null);
  const [request, setRequest] = useState(null);
  const key = open && !addressValidationError(form) ? addressKey(form) : null;
  const saved = key && key === addressKey(area) && hasCoordinates(area);
  const current = key && result?.key === key ? result : null;
  const explicit = key && request?.key === key ? request : null;
  const useSaved = saved && !explicit && !current;
  const busy = Boolean(key && !current && !useSaved);

  useEffect(() => {
    if (!open) { setResult(null); setRequest(null); }
  }, [open]);

  useEffect(() => {
    if (!busy) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await farmManagementService.geocodeArea(
          { ...addressRequest(key), placeId: explicit?.placeId }, controller.signal,
        );
        if (!controller.signal.aborted) setResult({ ...data, key });
      } catch {
        if (!controller.signal.aborted) setResult({ key, status: "unavailable" });
      }
    }, explicit ? 0 : 1400);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, busy, explicit]);

  const move = useCallback(point => setResult({ key, status: "manual", point }), [key]);
  return {
    visible: Boolean(key),
    point: useSaved ? area : current?.point ?? null,
    status: useSaved ? "saved" : current?.status ?? "locating",
    // A failed Place Detail must never silently fall back to another text match at save time.
    resolvedPlace: Boolean(explicit?.placeId && current?.point),
    placeFailed: Boolean(explicit?.placeId && current && !current.point),
    busy,
    move,
    addressChanged(field, value, placeId) {
      setResult(null);
      setRequest(placeId ? { key: addressKey({ ...form, [field]: value }), placeId } : null);
    },
    refresh() { setRequest({ key, placeId: explicit?.placeId }); setResult(null); },
  };
}
