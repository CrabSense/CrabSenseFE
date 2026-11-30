// 2026-11-30 00:24 (+07): M05 cài đặt chụp.
// 2026-11-30 22:15 (+07): báo khi tốc độ vượt mức trục Z chạy được.
import { useState } from "react";
import { Panel } from "../../../components/system/SystemChrome";
import railService from "../../../services/railService";
import { useRailAction } from "../../../components/rails/useRailData";
import { ActionMessage, Field } from "../../../components/rails/RailUi";
import { checkCaptureSettings, MAX_RETRIES, speedNote } from "../../../components/rails/railModel";
import { tabProps } from "./railProps";

export default function SettingsTab({ rail, reload }) {
  // Chỉ nạp một lần khi mở thẻ, để làm mới tự động không ghi đè giá trị đang gõ.
  const [form, setForm] = useState({
    speedMmPerSec: String(rail.speedMmPerSec), settleMs: String(rail.settleMs),
    useIrLamp: rail.useIrLamp, retries: String(rail.captureRetries),
  });
  const { busy, run, error, notice } = useRailAction(reload);
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const invalid = checkCaptureSettings(form);
  const submit = event => {
    event.preventDefault();
    if (invalid) return;
    run(() => railService.saveCaptureSettings(rail.id, {
      speedMmPerSec: Number(form.speedMmPerSec), settleMs: Number(form.settleMs),
      useIrLamp: form.useIrLamp, retries: Number(form.retries),
    }), "Đã lưu cài đặt chụp. Áp dụng từ việc tiếp theo.");
  };
  return (
    <Panel title="Cài đặt chụp">
      <form onSubmit={submit} className="rail-stack">
        <div className="rail-form rail-form-start">
          <Field label="Tốc độ di chuyển (mm/s)" hint="Từ 1 đến 200."><input type="number" min="1" max="200" value={form.speedMmPerSec} onChange={e => set("speedMmPerSec", e.target.value)} /></Field>
          <Field label="Chờ ổn định trước khi chụp (ms)" hint="Từ 0 đến 5000."><input type="number" min="0" max="5000" step="50" value={form.settleMs} onChange={e => set("settleMs", e.target.value)} /></Field>
          <Field label="Số lần thử lại khi chụp lỗi" hint={"Tối đa " + MAX_RETRIES + " lần."}>
            <select value={form.retries} onChange={e => set("retries", e.target.value)}>
              {Array.from({ length: MAX_RETRIES + 1 }, (_, value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </Field>
        </div>
        <label className="rail-check"><input type="checkbox" checked={form.useIrLamp} onChange={e => set("useIrLamp", e.target.checked)} />Bật đèn hồng ngoại khi chụp</label>
        {!invalid && speedNote(form.speedMmPerSec) && <p className="rail-note">{speedNote(form.speedMmPerSec)}</p>}
        <ActionMessage error={invalid || error} notice={notice} />
        <div className="rail-actions">
          <button type="submit" className="rail-button rail-button-primary" disabled={busy || Boolean(invalid)}>{busy ? "Đang lưu..." : "Lưu cài đặt"}</button>
        </div>
      </form>
    </Panel>
  );
}
SettingsTab.propTypes = tabProps;
