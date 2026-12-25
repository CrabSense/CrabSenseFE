import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { rowFrame } from "../../lib/rowFrame.js";
import { loadRailModel } from "../simulation/cameraRail.js";
import { loadBoxModel } from "../simulation/crabBoxes.js";
import { createRoomView, roomLayout } from "../simulation/room.js";

export default function RackRailPreview({ railId, tiers, columns, slots, x, z, positionKnown, running }) {
  const canvas = useRef(null);
  const view = useRef(null);
  const [models, setModels] = useState(null);
  const [failed, setFailed] = useState(false);
  // Coordinate updates must not create a new WebGL scene or reset the view.
  const topology = JSON.stringify(slots.map(({ boxId, boxCode, tier, column }) =>
    [boxId, boxCode, tier, column]).sort(([a], [b]) => a.localeCompare(b)));

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([loadRailModel(controller.signal), loadBoxModel(controller.signal)])
      .then(([railModel, vertices]) => {
        if (!controller.signal.aborted) setModels({ railModel, vertices });
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!models || !canvas.current) return;
    const row = { id: railId, farmingAreaId: railId, tierCount: tiers, columnCount: columns };
    const frame = rowFrame(row);
    if (!frame) return;
    const area = { id: railId, lengthMeters: frame.length / 1000 + 1.2,
      widthMeters: 3.1, heightMeters: frame.height / 1000 + 0.6 };
    const boxes = JSON.parse(topology).map(([id, code, tier, column]) => ({
      id, code, farmingAreaId: railId, farmingRowId: railId, tierNumber: tier + 1, columnNumber: column + 1,
    }));
    const layout = roomLayout(area, [row], null, {
      ...models, boxes, rails: [{ id: railId, farmingAreaId: railId, farmingRowId: railId, operationMode: "Hardware" }],
    });
    try {
      const room = createRoomView(canvas.current, area, null, layout);
      room.focusRack(layout.racks.places[0]);
      view.current = room;
      return () => { view.current = null; room.dispose(); };
    } catch {
      setFailed(true);
    }
  }, [models, railId, tiers, columns, topology]);

  useEffect(() => {
    view.current?.setRailPosition(railId, positionKnown ? { x, z } : null, running);
  }, [models, railId, tiers, columns, topology, x, z, positionKnown, running]);

  if (failed) return <p className="rail-warning">Không mở được mô hình 3D. Bạn có thể chuyển về 2D.</p>;
  if (!rowFrame({ tierCount: tiers, columnCount: columns })) {
    return <p className="rail-note">Cần số tầng và số cột hợp lệ để dựng khung 3D.</p>;
  }
  return <div className="rack-cal-preview">
    {!models && <p className="rail-note" role="status">Đang tải mô hình 3D…</p>}
    <canvas ref={canvas} aria-label="Mô hình 3D của khung ray đang hiệu chuẩn" />
  </div>;
}

RackRailPreview.propTypes = {
  railId: PropTypes.string.isRequired,
  tiers: PropTypes.number.isRequired,
  columns: PropTypes.number.isRequired,
  slots: PropTypes.array.isRequired,
  x: PropTypes.number,
  z: PropTypes.number,
  positionKnown: PropTypes.bool.isRequired,
  running: PropTypes.bool.isRequired,
};
