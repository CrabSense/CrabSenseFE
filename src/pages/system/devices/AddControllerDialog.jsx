import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import api from "../../../services/systemAdminService";
import { CONTROLLER_KINDS } from "../controllerGuide";

const field = "mt-1 w-full rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] px-3 py-2 text-sm";
const modes = [
  { id: "auto", label: "Đăng ký thiết bị", description: "Lấy mã, MAC và firmware từ mạch." },
  { id: "manual", label: "Tạo hồ sơ thủ công", description: "Chuẩn bị hồ sơ trước khi có mạch." },
];

export default function AddControllerDialog({ areas, onClose, onCreated, onProvision }) {
  const [mode, setMode] = useState("auto");
  const [kind, setKind] = useState("");
  const [areaId, setAreaId] = useState("");
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [kioskId, setKioskId] = useState("");
  const [kiosks, setKiosks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const preparationId = useRef("");
  const selectedKind = CONTROLLER_KINDS.find(item => item.key === kind);
  const usesKiosk = Boolean(selectedKind && (mode === "auto" || kind !== "sensor"));
  const area = areas.find(item => item.id === areaId && item.isActive);
  const kiosk = usesKiosk ? kiosks.find(item => item.id === kioskId) : undefined;

  useEffect(() => {
    if (!areaId || !usesKiosk) return;
    const abort = new AbortController();
    setLoading(true);
    api.getKiosks(areaId, abort.signal)
      .then(items => {
        if (!abort.signal.aborted) setKiosks(items.filter(item => item.status !== "Revoked"));
      })
      .catch(err => {
        if (!abort.signal.aborted) setError(err.message || "Không tải được Kiosk của khu này.");
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [areaId, usesKiosk]);

  function changeArea(value) {
    setAreaId(value);
    setKiosks([]);
    setKioskId("");
    setLoading(false);
    setError("");
  }

  function changeKind(value) {
    setKind(value);
    if (!usesKiosk || (mode === "manual" && value === "sensor") || !value) {
      setKiosks([]);
      setKioskId("");
      setLoading(false);
    }
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    if (lock.current || !area || !selectedKind) return;
    setError("");
    if (mode === "auto") {
      onProvision(area.id, kiosk?.id, kind);
      return;
    }

    lock.current = true;
    setBusy(true);
    try {
      preparationId.current ||= crypto.randomUUID();
      const created = await api.createDevice({
        preparationId: preparationId.current,
        deviceType: selectedKind.deviceType,
        prepareOnly: true,
        kioskId: kiosk?.id ?? null,
        name: name.trim() || null,
        farmingAreaId: area.id,
        installationLocation: location.trim() || null,
      });
      if (!created?.deviceCode) throw new Error("Backend chưa trả mã hồ sơ Controller.");
      onCreated(created.deviceCode);
    } catch (err) {
      setError(err.message || "Không tạo được hồ sơ Controller.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/60 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="controller-create-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#dcebe8] bg-white p-5">
        <header className="flex justify-between gap-3">
          <h2 id="controller-create-title" className="text-lg font-bold">Thêm Controller</h2>
          <button type="button" disabled={busy} onClick={onClose}>Đóng</button>
        </header>
        <div className="my-4 grid gap-2">
          {modes.map(item => (
            <button key={item.id} type="button" disabled={busy} aria-pressed={mode === item.id}
              onClick={() => {
                setMode(item.id);
                if (kind === "sensor" && item.id === "manual") {
                  setKiosks([]);
                  setKioskId("");
                  setLoading(false);
                }
                setError("");
              }}
              className={"rounded-xl border p-3 text-left " + (mode === item.id ? "border-[#147e75] bg-[#e5f3ee]" : "border-[#dcebe8]")}>
              <strong>{item.label}</strong>
              <p className="text-xs text-[#54747e]">{item.description}</p>
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-sm">Loại Controller *
            <select required className={field} disabled={busy} value={kind} onChange={event => changeKind(event.target.value)}>
              <option value="">Chọn loại Controller</option>
              {CONTROLLER_KINDS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
            </select>
          </label>
          <label className="block text-sm">Khu nuôi *
            <select required className={field} disabled={busy} value={areaId} onChange={event => changeArea(event.target.value)}>
              <option value="">Chọn khu nuôi</option>
              {areas.filter(item => item.isActive).map(item => <option key={item.id} value={item.id}>{item.name || item.code}</option>)}
            </select>
          </label>
          {usesKiosk && (
            <label className="block text-sm">{kind === "sensor" ? "Kiosk lấy cấu hình (không bắt buộc)" : "Kiosk tiếp nhận (không bắt buộc)"}
              <select className={field} disabled={busy || !areaId || loading} value={kioskId} onChange={event => setKioskId(event.target.value)}>
                <option value="">{loading ? "Đang tải Kiosk…" : "Chọn sau"}</option>
                {kiosks.map(item => <option key={item.id} value={item.id}>{item.code}{item.name ? " · " + item.name : ""}</option>)}
              </select>
            </label>
          )}
          {mode === "manual" ? <>
            <label className="block text-sm">Tên Controller
              <input maxLength={128} className={field} value={name} disabled={busy} onChange={event => setName(event.target.value)} />
            </label>
            <label className="block text-sm">Vị trí lắp đặt
              <input maxLength={200} className={field} value={location} disabled={busy} onChange={event => setLocation(event.target.value)} />
            </label>
            <p className="text-xs text-[#54747e]">Mỗi hồ sơ có một mã riêng. Với RailCam, mã này được giữ nguyên khi gán mạch.</p>
          </> : selectedKind && (
            <p className="text-xs text-[#54747e]">{kind === "sensor"
              ? "Cảm biến gửi dữ liệu trực tiếp lên máy chủ. Xem hướng dẫn kết nối ở bước tiếp theo."
              : kind === "rail" ? "RailCam dùng mã từ mạch. Nếu mạch khác đã dùng mã đó, hệ thống thêm hậu tố số."
                : "Màn tiếp theo mở hướng dẫn theo loại Controller đã chọn."}</p>
          )}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="system-secondary-button" disabled={busy} onClick={onClose}>Hủy</button>
            <button type="submit" className="system-primary-button" disabled={busy || !area || !selectedKind || (usesKiosk && loading)}>
              {busy ? "Đang lưu…" : mode === "auto" ? "Mở hướng dẫn kết nối" : "Tạo hồ sơ Controller"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

AddControllerDialog.propTypes = {
  areas: PropTypes.array.isRequired,
  onClose: PropTypes.func.isRequired,
  onCreated: PropTypes.func.isRequired,
  onProvision: PropTypes.func.isRequired,
};
