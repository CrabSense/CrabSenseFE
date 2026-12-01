// 2026-11-30 00:23 (+07): biểu mẫu đăng ký và sửa khung ray (M01, M02).
// 2026-11-30 23:52 (+07): bỏ ô chọn dãy, dãy do quản trị viên trại chọn.
// 2026-12-01 10:27 (+07): một bộ mạch gồm cả camera và TMC2209: chỉ gõ mã mạch, không phải tạo thiết bị hay gắn camera riêng.
import { useCallback, useState } from "react";
import PropTypes from "prop-types";
import railService from "../../../services/railService";
import systemAdminService from "../../../services/systemAdminService";
import useRailData, { useRailAction } from "../../../components/rails/useRailData";
import { ActionMessage, Field, RailModal } from "../../../components/rails/RailUi";

export default function RailForm({ rail, rails, areas, onClose, onSaved }) {
  const [form, setForm] = useState({
    areaId: rail?.farmingAreaId || "",
    controllerCode: rail?.controllerCode || "",
    code: rail?.code || "",
    kioskId: rail?.kioskId || "",
    aiServiceId: null,
  });
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const changeArea = areaId => setForm(current => ({ ...current, areaId, controllerCode: "", kioskId: "" }));

  const load = useCallback(async signal => {
    if (!form.areaId) return { devices: [], kiosks: [] };
    const [devices, kiosks] = await Promise.all([railService.devices(signal), railService.kiosks(form.areaId, signal)]);
    return { devices: devices.filter(device => !device.farmingAreaId || device.farmingAreaId === form.areaId), kiosks };
  }, [form.areaId]);
  const options = useRailData(load);
  // Chỉ lúc đăng ký mới hỏi dịch vụ AI; đọc không được thì vẫn đăng ký được khung.
  const adding = !rail;
  const loadServices = useCallback(async signal => {
    if (!adding) return [];
    const services = await systemAdminService.getAiServices(signal);
    return services.filter(service => service.isEnabled !== false);
  }, [adding]);
  const ai = useRailData(loadServices);
  const services = ai.data || [];
  const aiServiceId = form.aiServiceId ?? (services.length === 1 ? services[0].id : "");
  const { busy, run, error } = useRailAction();

  // Mạch đã gắn khung khác thì không gợi ý.
  const others = rails.filter(item => item.id !== rail?.id);
  const usedDevices = new Set(others.map(item => item.controllerDeviceId));
  const boardCode = form.controllerCode.trim();
  const ready = form.areaId && boardCode && form.code.trim();
  const boardChanged = rail && boardCode.toLowerCase() !== String(rail.controllerCode || "").toLowerCase();

  const submit = event => {
    event.preventDefault();
    if (!ready) return;
    const links = {
      controllerCode: boardCode,
      code: form.code.trim(),
      kioskId: form.kioskId || null,
      cameraDeviceId: rail?.cameraDeviceId || null,
    };
    run(async () => {
      if (rail) {
        await railService.update(rail.id, links);
        onSaved("");
        return;
      }
      const railId = await railService.register({ farmingAreaId: form.areaId, ...links });
      let warning = "";
      if (aiServiceId) {
        // Khung đã đăng ký xong; nối AI lỗi thì chỉ báo lại, không đăng ký lần nữa.
        try {
          const created = (await railService.platformList()).find(item => item.id === railId);
          if (!created) throw new Error("Không thấy khung vừa đăng ký.");
          await systemAdminService.assignAiCamera(aiServiceId, created.controllerDeviceId);
        } catch (failure) {
          warning = "Đã đăng ký khung, nhưng chưa nối được dịch vụ AI: " + (failure?.message || "lỗi không rõ") +
            " Nối lại ở Quản lý dịch vụ AI, thẻ Phân bổ camera.";
        }
      }
      onSaved(warning);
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
          <Field label="Mã bộ mạch (camera và động cơ)" hint="Dạng RailCam-XXXX, hiện khi gõ status qua cáp. Mạch chưa có trong hệ thống thì được thêm khi lưu.">
            <input value={form.controllerCode} maxLength={100} list="rail-boards" onChange={e => set("controllerCode", e.target.value)}
              placeholder="Ví dụ RailCam-1A2B" disabled={!form.areaId} required autoComplete="off" />
          </Field>
          <datalist id="rail-boards">
            {(options.data?.devices || []).filter(device => !usedDevices.has(device.id)).map(device => <option key={device.id} value={device.deviceCode} />)}
          </datalist>
          <Field label="Kiosk (không bắt buộc)" hint={form.areaId && !options.loading && !options.data?.kiosks.length ? "Khu này chưa khai báo Kiosk." : null}>
            <select value={form.kioskId} onChange={e => set("kioskId", e.target.value)} disabled={!form.areaId}>
              <option value="">Chưa ghép Kiosk</option>
              {(options.data?.kiosks || []).map(kiosk => <option key={kiosk.id} value={kiosk.id}>{kiosk.code}{kiosk.name ? " · " + kiosk.name : ""}</option>)}
            </select>
          </Field>
          {adding && (
            <Field label="Dịch vụ AI nhận ảnh của khung" hint={ai.error ? "Chưa đọc được dịch vụ AI, nối sau ở Quản lý dịch vụ AI." : !ai.loading && !services.length ? "Chưa có dịch vụ AI đang bật." : "Chọn dịch vụ nhận diện cua lột. Ảnh vẫn được lưu khi chưa nối."}>
              <select value={aiServiceId} onChange={e => set("aiServiceId", e.target.value)} disabled={!services.length}>
                <option value="">Chưa nối</option>
                {services.map(service => <option key={service.id} value={service.id}>{service.name}{service.modelName ? " · " + service.modelName : ""}</option>)}
              </select>
            </Field>
          )}
        </div>
        {boardChanged && (
          <p className="rail-warning">Đổi bộ mạch thì trại phải đặt gốc lại, và mạch mới cần nối lại dịch vụ AI.</p>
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
