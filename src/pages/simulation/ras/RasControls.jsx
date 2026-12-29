import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Crosshair, LoaderCircle, LockKeyhole, Power } from "lucide-react";
import rasService from "../../../services/rasService";
import { signalText } from "./equipmentStatus.js";
import { commandPayload, controlGroups, controlState } from "./equipmentControls.js";
import { pumpStep } from "./controllerMotion.js";

const reasons = {
  unbound: ["Cổng theo dõi chưa khớp rơ-le của bể.", "Output does not match the tank relay."],
  unverified: ["Cổng chưa được nghiệm thu.", "Output has not been commissioned."],
  auto: ["Đang chạy ở chế độ tự động.", "Automatic mode is active."],
  unavailable: ["Chưa thể điều khiển.", "Control unavailable."],
};
const outcomes = {
  pending: ["Đã gửi, chờ Kiosk nhận lệnh", "Queued for Kiosk"],
  delivered: ["Kiosk đã nhận lệnh", "Delivered to Kiosk"],
  awaiting_report: ["Chờ tín hiệu đầu ra", "Waiting for output report"],
  confirmed: ["Đã xác nhận", "Confirmed"],
  mismatch: ["Tín hiệu khác với lệnh đã gửi", "Output differs from request"],
  failed: ["Lệnh thất bại", "Command failed"],
  timedout: ["Lệnh quá hạn", "Command timed out"],
  superseded: ["Lệnh đã được thay thế", "Command superseded"],
};

export default function RasControls({ diagram, readings, refreshOutputs, pumpSteps, chooseSpeed, en, selected, select }) {
  const [confirmation, setConfirmation] = useState(null);
  const [submission, setSubmission] = useState(null);
  const posting = useRef(false);
  const groups = controlGroups(diagram, en);
  const locked = diagram.hardwareControlDisabled || [...(readings?.values() ?? [])].some(r => r.control === "locked");
  const busy = submission?.sending;

  // Discard a confirmation when its observation is no longer actionable.
  // A later reconnect must not revive an old prompt for a physical device.
  useEffect(() => {
    if (!confirmation) return;
    const row = readings?.get(confirmation.id);
    if (diagram !== confirmation.diagram || row?.control !== "ready" ||
        row.state !== confirmation.state || row.channel !== confirmation.channel ||
        row.lastCommand?.id !== confirmation.lastId) {
      setConfirmation(null);
      return;
    }
    const timer = setTimeout(() => setConfirmation(null), Math.max(0, confirmation.expires - performance.now()));
    return () => clearTimeout(timer);
  }, [confirmation, diagram, readings]);

  async function submit(group, action) {
    if (posting.current || !action || !confirmation || confirmation.expires <= performance.now() ||
        controlState(diagram, group, readings, performance.now()).action !== action) return;
    posting.current = true;
    const id = group.machine.id;
    setConfirmation(null);
    setSubmission({ id, sending: true });
    let error;
    try {
      const payload = commandPayload(diagram, group.machine, action, crypto.randomUUID());
      await rasService.commandEquipment(diagram.areaId, id, payload, AbortSignal.timeout(10000));
    } catch (failure) {
      // A lost response is ambiguous. Read back the queue without replaying the POST.
      error = !failure.status || failure.status >= 500
        ? (en ? "No confirmation. Check the output before retrying." : "Chưa có xác nhận. Kiểm tra tín hiệu trước khi thử lại.")
        : en ? "Command rejected. Check the equipment and its output." : failure.message;
    } finally {
      await refreshOutputs();
      posting.current = false;
      setSubmission(error ? { id, error, lastId: confirmation.lastId } : null);
    }
  }

  return <>
    {!readings || locked ? (
      <p data-ras-interlock className="flex gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-950">
        <LockKeyhole size={15} className="mt-0.5 shrink-0" />
        {!readings
          ? en ? "Link a controller and select its outputs in RAS management." : "Vào Quản lý RAS để ghép bộ điều khiển và chọn cổng theo dõi."
          : en ? "Hardware control is locked. Monitoring only." : "Máy chủ đang khóa điều khiển phần cứng. Bạn vẫn có thể xem tín hiệu."}
      </p>
    ) : <p className="px-1 text-xs leading-5 text-slate-600">
      {en ? "Commands operate real equipment. Status comes from the controller." :
        "Lệnh tác động đến máy thật. Trạng thái do bộ điều khiển báo về."}
    </p>}
    {groups.map(group => {
      const { machine, node, drum, name } = group;
      const row = controlState(diagram, group, readings, performance.now());
      const continuous = row.state?.startsWith("supply_");
      const running = row.state === "on" || row.state === "supply_on";
      const known = running || row.state === "off" || row.state === "supply_off";
      const action = locked ? undefined : row.action;
      const label = running ? (en ? "Stop" : "Tắt") : (en ? "Start" : "Bật");
      const local = submission?.id === machine.id &&
        (submission.sending || submission.lastId === row.lastCommand?.id) ? submission : null;
      const pending = row.control === "busy" || local?.sending;
      const outcome = row.lastCommand?.status;
      const message = local?.error || (local?.sending ? (en ? "Sending…" : "Đang gửi lệnh…")
        : reasons[row.control]?.[+en] ?? outcomes[outcome]?.[+en]);
      const confirming = !!action && confirmation?.diagram === diagram && confirmation.id === machine.id &&
        confirmation.action === action && confirmation.channel === row.channel && confirmation.lastId === row.lastCommand?.id;
      const focused = selected === node.id;
      const adjustable = machine.speedLevels === 5 &&
        ["SOURCE_PUMP","SETTLING_PUMP"].includes(machine.controllerGroup);
      const step = pumpStep(pumpSteps?.[machine.controllerGroup]);
      return <div key={machine.id} data-ras-control={machine.controllerGroup}
        className={"rounded-xl border px-3 py-2.5 " + (focused ? "border-teal-500 bg-teal-50/60" :
          readings && !known ? "border-amber-400 bg-amber-50/50" : "border-slate-200")}>
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-pressed={focused} title={en ? "Focus camera" : "Xem cận cảnh"}
            onClick={() => { setConfirmation(null); select(focused ? {} : { nodeId: node.id }); }}
            className="min-w-0 text-left hover:text-teal-700">
            <span className="flex items-center gap-1.5 font-semibold"><Crosshair size={14} className="shrink-0 text-teal-700"/>{name}</span>
            <span className="mt-1 flex flex-wrap items-center gap-x-2 text-xs leading-5">
              <span data-output={row.state} className={"inline-flex items-center gap-1 font-medium " +
                (running ? "text-emerald-800" : known ? "text-slate-600" : "text-amber-800")}>
                <span className="size-1.5 rounded-full bg-current"/>{signalText(row.state, en)}
              </span>
              {row.channel && <span className="text-slate-500">{en ? "Channel" : "Kênh"} {row.channel}</span>}
            </span>
          </button>
          {!continuous && <button type="button" data-power={action ?? "disabled"} disabled={!action || busy || confirming}
            aria-label={label + " " + name}
            onClick={() => {
              setSubmission(null);
              setConfirmation({ diagram, id: machine.id, channel: row.channel, action,
                state: row.state, expires: row.expires, lastId: row.lastCommand?.id });
              select({ nodeId: node.id });
            }}
            className={"inline-flex min-h-9 min-w-[74px] shrink-0 items-center justify-center gap-1.5 rounded-lg border px-2 text-sm font-semibold " +
              "disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 " +
              (running ? "border-rose-200 bg-white text-rose-800 hover:bg-rose-50" : "border-teal-700 bg-teal-700 text-white hover:bg-teal-800")}>
            {pending ? <LoaderCircle size={15} className="animate-spin"/> : <Power size={15}/>}
            {known ? label : "—"}
          </button>}
        </div>
        {adjustable && <div role="group" aria-label={(en ? "Preview speed for " : "Cấp mô phỏng của ") + name}
          className="mt-2 border-t border-slate-200 pt-2">
          <div className="mb-1.5 flex items-center justify-between gap-1 text-xs">
            <span className="font-medium text-slate-700">{en ? "3D preview speed" : "Cấp mô phỏng 3D"}</span>
            <span className="tabular-nums text-slate-600">{step}/5</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[1,2,3,4,5].map(n => <button key={n} type="button" data-preview-step={n}
              aria-pressed={n === step} disabled={busy || !!confirmation}
              onClick={() => chooseSpeed(machine.controllerGroup, n)}
              className={"min-h-8 rounded-md border text-sm font-semibold disabled:opacity-60 " +
                (n === step ? "border-teal-700 bg-teal-700 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-teal-500")}>
              {n}
            </button>)}
          </div>
          <p className="mt-1.5 text-xs leading-4 text-slate-600">
            {readings && !running ? (en ? "Applied in 3D when the pump reports on." : "Áp dụng trên 3D khi bơm báo bật.") :
              (en ? "Only affects the water animation." : "Chỉ thay đổi dòng nước trên 3D.")}
          </p>
        </div>}
        {drum && <p className="mt-1 text-xs text-slate-600">{en ? "Motor and wash pump" : "Mô-tơ và bơm rửa dùng chung kênh"}</p>}
        {message && !confirming && <p role="status" data-command-status={outcome}
          className={"mt-1 text-xs leading-5 " + (local?.error || ["failed","mismatch","timedout"].includes(outcome) ?
            "text-red-700" : pending || outcome === "confirmed" ? "text-teal-800" : "text-amber-800")}>{message}</p>}
        {confirming && <div className="mt-2 border-t border-teal-200 pt-2">
          <p className="text-xs leading-5">{en ? label + " real equipment on channel " + row.channel + "?" :
            label + " thiết bị thật ở kênh " + row.channel + "?"}</p>
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" data-cancel-command className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              onClick={() => setConfirmation(null)}>{en ? "Cancel" : "Hủy"}</button>
            <button type="button" data-confirm-command disabled={busy} onClick={() => submit(group, action)}
              className={"rounded-lg px-3 py-2 text-xs font-semibold text-white " + (running ? "bg-rose-700" : "bg-teal-700")}>
              {(en ? "Confirm " : "Xác nhận ") + label.toLowerCase()}
            </button>
          </div>
        </div>}
      </div>;
    })}
  </>;
}

RasControls.propTypes = {
  pumpSteps:PropTypes.object, chooseSpeed:PropTypes.func.isRequired,
  diagram: PropTypes.object.isRequired, readings: PropTypes.instanceOf(Map), refreshOutputs: PropTypes.func.isRequired,
  en: PropTypes.bool.isRequired, selected: PropTypes.string, select: PropTypes.func.isRequired,
};
