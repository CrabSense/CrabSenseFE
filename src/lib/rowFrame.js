// Keep the browser preview in sync with RowFrame.cs. Use millimetres for exact pitches.
export const rack = {
  firstShelf: 780, rise: 320, aboveLast: 330,
  boxWidth: 336, gap: 15, side: 80, depth: 550,
};

export function rowFrame(row) {
  const tiers = Number(row?.tierCount);
  const columns = Number(row?.columnCount);
  if (!Number.isInteger(tiers) || !Number.isInteger(columns) || tiers < 1 || columns < 1 || tiers * columns > 500) {
    return null;
  }
  return {
    tiers, columns, capacity: tiers * columns,
    length: columns * rack.boxWidth + (columns - 1) * rack.gap + rack.side * 2,
    depth: rack.depth,
    height: rack.firstShelf + (tiers - 1) * rack.rise + rack.aboveLast,
  };
}

export function frameSize(frame, language) {
  return [frame.length, frame.depth, frame.height]
    .map(mm => (mm / 10).toLocaleString(language, { maximumFractionDigits: 1 })).join(" × ") + " cm";
}
