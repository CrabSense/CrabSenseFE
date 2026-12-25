// 2026-12-03 15:15 (+07): thêm ô kích thước vật lý X và Z (mm) khi đăng ký và sửa khung; trước đây chỉ trại đặt được.
// 2026-11-30 00:23 (+07): biểu mẫu đăng ký và sửa khung ray (M01, M02).
// 2026-12-01 10:27 (+07): một bộ mạch gồm cả camera và TMC2209: chỉ gõ mã mạch, không phải tạo thiết bị hay gắn camera riêng.
// 2026-12-01 10:24 (+07): bỏ ô Kiosk — controller đã nối Kiosk; job ray theo mã thiết bị.
// 2026-12-02 23:45 (+07): Mã bộ mạch là danh sách các RailCam đang nối vào Kiosk của khu (làm mới 10 giây), vẫn nhập tay được mã khác.
// 2026-12-02 23:35 (+07): thêm lại ô chọn Kiosk: quản trị hệ thống ghép khung với Kiosk của khu (khu có đúng một Kiosk thì tự chọn khi đăng ký).
import { useCallback, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import railService from "../../../services/railService";
import systemAdminService from "../../../services/systemAdminService";
import useRailData, { useRailAction } from "../../../components/rails/useRailData";
import { ActionMessage, Field, RailModal } from "../../../components/rails/RailUi";
import { kioskLabel, pickedKiosk, usableKiosks } from "./railKiosk";
import { boardChoices, nextRailCode } from "./railBoards";
import { travelBody } from "../../../components/rails/railModel";

export default function RailForm({ rail, rails, areas, onClose, onSaved }) {
  const [form, setForm] = useState({
    areaId: rail?.farmingAreaId || "",
    rowId: rail?.farmingRowId ?? "",
    controllerCode: rail?.controllerCode || "",
    code: rail?.code,
    aiServiceId: null,
    kioskId: rail?.kioskId ?? undefined,
    maxX: rail?.maxX > 0 ? String(rail.maxX) : "",
    maxZ: rail?.maxZ > 0 ? String(rail.maxZ) : "",
  });
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const areaChanged = Boolean(rail && form.areaId !== rail.farmingAreaId);
  const areaMoveBlocked = areaChanged && rail.enabled;
  const changeArea = areaId => {
    setManual(false);
    const originalArea = areaId === rail?.farmingAreaId;
    setForm(current => ({ ...current, areaId, rowId: originalArea ? rail.farmingRowId ?? "" : "", controllerCode: originalArea ? rail.controllerCode || "" : "",
      kioskId: originalArea ? rail.kioskId ?? undefined : undefined }));
  };

  // Kiosk của khu đang chọn; đọc không được thì vẫn lưu khung, chỉ chưa ghép Kiosk.
  const loadKiosks = useCallback(async signal => ({
    areaId: form.areaId,
    items: form.areaId ? await railService.kiosks(form.areaId, signal) : [],
  }), [form.areaId]);
  const kioskData = useRailData(loadKiosks);
  const loadRows = useCallback(async signal => ({
    areaId: form.areaId,
    items: form.areaId ? await railService.rows(form.areaId, signal) : [],
  }), [form.areaId]);
  const rowData = useRailData(loadRows);
  const rows = rowData.data?.areaId === form.areaId ? rowData.data.items : [];
  const occupiedRows = new Set(rails.filter(item => item.id !== rail?.id).map(item => item.farmingRowId));
  const availableRows = rows.filter(row => !occupiedRows.has(row.id));

  const kioskItems = kioskData.data?.areaId === form.areaId ? kioskData.data.items : null;
  const kiosks = usableKiosks(kioskItems);
  // Bộ mạch RailCam đang nối vào Kiosk của khu, tự làm mới để thấy mạch vừa lên.
  const loadBoards = useCallback(async signal => ({
    areaId: form.areaId,
    items: form.areaId ? await systemAdminService.getEdgeControllers(form.areaId, signal) : [],
  }), [form.areaId]);
  const boardData = useRailData(loadBoards, 10000);
  const [manual, setManual] = useState(false);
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
  const kioskId = pickedKiosk(kioskItems, form.kioskId, adding || areaChanged);
  const { busy, run, error } = useRailAction();

  // Mạch đã gắn khung khác thì không gợi ý.
  const others = rails.filter(item => item.id !== rail?.id);
  const usedDevices = new Set(others.map(item => item.controllerDeviceId));
  const boards = boardData.data?.areaId === form.areaId ? boardData.data.items : [];
  const choices = boardChoices(boards, usedDevices, areaChanged ? "" : rail?.controllerCode,
    kioskId || (adding || areaChanged ? "" : undefined));
  const boardCode = form.controllerCode.trim();
  const selectedBoard = choices.some(item => item.code.toLowerCase() === boardCode.toLowerCase());
  const areaBindingReady = !areaChanged || Boolean(kioskId && selectedBoard);
  const canEnterManually = !areaChanged && (!adding || !kioskId);
  const usingManual = manual && canEnterManually;
  const railCode = form.code ?? nextRailCode(rails, form.areaId);
  const existingBoard = rail && !areaChanged && kioskId === (rail.kioskId || "")
    && boardCode.toLowerCase() === String(rail.controllerCode || "").toLowerCase();
  const ready = form.areaId && boardCode && railCode.trim() && areaBindingReady
    && (selectedBoard || usingManual || existingBoard) && (!adding || !kioskData.loading);
  const controllerSetupUrl = "/system/devices/kiosks?areaId=" + encodeURIComponent(form.areaId)
    + (kioskId ? "&kioskId=" + encodeURIComponent(kioskId) : "");
  const changeKiosk = id => {
    setManual(false);
    setForm(current => ({ ...current, kioskId: id,
      controllerCode: !areaChanged && id === (rail?.kioskId || "") ? rail?.controllerCode || "" : "" }));
  };
  const travel = travelBody(form.maxX, form.maxZ);
  const boardChanged = rail && boardCode.toLowerCase() !== String(rail.controllerCode || "").toLowerCase();

  const saveRow = async (id, previousRowId) => {
    const rowId = form.rowId || null;
    if (rowId === (previousRowId || null)) return "";
    try {
      await railService.setRow(id, rowId);
      return "";
    } catch (failure) {
      return "Đã lưu khung " + railCode + ", nhưng chưa cập nhật được dãy: " + failure.message;
    }
  };

  const submit = event => {
    event.preventDefault();
    if (!ready || travel.error || areaMoveBlocked) return;
    const links = {
      controllerCode: boardCode,
      code: railCode.trim(),
      // Danh sách Kiosk chưa đọc được thì giữ Kiosk đã ghép, không để lưu sớm làm mất liên kết.
      kioskId: (kioskData.loading || kioskData.error ? (areaChanged ? null : rail?.kioskId) : kioskId) || null,
      cameraDeviceId: areaChanged ? null : rail?.cameraDeviceId || null,
      ...travel.body,
    };
    run(async () => {
      if (rail) {
        if (areaChanged) {
          const movedId = await railService.movePlatformArea(rail.id, { ...links, farmingAreaId: form.areaId });
          const targetName = areas.find(area => area.farmingAreaId === form.areaId)?.areaName || "khu đã chọn";
          const historyNotice = movedId === rail.id ? "" : " Lịch sử chụp vẫn ở khu cũ.";
          const warning = await saveRow(movedId, null);
          onSaved(warning, "Đã chuyển khung " + links.code + " sang " + targetName + "." + historyNotice + " Chọn Đang khóa để xem khung ở khu mới.");
        } else {
          await railService.update(rail.id, links);
          const warning = await saveRow(rail.id, rail.farmingRowId);
          onSaved(warning, "Đã lưu khung " + links.code + ".");
        }
        return;
      }
      const railId = await railService.register({ farmingAreaId: form.areaId, ...links });
      let warning = await saveRow(railId, null);
      if (aiServiceId) {
        // Khung đã đăng ký xong; nối AI lỗi thì chỉ báo lại, không đăng ký lần nữa.
        try {
          const created = (await railService.platformList()).find(item => item.id === railId);
          if (!created) throw new Error("Không thấy khung vừa đăng ký.");
          await systemAdminService.assignAiCamera(aiServiceId, created.controllerDeviceId);
        } catch (failure) {
          warning += (warning ? " " : "") + "Đã đăng ký khung, nhưng chưa nối được dịch vụ AI: " + (failure?.message || "lỗi không rõ") +
            " Nối lại ở Quản lý dịch vụ AI, thẻ Phân bổ camera.";
        }
      }
      onSaved(warning, warning ? "" : "Đã đăng ký khung " + links.code + ".");
    });
  };

  const detach = () => {
    if (!rail?.controllerDeviceId) return;
    const message = "Gỡ " + rail.controllerCode + " khỏi khung " + rail.code + "? Lịch sử chụp vẫn được giữ."
      + (rail.enabled ? " Khung sẽ bị khóa và ẩn. Yêu cầu chụp đang chờ sẽ bị hủy." : "");
    if (!window.confirm(message)) return;
    run(async () => {
      await railService.detachController(rail.id, rail.controllerDeviceId);
      onSaved("", "Đã gỡ " + rail.controllerCode + " khỏi " + rail.code + ". Khung và lịch sử vẫn được giữ. Chọn Đang khóa để xem lại khung.");
    });
  };

  return (
    <RailModal title={rail ? "Sửa khung ray " + rail.code : "Đăng ký khung ray"} busy={busy} onClose={onClose}>
      <form onSubmit={submit} className="rail-stack">
        <div className="rail-form rail-form-start">
          <Field label="Khu nuôi" hint={rail ? "Kiosk thuộc cố định một khu. Chuyển khung cần Kiosk của khu đích." : null}>
            <select value={form.areaId} onChange={e => changeArea(e.target.value)} disabled={busy} required>
              <option value="">Chọn khu</option>
              {areas.map(area => <option key={area.farmingAreaId} value={area.farmingAreaId}>{area.areaName}</option>)}
            </select>
          </Field>
          <Field label="Dãy nuôi" hint={rowData.error ? "Chưa tải được danh sách dãy." : "Chỉ chọn dãy thuộc khu này và chưa gán khung khác."}>
            <select value={form.rowId} onChange={e => set("rowId", e.target.value)}
              disabled={busy || !form.areaId || rowData.loading || Boolean(rowData.error)}>
              <option value="">Chưa gán dãy</option>
              {form.rowId && !availableRows.some(row => row.id === form.rowId) &&
                <option value={form.rowId}>Dãy hiện tại</option>}
              {availableRows.map(row => <option key={row.id} value={row.id}>
                {[row.code, row.name].filter(Boolean).join(" · ")}
              </option>)}
            </select>
          </Field>
          <Field label="Mã khung ray" hint="Tối đa 40 ký tự.">
            <input value={railCode} maxLength={40} onChange={e => set("code", e.target.value)} placeholder={adding ? "Tự điền khi chọn khu" : "Nhập mã khung ray"} required />
          </Field>
          <Field label="Kiosk của khung" hint={kioskData.error ? "Chưa đọc được danh sách Kiosk." : "Kiosk điều phối khung này. Kiosk phải thuộc cùng khu."}>
            <select value={kioskId} onChange={e => changeKiosk(e.target.value)} disabled={busy || !form.areaId || !kiosks.length}>
              <option value="">Chưa ghép</option>
              {kiosks.map(kiosk => <option key={kiosk.id} value={kiosk.id}>{kioskLabel(kiosk)}</option>)}
            </select>
          </Field>
          <Field label="Mã bộ mạch (camera và động cơ)" hint={boardData.error ? "Chưa đọc được danh sách bộ mạch." : !kioskId && (adding || areaChanged) ? "Chọn Kiosk để xem bộ mạch đã gán." : !boardData.loading && !choices.length ? "Kiosk chưa có bộ mạch RailCam khả dụng." : "Chọn bộ mạch đã gán cho Kiosk."}>
            {usingManual ? (
              <input value={form.controllerCode} maxLength={100} onChange={e => set("controllerCode", e.target.value)}
                placeholder="Ví dụ RailCam-1A2B" disabled={!form.areaId} required autoComplete="off" />
            ) : (
              <select value={form.controllerCode} onChange={e => e.target.value === "__manual" ? (setManual(true), set("controllerCode", "")) : set("controllerCode", e.target.value)} disabled={!form.areaId} required>
                <option value="">{boardData.loading && kioskId ? "Đang tải bộ mạch…" : "Chọn bộ mạch"}</option>
                {choices.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
                {existingBoard && !selectedBoard && <option value={form.controllerCode}>{form.controllerCode}</option>}
                {canEnterManually && <option value="__manual">Nhập mã khác...</option>}
              </select>
            )}
          </Field>
          <Field label="Chiều dài trục X (mm)" hint="Hành trình vật lý ngang của khung. Để trống nếu chưa biết, trại sẽ dạy bốn góc sau.">
            <input inputMode="decimal" value={form.maxX} onChange={e => set("maxX", e.target.value)} placeholder="Ví dụ 630" autoComplete="off" />
          </Field>
          <Field label="Chiều cao trục Z (mm)" hint="Hành trình vật lý đứng của khung.">
            <input inputMode="decimal" value={form.maxZ} onChange={e => set("maxZ", e.target.value)} placeholder="Ví dụ 450" autoComplete="off" />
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
        {usingManual && <button className="rail-button" type="button" onClick={() => { setManual(false); set("controllerCode", ""); }}>Chọn từ danh sách</button>}
        {!areaChanged && kioskId && !boardData.loading && (!choices.length || boardData.error) &&
          <Link className="rail-link" to={controllerSetupUrl}>Mở Quản lý Kiosk</Link>}
        {areaChanged && (
          <div className="rail-warning">
            <strong>Chuẩn bị trước khi chuyển khu</strong>
            <p>{areaMoveBlocked ? "Khóa khung ở danh sách trước khi chuyển khu. " : ""}Gỡ hết hộp khỏi khung. Lịch sử chụp vẫn ở khu cũ.</p>
            <p>Chọn Kiosk của khu đích. Nếu mang theo mạch cũ, gỡ mạch khỏi khung, thu hồi và gỡ khỏi Kiosk cũ, rồi đổi khu của hồ sơ controller. Gắn mạch với Kiosk đích, chạy lệnh nối và duyệt lại.</p>
            {!areaBindingReady && <p>{!kioskId ? "Chưa chọn Kiosk đích." : "Chưa chọn được bộ mạch đã gắn với Kiosk đích."}</p>}
            <div className="rail-actions">
              <Link className="rail-button" to={controllerSetupUrl} target="_blank" rel="noopener noreferrer">Mở hướng dẫn nối Controller</Link>
              <button type="button" className="rail-button" onClick={boardData.reload} disabled={boardData.loading}>Làm mới bộ mạch</button>
            </div>
          </div>
        )}
        {boardChanged && (
          <p className="rail-warning">Đổi bộ mạch thì trại phải đặt gốc lại, và mạch mới cần nối lại dịch vụ AI.</p>
        )}
        {travel.error && <p role="alert" className="rail-alert">{travel.error}</p>}
        {rail && travel.body.maxX && (Number(travel.body.maxX) !== Number(rail.maxX) || Number(travel.body.maxZ) !== Number(rail.maxZ)) && (
          <p className="rail-warning">Đổi kích thước thì trại nên kiểm tra lại bốn góc và các điểm dừng của hộp.</p>
        )}
        {rail?.controllerDeviceId && (
          <div className="rail-actions">
            <button type="button" className="rail-button rail-button-danger" disabled={busy} onClick={detach}>{rail.enabled ? "Khóa và gỡ bộ mạch" : "Gỡ bộ mạch"}</button>
            {rail.enabled && <small>Khung sẽ được khóa khi gỡ mạch. Nếu đang chạy tác vụ, hãy đợi tác vụ kết thúc.</small>}
          </div>
        )}
        <ActionMessage error={error} />
        <div className="rail-actions rail-actions-end">
          <button type="button" className="rail-button" onClick={onClose} disabled={busy}>Đóng</button>
          <button type="submit" className="rail-button rail-button-primary" disabled={busy || !ready || areaMoveBlocked || Boolean(travel.error)}>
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
