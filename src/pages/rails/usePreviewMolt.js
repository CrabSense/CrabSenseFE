import { useEffect, useState } from "react";
import railService from "../../services/railService";
import { notifyStockChange } from "../../lib/rackEvents.js";
import { checkedResult, comparisonBody, summarizeMolt, withMoltResults } from "../../components/rails/previewMolt";

// One inference at a time, independent of the motion loop. New photos can
// arrive while the current pair is being analysed without restarting its call.
export default function usePreviewMolt(rail, pairs, sameLayout) {
  const [reports, setReports] = useState(new Map());
  const [service, setService] = useState(null);
  const [revision, setRevision] = useState(0);
  const items = sameLayout ? withMoltResults(pairs, reports) : pairs;
  const summary = summarizeMolt(items);
  const next = summary.pending[0];
  const previous = next?.previous;
  const current = next?.current;
  const { id, lastHomedAt } = rail;
  const ready = service?.ready && sameLayout;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    railService.previewAi(id, signal).then(status => {
      if (!signal.aborted) setService(status?.ready ? status : {
        ready: false, message: status?.message || "AI chưa sẵn sàng.",
      });
    }).catch(() => {
      if (!signal.aborted) setService({ ready: false, message: "Chưa kiểm tra được kết nối AI." });
    });
    return () => controller.abort();
  }, [id, revision]);

  useEffect(() => {
    if (!ready || !previous || !current) return undefined;
    const controller = new AbortController();
    const { signal } = controller;
    function save(result) {
      if (!signal.aborted) setReports(old => new Map(old).set(current.slot.boxId, {
        before: previous.runId, after: current.runId, result,
      }));
    }
    async function compare() {
      try {
        const body = comparisonBody(previous, current, lastHomedAt);
        const answer = await railService.comparePreviews(id, body, signal);
        save(checkedResult(body, answer));
        notifyStockChange();
      } catch (error) {
        if (signal.aborted) return;
        if (error.status === 400 || error.status === 409) {
          save({ decision: "review", reason: error.message });
        } else {
          setService({ ready: false, message: "Phân tích AI bị gián đoạn." });
        }
      }
    }
    compare();
    return () => controller.abort();
  }, [id, lastHomedAt, ready, previous, current]);

  return {
    items, summary, service,
    retry: () => { setService(null); setRevision(value => value + 1); },
    clear: () => setReports(new Map()),
  };
}
