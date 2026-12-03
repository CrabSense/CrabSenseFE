// 2026-12-03 16:55 (+07): thêm nút Chia lưới tự động ở tab Điểm hộp (chia đều theo kích thước khung thật, thay cho bảng mặc định 630 × 450).
// 2026-12-03 15:30 (+07): thêm nút Đến ở bảng Bốn góc và Điểm hộp: đưa camera tới điểm đã ghi (cần đã đặt gốc và khung đang rảnh).
// 2026-12-01 15:42 (+07): một thẻ Hiệu chuẩn. Dưới cùng bấm chuyển bốn góc / điểm hộp.
import { useCallback, useState } from "react";
import { Panel } from "../../components/rails/RailPanels";
import railService from "../../services/railService";
import farmManagementService from "../../services/farmManagementService";
import useRailData, { useRailAction } from "../../components/rails/useRailData";
import { ActionMessage, ConfirmModal } from "../../components/rails/RailUi";
import RailPlane from "../../components/rails/RailPlane";
// 2026-12-01 19:25 (+07): tên ô lấy theo chỗ hộp nằm thật.
import { buildGrid, checkStop, crabText, DEFAULT_ZONE_MARKS, decodeCorners, defaultStop, encodeCorners, formatMm, gridStop, TEACH_POINTS, viewPose, zoneFromPoints } from "../../components/rails/railModel";
import MovePanel from "./MovePanel";
import { tabProps } from "./railProps";

const DEFAULT_NAMES = Object.fromEntries(TEACH_POINTS.map(key => [key, "Điểm " + key]));

export default function CalibrationTab({ rail, slots = [], reload }) {
  const [which, setWhich] = useState("zone");
  const [names, setNames] = useState(DEFAULT_NAMES);
  // 2026-12-01 22:06 (+07): 4 góc đọc từ controller. Góc vừa ghi hiện ngay cho tới khi controller báo số mới.
  const [written, setWritten] = useState(null);
  const [seen, setSeen] = useState(rail.corners);
  if (rail.corners !== seen) {
    setSeen(rail.corners);
    setWritten(null);
  }
  const hasCorners = rail.corners != null;
  const marks = decodeCorners(hasCorners ? written ?? rail.corners : "");
  const [confirm, setConfirm] = useState("");
  const [boxId, setBoxId] = useState("");
  const [pick, setPick] = useState({});
  const save = useRailAction(reload);
  const pose = viewPose(rail);
  const shown = pose ? { ...rail, positionX: pose.x, positionZ: pose.z } : rail;
  const hasPosition = rail.homed && !rail.currentKind && pose;
  const canGo = Boolean(rail.homed && !rail.currentKind && rail.online);
  const goTo = (name, x, z) => save.run(() => railService.moveTo(rail.id, x, z), "Camera đã tới " + name + ".");
  const zone = zoneFromPoints(marks);
  const anyMark = TEACH_POINTS.some(key => marks[key]);
  const label = key => (names[key] || "").trim() || ("Điểm " + key);
  const loadBoxes = useCallback(() => farmManagementService.getBoxes({ farmingAreaId: rail.farmingAreaId }), [rail.farmingAreaId]);
  const boxes = useRailData(loadBoxes);
  const used = new Set(slots.map(slot => slot.boxId));
  const free = (boxes.data || []).filter(box => !used.has(box.id));
  const cells = buildGrid(rail.tiers || 0, rail.columns || 0, slots).flat();

  const writeCorners = async next => {
    const text = encodeCorners(next);
    await railService.saveCorners(rail.id, text);
    setWritten(text);
  };
  const teachPoint = key => {
    if (!hasPosition) return;
    save.run(() => writeCorners({ ...marks, [key]: { x: pose.x, z: pose.z } }), "Đã ghi " + label(key) + ".");
  };
  const clearPoint = key => {
    const next = { ...marks };
    delete next[key];
    save.run(() => writeCorners(next), "Đã xóa " + label(key) + ".");
  };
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
  // 2026-12-02 (+07): "Điền mặc định" xếp luôn hộp trống (theo mã) vào ô còn trống rồi ghi điểm mặc định cho cả 6 ô.
  const fillDefaults = () => {
    save.run(async () => {
      if (hasCorners) await writeCorners(DEFAULT_ZONE_MARKS);
      const spare = [...free].sort((a, b) => String(a.code).localeCompare(String(b.code), "vi", { numeric: true }));
      let placed = 0;
      for (const cell of cells) {
        const stop = defaultStop(cell.tier, cell.column);
        if (!stop) continue;
        const problem = checkStop(stop.x, stop.z, rail.maxX, rail.maxZ);
        if (problem) throw new Error(problem);
        let boxIdForCell = cell.slot?.boxId;
        if (!boxIdForCell) {
          const next = spare.shift();
          if (!next) continue;
          await railService.assignSlot(rail.id, next.id, cell.tier, cell.column);
          boxIdForCell = next.id;
          placed += 1;
        }
        await railService.saveStop(rail.id, boxIdForCell, stop.x, stop.z);
      }
      if (placed === 0 && cells.some(cell => !cell.slot)) {
        throw new Error("Khu nuôi chưa đủ hộp trống. Tạo thêm hộp ở Quản lý khu nuôi rồi bấm lại.");
      }
    }, "Đã điền điểm mặc định và xếp hộp vào ô.");
  };

  // 2026-12-03 16:55 (+07): ghi điểm cho mọi hộp đã xếp, chia đều trong vùng chạy (4 góc nếu đã có, không thì kích thước khung).
  const autoGrid = async () => {
    const sizeX = zone ? zone.x : Number(rail.maxX);
    const sizeZ = zone ? zone.z : Number(rail.maxZ);
    const placed = cells.filter(cell => cell.slot);
    await save.run(async () => {
      for (const cell of placed) {
        const stop = gridStop(cell.tier, cell.column, rail.tiers, rail.columns, sizeX, sizeZ);
        if (!stop) throw new Error("Chưa biết kích thước khung hoặc số tầng, số cột.");
        const problem = checkStop(stop.x, stop.z, rail.maxX, rail.maxZ);
        if (problem) throw new Error(problem);
        await railService.saveStop(rail.id, cell.slot.boxId, stop.x, stop.z);
      }
    }, "Đã chia lưới cho " + placed.length + " hộp. Bấm Đến để kiểm tra, rồi chỉnh tay từng hộp nếu lệch.");
  };

  return (
    <div className="rail-teach">
      <div className="rail-teach-move">
        <MovePanel rail={rail} reload={reload} />
      </div>
      <div className="rail-teach-map">
        <Panel title="Sơ đồ">
          <RailPlane rail={shown} marks={marks} names={names} slots={slots} selected={boxId} />
        </Panel>
      </div>
      <div className="rail-teach-points">
        <Panel title={which === "zone" ? "Bốn góc vùng chạy" : "Điểm hộp"}>
          <div className="rail-actions">
            <button type="button" className={"rail-button" + (which === "zone" ? " rail-button-primary" : "")}
              onClick={() => setWhich("zone")}>Bốn góc</button>
            <button type="button" className={"rail-button" + (which === "boxes" ? " rail-button-primary" : "")}
              onClick={() => setWhich("boxes")}>Điểm hộp</button>
            <button type="button" className="rail-button" disabled={save.busy} onClick={fillDefaults}>Điền mặc định</button>
            <button type="button" className="rail-button rail-button-primary" disabled={save.busy || !cells.some(cell => cell.slot)}
              title="Chia đều điểm các hộp đã xếp theo kích thước khung" onClick={autoGrid}>Chia lưới tự động</button>
          </div>
          {which === "zone" ? (
            <>
              <p className="rail-note">
                {hasCorners
                  ? "Bốn góc lưu trên controller. Controller khởi động lại hoặc mất Wi-Fi thì ghi lại."
                  : rail.online
                    ? "Controller chưa báo 4 góc. Nạp lại controller và chạy lại Kiosk."
                    : "Controller đang mất kết nối nên chưa đọc được 4 góc."}
              </p>
              <div className="rail-grid-scroll">
                <table className="rail-table">
                  <thead>
                    <tr><th scope="col">Tên</th><th scope="col">Tọa độ</th><th scope="col"> </th></tr>
                  </thead>
                  <tbody>
                    {TEACH_POINTS.map(key => {
                      const point = marks[key];
                      return (
                        <tr key={key}>
                          <td>
                            <input className="rail-input" value={names[key] ?? ""} maxLength={40}
                              aria-label={"Tên điểm " + key}
                              onChange={e => setNames(current => ({ ...current, [key]: e.target.value }))} />
                          </td>
                          <td>{point ? "X " + formatMm(point.x) + " · Z " + formatMm(point.z) : "Chưa ghi"}</td>
                          <td>
                            <span className="rail-actions">
                              <button type="button" className={"rail-button" + (point ? " rail-button-primary" : "")}
                                disabled={!hasPosition || !hasCorners || save.busy} onClick={() => teachPoint(key)}>Ghi</button>
                              <button type="button" className="rail-button" disabled={!point || !canGo || save.busy}
                                title={canGo ? "Đưa camera tới điểm này" : "Cần đặt gốc, khung đang rảnh và còn kết nối"}
                                onClick={() => goTo(label(key), point.x, point.z)}>Đến</button>
                              <button type="button" className="rail-button" disabled={!point || save.busy}
                                onClick={() => clearPoint(key)}>Xóa</button>
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="rail-actions">
                <button type="button" className="rail-button rail-button-danger" disabled={!anyMark || save.busy}
                  onClick={() => { save.clear(); setConfirm("reset"); }}>Reset điểm</button>
                {zone && (
                  <button type="button" className="rail-button rail-button-primary" disabled={save.busy}
                    onClick={() => { save.clear(); setConfirm("limits"); }}>Áp dụng vùng</button>
                )}
              </div>
            </>
          ) : !cells.length ? (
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
          <ActionMessage error={save.error || (which === "boxes" ? boxes.error : "")} notice={save.notice} />
        </Panel>
      </div>
      {confirm === "reset" && (
        <ConfirmModal title="Reset mọi điểm?" confirmLabel="Reset điểm" danger busy={save.busy} error={save.error}
          onClose={() => setConfirm("")}
          onConfirm={async () => {
            if (await save.run(() => writeCorners({}), "Đã reset mọi điểm.")) setConfirm("");
          }}>
          Xóa tọa độ 4 góc. Tên giữ nguyên.
        </ConfirmModal>
      )}
      {confirm === "limits" && zone && (
        <ConfirmModal title="Áp dụng vùng chạy?" confirmLabel="Áp dụng" busy={save.busy} error={save.error}
          onClose={() => setConfirm("")}
          onConfirm={async () => {
            if (await save.run(() => railService.setLimits(rail.id, zone.x, zone.z), "Đã áp dụng vùng chạy.")) setConfirm("");
          }}>
          X {formatMm(zone.x)} mm, Z {formatMm(zone.z)} mm.
        </ConfirmModal>
      )}
    </div>
  );
}
CalibrationTab.propTypes = tabProps;
