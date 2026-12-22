import { useState } from "react";
import PropTypes from "prop-types";
import { Crosshair, LocateFixed, Save } from "lucide-react";
import { Panel } from "../../components/rails/RailPanels";
import { ActionMessage, ConfirmModal, Field, Pill, SlotGrid } from "../../components/rails/RailUi";
import { useRailAction } from "../../components/rails/useRailData";
import { cellName, checkLimits, formatMm, moveBlockReason, stopInfo, viewPose } from "../../components/rails/railModel";
import { calibrationPreview, readMm, referenceCells } from "../../components/rails/rackCalibration";
import railService from "../../services/railService";
import MovePanel from "./MovePanel";
import { tabProps } from "./railProps";
import "./rackCalibration.css";

const pointLabel = point => "X " + formatMm(point.x) + " · Z " + formatMm(point.z);
const measured = slot => slot?.stopStatus === "valid" && slot.stopX != null && slot.stopZ != null;
const storedPoint = slot => ({ x: slot.stopX, z: slot.stopZ });

function MmInput({ label, value, placeholder = "mm", onChange, disabled }) {
  return (
    <input className="rail-input" aria-label={label} type="text" inputMode="decimal" placeholder={placeholder} maxLength={9}
      disabled={disabled} value={value ?? ""} onChange={e => onChange(e.target.value)} />
  );
}
MmInput.propTypes = {
  label: PropTypes.string.isRequired, placeholder: PropTypes.string, value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired, disabled: PropTypes.bool,
};

export default function RackCalibration({ rail, slots, reload, focusBox }) {
  const motion = useRailAction(reload);
  const save = useRailAction(reload);
  const [travel, setTravel] = useState({});
  const [draft, setDraft] = useState(null);
  const [selectedId, select] = useState(focusBox);
  const [confirm, setConfirm] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const slot = slots.find(s => s.boxId === selectedId)
    || slots.find(s => s.tier === 0 && s.column === 0) || slots[0];
  const refs = referenceCells(rail.tiers, rail.columns);
  const pose = viewPose(rail);
  const count = slots.filter(measured).length;
  const origin = rail.homed && !rail.error && rail.lastHomedAt;
  const busy = motion.busy || save.busy || !!rail.currentKind;
  const maxX = travel.x ?? (rail.maxX || "");
  const maxZ = travel.z ?? (rail.maxZ || "");
  const bounds = { maxX: readMm(maxX), maxZ: readMm(maxZ) };
  const limitsChanged = bounds.maxX !== rail.maxX || bounds.maxZ !== rail.maxZ;
  const limitError = checkLimits(bounds.maxX, bounds.maxZ);
  const blocked = busy || !!moveBlockReason(rail) || limitsChanged;
  // A new home, controller or grid invalidates measurements from the previous session.
  const session = [rail.id, rail.controllerDeviceId, rail.lastHomedAt, rail.tiers, rail.columns].join("/");
  const marks = draft?.session === session ? draft.marks : {};
  const plan = calibrationPreview({ ...rail, ...bounds }, slots, marks);
  const preview = previewing ? plan.points : null;
  const updateMark = (key, point) => {
    save.clear();
    setDraft({ session, marks: { ...marks, [key]: point } });
    setPreviewing(true);
  };
  const saveTravel = async () => {
    if (await save.run(() => railService.setLimits(rail.id, bounds.maxX, bounds.maxZ), "Đã lưu hành trình X và Z.")) setTravel({});
  };
  const ask = kind => {
    save.clear();
    setConfirm(kind);
  };
  const commit = async () => {
    if (confirm === "grid") {
      if (blocked || !plan.body || !slots.length) return;
      if (await save.run(() => railService.calibrateGrid(rail.id, plan.body), "Đã lưu tọa độ cho " + slots.length + " hộp.")) {
        setDraft(null);
        setPreviewing(false);
        setConfirm("");
      }
    } else if (slot && confirm === slot.boxId && !busy) {
      if (await save.run(() => railService.clearStop(rail.id, slot.boxId), "Đã xóa điểm dừng của " + slot.boxCode + ".")) setConfirm("");
    }
  };

  return (
    <div className="rail-teach rack-cal">
      <div className="rail-teach-move">
        <MovePanel rail={rail} reload={reload} slots={slots} motion={motion} saving={save.busy} />
      </div>
      <div className="rail-teach-map">
        <Panel title="Hiệu chuẩn theo dãy">
          <div className="rail-stack">
            <div className="rail-actions">
              <Pill tone={origin ? "ok" : "warn"}>{origin ? "Đã xác nhận gốc" : "Chưa xác nhận gốc"}</Pill>
              <Pill>{rail.tiers} tầng × {rail.columns} cột</Pill>
              <Pill tone={count && count === slots.length ? "ok" : "neutral"}>{count}/{slots.length} hộp có điểm</Pill>
            </div>
            <p className="rail-note">Bấm <strong>Về gốc</strong> rồi chờ controller xác nhận. Gốc ở dưới trái, X tăng sang phải và Z tăng lên trên.</p>
            <div className="rack-cal-limits">
              <Field label="Hành trình X (mm)">
                <MmInput label="Hành trình X" disabled={busy} value={maxX} onChange={x => setTravel({ ...travel, x })} />
              </Field>
              <Field label="Hành trình Z (mm)">
                <MmInput label="Hành trình Z" disabled={busy} value={maxZ} onChange={z => setTravel({ ...travel, z })} />
              </Field>
              <button type="button" className="rail-button" disabled={busy || !!limitError || !limitsChanged}
                onClick={saveTravel}>Lưu hành trình</button>
            </div>
            <p className="rail-note">{limitError && (maxX || maxZ) ? limitError
              : "Nhập giới hạn di chuyển thực tế của camera. Điểm ngoài vùng mới sẽ cần đo lại."}</p>

            <h3 className="rack-cal-head">Mốc tâm ô</h3>
            <p className="rail-note">Bật camera, dùng mũi tên đưa dấu ngắm vào tâm ô rồi bấm <strong>Lấy vị trí</strong>. Bạn cũng có thể nhập số đo để xem trước.</p>
            <div className="rack-cal-refs">
              <div className="rack-cal-ref" aria-hidden="true"><span>Vị trí</span><span>X (mm)</span><span>Z (mm)</span></div>
              {refs.map(({ key, label, tier, column }) => {
                const cell = slots.find(s => s.tier === tier && s.column === column);
                return (
                  <div className="rack-cal-ref" key={key}>
                    <div><strong>{label}</strong><small>T{tier + 1} · C{column + 1}{cell && " · " + cell.boxCode}</small></div>
                    {["x", "z"].map(axis => (
                      <MmInput key={axis} label={label + " " + axis.toUpperCase()} disabled={busy}
                        placeholder={measured(cell) ? formatMm(storedPoint(cell)[axis]) : "mm"}
                        value={marks[key]?.[axis]} onChange={value => updateMark(key, { ...marks[key], [axis]: value })} />
                    ))}
                    <button type="button" className="rail-button" aria-label={"Lấy vị trí " + label.toLowerCase()}
                      onClick={() => updateMark(key, pose)} disabled={blocked || !pose}>
                      <Crosshair size={15} aria-hidden="true" /> Lấy vị trí
                    </button>
                  </div>
                );
              })}
            </div>
            {count > 0 && draft?.session !== session && <p className="rail-note">Số mờ trong ô là tọa độ đã lưu.</p>}
            {draft?.session === session && plan.error && <p className="rail-warning">{plan.error}</p>}
            {plan.body && <div className="rail-actions">
              <button type="button" className="rail-button" onClick={() => setPreviewing(!previewing)}>
                {preview ? "Xem điểm đã lưu" : "Xem trước tọa độ"}
              </button>
              <button type="button" className="rail-button rail-button-primary" disabled={blocked || !slots.length}
                onClick={() => ask("grid")}><Save size={15} aria-hidden="true" /> Lưu {slots.length} điểm dừng</button>
            </div>}
            {limitsChanged && !limitError && <p className="rail-note">Lưu hành trình để áp dụng các mốc.</p>}
            {!confirm && <ActionMessage notice={save.notice} error={save.error} />}
          </div>
        </Panel>
      </div>

      <div className="rail-teach-points">
        <Panel title={preview ? "Xem trước tọa độ · chưa lưu" : "Điểm dừng từng hộp"}>
          {!slots.length ? <p className="rail-note">Dãy chưa có hộp để gán điểm dừng.</p> : (
            <div className="rail-stack">
              {preview ? <p className="rail-note">Đơn vị mm. Chỉ những ô có hộp mới được ghi tọa độ.</p> : (
                <div className="rack-cal-selection">
                  <div><strong>{slot.boxCode}</strong> · {cellName(slot.tier, slot.column)}
                    <small>{measured(slot) ? pointLabel(storedPoint(slot)) + " mm" : stopInfo(slot.stopStatus).label}</small>
                  </div>
                  <div className="rail-actions">
                    <button type="button" className="rail-button rail-button-primary" disabled={blocked || !measured(slot)}
                      onClick={() => motion.run(() => railService.moveToBox(rail.id, slot.boxId), "Camera đã tới hộp " + slot.boxCode + ".")}>
                      <LocateFixed size={15} aria-hidden="true" /> Đến hộp
                    </button>
                    <button type="button" className="rail-button" disabled={blocked || !pose}
                      onClick={() => save.run(() => railService.saveStop(rail.id, slot.boxId, pose.x, pose.z), "Đã ghi tâm hộp " + slot.boxCode + ".")}>
                      Ghi vị trí hiện tại
                    </button>
                    <button type="button" className="rail-button" disabled={busy || slot.stopX == null}
                      onClick={() => ask(slot.boxId)}>Xóa điểm</button>
                  </div>
                </div>
              )}
              <SlotGrid tiers={rail.tiers} columns={rail.columns} slots={slots} linkedToRow
                onSelect={cell => { if (preview) return; select(cell.slot.boxId); save.clear(); motion.clear(); }}
                renderCell={cell => {
                  const s = cell.slot;
                  if (!s) return { title: "Trống", label: cell.name + ", ô trống", disabled: true };
                  const p = preview?.get(s.boxId) || (measured(s) && storedPoint(s));
                  const line = p ? pointLabel(p) : stopInfo(s.stopStatus).label;
                  return {
                    title: s.boxCode, label: cell.name + ", " + s.boxCode + ", " + line,
                    selected: !preview && s.boxId === slot.boxId, disabled: busy || !!preview,
                    lines: [line], tone: preview ? "preview" : stopInfo(s.stopStatus).tone,
                  };
                }} />
              {!preview && <p className="rail-note">Chọn hộp rồi bấm Đến hộp để kiểm tra. Căn lại bằng mũi tên và ghi vị trí hiện tại nếu ảnh bị lệch.</p>}
            </div>
          )}
        </Panel>
      </div>
      {confirm && (
        <ConfirmModal title={confirm === "grid" ? "Lưu điểm dừng cho cả dãy?" : "Xóa điểm dừng?"}
          confirmLabel={confirm === "grid" ? "Áp dụng tọa độ" : "Xóa điểm dừng"}
          busy={save.busy} error={save.error} onClose={() => setConfirm("")} onConfirm={commit}>
          {confirm === "grid"
            ? "Thay tọa độ của " + slots.length + " hộp, kể cả các điểm đã chỉnh riêng. Camera sẽ đứng yên khi lưu."
            : "Chỉ xóa tọa độ đã lưu của " + slot?.boxCode + ". Hộp vẫn ở nguyên trên dãy."}
        </ConfirmModal>
      )}
    </div>
  );
}
RackCalibration.propTypes = { ...tabProps, focusBox: PropTypes.string };
