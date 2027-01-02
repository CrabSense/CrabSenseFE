// 2026-11-30 00:24 (+07): về gốc, dịch khung và hủy việc đang chạy (M03; dùng lại khi hiệu chuẩn).
// 2026-11-30 17:11 (+07): thêm nút mũi tên, chọn bước đi và nút "Đặt gốc tại đây".
// 2026-11-30 19:06 (+07): đảo chiều mũi tên; chọn tốc độ 1–100 mm/s trên panel.
// 2026-11-30 22:15 (+07): báo khi tốc độ vượt mức trục Z chạy được.
// 2026-11-30 22:25 (+07): xếp dọc bước đi, tốc độ, góc gốc để ô và ghi chú không lệch cột.
// 2026-11-30 22:58 (+07): thanh kéo tốc độ 1–100 % tự lưu khi thả; thêm chế độ chỉnh tay.
// 2026-11-30 23:04 (+07): thêm khung xem camera.
// 2026-12-01 10:38 (+07): thêm đi thẳng tới tọa độ X, Z (hai trục chạy cùng lúc).
// 2026-12-01 18:26 (+07): nhích quãng dài ở tốc độ thấp thì chờ mạch lâu hơn, không báo lỗi giữa đường.
import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { Panel } from "../../components/rails/RailPanels";
import railService from "../../services/railService";
import { useRailAction } from "../../components/rails/useRailData";
import { ActionMessage, ConfirmModal, Pill } from "../../components/rails/RailUi";
import SpeedSlider from "../../components/rails/SpeedSlider";
import CameraPreview from "../../components/rails/CameraPreview";
import LiveProgress, { RunHistory } from "./LiveProgress";
import {
  formatMm, jogBlockReason, jogPastFrame, JOG_STEP_MIN, jogStepCap, machineJog, motorMode,
  viewPose,
  padMoves, phaseInfo, jogWaitMs,
} from "../../components/rails/railModel";

const ARROWS = [
  ["up", "Đi lên", ArrowUp],
  ["left", "Qua trái", ArrowLeft],
  ["right", "Qua phải", ArrowRight],
  ["down", "Đi xuống", ArrowDown],
];

export default function MovePanel({ rail, reload, slots = [], motion, saving = false, showHistory = true, showPosition = true }) {
  const ownMotion = useRailAction(reload);
  const { busy, run, clear, error, notice } = motion || ownMotion;
  const linked = Boolean(rail.farmingRowId);
  const waitingForLimit = rail.currentPhase === "limit_wait";
  const [confirmHome, setConfirmHome] = useState(false);
  const homeAction = useRailAction(reload);
  const home = () => (waitingForLimit ? homeAction.run : run)(() => railService.home(rail.id), rail.limitsEnabled
    ? "Đã hoàn tất tự tìm gốc." : linked
      ? "Controller đã xác nhận gốc X 0, Z 0." : "Đã gửi lệnh về gốc. Chờ mạch báo xong.");
  const speedSave = useRailAction(reload);
  const motor = useRailAction(reload);
  const stop = useRailAction(reload);
  const limitAction = useRailAction(reload);
  const [step, setStep] = useState(10);
  const savedSpeed = rail.speedPercent ?? 20;
  const [speed, setSpeed] = useState(savedSpeed);
  // Giá trị đang chờ lưu và giá trị đã gửi gần nhất, để kéo liên tiếp không bị mất lần cuối.
  const queued = useRef(null);
  const sending = useRef(false);
  const lastSaved = useRef(savedSpeed);
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [confirmLimitOff, setConfirmLimitOff] = useState(false);
  const blocked = rail.controlDisabled || rail.enabled === false
    ? "Khung đang bị khóa điều khiển."
    : jogBlockReason(rail, true);
  const limitNames = [[1, "Trái"], [2, "Phải"], [4, "Dưới"], [8, "Trên"]];
  const homeMotionBlocked = waitingForLimit && !rail.controlDisabled && rail.enabled !== false
    ? jogBlockReason({ ...rail, currentKind: null }, true) : blocked;
  const homeBlocked = homeMotionBlocked || (rail.limitsEnabled === false && !rail.homed
    ? "Bật bảo vệ công tắc trước khi tự tìm gốc."
    : "");
  const limitPending = rail.currentKind?.startsWith("limits_");
  const sendLimit = action => limitAction.run(() => railService.setLimitSwitches(rail.id, action),
    "Đã gửi yêu cầu. Chờ ESP xác nhận rồi xem trạng thái bảo vệ bên dưới.");
  const mode = motorMode(rail);
  const changingMode = rail.currentKind === "release" || rail.currentKind === "hold";
  const stepMax = jogStepCap(rail.homed);
  const stepNow = Math.min(step, stepMax);
  const moves = padMoves(stepNow);
  useEffect(() => {
    lastSaved.current = savedSpeed;
    setSpeed(savedSpeed);
  }, [savedSpeed]);
  const pose = viewPose(rail);
  const seen = { ...rail, positionX: pose?.x, positionZ: pose?.z };
  const move = (moveAxis, value) => {
    const over = rail.limitsEnabled === true ? "" : jogPastFrame(seen, moveAxis, value);
    if (over) { run(() => Promise.reject(new Error(over))); return; }
    run(() => railService.jog(rail.id, moveAxis, machineJog(value), jogWaitMs(speed, moveAxis, value)),
      "ESP báo đã hoàn tất lệnh dịch trục " + moveAxis.toUpperCase() + ".");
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
  const position = showPosition && rail.homed && !rail.motorsReleased && pose
    ? "X " + formatMm(pose.x) + " mm, Z " + formatMm(pose.z) + " mm" : null;
  return (
    <Panel title="Điều khiển khung">
      <div className="rail-stack rail-move-compact">
        {(rail.currentKind || position) && <p className="rail-note" data-testid="current-job">
          {[rail.currentKind && phaseInfo(rail.currentPhase).label, position].filter(Boolean).join(" · ")}
        </p>}
        {["Delayed", "KioskDelayed"].includes(rail.connection?.state)
          ? <p className="rail-warning">Tín hiệu đang đến chậm.</p>
          : !rail.online && <p className="rail-warning">Mất kết nối.</p>}
        <section className="rail-motor" aria-label="Bảo vệ công tắc hành trình">
          <strong>Bảo vệ công tắc hành trình</strong>
          <p className="rail-note">Trạng thái ESP: {rail.limitsEnabled === true ? "Đang bật" : rail.limitsEnabled === false ? "Đang tắt" : "Chưa nhận được"}.</p>
          {!rail.online && rail.limitOpen != null && <p className="rail-note">Trạng thái lần cuối nhận từ ESP</p>}
          <div className="rail-actions" aria-label="Bốn công tắc biên">
            {limitNames.map(([bit, name]) => <Pill key={bit} tone={!rail.online || rail.limitOpen == null ? "neutral" : rail.limitOpen & bit ? "warn" : "ok"}>
              {name}: {rail.limitOpen == null ? "Chưa rõ" : rail.limitOpen & bit ? "Hở / chạm biên" : "Đóng"}
            </Pill>)}
          </div>
          {(rail.limitOpen ?? 0) !== 0 && rail.limitsEnabled === false && <p className="rail-warning">Bảo vệ NC đang tắt. Trạng thái biên vẫn được hiển thị; có thể điều khiển thủ công nhưng phải tự dừng trước cuối ray.</p>}
          {rail.limitsEnabled == null && <p className="rail-warning">Kiosk chưa gửi trạng thái công tắc từ ESP. Kiểm tra phiên bản firmware và kết nối.</p>}
          <div className="rail-actions">
            {rail.limitsEnabled !== true ? <button type="button" className="rail-button rail-button-primary"
              disabled={!rail.online || limitAction.busy || Boolean(rail.currentKind) || rail.limitOpen !== 0 || rail.limitsEnabled == null}
              onClick={() => sendLimit("on")}>Bật bảo vệ</button>
              : <button type="button" className="rail-button" disabled={!rail.online || limitAction.busy || Boolean(rail.currentKind)}
                onClick={() => setConfirmLimitOff(true)}>Tắt bảo vệ</button>}
          </div>
          {limitPending && <p className="rail-note">Đang chờ Kiosk gửi lệnh và ESP xác nhận.</p>}
          <ActionMessage error={limitAction.error} notice={limitAction.notice} />
        </section>
        <LiveProgress rail={rail} slots={slots} />
        {showHistory && <RunHistory rail={rail} />}
        {showHistory && rail.limitsEnabled && rail.homed && <p className="rail-note">Kích thước khung khai báo: X {formatMm(rail.maxX)} mm × Z {formatMm(rail.maxZ)} mm.</p>}

        {!linked && !rail.homed && !rail.currentKind && !rail.motorsReleased && (
          <p className="rail-warning">{rail.limitsEnabled ? "Chưa tìm gốc. Kiểm tra công tắc, rồi bấm Tự tìm gốc." : "NC đang tắt. Có thể điều khiển thủ công; tự dừng trước cuối ray. Bật NC để dùng tự tìm gốc."}</p>
        )}

        <div className="rail-move-tools">
          <CameraPreview rail={rail} />
          <div className="rail-motor" data-testid="motor-mode">
            <div className="rail-actions">
              <Pill tone={mode.tone}>{mode.label}</Pill>
              {rail.motorsReleased ? (
                <button type="button" className="rail-button rail-button-primary" disabled={motor.busy || changingMode || saving || busy || rail.controlDisabled || !rail.online}
                  onClick={() => motor.run(() => railService.setManualMode(rail.id, false), "Đã gửi lệnh khóa động cơ. Chờ mạch báo xong.")}>Khóa động cơ</button>
              ) : (
                <button type="button" className="rail-button" disabled={motor.busy || saving || busy || rail.controlDisabled || Boolean(rail.currentKind) || !rail.online}
                  onClick={() => { motor.clear(); setConfirmRelease(true); }}>Nhả động cơ · Chỉnh tay</button>
              )}
            </div>
            {rail.motorsReleased && (linked || !rail.limitsEnabled) && (
              <p className="rail-warning">{linked ? "Khóa động cơ rồi đưa ray về gốc." : "Mũi tên tắt. Đẩy tay rồi Đặt gốc."}</p>
            )}
          </div>
        </div>

        <div className="rail-move-main">
          <div className="rail-move-sliders">
            <div className="rail-speed">
              <div className="rail-speed-head">
                <span id="rail-jog-step-label">Bước</span>
                <label className="rail-speed-num">
                  <input type="number" min={JOG_STEP_MIN} max={stepMax} step="1" value={stepNow}
                    aria-labelledby="rail-jog-step-label"
                    onChange={event => {
                      clear();
                      const next = Number(event.target.value);
                      if (!Number.isFinite(next)) return;
                      setStep(Math.min(stepMax, Math.max(JOG_STEP_MIN, Math.round(next))));
                    }} />
                  <span>mm</span>
                </label>
              </div>
              <input type="range" min={JOG_STEP_MIN} max={stepMax} step="1" value={stepNow}
                aria-labelledby="rail-jog-step-label" aria-valuetext={stepNow + " milimét"}
                style={{ "--rail-speed-fill": ((stepNow - JOG_STEP_MIN) / (stepMax - JOG_STEP_MIN)) * 100 + "%" }}
                onChange={event => { clear(); setStep(Number(event.target.value)); }} />
            </div>
            <SpeedSlider value={speed} onChange={setSpeed} onCommit={saveSpeed} />
          </div>
          <div className="rail-move-hands">
            <div className="rail-pad" role="group" aria-label="Di chuyển khung bằng mũi tên">
              {ARROWS.map(([key, label, Icon]) => (
                <button key={key} type="button" className={"rail-button rail-pad-button rail-pad-" + key} aria-label={label}
                  disabled={busy || saving || motor.busy || Boolean(blocked)} onClick={() => move(moves[key].axis, moves[key].distance)}>
                  <Icon size={20} aria-hidden="true" />
                  <small>{moves[key].axis.toUpperCase()} {moves[key].distance > 0 ? "+" : "−"}{stepNow}</small>
                </button>
              ))}
            </div>
            <div className="rail-actions">
              <button type="button" className={"rail-button" + (linked ? " rail-button-primary" : "")}
                disabled={(busy && !waitingForLimit) || homeAction.busy || saving || motor.busy || Boolean(homeBlocked)}
                onClick={() => linked ? setConfirmHome(true) : home()}>{rail.limitsEnabled ? "Tự tìm gốc" : "Về gốc"}</button>
              <button type="button" className="rail-button rail-button-danger"
                onClick={() => stop.run(() => railService.cancel(rail.id), "Đã gửi yêu cầu dừng. Chờ mạch xác nhận đứng yên.")}>Dừng</button>
            </div>
          </div>
        </div>
        {(waitingForLimit || busy || homeBlocked) && (
          <p className="rail-warning">{waitingForLimit ? "Đang chờ công tắc đóng để tiếp tục." : busy ? "Đang chờ mạch." : homeBlocked}</p>
        )}
        <ActionMessage
          error={homeAction.error || error || speedSave.error || (confirmRelease ? "" : motor.error) || stop.error}
          notice={homeAction.notice || notice || speedSave.notice || motor.notice || stop.notice} />
      </div>
      {confirmHome && !homeBlocked && (
        <ConfirmModal title="Đưa ray về gốc?" confirmLabel="Bắt đầu về gốc" busy={homeAction.busy || (busy && !waitingForLimit)}
          onClose={() => setConfirmHome(false)}
          onConfirm={() => { setConfirmHome(false); home(); }}>
          Đảm bảo đường chạy của camera đang trống. Ray sẽ tạm dừng lịch chụp, về gốc và giữ lại điểm dừng đã lưu.
        </ConfirmModal>
      )}
      {confirmRelease && (
        <ConfirmModal title="Chuyển sang chỉnh tay?" confirmLabel="Nhả động cơ" busy={motor.busy} error={motor.error}
          onClose={() => setConfirmRelease(false)}
          onConfirm={async () => { if (await motor.run(() => railService.setManualMode(rail.id, true), "Đã gửi lệnh nhả động cơ. Chờ mạch báo xong.")) setConfirmRelease(false); }}>
          Đỡ camera và trục đứng trước khi bấm: động cơ nhả lực thì trục đứng có thể tụt xuống. Gốc sẽ mất, phải đặt gốc lại mới chụp tiếp.
        </ConfirmModal>
      )}
      {confirmLimitOff && (
        <ConfirmModal title="Tắt bảo vệ công tắc?" confirmLabel="Tắt bảo vệ" busy={limitAction.busy} error={limitAction.error}
          onClose={() => setConfirmLimitOff(false)}
          onConfirm={async () => { if (await sendLimit("off")) setConfirmLimitOff(false); }}>
          Khi tắt, ESP sẽ không dừng ray khi chạm công tắc hành trình. Chỉ thực hiện lúc động cơ đã ngừng và đang kiểm tra phần cứng.
        </ConfirmModal>
      )}
    </Panel>
  );
}
MovePanel.propTypes = {
  showHistory: PropTypes.bool, showPosition: PropTypes.bool,
  rail: PropTypes.object.isRequired, reload: PropTypes.func.isRequired, slots: PropTypes.array,
  motion: PropTypes.object, saving: PropTypes.bool,
};
