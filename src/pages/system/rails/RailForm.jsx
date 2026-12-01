// 2026-11-30 00:23 (+07): biểu mẫu đăng ký và sửa khung ray (M01, M02).
// 2026-11-30 23:52 (+07): bỏ ô chọn dãy, dãy do quản trị viên trại chọn.
// 2026-12-01 13:09 (+07): chọn mạch rảnh đang kết nối; không gõ mã để tự tạo thiết bị.
// 2026-12-01 10:24 (+07): bỏ ô Kiosk — controller đã nối Kiosk; job ray theo mã thiết bị.
import { useCallback, useState } from "react";
import PropTypes from "prop-types";
import railService from "../../../services/railService";
import systemAdminService from "../../../services/systemAdminService";
import useRailData, { useRailAction } from "../../../components/rails/useRailData";
import { checkLimits, idleBoards } from "../../../components/rails/railModel";
import { ActionMessage, Field, RailModal } from "../../../components/rails/RailUi";

export default function RailForm({ rail, rails, areas, onClose, onSaved }) {
  const [form, setForm] = useState({
    areaId: rail?.farmingAreaId || "",
    controllerCode: rail?.controllerCode || "",
    code: rail?.code || "",
    maxX: rail?.maxX > 0 ? String(rail.maxX) : "",
    maxZ: rail?.maxZ > 0 ? String(rail.maxZ) : "",
    aiServiceId: null,
  });
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const changeArea = areaId => setForm(current => ({ ...current, areaId, controllerCode: "" }));

  const load = useCallback(async signal => {
    if (!form.areaId) return { devices: [] };
    const devices = await railService.devices(signal);
    return { devices: devices.filter(device => !device.farmingAreaId || device.farmingAreaId === form.areaId) };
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

  const others = rails.filter(item => item.id !== rail?.id);
  const boards = idleBoards(options.data?.devices || [], others, {
    areaId: form.areaId,
    currentDeviceId: rail?.controllerDeviceId,
  });
  const boardCode = form.controllerCode.trim();
  const travelError = checkLimits(form.maxX, form.maxZ);
  const ready = form.areaId && boardCode && form.code.trim() && !travelError;
  const boardChanged = rail && boardCode.toLowerCase() !== String(rail.controllerCode || "").toLowerCase();

  const submit = event => {
    event.preventDefault();
    if (!ready) return;
    const travel = { maxX: Number(form.maxX), maxZ: Number(form.maxZ) };
    const links = {
      controllerCode: boardCode,
      code: form.code.trim(),
      // Giữ Kiosk đã ghép (nếu có); đăng ký mới không bắt chọn lại.
      kioskId: rail?.kioskId || null,
      cameraDeviceId: rail?.cameraDeviceId || null,
      ...travel,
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
          <Field label="Rộng X (mm)" hint="Hành trình ngang, ví dụ 800.">
            <input type="number" min="21" step="1" value={form.maxX} onChange={e => set("maxX", e.target.value)} required />
          </Field>
          <Field label="Cao Z (mm)" hint="Hành trình đứng, ví dụ 800.">
            <input type="number" min="21" step="1" value={form.maxZ} onChange={e => set("maxZ", e.target.value)} required />
          </Field>
          <Field label="Mã bộ mạch (camera và động cơ)" hint={!form.areaId ? "Chọn khu trước." : options.loading ? "Đang đọc mạch…" : boards.length ? "Chỉ hiện mạch rảnh, đang kết nối, thuộc khu này hoặc chưa gán khu." : "Không có mạch rảnh đang kết nối. Ghép Kiosk rồi chờ mạch báo online."}>
            <select value={form.controllerCode} onChange={e => set("controllerCode", e.target.value)} disabled={!form.areaId || (!boards.length && !boardCode)} required>
              <option value="">{boards.length ? "Chọn mạch rảnh" : "Không có mạch rảnh"}</option>
              {boardCode && !boards.some(device => device.deviceCode === boardCode) && (
                <option value={boardCode}>{boardCode} · đang dùng</option>
              )}
              {boards.map(device => (
                <option key={device.id} value={device.deviceCode}>{device.deviceCode}{device.id === rail?.controllerDeviceId ? " · đang dùng" : ""}</option>
              ))}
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
        {travelError && <p className="rail-note">{travelError}</p>}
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
