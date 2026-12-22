import { useCallback, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Box, Cable, Move3d, RefreshCw, Trash2 } from "lucide-react";
import { ActionMessage, ConfirmModal, Field, Pill, RailModal } from "../../components/rails/RailUi";
import useRailData, { useRailAction } from "../../components/rails/useRailData";
import useSelectedArea from "../../hooks/useSelectedArea";
import { rowFrame, frameSize } from "../../lib/rowFrame";
import railService from "../../services/railService";
import farmManagementService from "../../services/farmManagementService";

const axes = [
  ["offsetXmm", "Ngang", -80, 80],
  ["offsetYmm", "Ra trước", 0, 150],
  ["offsetZmm", "Cao", -100, 100],
];

function Offsets({ rail = {} }) {
  return <fieldset>
    <legend className="mb-2 text-sm font-semibold text-[#153b56]">Độ lệch so với vị trí chuẩn (mm)</legend>
    <div className="grid grid-cols-3 gap-3">
      {axes.map(([key, name, min, max]) => <Field key={key} label={name} hint={min + " đến " + max}>
        <input name={key} type="number" required step="0.01" min={min} max={max} defaultValue={rail[key] ?? 0}/>
      </Field>)}
    </div>
  </fieldset>;
}
Offsets.propTypes = { rail: PropTypes.object };

function readOffset(form) {
  const data = new FormData(form);
  return Object.fromEntries(axes.map(([key]) => [key, Number(data.get(key))]));
}

export function CreateSimulationRail({ areas, rails, selectedAreaId, onSaved, onClose }) {
  const [area, setArea] = useState(selectedAreaId || areas[0]?.id || "");
  const [rowId, setRowId] = useState("");
  const [custom, setCustom] = useState(null);
  const listRows = useCallback(signal => farmManagementService.getRows(area, signal), [area]);
  const { data, error, loading } = useRailData(listRows);
  const action = useRailAction();
  const assigned = new Set(rails.map(r => r.farmingRowId));
  const rows = (data || []).filter(r => r.farmingAreaId === area && r.isActive !== false);
  const available = rows.filter(r => rowFrame(r) && !assigned.has(r.id));
  const row = available.find(r => r.id === rowId) ?? available[0];
  const frame = rowFrame(row);
  const code = custom ?? (row ? "RAY-" + row.code : "");
  const submit = e => {
    e.preventDefault();
    if (!row || !code.trim() || action.busy) return;
    const body = { farmingRowId: row.id, code: code.trim(), offset: readOffset(e.currentTarget) };
    action.run(async () => onSaved(await railService.createSimulation(body), area));
  };
  return <RailModal title="Tạo ray mô phỏng" busy={action.busy} onClose={onClose}>
    <form onSubmit={submit} className="space-y-4">
      <div className="rail-form">
        <Field label="Khu nuôi">
          <select value={area} onChange={e => { setArea(e.target.value); setRowId(""); setCustom(null); action.clear(); }}>
            {areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
        <Field label="Dãy gắn ray">
          <select required disabled={!row || loading} value={row?.id || ""} onChange={e => { setRowId(e.target.value); setCustom(null); action.clear(); }}>
            {!row && <option value="">{loading ? "Đang tải…" : "Chưa có dãy phù hợp"}</option>}
            {rows.map(r => <option key={r.id} value={r.id} disabled={assigned.has(r.id) || !rowFrame(r)}>
              {r.code} · {r.name}{assigned.has(r.id) ? " · Đã có ray" : !rowFrame(r) ? " · Thiếu kích thước" : ""}
            </option>)}
          </select>
        </Field>
      </div>
      <ActionMessage error={error || action.error}/>
      {!loading && !error && !row && <p className="rail-note">Cần một dãy đang hoạt động, có số tầng và số cột, chưa gắn ray.</p>}
      {frame && <>
        <div className="rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm leading-6 text-teal-900">
          <strong>{frame.tiers} tầng × {frame.columns} cột</strong> · {row.boxCount ?? 0}/{frame.capacity} hộp
          <p>Kích thước kệ {frameSize(frame, "vi")}</p>
          <p className="text-xs">Các hộp sẽ tự đồng bộ theo tầng và cột. Có thể tạo ray khi kệ còn trống.</p>
        </div>
        <Field label="Mã ray">
          <input required maxLength={40} value={code} onChange={e => setCustom(e.target.value)}/>
        </Field>
        <Offsets/>
      </>}
      <div className="flex justify-end gap-2">
        <button type="button" className="rail-button" disabled={action.busy} onClick={onClose}>Hủy</button>
        <button className="rail-button rail-button-primary" disabled={!row || loading || !code.trim() || action.busy}>
          {action.busy ? "Đang tạo…" : "Tạo ray"}
        </button>
      </div>
    </form>
  </RailModal>;
}
CreateSimulationRail.propTypes = {
  areas: PropTypes.array.isRequired, rails: PropTypes.array.isRequired, selectedAreaId: PropTypes.string,
  onSaved: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired,
};

function PairController({ rail, row, boxCount, onClose, onSaved }) {
  const [selected, setSelected] = useState("");
  const load = useCallback(signal => railService.availableControllers(rail.id, signal), [rail.id]);
  const { data, error, loading, reload } = useRailData(load);
  const action = useRailAction();
  const controller = data?.find(d => d.id === selected);
  const refresh = () => { setSelected(""); action.clear(); reload(); };
  const submit = event => {
    event.preventDefault();
    if (!controller || loading || action.busy || error) return;
    action.run(async () => {
      await railService.pairController(rail.id, controller.id);
      onClose();
      onSaved(rail.id, rail.farmingAreaId, controller.deviceCode);
    });
  };

  return <RailModal title="Ghép controller vào ray" busy={action.busy} onClose={onClose}>
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm leading-6 text-teal-900">
        <strong>{rail.code}</strong>{row && " · " + row.code + " · " + row.name}
        <p>{rail.tiers} tầng × {rail.columns} cột · Giữ nguyên vị trí của {boxCount} hộp</p>
      </div>
      <div className="rail-form">
        <Field label="Controller cùng khu">
          <select required value={controller?.id || ""} disabled={loading || action.busy || !data?.length || !!error}
            onChange={e => { setSelected(e.target.value); action.clear(); }}>
            <option value="">{loading ? "Đang tải…" : "Chọn controller"}</option>
            {data?.map(d => <option key={d.id} value={d.id}>
              {d.deviceCode} · {d.kioskCode || "Chưa ghép Kiosk"} · {d.online ? "Trực tuyến" : "Ngoại tuyến"}
            </option>)}
          </select>
        </Field>
      </div>
      <button type="button" className="rail-button" onClick={refresh} disabled={loading || action.busy}>
        <RefreshCw size={15}/> Làm mới danh sách
      </button>
      {data?.length === 0 && !error && <p className="rail-note" role="status">
        Chưa có controller ray phù hợp. Kiểm tra controller đã được duyệt, cùng khu, không bảo trì và chưa ghép với ray khác.
      </p>}
      <ActionMessage error={error || action.error}/>
      <p className="rail-note">Sau khi ghép, ray sẽ chuyển sang phần cứng và dừng mô phỏng chụp ảnh.
        Lịch chụp vẫn tạm dừng. Bạn cần hiệu chuẩn điểm dừng trước khi quét thật.</p>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="rail-button" onClick={onClose} disabled={action.busy}>Hủy</button>
        <button className="rail-button rail-button-primary" disabled={!controller || !!error || loading || action.busy}>
          {action.busy ? "Đang ghép…" : "Ghép và chuyển sang ray thật"}
        </button>
      </div>
    </form>
  </RailModal>;
}
PairController.propTypes = {
  rail: PropTypes.object.isRequired, row: PropTypes.object, boxCount: PropTypes.number.isRequired,
  onClose: PropTypes.func.isRequired, onSaved: PropTypes.func.isRequired,
};

export function SimulationRailPanel({ rail, onSaved }) {
  const { setSelectedAreaId } = useSelectedArea();
  const [dialog, setDialog] = useState("");
  const load = useCallback(async signal => {
    const [slots, rows] = await Promise.all([railService.slots(rail.id, signal), railService.rows(rail.farmingAreaId, signal)]);
    return { slots, row: rows.find(r => r.id === rail.farmingRowId) };
  }, [rail]);
  const { data, error } = useRailData(load);
  const action = useRailAction();
  const open = name => { action.clear(); setDialog(name); };
  const close = () => setDialog("");
  const bySlot = new Map(data?.slots.map(s => [s.tier * rail.columns + s.column, s]));
  const submit = e => {
    e.preventDefault();
    const offset = readOffset(e.currentTarget);
    action.run(async () => {
      await railService.updateSimulationOffset(rail.id, offset);
      close();
      onSaved(rail.id, rail.farmingAreaId);
    });
  };
  const remove = () => action.run(async () => {
    await railService.deleteSimulation(rail.id);
    close();
    onSaved(null, rail.farmingAreaId);
  });
  return <section className="min-w-0 space-y-4 rounded-2xl border border-[#dcebe8] bg-white p-5 text-[#153b56]">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">{rail.code}</h2><Pill>Mô phỏng</Pill>
        </div>
        <p className="mt-1 text-sm text-[#526f79]">
          {data?.row && data.row.code + " · " + data.row.name + " · "}
          {rail.tiers} tầng × {rail.columns} cột{data && " · " + bySlot.size + "/" + rail.tiers * rail.columns + " hộp"}
        </p>
      </div>
      <Link className="rail-button rail-button-primary" to={"/simulation-3d?rail=" + encodeURIComponent(rail.id)}
        onClick={() => setSelectedAreaId(rail.farmingAreaId)}><Box size={16}/> Xem ray 3D</Link>
    </div>
    <ActionMessage error={error}/>
    {data && <div className="overflow-auto rounded-xl border border-[#dcebe8] bg-[#f4f9fb] p-3">
      <div className="grid max-h-96 gap-2 text-center text-xs" style={{ gridTemplateColumns: "4rem repeat(" + rail.columns + ", minmax(6rem, 1fr))" }}>
        <span/>
        {Array.from({ length: rail.columns }, (_, c) => <span key={c} className="font-semibold">Cột {c+1}</span>)}
        {Array.from({ length: rail.tiers }, (_, r) => {
          const tier = rail.tiers - r - 1;
          return <div key={tier} className="contents">
            <span className="self-center font-semibold">Tầng {tier+1}</span>
            {Array.from({ length: rail.columns }, (_, c) => {
              const slot = bySlot.get(tier * rail.columns + c);
              return <span key={c} className={slot
                ? "break-words rounded-lg border border-teal-200 bg-white px-2 py-3 font-semibold text-teal-800"
                : "rounded-lg border border-dashed border-slate-300 py-3 text-slate-500"}>{slot?.boxCode || "Trống"}</span>;
            })}
          </div>;
        })}
      </div>
    </div>}
    <p className="text-sm text-[#526f79]">Vị trí hộp đồng bộ từ Quản lý trại. Mở Xem ray 3D rồi chọn Camera ray để quét thử các hộp có cua. Ảnh chỉ xem tạm trong trình duyệt.</p>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
      <span className="text-sm">Ngang {rail.offsetXmm} mm · Ra trước {rail.offsetYmm} mm · Cao {rail.offsetZmm} mm</span>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="rail-button rail-button-primary" disabled={!data || !!error}
          onClick={() => open("pair")}><Cable size={16}/> Ghép controller</button>
        <button type="button" className="rail-button" onClick={() => open("position")}><Move3d size={16}/> Chỉnh vị trí</button>
        <button type="button" className="rail-button rail-button-danger" onClick={() => open("delete")}><Trash2 size={16}/> Gỡ ray</button>
      </div>
    </div>
    {dialog === "pair" && <PairController rail={rail} row={data?.row} boxCount={bySlot.size} onClose={close} onSaved={onSaved}/>}
    {dialog === "position" && <RailModal title="Chỉnh vị trí ray" onClose={close} busy={action.busy}>
      <form onSubmit={submit} className="space-y-4">
        <Offsets rail={rail}/>
        <ActionMessage error={action.error}/>
        <div className="flex justify-end gap-2">
          <button type="button" className="rail-button" disabled={action.busy} onClick={close}>Hủy</button>
          <button className="rail-button rail-button-primary" disabled={action.busy}>Lưu vị trí</button>
        </div>
      </form>
    </RailModal>}
    {dialog === "delete" && <ConfirmModal title="Gỡ ray mô phỏng?" confirmLabel="Gỡ ray" busy={action.busy}
      onConfirm={remove} onClose={close} danger error={action.error}>
      Chỉ gỡ ray {rail.code} và liên kết vị trí của ray. Dãy, hộp và cua vẫn được giữ nguyên.
    </ConfirmModal>}
  </section>;
}
SimulationRailPanel.propTypes = { rail: PropTypes.object.isRequired, onSaved: PropTypes.func.isRequired };
