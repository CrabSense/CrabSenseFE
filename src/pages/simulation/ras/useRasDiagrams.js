import { useEffect, useState } from "react";
import rasService from "../../../services/rasService";
import { onRasChange } from "../../../lib/rackEvents";
import { readDiagram } from "./diagram.js";

export function useRasDiagrams(areas, selectedId, attempt) {
  const idsKey = JSON.stringify(selectedId ? [selectedId] : areas.map(a => a.id));
  const [snapshot, setSnapshot] = useState({ byArea: new Map(), failed: [] });

  useEffect(() => {
    const controller = new AbortController();
    const ids = JSON.parse(idsKey);
    let busy = false, queued = false;

    async function refresh() {
      if (busy) { queued = true; return; }
      if (document.hidden || controller.signal.aborted) return;
      busy = true;
      // Keep each circuit intact, but avoid opening a request per farm at once.
      const results = [];
      for (let i = 0; i < ids.length; i += 2) {
        const batch = await Promise.allSettled(ids.slice(i, i + 2).map(async id =>
          readDiagram(await rasService.getDiagram(id, controller.signal), id)));
        if (controller.signal.aborted) return;
        results.push(...batch);
      }
      busy = false;
      // A write may have committed while the previous request was in flight.
      if (queued) { queued = false; return refresh(); }
      const byArea = new Map(), failed = [];
      results.forEach((result, i) => {
        if (result.status === "fulfilled") byArea.set(ids[i], result.value);
        else failed.push(ids[i]);
      });
      const signature = JSON.stringify([[...byArea.values()], failed]);
      setSnapshot(old => old.signature === signature ? old : { byArea, failed, signature });
    }

    queueMicrotask(refresh);
    const stop = onRasChange(id => { if (ids.includes(id)) refresh(); });
    const interval = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      stop();
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [idsKey, attempt]);
  return snapshot;
}
