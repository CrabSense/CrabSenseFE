// 2026-12-01 14:21 (+07): cài relay bằng cách chọn controller, đầu ra và cảm biến có sẵn (thay cho ô gõ mã và JSON).
import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Cable, RefreshCw, Save, Unplug, X } from "lucide-react";

import rasService from "../../services/rasService";
import systemAdminService from "../../services/systemAdminService";
import { LINK_STATUS, autoRuleError, buildParamJson, commissionBlocker, isRailBoard, outputOptions, readAutoRule } from "./relayModel";

const field =
  "mt-1 w-full rounded-lg border border-[#38513B] bg-[#050806] px-3 py-2 text-sm text-[#F4F7F4] " +
  "outline-none focus:border-[#77FF00] disabled:opacity-50";
const button =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-[#38513B] px-3 py-2 text-sm " +
  "text-[#E3ECE4] hover:border-[#77FF00] disabled:cursor-not-allowed disabled:opacity-40";
const primary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#77FF00] px-4 py-2 text-sm font-semibold " +
  "text-[#050806] hover:bg-[#63E600] disabled:cursor-not-allowed disabled:opacity-40";
const warn = "rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200";
const STATUS_TEXT = { Verified: "Đã nghiệm thu đạt", Pending: "Chờ nghiệm thu", Disabled: "Khóa không cho dùng" };

export default function RelaySetup({ areaId, node, name, onClose, onChanged }) {
  const [controllers, setControllers] = useState(null);
  const [deviceId, setDeviceId] = useState(node.relayDeviceId || "");
  const [inventory, setInventory] = useState(null);
  const [revision, setRevision] = useState(0);
  const [channel, setChannel] = useState(String(node.relayChannel ?? ""));
  const [rule, setRule] = useState(() => readAutoRule(node.paramDefaultsJson));
  const [note, setNote] = useState("");
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState("Verified");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const abort = new AbortController();
    systemAdminService
      .getEdgeControllers(areaId, abort.signal)
      .then((rows) => { if (!abort.signal.aborted) setControllers(rows.filter((row) => !isRailBoard(row.deviceCode))); })
      .catch((err) => { if (!abort.signal.aborted) { setControllers([]); setError(err.message || "Không tải được danh sách controller."); } });
    return () => abort.abort();
  }, [areaId]);

  useEffect(() => {
    setInventory(null);
  }, [deviceId]);

  useEffect(() => {
    if (!deviceId) return undefined;
    const abort = new AbortController();
    systemAdminService
      .getControllerPorts(deviceId, abort.signal)
      .then((data) => { if (!abort.signal.aborted) setInventory(data); })
      .catch((err) => { if (!abort.signal.aborted) setError(err.message || "Không tải được đầu ra của controller."); });
    return () => abort.abort();
  }, [deviceId, revision]);

  const refresh = useCallback(() => { setError(""); setRevision((value) => value + 1); }, []);

  const current = { deviceId: node.relayDeviceId, channel: node.relayChannel };
  const outputs = outputOptions(inventory, node.id, current);
  const chosen = outputs.find((item) => item.channel === channel);
  const sensors = inventory?.sensors || [];
  const mappingChanged = deviceId !== (node.relayDeviceId || "") || channel !== String(node.relayChannel ?? "");
  const needsLock = mappingChanged && Boolean(inventory?.capabilityVersion) && inventory.hardwareControlDisabled !== true;
  const ruleError = autoRuleError(rule);
  const canSave = Boolean(inventory && chosen && !chosen.reason && !needsLock && !ruleError && !busy);
  const known = controllers?.some((row) => row.id === node.relayDeviceId);

  // Nghiệm thu chỉ áp dụng cho đầu ra đang lưu của thành phần này.
  const savedPort = !mappingChanged ? chosen?.port : null;
  const blocker = savedPort ? commissionBlocker(inventory, savedPort, result) : "";

  const act = async (task, message) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
      setNotice(message);
      await onChanged();
      refresh();
    } catch (err) {
      setError(err.message || "Thao tác thất bại.");
    } finally {
      setBusy(false);
    }
  };

  const save = (event) => {
    event.preventDefault();
    if (!canSave) return;
    if (mappingChanged && !window.confirm("Đã kiểm tra tải điện an toàn trước khi gán đầu ra này cho \"" + name + "\"? Đầu ra phải nghiệm thu lại.")) return;
    act(
      () => rasService.updateRelay(areaId, node.id, {
        relayDeviceId: deviceId,
        relayChannel: channel,
        paramDefaultsJson: buildParamJson(node.paramDefaultsJson, rule),
      }),
      mappingChanged ? "Đã lưu. Bước tiếp theo: nghiệm thu đầu ra ở bên dưới." : "Đã lưu cấu hình.",
    );
  };

  const unassign = () => {
    if (busy || !window.confirm("Bỏ relay của \"" + name + "\"? Thao tác này không tự tắt thiết bị thật.")) return;
    act(
      async () => {
        await rasService.updateRelay(areaId, node.id, { relayDeviceId: null, relayDeviceCode: null, relayChannel: null, paramDefaultsJson: null });
        setDeviceId("");
        setChannel("");
      },
      "Đã bỏ relay của thành phần này.",
    );
  };

  const commission = (event) => {
    event.preventDefault();
    if (!savedPort || blocker || !checked || !note.trim()) return;
    act(
      async () => {
        await systemAdminService.saveControllerCommissioning(deviceId, savedPort.id, {
          expectedConfigVersion: inventory.capabilityVersion,
          expectedStatus: savedPort.commissioningStatus,
          status: result,
          physicalCheckConfirmed: true,
          note: note.trim(),
        });
        setNote("");
        setChecked(false);
      },
      "Đã lưu kết quả nghiệm thu.",
    );
  };

  const sensorSelect = (side, label) => (
    <div className="grid grid-cols-[1fr_110px] gap-3">
      <label className="block text-sm">
        {label}
        <select className={field} disabled={busy || !inventory} value={rule[side + "Sensor"]}
          onChange={(event) => setRule({ ...rule, [side + "Sensor"]: event.target.value })}>
          <option value="">Không dùng</option>
          {rule[side + "Sensor"] && !sensors.some((item) => item.sensorCode === rule[side + "Sensor"]) && (
            <option value={rule[side + "Sensor"]}>{rule[side + "Sensor"]} · không còn trên controller này</option>
          )}
          {sensors.map((item) => <option key={item.id} value={item.sensorCode}>{item.sensorCode} · {item.sensorType}</option>)}
        </select>
      </label>
      <label className="block text-sm">
        Khi bằng
        <input type="number" step="any" className={field} disabled={busy || !rule[side + "Sensor"]}
          value={rule[side + "Value"]} onChange={(event) => setRule({ ...rule, [side + "Value"]: event.target.value })} />
      </label>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/70 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="relay-setup-title"
        className="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-xl border border-[#38513B] bg-[#0D1510] p-5 text-[#F4F7F4]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="relay-setup-title" className="flex items-center gap-2 text-lg font-semibold text-[#77FF00]">
              <Cable size={20} /> Cài relay
            </h2>
            <p className="mt-1 text-sm text-[#91A394]">{name}</p>
          </div>
          <button type="button" className={button} aria-label="Đóng" disabled={busy} onClick={onClose}><X size={17} /></button>
        </div>

        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <label className="block text-sm">
              Controller
              <select className={field} disabled={busy || !controllers} value={deviceId}
                onChange={(event) => { setDeviceId(event.target.value); setChannel(""); setError(""); setNotice(""); }}>
                <option value="">{controllers ? "Chọn controller" : "Đang tải…"}</option>
                {node.relayDeviceId && controllers && !known && <option value={node.relayDeviceId}>Controller đang gán</option>}
                {(controllers || []).map((row) => (
                  <option key={row.id} value={row.id}>{row.deviceCode} · {LINK_STATUS[row.linkStatus] || row.linkStatus}{row.kioskCode ? " · " + row.kioskCode : ""}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              Đầu ra relay
              <select className={field} disabled={busy || !inventory} value={channel}
                onChange={(event) => { setChannel(event.target.value); setError(""); setNotice(""); }}>
                <option value="">{deviceId && !inventory ? "Đang tải…" : "Chọn đầu ra"}</option>
                {outputs.map((item) => (
                  <option key={item.channel} value={item.channel} disabled={Boolean(item.reason)}>
                    {item.label}{item.reason ? " — " + item.reason : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {controllers && !controllers.length && (
            <p className={warn}>Khu này chưa có controller nào. Tạo Kiosk, bật CrabSenseKiosk và duyệt controller ở trang “Kiosk và controller”.</p>
          )}
          {inventory && !outputs.length && <p className={warn}>Controller chưa báo đầu ra relay nào.</p>}
          {needsLock && (
            <p className={warn}>Muốn đổi đầu ra thì máy chủ phải đang khóa điều khiển phần cứng. Nhờ người vận hành máy chủ bật khóa rồi tải lại.</p>
          )}

          <fieldset className="space-y-3 rounded-lg border border-[#24382A] p-3">
            <legend className="px-1 text-sm font-medium">Luật tự động (không bắt buộc)</legend>
            <p className="text-xs text-[#91A394]">Dùng khi Quản lý hoặc Nhân viên chuyển thiết bị sang chế độ tự động. Chỉ chọn được cảm biến nối với controller này và cùng hệ thống nước.</p>
            {sensorSelect("on", "Bật theo cảm biến")}
            {sensorSelect("off", "Tắt theo cảm biến")}
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" disabled={busy || (!rule.onSensor && !rule.offSensor)} checked={rule.firmwareInterlock}
                onChange={(event) => setRule({ ...rule, firmwareInterlock: event.target.checked })} />
              <span>Controller đã có khóa an toàn trong chương trình. Chưa đánh dấu thì chế độ tự động không chạy.</span>
            </label>
            {ruleError && <p className="text-xs text-red-400">{ruleError}</p>}
          </fieldset>

          <div className="flex flex-wrap gap-3">
            <button type="submit" className={primary} disabled={!canSave}><Save size={16} /> Lưu</button>
            <button type="button" className={button} disabled={busy || !deviceId} onClick={refresh}><RefreshCw size={16} /> Tải lại trạng thái</button>
            {node.hasRelay && (
              <button type="button" className={button + " text-red-400"} disabled={busy} onClick={unassign}><Unplug size={16} /> {node.relayDeviceId ? "Bỏ gán" : "Không dùng relay"}</button>
            )}
          </div>
        </form>

        {savedPort && node.relayDeviceId && (
          <form onSubmit={commission} className="space-y-3 border-t border-[#24382A] pt-4">
            <h3 className="text-sm font-semibold">Nghiệm thu đầu ra · {STATUS_TEXT[savedPort.commissioningStatus] || savedPort.commissioningStatus}</h3>
            <p className="text-xs text-[#91A394]">Ghi lại kết quả bạn đã kiểm tra tận nơi. Thao tác này không cấp điện. Chỉ đầu ra đã đạt mới bật được.</p>
            <label className="block text-sm">
              Kết quả
              <select className={field} disabled={busy} value={result} onChange={(event) => { setResult(event.target.value); setChecked(false); }}>
                {Object.entries(STATUS_TEXT).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              Ghi chú kiểm tra
              <textarea className={field} rows={2} maxLength={500} disabled={busy} value={note}
                placeholder="Đã kiểm tra dây, tải và bảo vệ điện" onChange={(event) => setNote(event.target.value)} />
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" disabled={busy} checked={checked} onChange={(event) => setChecked(event.target.checked)} />
              <span>Tôi đã kiểm tra thực tế và tải điện đang an toàn.</span>
            </label>
            {blocker && <p className={warn}>{blocker}</p>}
            <button type="submit" className={primary} disabled={busy || Boolean(blocker) || !checked || !note.trim()}>Lưu kết quả nghiệm thu</button>
          </form>
        )}

        {error && <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/5 p-3 text-sm text-red-400">{error}</p>}
        {notice && <p role="status" className="rounded-lg border border-[#77FF00]/40 bg-[#77FF00]/5 p-3 text-sm text-[#77FF00]">{notice}</p>}
      </div>
    </div>
  );
}

RelaySetup.propTypes = {
  areaId: PropTypes.string.isRequired,
  node: PropTypes.object.isRequired,
  name: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onChanged: PropTypes.func.isRequired,
};
