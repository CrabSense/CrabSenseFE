import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { AlertTriangle, Box, CheckCircle2, Columns2, Move, RotateCcw, Rows2, Save } from "lucide-react";
import { hasDimensions } from "../../lib/areaDimensions";
import farmManagementService from "../../services/farmManagementService";
import { readLayouts, saveLayout } from "../../services/rasLayoutService";
import { activeRacks, bounds, preset, problems, RAS, restorePlan, roomSize, serializePlan } from "../simulation/floorPlan";
import FloorCanvas from "./FloorCanvas";

const card = "min-w-0 rounded-2xl border border-[#d6e4e8] bg-white";
const button = "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ";
const secondary = button + "border border-[#cddfe2] text-[#305367] hover:bg-[#f0f8f8]";
const control = "mt-1 w-full min-w-0 rounded-lg border border-[#cddfe2] bg-white px-2.5 py-2 text-sm font-medium text-[#153b56] outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";
const cm = value => (value / 10).toLocaleString("vi", { maximumFractionDigits: 2 });
const signature = plan => JSON.stringify(serializePlan(plan));

function Distance({ label, value, change, min = 0 }) {
  const [draft, setDraft] = useState(null);
  return (
    <label className="min-w-0 text-xs text-[#526f79]">{label}
      <input type="number" min={min} max={2500} step="any" inputMode="decimal" className={control + " invalid:border-red-500"}
        value={draft ?? value / 10}
        onChange={event => {
          setDraft(event.target.value);
          if (event.target.value && event.target.validity.valid) change(Math.round(event.target.valueAsNumber * 10));
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
    </label>
  );
}
Distance.propTypes = { label: PropTypes.string, value: PropTypes.number, change: PropTypes.func, min: PropTypes.number };

function Editor({ area, rows, saved }) {
  const room = roomSize(area);
  const racks = activeRacks(rows, area.id);
  const missing = rows.filter(r => r.farmingAreaId === area.id && r.isActive !== false).length - racks.length;
  const [initial] = useState(() => restorePlan(room, racks, saved));
  const [plan, setPlan] = useState(initial.plan);
  const [stored, setStored] = useState(initial.stale || !saved ? null : initial.plan);
  const [selected, select] = useState(plan.items[0].id);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const item = plan.items.find(i => i.id === selected);
  const ras = plan.items.find(i => i.id === RAS);
  const issues = problems(room, plan.items);
  const changed = !stored || signature(plan) !== signature(stored);
  const updated = signature(plan) !== signature(stored || initial.plan);

  function edit(next) {
    if (saving) return;
    setError("");
    setPlan(next);
  }

  function adjust(id, values) {
    const clamp = (n, half, span) => span < half * 2 ? span / 2 : Math.max(half, Math.min(span - half, n));
    edit({ ...plan, items: plan.items.map(current => {
      if (current.id !== id) return current;
      const next = { ...current, ...values };
      const box = bounds(next);
      return { ...next, x: clamp(next.x, (box.right - box.left) / 2, room.width),
        z: clamp(next.z, (box.bottom - box.top) / 2, room.depth) };
    }) });
  }

  async function save() {
    if (saving || issues.size || !changed) return;
    setSaving(true);
    setError("");
    try {
      await saveLayout(area.id, plan);
      setStored(plan);
    } catch (e) {
      setError(e.message || "Lưu thất bại. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-lg font-semibold">{area.name}</h2>
          <p className="text-sm text-[#526f79]">{area.lengthMeters} × {area.widthMeters} m · {racks.length} kệ · <span role="status"
            className={changed ? "text-amber-800" : "text-teal-700"}>{saving ? "Đang lưu…" : !changed ? "Đã lưu" :
              updated || initial.stale ? "Chưa lưu thay đổi" : "Bố trí đề xuất"}</span></p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!changed && <Link to="/simulation-3d" className={secondary}><Box size={16}/>Xem 3D</Link>}
          <button className={secondary} disabled={!updated || saving} onClick={() => edit(stored || initial.plan)}>
            <RotateCcw size={15}/>Khôi phục
          </button>
          <button className={button + "bg-[#147e75] text-white hover:bg-[#106a62]"} data-action="save"
            disabled={saving || !changed || issues.size > 0} onClick={save}><Save size={16}/>Lưu bố trí</button>
        </div>
      </header>
      {initial.stale && !stored && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
        Bố trí cũ không còn khớp với khu. Kiểm tra lại vị trí trước khi lưu.
      </p>}
      {(!racks.length || missing > 0) && <p className="text-sm text-[#526f79]">
        {missing ? missing + " dãy chưa có số tầng hoặc số cột." : "Khu chưa có dãy. Bạn vẫn có thể đặt vùng RAS."}{" "}
        <Link className="font-medium text-teal-700 underline" to="/farm-management">Quản lý dãy</Link>
      </p>}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className={card + " overflow-hidden"}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d6e4e8] p-3">
            <div className="flex gap-1 rounded-xl bg-[#eff5f6] p-1">
              {[[ "horizontal", "Đặt ngang", Rows2 ], [ "parallel", "Đặt song song", Columns2 ]].map(([mode, label, Icon]) =>
                <button key={mode} data-mode={mode} disabled={saving || !racks.length} aria-pressed={plan.mode === mode}
                  title="Sắp xếp lại toàn bộ kệ và vùng RAS theo mẫu"
                  onClick={() => edit(preset(room, racks, mode, ras))}
                  className={button + "px-2 text-xs sm:px-3 sm:text-sm " + (plan.mode === mode
                    ? "bg-white text-[#116e66] shadow-sm" : "text-[#526f79] hover:text-teal-800")}>
                  <Icon size={16}/>{label}
                </button>)}
            </div>
            <span className="flex items-center gap-1.5 text-xs text-[#526f79]"><Move size={15}/>Kéo để di chuyển</span>
          </div>
          <div className="h-[clamp(320px,54dvh,610px)] bg-[#f6fafb] p-2 max-sm:h-[340px]">
            <FloorCanvas room={room} items={plan.items} issues={issues} selected={selected} select={select}
              locked={saving} move={(id, x, z) => adjust(id, { x, z })} />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#d6e4e8] px-4 py-3 text-xs text-[#456473]">
            {[["#dbeef9", "Kệ nuôi"], ["#c9f2e7", "Lối đi 120 cm"], ["#ffe8bd", "RAS chung"]].map(([color, name]) =>
              <span key={name} className="flex items-center gap-2"><i className="size-3 rounded-sm border border-black/10" style={{backgroundColor:color}}/>{name}</span>)}
            <span className="sm:ml-auto">1 ô nhỏ = 10 cm</span>
          </div>
        </div>
        <aside className={card + " space-y-4 p-4"}>
          <fieldset disabled={saving} className="min-w-0 space-y-4">
            <label className="block text-sm font-semibold">Đang chọn
              <select className={control} value={selected} onChange={e => select(e.target.value)}>
                {plan.items.map(i => <option key={i.id} value={i.id}>{i.code && i.code + " · "}{i.name}</option>)}
              </select>
            </label>
            {item === ras ? <div className="space-y-2">
              <h3 className="text-sm font-semibold">Kích thước vùng RAS (cm)</h3>
              <div className="grid grid-cols-2 gap-3">
                <Distance label="Chiều dài" value={item.width} min={10} change={width => adjust(RAS, { width })}/>
                <Distance label="Chiều rộng" value={item.depth} min={10} change={depth => adjust(RAS, { depth })}/>
              </div>
              <p className="text-xs leading-5 text-[#526f79]">Vùng chừa chỗ cho hệ tuần hoàn chung. Chỉnh theo kích thước thực tế.</p>
            </div> : <div className="rounded-lg bg-[#eef6fa] p-3 text-sm">
              <p className="font-semibold">{item.frame.tiers} tầng × {item.frame.columns} cột</p>
              <p className="mt-1 text-xs text-[#466172]">{[item.width,item.depth,item.frame.height].map(cm).join(" × ")} cm</p>
            </div>}
            <div key={selected} className="space-y-2">
              <h3 className="text-sm font-semibold">Vị trí tâm (cm)</h3>
              <div className="grid grid-cols-2 gap-3">
                <Distance label="Từ vách trái" value={item.x} change={x => adjust(selected, { x })}/>
                <Distance label="Từ vách sau" value={item.z} change={z => adjust(selected, { z })}/>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span>Góc <strong>{item.angle}°</strong></span>
              <button className={secondary} data-action="rotate" onClick={() => adjust(selected, { angle: (item.angle + 90) % 360 })}>
                <RotateCcw size={15}/>Xoay 90°
              </button>
            </div>
          </fieldset>
          <div className="border-t border-[#e1ebed] pt-4 text-xs leading-5">
            {issues.size ? <div role="alert" className="space-y-1 text-red-800">
              <p className="flex items-center gap-2 font-semibold"><AlertTriangle size={16}/>Cần chỉnh trước khi lưu</p>
              {[...issues].map(([id, message]) => <button key={id} onClick={() => select(id)}
                className="block w-full text-left hover:underline"><strong>{plan.items.find(i => i.id === id).name}</strong> · {message}</button>)}
            </div> : <p className="flex items-center gap-2 font-semibold text-teal-700"><CheckCircle2 size={16}/>Bố trí hợp lệ</p>}
            <p className="mt-2 text-[#526f79]">Lưng kệ cách vách ít nhất 30 cm, hai đầu cách vách 50 cm. Mũi tên chỉ mặt trước kệ.</p>
          </div>
        </aside>
      </div>
    </section>
  );
}
Editor.propTypes = { area: PropTypes.object, rows: PropTypes.array, saved: PropTypes.any };

export default function RasLayout({ area }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const measured = hasDimensions(area);
  useEffect(() => {
    if (!measured) return;
    const controller = new AbortController();
    const { signal } = controller;
    setFailed(false);
    Promise.all([farmManagementService.getRows(area.id, signal), readLayouts(area.id, signal)])
      .then(([rows, layouts]) => { if (!signal.aborted) setData({ rows, saved: layouts.get(area.id) }); })
      .catch(() => { if (!signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [area.id, measured, attempt]);

  if (!measured) return <p className={card + " p-5"}>Cần nhập kích thước khu trước khi bố trí.{" "}
    <Link to="/farm-management" className="text-teal-700 underline">Cập nhật khu</Link>
  </p>;
  if (failed) return <p role="alert" className={card + " p-5"}>Không tải được dãy hoặc bố trí đã lưu.{" "}
    <button className="text-teal-700 underline" onClick={() => setAttempt(n => n + 1)}>Thử lại</button>
  </p>;
  if (!data) return <p className={card + " p-5"} role="status">Đang tải mặt bằng…</p>;
  return <Editor area={area} {...data}/>;
}
RasLayout.propTypes = { area: PropTypes.object.isRequired };
