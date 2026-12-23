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
import LiveProgress from "./LiveProgress";
import {
  formatMm, jobLabel, jogBlockReason, jogPastFrame, JOG_STEP_MIN, jogStepCap, machineJog, motorMode,
  moveBlockReason, rackHomeBlock, viewPose,
  padMoves, phaseInfo, jogWaitMs,
} from "../../components/rails/railModel";

const ARROWS = [
  ["up", "Đi lên", ArrowUp],
  ["left", "Qua trái", ArrowLeft],
  ["right", "Qua phải", ArrowRight],
  ["down", "Đi xuống", ArrowDown],
];

export default function MovePanel({ rail, reload, slots = [], motion, saving = false }) {
  const ownMotion = useRailAction(reload);
  const { busy, run, clear, error, notice } = motion || ownMotion;
  const linked = Boolean(rail.farmingRowId);
  const [confirmHome, setConfirmHome] = useState(false);
  const home = () => run(() => railService.home(rail.id), rail.limitsEnabled
    ? "Đã hoàn tất tự tìm gốc và đo khung." : linked
      ? "Controller đã xác nhận gốc X 0, Z 0." : "Đã gửi lệnh về gốc. Chờ mạch báo xong.");
  const zero = useRailAction(reload);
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
  const [confirmZero, setConfirmZero] = useState(false);
  const [confirmLimitOff, setConfirmLimitOff] = useState(false);
  const blocked = linked ? moveBlockReason(rail) : jogBlockReason(rail);
  const homeBlocked = linked ? rackHomeBlock(rail) : (!rail.online ? "Mất kết nối." : jogBlockReason(rail));
  const switchBlocked = rail.limitsEnabled === true && (rail.limitOpen ?? 0) !== 0;
  const limitNames = [[1, "Trái"], [2, "Phải"], [4, "Dưới"], [8, "Trên"]];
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
    const over = jogPastFrame(seen, moveAxis, value);
    if (over) { run(() => Promise.reject(new Error(over))); return; }
    if (linked) {
      const target = { ...pose, [moveAxis]: Number((pose[moveAxis] + value).toFixed(2)) };
      run(() => railService.moveTo(rail.id, target.x, target.z), "Camera đã tới X " + formatMm(target.x) + " · Z " + formatMm(target.z) + " mm.");
    } else {
      run(() => railService.jog(rail.id, moveAxis, machineJog(value), jogWaitMs(speed, moveAxis, value)),
        "Khung đã dịch trục " + moveAxis.toUpperCase() + " " + formatMm(value) + " mm.");
    }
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
  const position = !pose
    ? "chưa rõ" : "X " + formatMm(pose.x) + " mm, Z " + formatMm(pose.z) + " mm";
  return (
    <Panel title="Điều khiển khung">
      <div className="rail-stack rail-move-compact">
        <p className="rail-note" data-testid="current-job">
          {jobLabel(rail.currentKind)}{rail.currentKind ? " · " + phaseInfo(rail.currentPhase).label : ""} · {position}
        </p>
        {!rail.online && <p className="rail-warning">Mất kết nối.</p>}
        <section className="rail-motor" aria-label="Bảo vệ công tắc hành trình">
          <strong>Bảo vệ công tắc hành trình</strong>
          <p className="rail-note">Trạng thái ESP: {rail.limitsEnabled === true ? "Đang bật" : rail.limitsEnabled === false ? "Đang tắt" : "Chưa nhận được"}. Khi bật, ESP tự dừng tại biên; khi tắt, vẫn điều khiển được nhưng không có bảo vệ biên.</p>
          <div className="rail-actions" aria-label="Bốn công tắc biên">
            {limitNames.map(([bit, name]) => <Pill key={bit} tone={rail.limitOpen == null ? "neutral" : rail.limitOpen & bit ? "warn" : "ok"}>
              {name}: {rail.limitOpen == null ? "Chưa rõ" : rail.limitOpen & bit ? "Hở / chạm biên" : "Đóng"}
            </Pill>)}
          </div>
          {switchBlocked && <p className="rail-alert">Bảo vệ NC đang bật và có biên hở/chạm. ESP khóa chạy; khi tắt bảo vệ, nút điều khiển sẽ dùng được nhưng ray không tự dừng tại biên.</p>}
          {(rail.limitOpen ?? 0) !== 0 && rail.limitsEnabled === false && <p className="rail-warning">Bảo vệ NC đang tắt. Trạng thái biên vẫn được hiển thị; có thể điều khiển thủ công nhưng phải tự dừng trước cuối ray.</p>}
          {rail.limitsEnabled == null && <p className="rail-warning">Kiosk chưa gửi trạng thái công tắc từ ESP. Kiểm tra phiên bản firmware và kết nối.</p>}
          <div className="rail-actions">
            {rail.limitsEnabled !== true ? <button type="button" className="rail-button rail-button-primary"
              disabled={!rail.online || limitAction.busy || Boolean(rail.currentKind) || rail.limitOpen !== 0 || rail.limitsEnabled == null}
              onClick={() => sendLimit("on")}>Bật bảo vệ</button>
              : <button type="button" className="rail-button" disabled={!rail.online || limitAction.busy || Boolean(rail.currentKind)}
                onClick={() => setConfirmLimitOff(true)}>Tắt bảo vệ</button>}
            {rail.limitsEnabled === true && <button type="button" className="rail-button"
              disabled={!rail.online || limitAction.busy || Boolean(rail.currentKind) || rail.limitOpen !== 0}
              onClick={() => sendLimit("reset")}>Xóa lỗi công tắc</button>}
          </div>
          {limitPending && <p className="rail-note">Đang chờ Kiosk gửi lệnh và ESP xác nhận.</p>}
          <ActionMessage error={limitAction.error} notice={limitAction.notice} />
        </section>
        <LiveProgress rail={rail} slots={slots} />
        {switchBlocked && rail.limitsEnabled === true && <p className="rail-alert">ESP đã khóa chuyển động do công tắc biên. Nút Dừng vẫn dùng được.</p>}
        {rail.limitsEnabled && rail.homed && <p className="rail-note">Khổ ray đo từ công tắc: X {formatMm(rail.maxX)} mm × Z {formatMm(rail.maxZ)} mm. Mỗi đầu chừa vùng an toàn 5 mm.</p>}
        {rail.currentKind === "home" && rail.limitsEnabled && <p className="rail-note">Mạch đang tự tìm gốc và đo khổ ray. Giữ nút Dừng sẵn nếu hướng chạy không đúng.</p>}
        {!linked && !rail.homed && !rail.currentKind && !rail.motorsReleased && (
          <p className="rail-warning">{rail.limitsEnabled ? "Chưa tìm gốc. Kiểm tra bốn công tắc đóng, rồi bấm Tự tìm gốc và đo khung." : "NC đang tắt. Có thể điều khiển thủ công; tự dừng trước cuối ray. Bật NC để dùng tự tìm gốc."}</p>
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
                  disabled={busy || saving || motor.busy || Boolean(blocked) || switchBlocked} onClick={() => move(moves[key].axis, moves[key].distance)}>
                  <Icon size={20} aria-hidden="true" />
                  <small>{moves[key].axis.toUpperCase()} {moves[key].distance > 0 ? "+" : "−"}{stepNow}</small>
                </button>
              ))}
            </div>
            <div className="rail-actions">
              {!linked && !rail.limitsEnabled && <button type="button" className="rail-button rail-button-primary" disabled={zero.busy || Boolean(rail.currentKind) || !rail.online || switchBlocked}
                onClick={() => { zero.clear(); setConfirmZero(true); }}>Đặt gốc</button>}
              <button type="button" className={"rail-button" + (linked ? " rail-button-primary" : "")}
                disabled={busy || saving || motor.busy || Boolean(homeBlocked) || switchBlocked}
                onClick={() => linked ? setConfirmHome(true) : home()}>{rail.limitsEnabled ? "Tự tìm gốc và đo khung" : "Về gốc"}</button>
              <button type="button" className="rail-button rail-button-danger"
                onClick={() => stop.run(() => railService.cancel(rail.id), "Đã gửi yêu cầu dừng. Chờ mạch xác nhận đứng yên.")}>Dừng</button>
            </div>
          </div>
        </div>
        {(busy || blocked) && (
          <p className="rail-warning">{busy ? "Đang chờ mạch." : blocked}</p>
        )}
        <ActionMessage
          error={error || speedSave.error || (confirmRelease ? "" : motor.error) || (confirmZero ? "" : (zero.error || stop.error))}
          notice={notice || speedSave.notice || motor.notice || zero.notice || stop.notice} />
      </div>
      {confirmHome && !homeBlocked && !switchBlocked && (
        <ConfirmModal title="Đưa ray về gốc?" confirmLabel="Bắt đầu về gốc" busy={busy}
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
      {confirmZero && !linked && !rail.limitsEnabled && (
        <ConfirmModal title="Đặt gốc tại vị trí này?" confirmLabel="Đặt gốc" busy={zero.busy} error={zero.error}
          onClose={() => setConfirmZero(false)}
          onConfirm={async () => { if (await zero.run(() => railService.setZero(rail.id), "Đã gửi lệnh đặt gốc. Chờ mạch báo xong.")) setConfirmZero(false); }}>
          Kiểm tra camera đã nằm đúng vạch gốc và hai bên trục đứng ngang nhau. Vị trí hiện tại sẽ thành X 0, Z 0. Đặt sai chỗ thì mọi hộp bị chụp lệch.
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
  rail: PropTypes.object.isRequired, reload: PropTypes.func.isRequired, slots: PropTypes.array,
  motion: PropTypes.object, saving: PropTypes.bool,
};
