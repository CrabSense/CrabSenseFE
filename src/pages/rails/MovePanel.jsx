// 2026-11-30 00:24 (+07): về gốc, dịch khung và hủy việc đang chạy (M03; dùng lại khi hiệu chuẩn).
// 2026-11-30 17:11 (+07): thêm nút mũi tên, chọn bước đi và nút "Đặt gốc tại đây".
// 2026-11-30 19:06 (+07): đảo chiều mũi tên; chọn tốc độ 1–100 mm/s trên panel.
// 2026-11-30 22:15 (+07): báo khi tốc độ vượt mức trục Z chạy được.
// 2026-11-30 22:25 (+07): xếp dọc bước đi, tốc độ, góc gốc để ô và ghi chú không lệch cột.
// 2026-11-30 22:58 (+07): thanh kéo tốc độ 1–100 % tự lưu khi thả; thêm chế độ chỉnh tay.
// 2026-11-30 23:04 (+07): thêm khung xem camera.
// 2026-12-01 10:38 (+07): thêm đi thẳng tới tọa độ X, Z (hai trục chạy cùng lúc).
import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { Panel } from "../../components/rails/RailPanels";
import railService from "../../services/railService";
import { useRailAction } from "../../components/rails/useRailData";
import { ActionMessage, ConfirmModal, Field, Pill } from "../../components/rails/RailUi";
import SpeedSlider from "../../components/rails/SpeedSlider";
import CameraPreview from "../../components/rails/CameraPreview";
import {
  checkJog, checkTarget, formatMm, jobLabel, jogBlockReason, JOG_STEPS, motorMode, moveBlockReason, ORIGIN_CORNERS,
  padMoves, phaseInfo,
} from "../../components/rails/railModel";

const CORNER_KEY = "crabsense.rail.originCorner";
const ARROWS = [
  ["up", "Đi lên", ArrowUp],
  ["left", "Qua trái", ArrowLeft],
  ["right", "Qua phải", ArrowRight],
  ["down", "Đi xuống", ArrowDown],
];

// Vị trí góc gốc chỉ để xếp mũi tên đúng chiều, nhớ riêng trên trình duyệt này.
function savedCorner() {
  try {
    const value = window.localStorage.getItem(CORNER_KEY);
    return ORIGIN_CORNERS[value] ? value : "bl";
  } catch {
    return "bl";
  }
}

export default function MovePanel({ rail, reload }) {
  const { busy, run, error, notice } = useRailAction(reload);
  const zero = useRailAction(reload);
  const speedSave = useRailAction(reload);
  const motor = useRailAction(reload);
  const goTo = useRailAction(reload);
  const [target, setTarget] = useState({ x: "", z: "" });
  const [axis, setAxis] = useState("x");
  const [distance, setDistance] = useState("10");
  const [step, setStep] = useState(10);
  const savedSpeed = rail.speedPercent ?? 20;
  const [speed, setSpeed] = useState(savedSpeed);
  // Giá trị đang chờ lưu và giá trị đã gửi gần nhất, để kéo liên tiếp không bị mất lần cuối.
  const queued = useRef(null);
  const sending = useRef(false);
  const lastSaved = useRef(savedSpeed);
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [corner, setCorner] = useState(savedCorner);
  const [confirmZero, setConfirmZero] = useState(false);
  const blocked = jogBlockReason(rail);
  const invalid = checkJog(distance);
  const mode = motorMode(rail);
  const changingMode = rail.currentKind === "release" || rail.currentKind === "hold";
  const moves = padMoves(corner, step);
  useEffect(() => {
    lastSaved.current = savedSpeed;
    setSpeed(savedSpeed);
  }, [savedSpeed]);
  const move = (moveAxis, value) => run(() => railService.jog(rail.id, moveAxis, value),
    "Đã gửi lệnh dịch trục " + moveAxis.toUpperCase() + " " + formatMm(value) + " mm.");
  const targetProblem = moveBlockReason(rail) || checkTarget(target.x, target.z, rail.maxX, rail.maxZ);
  const sendTo = event => {
    event.preventDefault();
    if (targetProblem) return;
    goTo.run(() => railService.moveTo(rail.id, Number(target.x), Number(target.z)),
      "Đã gửi lệnh tới X " + formatMm(Number(target.x)) + " mm, Z " + formatMm(Number(target.z)) + " mm.");
  };
  const jog = event => {
    event.preventDefault();
    if (blocked || invalid) return;
    move(axis, Number(distance));
  };
  const saveSpeed = async value => {
    queued.current = value;
    if (sending.current) return;
    sending.current = true;
    while (queued.current != null) {
      const next = queued.current;
      queued.current = null;
      if (next === lastSaved.current) continue;
      const saved = await speedSave.run(() => railService.saveCaptureSettings(rail.id, {
        speedPercent: next,
        settleMs: rail.settleMs,
        useIrLamp: rail.useIrLamp,
        retries: rail.captureRetries,
      }), "Đã đặt tốc độ " + next + "%. Áp dụng từ việc tiếp theo.");
      if (saved) lastSaved.current = next;
      else if (queued.current == null) setSpeed(lastSaved.current);
    }
    sending.current = false;
  };
  const chooseCorner = value => {
    setCorner(value);
    try { window.localStorage.setItem(CORNER_KEY, value); } catch { /* không lưu được thì thôi */ }
  };
  const position = !rail.homed || rail.positionX == null
    ? "chưa rõ" : "X " + formatMm(rail.positionX) + " mm, Z " + formatMm(rail.positionZ) + " mm";
  return (
    <Panel title="Điều khiển khung">
      <div className="rail-stack">
        <p className="rail-note" data-testid="current-job">
          Việc đang chạy: <strong>{jobLabel(rail.currentKind)}</strong>
          {rail.currentKind ? " · " + phaseInfo(rail.currentPhase).label : ""}
          {" · "}Vị trí: {position}
        </p>
        {!rail.online && <p className="rail-warning">Khung đang mất kết nối. Lệnh chỉ chạy khi Kiosk nhận được, quá 5 phút sẽ bị bỏ.</p>}
        {!rail.homed && !rail.currentKind && !rail.motorsReleased && (
          <p className="rail-warning">Khung chưa có gốc (mới mất điện, mất mạng hoặc lỗi). Dùng mũi tên đưa camera về vạch gốc rồi bấm &quot;Đặt gốc tại đây&quot;. Lúc này chưa chặn được vùng an toàn, gần mép hãy chọn bước nhỏ.</p>
        )}

        <CameraPreview rail={rail} />

        <div className="rail-motor" data-testid="motor-mode">
          <div className="rail-actions">
            <Pill tone={mode.tone}>{mode.label}</Pill>
            {rail.motorsReleased ? (
              <button type="button" className="rail-button rail-button-primary" disabled={motor.busy || changingMode || !rail.online}
                onClick={() => motor.run(() => railService.setManualMode(rail.id, false), "Đã gửi lệnh khóa động cơ. Chờ controller báo xong.")}>Khóa động cơ</button>
            ) : (
              <button type="button" className="rail-button" disabled={motor.busy || Boolean(rail.currentKind) || !rail.online}
                onClick={() => { motor.clear(); setConfirmRelease(true); }}>Chỉnh tay</button>
            )}
          </div>
          {rail.motorsReleased ? (
            <p className="rail-warning">Đẩy camera bằng tay tới vạch gốc rồi bấm &quot;Đặt gốc tại đây&quot; (controller tự khóa động cơ). Nút mũi tên và Về gốc đang tắt.</p>
          ) : (
            <p className="rail-note">Ngoài chế độ chỉnh tay, động cơ giữ lực khi còn nguồn. Đẩy mạnh quá sức giữ hoặc mất nguồn thì khung vẫn có thể xê dịch.</p>
          )}
          <ActionMessage error={confirmRelease ? "" : motor.error} notice={motor.notice} />
        </div>

        <div className="rail-stack">
          <fieldset className="rail-days">
            <legend>Mỗi lần bấm đi (mm)</legend>
            {JOG_STEPS.map(value => (
              <label key={value} className="rail-day">
                <input type="radio" name="rail-step" checked={step === value} onChange={() => setStep(value)} />{value}
              </label>
            ))}
          </fieldset>
          <SpeedSlider value={speed} onChange={setSpeed} onCommit={saveSpeed} />
          <ActionMessage error={speedSave.error} notice={speedSave.notice} />
          <Field label="Góc gốc nằm ở" hint="Mũi tên đi ngược thì đổi mục này.">
            <select value={corner} onChange={e => chooseCorner(e.target.value)}>
              {Object.entries(ORIGIN_CORNERS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
        </div>

        <div className="rail-pad" role="group" aria-label="Di chuyển khung bằng mũi tên">
          {ARROWS.map(([key, label, Icon]) => (
            <button key={key} type="button" className={"rail-button rail-pad-button rail-pad-" + key} aria-label={label}
              disabled={busy || Boolean(blocked)} onClick={() => move(moves[key].axis, moves[key].distance)}>
              <Icon size={22} aria-hidden="true" />
              <small>{moves[key].axis.toUpperCase()} {moves[key].distance > 0 ? "+" : "−"}{step}</small>
            </button>
          ))}
        </div>

        <div className="rail-actions">
          <button type="button" className="rail-button rail-button-primary" disabled={zero.busy || Boolean(rail.currentKind) || !rail.online}
            onClick={() => { zero.clear(); setConfirmZero(true); }}>Đặt gốc tại đây</button>
          <button type="button" className="rail-button" disabled={busy || rail.currentKind === "home" || Boolean(rail.motorsReleased)}
            onClick={() => run(() => railService.home(rail.id), "Đã gửi lệnh về gốc. Chờ controller báo xong.")}>Về gốc</button>
          <button type="button" className="rail-button rail-button-danger" disabled={busy || !rail.currentKind}
            onClick={() => run(() => railService.cancel(rail.id), "Đã hủy việc đang chạy.")}>Hủy việc đang chạy</button>
        </div>
        {rail.currentKind && rail.currentKind !== "home" && !rail.motorsReleased && <p className="rail-note">Về gốc được ưu tiên: bấm Về gốc sẽ hủy việc đang chạy.</p>}
        <ActionMessage error={confirmZero ? "" : zero.error} notice={zero.notice} />

        <form onSubmit={sendTo} className="rail-form" aria-label="Đi tới tọa độ">
          <Field label="Tới X (mm)">
            <input type="number" step="0.01" value={target.x} onChange={e => setTarget({ ...target, x: e.target.value })} />
          </Field>
          <Field label="Tới Z (mm)">
            <input type="number" step="0.01" value={target.z} onChange={e => setTarget({ ...target, z: e.target.value })} />
          </Field>
          <button type="submit" className="rail-button rail-button-primary" disabled={goTo.busy || Boolean(targetProblem)}>Đi tới điểm</button>
        </form>
        <p className="rail-note">{targetProblem || "Hai trục chạy cùng lúc, camera đi theo đường thẳng tới điểm."}</p>
        <ActionMessage error={goTo.error} notice={goTo.notice} />

        <form onSubmit={jog} className="rail-form">
          <Field label="Trục">
            <select value={axis} onChange={e => setAxis(e.target.value)}>
              <option value="x">X (ngang)</option>
              <option value="z">Z (dọc)</option>
            </select>
          </Field>
          <Field label="Quãng đi (mm)">
            <input type="number" step="0.1" value={distance} onChange={e => setDistance(e.target.value)} />
          </Field>
          <button type="submit" className="rail-button" disabled={busy || Boolean(blocked) || Boolean(invalid)}>Dịch khung</button>
        </form>
        <p className="rail-note">{blocked || invalid || "Số dương đi xa gốc, số âm đi về phía gốc."}</p>
        <ActionMessage error={error} notice={notice} />
        <p className="rail-note">Controller từ chối lệnh (ví dụ vượt giới hạn) thì lý do nằm ở thẻ Lịch sử chụp.</p>
        <p className="rail-warning">Hủy việc không phải nút dừng khẩn cấp. Cần dừng ngay thì ngắt nguồn động cơ.</p>
      </div>
      {confirmRelease && (
        <ConfirmModal title="Chuyển sang chỉnh tay?" confirmLabel="Nhả động cơ" busy={motor.busy} error={motor.error}
          onClose={() => setConfirmRelease(false)}
          onConfirm={async () => { if (await motor.run(() => railService.setManualMode(rail.id, true), "Đã gửi lệnh nhả động cơ. Chờ controller báo xong.")) setConfirmRelease(false); }}>
          Đỡ camera và trục đứng trước khi bấm: động cơ nhả lực thì trục đứng có thể tụt xuống. Gốc sẽ mất, phải đặt gốc lại mới chụp tiếp.
        </ConfirmModal>
      )}
      {confirmZero && (
        <ConfirmModal title="Đặt gốc tại vị trí này?" confirmLabel="Đặt gốc" busy={zero.busy} error={zero.error}
          onClose={() => setConfirmZero(false)}
          onConfirm={async () => { if (await zero.run(() => railService.setZero(rail.id), "Đã gửi lệnh đặt gốc. Chờ controller báo xong.")) setConfirmZero(false); }}>
          Kiểm tra camera đã nằm đúng vạch gốc và hai bên trục đứng ngang nhau. Vị trí hiện tại sẽ thành X 0, Z 0. Đặt sai chỗ thì mọi hộp bị chụp lệch.
        </ConfirmModal>
      )}
    </Panel>
  );
}
MovePanel.propTypes = { rail: PropTypes.object.isRequired, reload: PropTypes.func.isRequired };
