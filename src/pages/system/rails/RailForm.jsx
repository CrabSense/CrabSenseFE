// 2026-11-30 00:23 (+07): biểu mẫu đăng ký và sửa khung ray (M01, M02).
import { useCallback, useState } from "react";
import PropTypes from "prop-types";
import railService from "../../../services/railService";
import useRailData, { useRailAction } from "../../../components/rails/useRailData";
import { ActionMessage, Field, RailModal } from "../../../components/rails/RailUi";

export default function RailForm({ rail, rails, areas, onClose, onSaved }) {
  const [form, setForm] = useState({
    areaId: rail?.farmingAreaId || "",
    controllerDeviceId: rail?.controllerDeviceId || "",
    code: rail?.code || "",
    farmingRowId: rail?.farmingRowId || "",
    kioskId: rail?.kioskId || "",
  });
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const changeArea = areaId => setForm(current => ({ ...current, areaId, controllerDeviceId: "", farmingRowId: "", kioskId: "" }));

  const load = useCallback(async signal => {
    if (!form.areaId) return { devices: [], kiosks: [], rows: [] };
    const [devices, kiosks, rows] = await Promise.all([
      railService.devices(signal), railService.kiosks(form.areaId, signal), railService.rows(form.areaId, signal),
    ]);
    return { devices: devices.filter(device => device.farmingAreaId === form.areaId), kiosks, rows };
  }, [form.areaId]);
  const options = useRailData(load);
  const { busy, run, error } = useRailAction();

  // Bộ điều khiển và dãy đã gắn khung khác thì không cho chọn.
  const others = rails.filter(item => item.id !== rail?.id);
  const usedDevices = new Set(others.map(item => item.controllerDeviceId));
  const usedRows = new Set(others.map(item => item.farmingRowId).filter(Boolean));
  const ready = form.areaId && form.controllerDeviceId && form.code.trim();

  const submit = event => {
    event.preventDefault();
    if (!ready) return;
    const links = {
      controllerDeviceId: form.controllerDeviceId,
      code: form.code.trim(),
      farmingRowId: form.farmingRowId || null,
      kioskId: form.kioskId || null,
      cameraDeviceId: rail?.cameraDeviceId || null,
    };
    run(async () => {
      const result = rail
        ? await railService.update(rail.id, links)
        : await railService.register({ farmingAreaId: form.areaId, ...links });
      onSaved(rail ? rail.id : result);
    });
  };

  return (
    <RailModal title={rail ? "Sửa khung ray " + rail.code : "Đăng ký khung ray"} busy={busy} onClose={onClose}>
      <form onSubmit={submit} className="rail-stack">
        <div className="rail-form rail-form-start">
          <Field label="Khu nuôi" hint={rail ? "Không đổi được khu của khung đã đăng ký." : null}>
            <select value={form.areaId} onChange={e => changeArea(e.target.value)} disabled={Boolean(rail)} required>
              <option value="">Chọn khu</option>
              {areas.map(area => <option key={area.farmingAreaId} value={area.farmingAreaId}>{area.areaName}</option>)}
            </select>
          </Field>
          <Field label="Mã khung ray" hint="Tối đa 40 ký tự.">
            <input value={form.code} maxLength={40} onChange={e => set("code", e.target.value)} placeholder="Ví dụ RAY-A01" required />
          </Field>
          <Field label="Bộ điều khiển (ESP32)" hint={form.areaId && !options.loading && !options.data?.devices.length ? "Khu này chưa có thiết bị. Thêm ở trang Quản lý thiết bị." : null}>
            <select value={form.controllerDeviceId} onChange={e => set("controllerDeviceId", e.target.value)} disabled={!form.areaId} required>
              <option value="">Chọn thiết bị</option>
              {(options.data?.devices || []).map(device => (
                <option key={device.id} value={device.id} disabled={usedDevices.has(device.id)}>
                  {device.deviceCode}{device.deviceType ? " · " + device.deviceType : ""}{usedDevices.has(device.id) ? " (đã gắn khung khác)" : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Dãy (không bắt buộc)">
            <select value={form.farmingRowId} onChange={e => set("farmingRowId", e.target.value)} disabled={!form.areaId}>
              <option value="">Không gắn dãy</option>
              {(options.data?.rows || []).map(row => (
                <option key={row.id} value={row.id} disabled={usedRows.has(row.id)}>
                  {row.code} · {row.name}{usedRows.has(row.id) ? " (đã có khung)" : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Kiosk (không bắt buộc)" hint={form.areaId && !options.loading && !options.data?.kiosks.length ? "Khu này chưa khai báo Kiosk." : null}>
            <select value={form.kioskId} onChange={e => set("kioskId", e.target.value)} disabled={!form.areaId}>
              <option value="">Chưa ghép Kiosk</option>
              {(options.data?.kiosks || []).map(kiosk => <option key={kiosk.id} value={kiosk.id}>{kiosk.code}{kiosk.name ? " · " + kiosk.name : ""}</option>)}
            </select>
          </Field>
        </div>
        {rail && form.controllerDeviceId !== rail.controllerDeviceId && (
          <p className="rail-warning">Đổi bộ điều khiển thì khung phải về gốc lại.</p>
        )}
        <ActionMessage error={error || options.error} />
        <div className="rail-actions rail-actions-end">
          <button type="button" className="rail-button" onClick={onClose} disabled={busy}>Đóng</button>
          <button type="submit" className="rail-button rail-button-primary" disabled={busy || !ready}>
            {busy ? "Đang lưu..." : rail ? "Lưu thay đổi" : "Đăng ký"}
          </button>
        </div>
      </form>
    </RailModal>
  );
}

RailForm.propTypes = {
  rail: PropTypes.object,
  rails: PropTypes.array.isRequired,
  areas: PropTypes.array.isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
};
