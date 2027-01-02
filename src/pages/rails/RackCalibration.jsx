import PropTypes from "prop-types";
import { lazy, Suspense, useCallback, useState } from "react";
import { LocateFixed } from "lucide-react";
import { Panel } from "../../components/rails/RailPanels";
import { ActionMessage, ConfirmModal, Pill } from "../../components/rails/RailUi";
import useRailData, { useRailAction } from "../../components/rails/useRailData";
import { cellName, formatMm, moveBlockReason, stopInfo, viewPose } from "../../components/rails/railModel";
import RailPlane from "../../components/rails/RailPlane";
import railService from "../../services/railService";
import MovePanel from "./MovePanel";
import { RunHistory } from "./LiveProgress";
import { tabProps } from "./railProps";
import "./rackCalibration.css";

const RackRailPreview = lazy(() => import("./RackRailPreview.jsx"));

const pointLabel = point => "X " + formatMm(point.x) + " · Z " + formatMm(point.z);
const measured = slot => slot?.stopStatus === "valid" && slot.stopX != null && slot.stopZ != null;
const storedPoint = slot => ({ x: slot.stopX, z: slot.stopZ });

export default function RackCalibration({ rail, slots, reload, focusBox }) {
  const motion = useRailAction(reload);
  const save = useRailAction(reload);
  const [mode, setMode] = useState("2d");
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState(null);
  const loadPoints = useCallback(signal =>
    railService.freePoints(rail.farmingAreaId, rail.id, rail.controllerDeviceId, signal),
  [rail.farmingAreaId, rail.id, rail.controllerDeviceId]);
  const free = useRailData(loadPoints);
  const extra = free.data ?? [];
  const pose = viewPose(rail);
  const count = slots.filter(measured).length;
  const origin = rail.homed && !rail.error && rail.lastHomedAt;
  const busy = motion.busy || save.busy || !!rail.currentKind;
  const positionKnown = Boolean(origin && pose && !rail.motorsReleased
    && !["release", "hold", "home"].includes(rail.currentKind));
  const saveBlocked = busy || rail.controlDisabled || rail.enabled === false
    || !rail.online || !positionKnown || !(rail.maxX > 0 && rail.maxZ > 0);
  const shown = { ...rail, positionX: positionKnown ? pose.x : null, positionZ: positionKnown ? pose.z : null };
  const boxPoints = [...slots].sort((a, b) => a.tier - b.tier || a.column - b.column).map(slot => ({
    key: slot.boxId, name: cellName(slot.tier, slot.column), box: slot,
    position: measured(slot) ? storedPoint(slot) : null,
  }));
  const points = [...boxPoints, ...extra.map(point => ({ ...point, position: point }))];
  const markers = [
    ...slots.filter(measured),
    ...extra.map(point => ({ boxId: point.key, boxCode: point.name, stopX: point.x, stopZ: point.z })),
  ];
  const savePoint = async () => {
    const pointName = name.trim();
    if (!pointName || saveBlocked || !rail.controllerDeviceId) return;
    if (await save.run(() => railService.saveFreePoint(rail.farmingAreaId, rail.id, {
      name: pointName, x: pose.x, z: pose.z, controllerId: rail.controllerDeviceId,
    }), "Đã lưu điểm " + pointName + ".")) {
      setName("");
      free.reload();
    }
  };
  const clearPoint = async () => {
    if (!confirm || busy) return;
    const point = confirm;
    if (await save.run(() => point.box ? railService.clearStop(rail.id, point.box.boxId)
      : railService.deleteFreePoint(rail.farmingAreaId, point.key), "Đã xóa điểm " + point.name + ".")) {
      setConfirm(null);
      free.reload();
    }
  };

  return (
    <div className="rail-teach rack-cal">
      <div className="rail-teach-move">
        <MovePanel showHistory={false} showPosition={false} rail={rail} reload={reload} slots={slots} motion={motion} saving={save.busy} />
      </div>
      <div className="rail-teach-map">
        <Panel title="Hiệu chuẩn theo dãy">
          <div className="rail-stack">
            <div className="rail-actions">
              <Pill tone={origin ? "ok" : "warn"}>{origin ? "Đã xác nhận gốc" : "Chưa xác nhận gốc"}</Pill>
              <Pill>{rail.tiers} tầng × {rail.columns} cột</Pill>
              <Pill tone={count && count === slots.length ? "ok" : "neutral"}>{count}/{slots.length} hộp có điểm</Pill>
            </div>
            {positionKnown && <p className="rail-note">Camera hiện tại: {pointLabel(pose)} mm</p>}
            <div className="rail-actions" role="group" aria-label="Chế độ sơ đồ">
              {["2d", "3d"].map(value => <button key={value} type="button"
                className={"rail-button" + (mode === value ? " rail-button-primary" : "")}
                aria-pressed={mode === value} onClick={() => setMode(value)}>{value.toUpperCase()}</button>)}
            </div>
            {mode === "2d" ? <RailPlane rail={shown} slots={markers} selected={focusBox} />
              : <Suspense fallback={<p className="rail-note" role="status">Đang tải mô hình 3D…</p>}>
                <RackRailPreview railId={rail.id} tiers={rail.tiers} columns={rail.columns} slots={slots}
                  x={shown.positionX} z={shown.positionZ} positionKnown={positionKnown} running={!!rail.currentKind} />
              </Suspense>}
            {!confirm && <ActionMessage notice={save.notice} error={save.error} />}
          </div>
        </Panel>
      </div>

      <div className="rail-teach-points">
        <Panel title="Danh sách điểm dừng">
          <form className="rail-actions" onSubmit={e => { e.preventDefault(); savePoint(); }}>
            <label>Tên điểm tự do <input className="rail-input" value={name} maxLength={60}
              onChange={e => setName(e.target.value)} placeholder="Ví dụ: Vị trí bảo trì" /></label>
            <button type="submit" className="rail-button rail-button-primary"
              disabled={saveBlocked || !rail.controllerDeviceId || !name.trim()}>
              Lưu vị trí hiện tại
            </button>
          </form>
          {free.error && <p role="alert" className="rail-warning">{free.error}</p>}
          {!points.length && <p className="rail-note">Chưa có điểm dừng.</p>}
          {points.length > 0 && <div className="rail-grid-scroll">
            <table className="rail-table">
              <thead><tr>
                <th scope="col">Tên điểm</th><th scope="col">Hộp</th>
                <th scope="col">X (mm)</th><th scope="col">Z (mm)</th>
                <th scope="col">Trạng thái</th><th scope="col">Thao tác</th>
              </tr></thead>
              <tbody>{points.map(point => <tr key={point.key}>
                <th scope="row">{point.name}</th>
                <td>{point.box?.boxCode ?? "—"}</td>
                <td>{point.position ? formatMm(point.position.x) : "—"}</td>
                <td>{point.position ? formatMm(point.position.z) : "—"}</td>
                <td>{point.box ? stopInfo(point.box.stopStatus).label : "Đã lưu"}</td>
                <td><div className="rail-actions">
                  <button type="button" className="rail-button" disabled={busy || !point.position || !!moveBlockReason(rail, point.position)}
                    onClick={() => motion.run(() => point.box ? railService.moveToBox(rail.id, point.box.boxId)
                      : railService.moveTo(rail.id, point.x, point.z), "Camera đã tới " + point.name + ".")}>
                    <LocateFixed size={15} aria-hidden="true" /> Đến điểm
                  </button>
                  {point.box && <button type="button" className="rail-button" disabled={saveBlocked}
                    onClick={() => save.run(() => railService.saveStop(rail.id, point.box.boxId, pose.x, pose.z),
                      "Đã ghi điểm cho " + point.box.boxCode + ".")}>Ghi vị trí</button>}
                  <button type="button" className="rail-button" disabled={busy || (point.box && point.box.stopX == null)}
                    onClick={() => { save.clear(); setConfirm(point); }}>Xóa điểm</button>
                </div></td>
              </tr>)}</tbody>
            </table>
          </div>}
        </Panel>
      </div>
      <div className="rail-teach-history">
        <RunHistory rail={rail} />
      </div>
      {confirm && <ConfirmModal title="Xóa điểm dừng?" confirmLabel="Xóa điểm dừng"
        busy={save.busy} error={save.error} onClose={() => setConfirm(null)} onConfirm={clearPoint}>
        {"Xóa tọa độ của " + confirm.name + (confirm.box ? ". Hộp vẫn ở nguyên trên dãy." : ".")}
      </ConfirmModal>}
    </div>
  );
}
RackCalibration.propTypes = { ...tabProps, focusBox: PropTypes.string };
