// 2026-12-03 15:30 (+07): thêm nút Đến ở bảng Bốn góc và Điểm hộp: đưa camera tới điểm đã ghi (cần đã đặt gốc và khung đang rảnh).
// 2026-12-01 15:42 (+07): một thẻ Hiệu chuẩn. Dưới cùng bấm chuyển bốn góc / điểm hộp.
import { useCallback, useState } from "react";
import { Panel } from "../../components/rails/RailPanels";
import railService from "../../services/railService";
import farmManagementService from "../../services/farmManagementService";
import useRailData, { useRailAction } from "../../components/rails/useRailData";
import { ActionMessage } from "../../components/rails/RailUi";
import RailPlane from "../../components/rails/RailPlane";
// 2026-12-01 19:25 (+07): tên ô lấy theo chỗ hộp nằm thật.
import { buildGrid, checkStop, crabText, formatMm, viewPose } from "../../components/rails/railModel";
import MovePanel from "./MovePanel";
import { RunHistory } from "./LiveProgress";
import { tabProps } from "./railProps";

export default function CalibrationTab({ rail, slots = [], reload }) {
  const [boxId, setBoxId] = useState("");
  const [pick, setPick] = useState({});
  const save = useRailAction(reload);
  const pose = viewPose(rail);
  const shown = pose ? { ...rail, positionX: pose.x, positionZ: pose.z } : rail;
  const hasPosition = rail.homed && !rail.currentKind && pose;
  const canGo = Boolean(rail.homed && !rail.currentKind && rail.online);
  const goTo = (name, x, z) => save.run(() => railService.moveTo(rail.id, x, z), "Camera đã tới " + name + ".");
  const loadBoxes = useCallback(() => farmManagementService.getBoxes({ farmingAreaId: rail.farmingAreaId }), [rail.farmingAreaId]);
  const boxes = useRailData(loadBoxes);
  const used = new Set(slots.map(slot => slot.boxId));
  const free = (boxes.data || []).filter(box => !used.has(box.id));
  const cells = buildGrid(rail.tiers || 0, rail.columns || 0, slots).flat();

  const teachBox = item => {
    if (!hasPosition) return;
    const problem = checkStop(pose.x, pose.z, rail.maxX, rail.maxZ);
    if (problem) { save.run(() => Promise.reject(new Error(problem))); return; }
    setBoxId(item.boxId);
    save.run(() => railService.saveStop(rail.id, item.boxId, pose.x, pose.z),
      "Đã gắn hộp " + item.boxCode + " · " + crabText(item) + ".");
  };
  const clearBox = item => {
    save.run(async () => {
      await railService.removeSlot(rail.id, item.boxId);
      setBoxId(current => current === item.boxId ? "" : current);
    }, "Đã gỡ hộp " + item.boxCode + ".");
  };
  const placeTeach = cell => {
    const id = pick[cell.key];
    if (!hasPosition || !id) return;
    const problem = checkStop(pose.x, pose.z, rail.maxX, rail.maxZ);
    if (problem) { save.run(() => Promise.reject(new Error(problem))); return; }
    const box = free.find(item => item.id === id);
    save.run(async () => {
      await railService.assignSlot(rail.id, id, cell.tier, cell.column);
      await railService.saveStop(rail.id, id, pose.x, pose.z);
    }, "Đã xếp " + (box?.code || "hộp") + " và ghi điểm.");
  };
  return (
    <div className="rail-teach">
      <div className="rail-teach-move">
        <MovePanel showHistory={false} rail={rail} reload={reload} slots={slots} />
      </div>
      <div className="rail-teach-map">
        <Panel title="Sơ đồ">
          {(!rail.homed || rail.motorsReleased || ["release", "hold", "home"].includes(rail.currentKind)) && (
            <p className="rail-warning">Chưa xác nhận gốc. Sơ đồ sẽ hiện vị trí camera sau khi mạch xác nhận lại gốc.</p>
          )}
          <RailPlane rail={shown} slots={slots} selected={boxId} />
        </Panel>
      </div>
      <div className="rail-teach-points">
        <Panel title="Điểm hộp">
          {!cells.length ? (
            <p className="rail-note">Chưa có ô. Vào Cấu trúc và hộp đặt số hàng, số cột.</p>
          ) : (
            <div className="rail-grid-scroll">
              <table className="rail-table">
                <thead>
                  <tr><th scope="col">Ô</th><th scope="col">Hộp</th><th scope="col">Cua</th><th scope="col">Điểm</th><th scope="col"> </th></tr>
                </thead>
                <tbody>
                  {cells.map(cell => {
                    if (cell.slot) {
                      return (
                        <tr key={cell.key} className={cell.slot.boxId === boxId ? "is-selected" : ""}>
                          <td>{cell.name}</td>
                          <td>{cell.slot.boxCode}</td>
                          <td>{crabText(cell.slot)}</td>
                          <td>{cell.slot.stopX == null ? "Chưa ghi" : "X " + formatMm(cell.slot.stopX) + " · Z " + formatMm(cell.slot.stopZ)}</td>
                          <td>
                            <span className="rail-actions">
                              <button type="button" className={"rail-button" + (cell.slot.stopX != null ? " rail-button-primary" : "")}
                                disabled={!hasPosition || save.busy} onClick={() => teachBox(cell.slot)}>Ghi</button>
                              <button type="button" className="rail-button" disabled={cell.slot.stopX == null || !canGo || save.busy}
                                title={canGo ? "Đưa camera tới điểm này" : "Cần đặt gốc, khung đang rảnh và còn kết nối"}
                                onClick={() => goTo("hộp " + cell.slot.boxCode, cell.slot.stopX, cell.slot.stopZ)}>Đến</button>
                              <button type="button" className="rail-button" disabled={save.busy}
                                onClick={() => clearBox(cell.slot)}>Xóa</button>
                            </span>
                          </td>
                        </tr>
                      );
                    }
                    return (
                      <tr key={cell.key}>
                        <td>{cell.name}</td>
                        <td>
                          <select className="rail-input" value={pick[cell.key] || ""}
                            onChange={e => setPick(current => ({ ...current, [cell.key]: e.target.value }))}>
                            <option value="">{free.length ? "Chọn hộp" : "Hết hộp trong khu"}</option>
                            {free.map(box => <option key={box.id} value={box.id}>{box.code}</option>)}
                          </select>
                        </td>
                        <td>—</td>
                        <td>Chưa ghi</td>
                        <td>
                          <button type="button" className="rail-button" disabled={!hasPosition || save.busy || !pick[cell.key]}
                            onClick={() => placeTeach(cell)}>Xếp và ghi</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <ActionMessage error={save.error || boxes.error} notice={save.notice} />
        </Panel>
      </div>
      <div className="rail-teach-history">
        <RunHistory rail={rail} />
      </div>
    </div>
  );
}
CalibrationTab.propTypes = tabProps;
