const prefix = "data:image/jpeg;base64,";

export function sameCrab(before, after) {
  if (!Array.isArray(before.crabCodes) || !Array.isArray(after.crabCodes)) return true;
  return JSON.stringify([...before.crabCodes].sort()) === JSON.stringify([...after.crabCodes].sort());
}

export function comparisonBody(previous, current, lastHomedAt) {
  if (!previous.runId || !current.runId || previous.runId === current.runId
    || previous.slot.boxId !== current.slot.boxId || !lastHomedAt
    || !previous.src.startsWith(prefix) || !current.src.startsWith(prefix)) {
    throw new Error("Hai ảnh không khớp với lượt quét của hộp.");
  }
  return {
    boxId: current.slot.boxId, previousRunId: previous.runId, currentRunId: current.runId, lastHomedAt,
    previous: previous.src.slice(prefix.length), current: current.src.slice(prefix.length),
  };
}

export function checkedResult(request, response) {
  if (!response || response.boxId !== request.boxId || response.previousRunId !== request.previousRunId
    || response.currentRunId !== request.currentRunId) throw new Error("AI trả kết quả sai hộp hoặc sai lượt quét.");
  const result = response.result;
  const valid = p => ["normal", "molt", "uncertain"].includes(p?.label)
    && Number.isFinite(p.confidence) && p.confidence >= 0 && p.confidence <= 1
    && Number.isInteger(p.objectCount) && p.objectCount >= 0;
  if (!["newMolt", "stillMolt", "review", "normal"].includes(result?.decision)
    || !valid(result.previous) || !valid(result.current) || !result.modelVersion)
    throw new Error("Kết quả AI không hợp lệ.");
  return result;
}

export const isHarvest = result => result?.decision === "newMolt" || result?.decision === "stillMolt";

export function withMoltResults(items, reports) {
  return items.map(item => {
    const { previous, current, slot } = item;
    if (!previous || !current) return item;
    if (!sameCrab(previous.slot, current.slot)) return { ...item, ai: {
      decision: "review", reason: "Cua trong hộp đã thay đổi giữa hai lượt. Kiểm tra lại ảnh.",
    } };
    const entry = reports.get(slot.boxId);
    return entry && entry.before === previous.runId && entry.after === current.runId
      ? { ...item, ai: entry.result } : item;
  });
}

export function summarizeMolt(items) {
  const pairs = items.filter(item => item.current && item.previous);
  const harvest = pairs.filter(item => isHarvest(item.ai));
  const review = pairs.filter(item => item.ai?.decision === "review");
  const pending = pairs.filter(item => !item.ai);
  return { harvest, review, pending, total: pairs.length, processed: pairs.length - pending.length };
}
