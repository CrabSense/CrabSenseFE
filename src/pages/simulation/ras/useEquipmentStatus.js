import { useEffect, useMemo, useRef, useState } from "react";
import rasService from "../../../services/rasService";
import { expireReadings, initialReadings, readEquipmentStatus } from "./equipmentStatus.js";

export function useEquipmentStatus(diagram) {
  const initial = useMemo(() => initialReadings(diagram), [diagram]);
  const [snapshot, setSnapshot] = useState(null);
  const reload = useRef(null);

  useEffect(() => {
    if (!diagram?.waterSystemId || !initial || ![...initial.values()].some(r => r.state === "waiting")) return;
    let timer, deadline, request;
    let stopped = false;

    function publish(readings) {
      clearTimeout(deadline);
      setSnapshot({diagram, readings});
      const due = Math.min(...[...readings.values()].map(r => r.expires ?? Infinity));
      if (Number.isFinite(due)) {
        deadline = setTimeout(() => publish(expireReadings(readings, performance.now())),
          Math.max(1, Math.ceil(due - performance.now())));
      }
    }

    async function refresh() {
      if (document.hidden || stopped || request) return;
      clearTimeout(timer);
      const controller = new AbortController();
      request = controller;
      const start = performance.now();
      const timeout = setTimeout(() => controller.abort(), 8000);
      let result;
      try {
        result = await rasService.getEquipmentStatus(diagram.areaId, diagram.waterSystemId, controller.signal);
      } catch {
        // Never keep a green light after a failed read.
        result = null;
      } finally {
        clearTimeout(timeout);
      }
      if (stopped || request !== controller) return;
      request = null;
      publish(readEquipmentStatus(diagram, result, start, performance.now()));
      timer = setTimeout(refresh, 3000);
    }

    function cancel() {
      clearTimeout(timer);
      clearTimeout(deadline);
      request?.abort();
      request = null;
    }
    function visibility() {
      if (!document.hidden) return refresh();
      cancel();
      setSnapshot(null);
    }
    // A read started before submission cannot tell whether that command is pending.
    reload.current = { diagram, run() {
      request?.abort();
      request = null;
      return refresh();
    } };
    queueMicrotask(refresh);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("focus", refresh);
    return () => {
      stopped = true;
      reload.current = null;
      cancel();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("focus", refresh);
    };
  }, [diagram, initial]);
  return {
    readings: snapshot?.diagram === diagram ? snapshot?.readings ?? initial : initial,
    refreshOutputs: () => reload.current?.diagram === diagram && reload.current.run(),
  };
}
