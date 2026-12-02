// 2026-12-01 13:45 (+07): quản trị viên trại thêm khung và chọn controller từ danh sách, không gõ mã controller, không duyệt riêng.
import { useState } from "react";
import PropTypes from "prop-types";
import { RefreshCw } from "lucide-react";
import railService from "../../services/railService";
import useRailData, { useRailAction } from "../../components/rails/useRailData";
import { ActionMessage, Field, RailModal } from "../../components/rails/RailUi";
import { boardLabel, boardsOfArea } from "../../components/rails/railModel";

/** Không truyền rail là thêm khung mới; truyền rail là đổi mã khung hoặc đổi controller. */
export default function RailForm({ rail, areas, defaultAreaId, onClose, onSaved }) {
  const adding = !rail;
  const [areaId, setAreaId] = useState(rail?.farmingAreaId || defaultAreaId || (areas.length === 1 ? areas[0].id : ""));
  const [code, setCode] = useState(rail?.code || "");
  const [picked, setPicked] = useState(rail?.controllerDeviceId || "");
  // Controller vừa nối Kiosk tự hiện ra khi hộp thoại đang mở.
  const boards = useRailData(railService.boards, 5000);
  const { busy, run, error } = useRailAction();

  const free = boardsOfArea(boards.data, areaId);
  const options = [
    ...(rail ? [{ id: rail.controllerDeviceId, label: (rail.controllerCode || "Controller hiện tại") + " (đang dùng)" }] : []),
    ...free.map(board => ({ id: board.deviceId, label: boardLabel(board) })),
  ];
  // Đang thêm mà khu chỉ có một controller trống thì chọn sẵn.
  const chosen = options.some(item => item.id === picked) ? picked : adding && options.length === 1 ? options[0].id : "";
  const changed = rail && (code.trim() !== rail.code || chosen !== rail.controllerDeviceId);
  const ready = areaId && code.trim() && chosen && (adding || changed);
  const swapping = rail && chosen && chosen !== rail.controllerDeviceId;

  const submit = event => {
    event.preventDefault();
    if (!ready) return;
    run(async () => {
      if (adding) {
        const railId = await railService.register({ farmingAreaId: areaId, controllerDeviceId: chosen, code: code.trim() });
        onSaved({ railId, areaId, notice: "Đã thêm khung " + code.trim() + ". Tiếp theo: xếp hộp vào ô, rồi đặt gốc ở thẻ Hiệu chuẩn." });
        return;
      }
      await railService.update(rail.id, {
        controllerDeviceId: chosen,
        code: code.trim(),
        kioskId: swapping ? null : rail.kioskId || null,
        cameraDeviceId: swapping ? null : rail.cameraDeviceId || null,
      });
      onSaved({ railId: rail.id, areaId, notice: swapping ? "Đã đổi controller. Hãy đặt gốc lại ở thẻ Hiệu chuẩn." : "Đã lưu khung " + code.trim() + "." });
    });
  };

  return (
    <RailModal title={adding ? "Thêm khung ray" : "Sửa khung " + rail.code} busy={busy} onClose={onClose}>
      <form onSubmit={submit} className="rail-stack">
        <div className="rail-form rail-form-start">
          <Field label="Khu nuôi" hint={adding ? null : "Chuyển khu ở mục Khung chạy ở đâu."}>
            <select value={areaId} onChange={e => { setAreaId(e.target.value); setPicked(""); }} disabled={!adding} required>
              <option value="">Chọn khu</option>
              {areas.map(area => <option key={area.id} value={area.id}>{area.name}</option>)}
            </select>
          </Field>
          <Field label="Khung này dùng controller nào" hint="Chỉ hiện controller khung ray đã nối Kiosk của khu và chưa gắn khung nào.">
            <select value={chosen} onChange={e => setPicked(e.target.value)} disabled={!areaId || !options.length} required>
              <option value="">{!areaId ? "Chọn khu trước" : options.length ? "Chọn controller" : "Chưa có controller trống"}</option>
              {options.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </Field>
          <Field label="Mã khung ray" hint="Tên để phân biệt các khung, tối đa 40 ký tự.">
            <input value={code} maxLength={40} onChange={e => setCode(e.target.value)} placeholder="Ví dụ RAY-A01" required />
          </Field>
        </div>
        {areaId && boards.data && !free.length && (
          <p className="rail-note">Khu này chưa thấy controller nào đang trống. Cấp nguồn cho controller và nối với Kiosk của khu, vài giây sau nó tự hiện ở đây.</p>
        )}
        {swapping && <p className="rail-warning">Đổi controller thì phải đặt gốc lại.</p>}
        <ActionMessage error={error || boards.error} />
        <div className="rail-actions rail-actions-end">
          <button type="button" className="rail-button" onClick={boards.reload} disabled={busy}><RefreshCw size={15} aria-hidden="true" />Tìm lại controller</button>
          <button type="button" className="rail-button" onClick={onClose} disabled={busy}>Đóng</button>
          <button type="submit" className="rail-button rail-button-primary" disabled={busy || !ready}>
            {busy ? "Đang lưu..." : adding ? "Thêm khung" : "Lưu thay đổi"}
          </button>
        </div>
      </form>
    </RailModal>
  );
}

RailForm.propTypes = {
  rail: PropTypes.object,
  areas: PropTypes.array.isRequired,
  defaultAreaId: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
};
