// 2026-11-30 00:24 (+07): về gốc, dịch khung và hủy việc đang chạy (M03; dùng lại khi hiệu chuẩn).
// 2026-11-30 17:11 (+07): thêm nút mũi tên, chọn bước đi và nút "Đặt gốc tại đây".
// 2026-11-30 19:06 (+07): đảo chiều mũi tên; chọn tốc độ 1–100 mm/s trên panel.
// 2026-11-30 22:15 (+07): báo khi tốc độ vượt mức trục Z chạy được.
// 2026-11-30 22:25 (+07): xếp dọc bước đi, tốc độ, góc gốc để ô và ghi chú không lệch cột.
import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { Panel } from "../../../components/system/SystemChrome";
import railService from "../../../services/railService";
import { useRailAction } from "../../../components/rails/useRailData";
import { ActionMessage, ConfirmModal, Field } from "../../../components/rails/RailUi";
import {
  checkJog, checkJogSpeed, formatMm, jobLabel, jogBlockReason, JOG_STEPS, ORIGIN_CORNERS, padMoves, phaseInfo, speedNote,
} from "../../../components/rails/railModel";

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
  const [axis, setAxis] = useState("x");
  const [distance, setDistance] = useState("10");
  const [step, setStep] = useState(10);
  const [speed, setSpeed] = useState(String(rail.speedMmPerSec ?? 10));
  const [corner, setCorner] = useState(savedCorner);
  const [confirmZero, setConfirmZero] = useState(false);
  const blocked = jogBlockReason(rail);
  const invalid = checkJog(distance);
  const speedInvalid = checkJogSpeed(speed);
  const moves = padMoves(corner, step);
  useEffect(() => { setSpeed(String(rail.speedMmPerSec ?? 10)); }, [rail.speedMmPerSec]);
  const move = (moveAxis, value) => run(() => railService.jog(rail.id, moveAxis, value),
    "Đã gửi lệnh dịch trục " + moveAxis.toUpperCase() + " " + formatMm(value) + " mm.");
  const jog = event => {
    event.preventDefault();
    if (blocked || invalid) return;
    move(axis, Number(distance));
  };
  const applySpeed = event => {
    event.preventDefault();
    if (speedInvalid) return;
    speedSave.run(() => railService.saveCaptureSettings(rail.id, {
      speedMmPerSec: Number(speed),
      settleMs: rail.settleMs,
      useIrLamp: rail.useIrLamp,
      retries: rail.captureRetries,
    }), "Đã đặt tốc độ " + speed + " mm/s.");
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
        {!rail.homed && !rail.currentKind && (
          <p className="rail-warning">Khung chưa có gốc (mới mất điện, mất mạng hoặc lỗi). Dùng mũi tên đưa camera về vạch gốc rồi bấm &quot;Đặt gốc tại đây&quot;. Lúc này chưa chặn được vùng an toàn, gần mép hãy chọn bước nhỏ.</p>
        )}

        <div className="rail-stack">
          <fieldset className="rail-days">
            <legend>Mỗi lần bấm đi (mm)</legend>
            {JOG_STEPS.map(value => (
              <label key={value} className="rail-day">
                <input type="radio" name="rail-step" checked={step === value} onChange={() => setStep(value)} />{value}
              </label>
            ))}
          </fieldset>
          <form onSubmit={applySpeed} className="rail-form" style={{ margin: 0 }}>
            <Field label="Tốc độ (mm/s)" hint="Từ 1 đến 100. Bấm Đặt tốc độ rồi mới jog.">
              <input type="number" min="1" max="100" step="1" value={speed} onChange={e => setSpeed(e.target.value)} />
            </Field>
            <button type="submit" className="rail-button" disabled={speedSave.busy || Boolean(speedInvalid)}>Đặt tốc độ</button>
          </form>
          {speedInvalid && <p className="rail-note">{speedInvalid}</p>}
          {!speedInvalid && speedNote(speed) && <p className="rail-note">{speedNote(speed)}</p>}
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
          <button type="button" className="rail-button rail-button-primary" disabled={zero.busy || Boolean(blocked) || !rail.online}
            onClick={() => { zero.clear(); setConfirmZero(true); }}>Đặt gốc tại đây</button>
          <button type="button" className="rail-button" disabled={busy || rail.currentKind === "home"}
            onClick={() => run(() => railService.home(rail.id), "Đã gửi lệnh về gốc. Chờ mạch báo xong.")}>Về gốc</button>
          <button type="button" className="rail-button rail-button-danger" disabled={busy || !rail.currentKind}
            onClick={() => run(() => railService.cancel(rail.id), "Đã hủy việc đang chạy.")}>Hủy việc đang chạy</button>
        </div>
        {rail.currentKind && rail.currentKind !== "home" && <p className="rail-note">Về gốc được ưu tiên: bấm Về gốc sẽ hủy việc đang chạy.</p>}
        <ActionMessage error={confirmZero ? "" : zero.error} notice={zero.notice} />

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
        <p className="rail-note">Mạch từ chối lệnh (ví dụ vượt giới hạn) thì lý do nằm ở thẻ Lịch sử chụp.</p>
        <p className="rail-warning">Hủy việc không phải nút dừng khẩn cấp. Cần dừng ngay thì ngắt nguồn động cơ.</p>
      </div>
      {confirmZero && (
        <ConfirmModal title="Đặt gốc tại vị trí này?" confirmLabel="Đặt gốc" busy={zero.busy} error={zero.error}
          onClose={() => setConfirmZero(false)}
          onConfirm={async () => { if (await zero.run(() => railService.setZero(rail.id), "Đã gửi lệnh đặt gốc. Chờ mạch báo xong.")) setConfirmZero(false); }}>
          Kiểm tra camera đã nằm đúng vạch gốc và hai bên trục đứng ngang nhau. Vị trí hiện tại sẽ thành X 0, Z 0. Đặt sai chỗ thì mọi hộp bị chụp lệch.
        </ConfirmModal>
      )}
    </Panel>
  );
}
MovePanel.propTypes = { rail: PropTypes.object.isRequired, reload: PropTypes.func.isRequired };
