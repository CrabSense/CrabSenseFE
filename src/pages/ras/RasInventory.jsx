import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { ArrowRight, Box, ChevronRight, Pencil, Plus, Trash2, Wrench, X } from "lucide-react";
import { Dialog } from "radix-ui";
import rasService from "../../services/rasService";
import fetchAPI from "../../services/api";
import {
  countEquipment, EQUIPMENT_TYPES, equipmentTypes, hasSpeedLevels, nodeName, RAS_COMPONENT_TYPES,
} from "./circulationText.js";

const field = "mt-1.5 block w-full rounded-lg border border-[#c9dfd9] bg-white px-3 py-2.5 text-sm text-[#153b56] outline-none focus:border-[#147e75] focus:ring-2 focus:ring-[#147e75]/15";
const primary = "rounded-lg bg-[#147e75] px-4 py-2.5 font-semibold text-white hover:bg-[#106a62] disabled:opacity-50";
const iconButton = "rounded-md p-1.5 text-[#526f79] hover:bg-[#e6f2ef] hover:text-[#116f68] disabled:opacity-40";
const suggestions = {
  BIOFILTER: "AIR_PUMP", FILTER: "DRUM_MOTOR", SKIMMER: "SKIMMER_PUMP", CULTURE: "INLET_VALVE",
};

function nextCode(type, items) {
  const codes = new Set(items.map(item => (item.nodeCode || item.code || "").toUpperCase()));
  for (let n = 1; ; n++) {
    const code = type + "_" + String(n).padStart(2, "0");
    if (!codes.has(code)) return code;
  }
}

function equipmentLabel(item) {
  const type = equipmentTypes.get(item.type) ?? "Thiết bị khác";
  return [item.code, type, item.speedLevels && item.speedLevels + " cấp"].filter(Boolean).join(" · ");
}

export function EquipmentList({ node, busy, onEdit, onDelete, renderWiring }) {
  const items = node.equipment ?? [];
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? items : items.slice(0, 2);
  return <section className="mt-4 border-t border-[#dcebe8] pt-3">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <h4 className="flex items-center gap-1.5 text-sm font-semibold"><Wrench size={14} />Thiết bị ({items.length})</h4>
      {onEdit && <button type="button" className="inline-flex items-center gap-1 rounded-md px-1 py-1.5 text-xs font-semibold text-[#116f68] hover:bg-[#e6f2ef]"
        disabled={busy} onClick={() => onEdit(node)}><Plus size={14} />Thêm thiết bị</button>}
    </div>
    {items.length === 0 ? <p className="text-xs text-[#526f79]">Chưa có thiết bị.</p> :
      <ul className="divide-y divide-[#e1ece9] rounded-lg border border-[#dcebe8] bg-white px-2.5">
        {visible.map(item => <li key={item.id} className="py-2">
          <div className="flex items-center justify-between gap-1"><div className="min-w-0 [overflow-wrap:anywhere]">
            <p className="text-sm font-medium">{item.name}</p>
            <p className="mt-0.5 text-xs leading-5 text-[#526f79]">{equipmentLabel(item)}</p>
            {item.controllerDeviceId && <p className={"text-xs leading-5 " + (item.controller ? "text-[#116f68]" : "text-amber-800")}>
              {item.controller ? "Bộ điều khiển chung · " + item.controller.deviceCode : "Bộ điều khiển không khả dụng"}
            </p>}
          </div>
          {onEdit && <div className="flex shrink-0">
            <button type="button" className={iconButton} disabled={busy} aria-label={"Sửa " + item.name}
              onClick={() => onEdit(node, item)}><Pencil size={14} /></button>
            <button type="button" className={iconButton + " hover:text-red-700"} disabled={busy}
              aria-label={"Xóa " + item.name} onClick={() => onDelete(node, item)}><Trash2 size={14} /></button>
          </div>}</div>
          {renderWiring?.(item)}
        </li>)}
      </ul>}
    {items.length > 2 && <button type="button" aria-expanded={expanded}
      onClick={() => setExpanded(!expanded)}
      className="mt-2 w-full py-1 text-center text-xs font-semibold text-[#116f68] hover:underline">
      {expanded ? "Thu gọn" : `Xem thêm ${items.length - 2} thiết bị`}
    </button>}
  </section>;
}

function TemplatePreview({ template, occupied }) {
  const { nodes, flows } = template;
  const names = new Map(nodes.map(n => [n.code, n.name]));
  const loop = flows.filter(link => link.to !== "waste_pit");
  const waste = flows.find(link => link.to === "waste_pit");
  return <div className="space-y-3">
    <div className="space-y-2 rounded-lg bg-[#edf7f5] p-3 text-sm text-[#155d59]">
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1.5 font-medium">
        {names.get(loop[0]?.from)}
        {loop.map(link => <span className="inline-flex items-center gap-1" key={link.from}>
          <ChevronRight size={14} />{names.get(link.to)}
        </span>)}
      </div>
      {waste && <div className="flex flex-wrap items-center gap-1.5 border-t border-[#c7e3db] pt-2 text-xs">
        <strong>Xả cặn riêng</strong> · {names.get(waste.from)} <ArrowRight size={13} /> {names.get(waste.to)}
      </div>}
    </div>
    <p className="font-medium">{nodes.length} thành phần · {countEquipment(nodes)} thiết bị · {flows.length} đường nước</p>
    <ul className="divide-y divide-[#dcebe8]">
      {nodes.map(node => <li key={node.code} className="grid gap-1 py-2 sm:grid-cols-[10.5rem_1fr]">
        <span className="font-medium">{node.name}{node.capacity ? " · " + node.capacity + " L" : ""}</span>
        <span className="text-[#526f79]">{node.equipment.map(item =>
          item.name + (item.speedLevels ? " " + item.speedLevels + " cấp" : "")
        ).join(", ") || "Không kèm thiết bị"}</span>
      </li>)}
    </ul>
    <p className="text-xs leading-5 text-[#526f79]">Cụm nuôi đại diện cho 3 tầng, mỗi tầng 5 hộp. Mẫu chỉ tạo sơ đồ RAS và thiết bị, giữ nguyên dãy và hộp nuôi trong khu.</p>
    {occupied && <p className="rounded-lg bg-amber-50 p-3 text-amber-900">Khu này đã có cấu hình RAS. Chỉ có thể tạo theo mẫu trong khu có sơ đồ trống.</p>}
  </div>;
}

export function InventoryDialog({ editor, diagram, busy, error, onClose, execute }) {
  const { node, item, kind } = editor;
  const isDevice = kind === "equipment";
  const preview = kind === "template";
  const occupied = diagram.nodes.length > 0 || diagram.flows.length > 0;
  const existing = isDevice ? node.equipment ?? [] : diagram.nodes;
  const initialType = item?.type || (isDevice ? suggestions[node.type] || "PUMP" : "SOURCE_TANK");
  const [type, setType] = useState(initialType);
  const [code, setCode] = useState(item?.code || item?.nodeCode || nextCode(initialType, existing));
  const [name, setName] = useState(item?.name || item?.displayLabel || "");
  const [value, setValue] = useState((isDevice ? item?.speedLevels : item?.capacity)?.toString() ?? "");
  const [validation, setValidation] = useState("");
  const [catalog, setCatalog] = useState([]);
  const [catalogItemId, setCatalogItemId] = useState(item?.catalogItemId || "");
  useEffect(() => {
    if (!isDevice) return;
    let active = true;
    fetchAPI("/ras/equipment-catalog", { cache: "no-store" }).then(response => {
      if (active && response.success) setCatalog(response.data ?? []);
    }).catch(() => { if (active) setValidation("Không tải được danh mục thiết bị RAS."); });
    return () => { active = false; };
  }, [isDevice]);
  const types = isDevice ? EQUIPMENT_TYPES : RAS_COMPONENT_TYPES;
  const heading = preview ? "Cấu hình mẫu RAS" : isDevice
    ? item ? "Sửa thiết bị" : "Thêm thiết bị"
    : item ? "Sửa thông tin bể RAS" : "Thêm thành phần RAS";
  const action = preview ? "Tạo theo mẫu" : isDevice
    ? item ? "Lưu thay đổi" : "Thêm thiết bị"
    : item ? "Lưu thay đổi" : "Thêm thành phần";
  const numberField = !isDevice || hasSpeedLevels(type);

  function changeType(event) {
    const next = event.target.value;
    if (!item && (!code.trim() || code === nextCode(type, existing))) setCode(nextCode(next, existing));
    setType(next);
    if (isDevice && !hasSpeedLevels(next)) setValue("");
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setValidation("");
    let saved;
    if (preview) {
      if (occupied) return;
      saved = await execute(id => rasService.createFromTemplate(id), "Đã tạo hệ tuần hoàn theo mẫu RAS.", kind);
    } else {
      const cleanCode = code.trim();
      if (!cleanCode || !name.trim()) return setValidation("Hãy nhập đầy đủ mã và tên.");
      if (existing.some(entry => (!item || item.id !== entry.id) &&
        (entry.code || entry.nodeCode).toUpperCase() === cleanCode.toUpperCase())) {
        return setValidation(isDevice ? "Mã thiết bị đã được dùng trong thành phần này." : "Mã thành phần đã được dùng trong khu này.");
      }
      const number = value.trim() ? Number(value.trim().replace(",", ".")) : null;
      if (number !== null && (isDevice ? !Number.isInteger(number) || number <= 0 || number > 2147483647
        : !/^\d+([.,]\d{1,2})?$/.test(value.trim()) || number <= 0 || number > 9999999999.99)) {
        return setValidation(isDevice ? "Số cấp tốc độ phải là số nguyên dương." : "Dung tích phải lớn hơn 0 và có tối đa 2 chữ số thập phân.");
      }
      if (isDevice) {
        if (!item && !catalogItemId) return setValidation("Chọn thiết bị đã được quản trị hệ thống khai báo.");
        saved = await execute(id => rasService.saveEquipment(id, node.id, item?.id, {
          code: cleanCode, name: name.trim(), type, speedLevels: number,
          catalogItemId: catalogItemId || null,
        }), item ? "Đã cập nhật thiết bị." : "Đã thêm thiết bị vào " + nodeName(node) + ".", kind);
      } else {
        saved = item
          ? await execute(id => rasService.updateNode(id, item.id, {
              displayLabel: name.trim(), capacity: number, description: item.description ?? null,
            }), "Đã cập nhật thông tin bể.", kind)
          : await execute(id => rasService.addNode(id, {
              nodeCode: cleanCode, displayLabel: name.trim(), type, capacity: number,
            }), "Đã thêm thành phần vào hệ thống tuần hoàn.", kind);
      }
    }
    if (saved) onClose();
  }

  return <Dialog.Root open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <Dialog.Portal>
    <Dialog.Overlay className="fixed inset-0 z-[120] bg-[#0b3139]/25 backdrop-blur-[2px]" />
    <Dialog.Content className={"fixed left-1/2 top-1/2 z-[121] grid max-h-[90dvh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-2xl bg-white p-5 text-sm text-[#153b56] shadow-xl outline-none " +
      (preview ? "max-w-2xl" : "max-w-md")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <Dialog.Title className="flex items-center gap-2 text-lg font-semibold">
            {isDevice ? <Wrench size={19} /> : <Box size={19} />}{heading}
          </Dialog.Title>
          <Dialog.Description className="mt-1.5 text-[#526f79] [overflow-wrap:anywhere]">
            {diagram.areaName}{isDevice ? " · " + nodeName(node) + " · " + node.nodeCode : ""}
          </Dialog.Description>
        </div>
        <button type="button" aria-label="Đóng" disabled={busy} className={iconButton} onClick={onClose}><X size={18} /></button>
      </div>
      <form noValidate className="space-y-4" onSubmit={submit}>
        {preview ? <TemplatePreview template={diagram.simulationTemplate} occupied={occupied} /> : <>
          {isDevice && <label className="block font-medium">Thiết bị trong danh mục
            <select className={field} value={catalogItemId} onChange={event => {
              const id = event.target.value;
              setCatalogItemId(id);
              const selected = catalog.find(entry => entry.id === id);
              if (selected) { setType(selected.type); setValue(selected.speedLevels?.toString() ?? "");
                if (!item) { setCode(selected.code); setName(selected.name); } }
            }}>
              <option value="">{item ? "Thiết bị cũ chưa liên kết danh mục" : "Chọn thiết bị"}</option>
              {catalog.filter(entry => (entry.isActive && !entry.isAssigned) || entry.id === catalogItemId).map(entry =>
                <option key={entry.id} value={entry.id}>{entry.code} · {entry.name}</option>)}
            </select>
            {!catalog.some(entry => entry.isActive && !entry.isAssigned) && !catalogItemId &&
              <span className="mt-1 block text-xs font-normal text-amber-800">Chưa có thiết bị sẵn sàng. Quản trị hệ thống cần khai báo thiết bị mới trong danh mục.</span>}
          </label>}
          <label className="block font-medium">
            {isDevice ? "Loại thiết bị" : "Loại thành phần"}
            <select className={field} value={type} onChange={changeType} disabled={isDevice || !!item}>
              {types.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className="block font-medium">
            {isDevice ? "Tên thiết bị" : "Tên hiển thị"}
            <input className={field} required maxLength={128} value={name} onChange={event => setName(event.target.value)}
              placeholder={isDevice ? "Ví dụ Bơm cấp nước" : "Ví dụ Bể nguồn số 1"} />
          </label>
          <div className={"grid gap-3 " + (numberField ? "sm:grid-cols-2" : "")}>
            <label className="block font-medium">
              {isDevice ? "Mã thiết bị" : "Mã thành phần"}
              <input className={field} required maxLength={64} value={code} onChange={event => setCode(event.target.value)} disabled={!isDevice && !!item} />
            </label>
            {numberField && <label className="block font-medium">
              {isDevice ? "Số cấp tốc độ" : "Dung tích (lít)"}
              <input className={field} inputMode={isDevice ? "numeric" : "decimal"} value={value} disabled={isDevice}
                onChange={event => setValue(event.target.value)} placeholder="Không bắt buộc" />
            </label>}
          </div>
          {item?.controllerDeviceId && type !== item.type && <p className="text-xs leading-5 text-amber-800">
            Nếu loại mới nằm ngoài nhóm dùng chung, chỉ thiết bị này sẽ được gỡ liên kết.
          </p>}
          <p className="text-xs leading-5 text-[#526f79]">{isDevice
            ? "Mã thiết bị phải khác nhau trong cùng một thành phần. Bạn có thể khai báo thiết bị trước khi kết nối bộ điều khiển."
            : "Sau khi tạo, bạn có thể thêm thiết bị và nối đường nước cho thành phần này."}</p>
        </>}
        {(validation || error) && <p role="alert" className="text-sm text-red-700">{validation || error}</p>}
        <div className="flex justify-end gap-3 border-t border-[#dcebe8] pt-4">
          <button type="button" disabled={busy} onClick={onClose} className="rounded-lg border border-[#c9dfd9] px-4 py-2">
            {preview && occupied ? "Đóng" : "Hủy"}
          </button>
          {!(preview && occupied) && <button type="submit" disabled={busy} className={primary}>{busy ? "Đang lưu…" : action}</button>}
        </div>
      </form>
    </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

EquipmentList.propTypes = {
  node: PropTypes.object.isRequired,
  busy: PropTypes.bool.isRequired,
  onEdit: PropTypes.func,
  onDelete: PropTypes.func.isRequired,
  renderWiring: PropTypes.func,
};

TemplatePreview.propTypes = {
  template: PropTypes.object.isRequired,
  occupied: PropTypes.bool.isRequired,
};

InventoryDialog.propTypes = {
  editor: PropTypes.object.isRequired,
  diagram: PropTypes.object.isRequired,
  busy: PropTypes.bool.isRequired,
  error: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  execute: PropTypes.func.isRequired,
};
