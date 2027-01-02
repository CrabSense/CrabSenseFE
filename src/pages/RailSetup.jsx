// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
// 2026-11-30 00:25 (+07): M06 Quản trị viên trại đặt kích thước giá và xếp hộp vào ô của khung ray.
// 2026-11-30 00:47 (+07): chọn khu bằng bộ chọn khu trên đầu trang; danh sách hộp đổi sang nút chọn.
// 2026-11-30 23:04 (+07): hiện cua trong từng hộp và bảng hộp đã xếp.
// 2026-11-30 23:52 (+07): quản trị viên trại thiết lập và điều khiển khung ngay trên trang này.
// 2026-12-01 10:42 (+07): một thẻ "Cấu trúc và hộp": khu, số hàng và cột, hộp ở từng ô, bật tắt chụp, mở điểm dừng.
// 2026-12-01 17:39 (+07): số hàng và số cột là ô nhập số từ 1 trở lên, bỏ giới hạn trên đã gỡ ở railModel (sửa lỗi biên dịch).
// 2026-12-01 18:11 (+07): thẻ "Cấu trúc và hộp" bỏ dữ liệu trùng: lưới ô thay cho bảng hộp, chỉ nêu trạng thái khác thường, gập phần controller và khu.
// 2026-12-01 18:19 (+07): bấm ô thì đưa camera tới hộp, xem camera và lịch sử chụp ngay trong bảng của hộp.
// 2026-12-01 19:25 (+07): lưới và tên ô ở thẻ "Cấu trúc và hộp" theo chỗ hộp nằm thật, giống sơ đồ Hiệu chuẩn.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, ScanLine } from "lucide-react";
import { CreateSimulationRail, SimulationRailPanel } from "./rails/SimulationRail";
import { ConnectionOverview, RailLink } from "./rails/RailConnections";
import { onRackChange, notifyRackChange } from "../lib/rackEvents";
import PropTypes from "prop-types";
import { useSearchParams } from "react-router-dom";
import { Activity, CalendarClock, Camera, Grid3x3, History, RefreshCw, Ruler } from "lucide-react";
import PageReveal from "../components/ui/PageReveal";
import useSelectedArea from "../hooks/useSelectedArea";
import farmManagementService from "../services/farmManagementService";
import railService from "../services/railService";
import useRailData, { useRailAction } from "../components/rails/useRailData";
import { ActionMessage, ConfirmModal, Field, Pill, RailModal, SlotGrid } from "../components/rails/RailUi";
import {
  buildGrid, slotCellName, crabText, formatMm, railState, railSummary, slotList, stopInfo,
} from "../components/rails/railModel";
import { LoadState } from "../components/rails/RailPanels";
import RailTheme from "../components/rails/railTheme";
import StatusTab from "./rails/StatusTab";
import ControlTab from "./rails/ControlTab";
import CalibrationTab from "./rails/CalibrationTab";
import RackCalibration from "./rails/RackCalibration";
import PreviewScan from "./rails/PreviewScan";
import SettingsTab from "./rails/SettingsTab";
import HistoryTab from "./rails/HistoryTab";
import { BoxCamera, BoxHistory } from "./rails/BoxDetail";
import useBoxMove from "./rails/useBoxMove";

const card = "rounded-2xl border border-[#dcebe8] bg-[#ffffff] p-5";

function Card({ title, children }) {
  return (
    <section className={card}>
      {title && <h2 className="mb-4 text-base font-bold text-[#153b56]">{title}</h2>}
      <div className="rail-stack">{children}</div>
    </section>
  );
}
Card.propTypes = { title: PropTypes.string, children: PropTypes.node };

function Waiting({ state }) {
  if (state.loading) return <p role="status" className="rail-note">Đang tải dữ liệu...</p>;
  return (
    <div className="rail-stack">
      <ActionMessage error={state.error} />
      <div><button type="button" className="rail-button" onClick={state.reload}>Thử lại</button></div>
    </div>
  );
}
Waiting.propTypes = { state: PropTypes.object.isRequired };

function AssignModal({ rail, cell, boxes, onClose, onDone }) {
  const [search, setSearch] = useState("");
  const [boxId, setBoxId] = useState("");
  const { busy, run, error } = useRailAction();
  const text = search.trim().toLocaleLowerCase("vi");
  const matches = boxes.filter(box => !text || (box.code + " " + (box.rowName || "")).toLocaleLowerCase("vi").includes(text));
  const chosen = matches.some(box => box.id === boxId) ? boxId : "";
  // Ô chọn nhiều dòng của trình duyệt tự tô dòng đầu dù chưa chọn, nên dùng nút chọn.
  const submit = async event => {
    event.preventDefault();
    if (!chosen) return;
    if (await run(() => railService.assignSlot(rail.id, chosen, cell.tier, cell.column))) onDone("Đã xếp hộp vào " + cell.name + ".");
    else onDone("");
  };
  return (
    <RailModal title={"Xếp hộp vào " + cell.name} busy={busy} onClose={onClose}>
      <form onSubmit={submit} className="rail-stack">
        <Field label="Tìm theo mã hộp hoặc dãy"><input type="search" value={search} onChange={e => setSearch(e.target.value)} /></Field>
        <fieldset className="rail-options">
          <legend>Hộp chưa nằm trên khung nào ({matches.length})</legend>
          {matches.map(box => (
            <label key={box.id} className="rail-option">
              <input type="radio" name="rail-box" value={box.id} checked={chosen === box.id} onChange={() => setBoxId(box.id)} />
              <span>{box.code}{box.rowName ? " · " + box.rowName : ""}</span>
            </label>
          ))}
          {boxes.length > 0 && matches.length === 0 && <p className="rail-note">Không có hộp khớp từ khóa.</p>}
        </fieldset>
        {boxes.length === 0 && <p className="rail-note">Mọi hộp của khu đã được xếp. Thêm hộp ở trang Quản lý trại.</p>}
        <ActionMessage error={error} />
        <div className="rail-actions rail-actions-end">
          <button type="button" className="rail-button" onClick={onClose} disabled={busy}>Đóng</button>
          <button type="submit" className="rail-button rail-button-primary" disabled={busy || !chosen}>{busy ? "Đang lưu..." : "Xếp hộp"}</button>
        </div>
      </form>
    </RailModal>
  );
}
AssignModal.propTypes = {
  rail: PropTypes.object.isRequired, cell: PropTypes.object.isRequired, boxes: PropTypes.array.isRequired,
  onClose: PropTypes.func.isRequired, onDone: PropTypes.func.isRequired,
};

function SlotModal({ rail, status, slot, slots, onChanged, onClose, onDone, onStop }) {
  const [target, setTarget] = useState("");
  const [removing, setRemoving] = useState(false);
  const { busy, run, error } = useRailAction();
  // 2026-12-01 18:19 (+07): camera đang đi thì không đóng bảng và không đổi ô.
  // 2026-12-03 17:20 (+07): camera mở tự động khi đã tới hộp.
  const [camOn, setCamOn] = useState(false);
  const move = useBoxMove(rail, slot, onChanged, () => setCamOn(true));
  const locked = busy || move.moving;
  const empty = buildGrid(rail.tiers, rail.columns, slots).flat().filter(cell => !cell.slot);
  const act = async (task, notice) => {
    const ok = await run(task);
    onDone(ok ? notice : "", ok);
  };
  if (removing) {
    return (
      <ConfirmModal title={"Gỡ hộp " + slot.boxCode + " khỏi ô?"} confirmLabel="Gỡ hộp" danger busy={busy} error={error}
        onClose={() => setRemoving(false)} onConfirm={() => act(() => railService.removeSlot(rail.id, slot.boxId), "Đã gỡ hộp " + slot.boxCode + ".")}>
        Khung sẽ không chụp hộp này nữa và yêu cầu chụp đang chờ của hộp bị hủy. Điểm dừng đã lưu bị xóa.
      </ConfirmModal>
    );
  }
  return (
    <RailModal title={"Hộp " + slot.boxCode} busy={locked} onClose={onClose}>
      <div className="rail-actions">
        <span className="rail-note">{slotCellName(rail.tiers, rail.columns, slots, slot, !!rail.farmingRowId)} · Cua: {crabText(slot)}</span>
        <Pill tone={slot.enabled ? "ok" : "neutral"}>{slot.enabled ? "Đang bật" : "Đang tắt"}</Pill>
        <Pill tone={stopInfo(slot.stopStatus).tone}>Điểm dừng: {stopInfo(slot.stopStatus).label.toLowerCase()}{slot.stopX == null ? "" : " · X " + formatMm(slot.stopX) + " · Z " + formatMm(slot.stopZ)}</Pill>
        {slot.paused && <Pill tone="warn">Tạm dừng chụp: {slot.pauseReason}</Pill>}
      </div>
      <BoxCamera rail={status} slot={slot} move={move} camOn={camOn} setCamOn={setCamOn} />
      <BoxHistory railId={rail.id} boxId={slot.boxId} />
      <section className="rail-section" aria-label="Vị trí trên giá">
      <h3>Vị trí trên giá</h3>
      <form className="rail-form" onSubmit={event => {
        event.preventDefault();
        if (!target) return;
        const [tier, column] = target.split(":").map(Number);
        act(() => railService.moveSlot(rail.id, slot.boxId, tier, column), "Đã chuyển hộp " + slot.boxCode + " sang " + empty.find(cell => cell.key === target).name + ".");
      }}>
        <Field label="Chuyển sang ô trống">
          <select value={target} onChange={e => setTarget(e.target.value)} disabled={!empty.length}>
            <option value="">{empty.length ? "Chọn ô" : "Không còn ô trống"}</option>
            {empty.map(cell => <option key={cell.key} value={cell.key}>{cell.name}</option>)}
          </select>
        </Field>
        <button type="submit" className="rail-button" disabled={locked || !target}>Chuyển ô</button>
      </form>
      <p className="rail-note">Chuyển ô thì phải kiểm tra lại điểm dừng ở thẻ Hiệu chuẩn.</p>
      </section>
      <ActionMessage error={error} />
      <div className="rail-actions rail-actions-end">
        <button type="button" className="rail-button rail-button-danger" disabled={locked} onClick={() => setRemoving(true)}>Gỡ khỏi ô</button>
        {/* 2026-12-01 18:11 (+07): nút mở điểm dừng của hộp chuyển từ bảng vào đây. */}
        <button type="button" className="rail-button" disabled={locked} onClick={() => onStop(slot.boxId)}>{slot.stopX == null ? "Gán điểm" : "Sửa điểm"}</button>
        <button type="button" className="rail-button" disabled={locked}
          onClick={() => act(() => railService.setSlotEnabled(rail.id, slot.boxId, !slot.enabled), "Đã " + (slot.enabled ? "tắt" : "bật") + " hộp " + slot.boxCode + ".")}>
          {slot.enabled ? "Tắt hộp" : "Bật hộp"}
        </button>
      </div>
    </RailModal>
  );
}
SlotModal.propTypes = {
  rail: PropTypes.object.isRequired, status: PropTypes.object, slot: PropTypes.object.isRequired, slots: PropTypes.array.isRequired,
  onChanged: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired, onDone: PropTypes.func.isRequired,
  onStop: PropTypes.func.isRequired,
};

function LayoutForm({ rail, onSaved }) {
  // 2026-12-01 17:39 (+07): giữ chữ đang gõ để xóa và gõ lại được; chỉ lưu khi cả hai là số nguyên từ 1.
  const [tierText, setTierText] = useState(String(rail.tiers));
  const [columnText, setColumnText] = useState(String(rail.columns));
  const [confirm, setConfirm] = useState(false);
  const { busy, run, error, notice, clear } = useRailAction();
  const tiers = Number(tierText);
  const columns = Number(columnText);
  const valid = [tiers, columns].every(value => Number.isInteger(value) && value >= 1);
  const changed = valid && (tiers !== rail.tiers || columns !== rail.columns);
  return (
    <Card title="Cấu trúc giá">
      <form className="rail-form" onSubmit={event => { event.preventDefault(); if (changed) { clear(); setConfirm(true); } }}>
        <Field label="Số hàng (tầng)">
          <input type="number" inputMode="numeric" min="1" step="1" value={tierText} onChange={e => { clear(); setTierText(e.target.value); }} />
        </Field>
        <Field label="Số cột">
          <input type="number" inputMode="numeric" min="1" step="1" value={columnText} onChange={e => { clear(); setColumnText(e.target.value); }} />
        </Field>
        <button type="submit" className="rail-button rail-button-primary" disabled={busy || !changed}>Lưu kích thước</button>
      </form>
      {!valid && <p className="rail-note">Số hàng và số cột phải là số nguyên từ 1 trở lên.</p>}
      <ActionMessage error={confirm ? "" : error} notice={notice} />
      {confirm && (
        <ConfirmModal title="Đổi kích thước giá?" confirmLabel="Lưu kích thước" busy={busy} error={error} onClose={() => setConfirm(false)}
          onConfirm={async () => {
            if (await run(() => railService.setLayout(rail.id, tiers, columns), "Đã lưu kích thước giá.")) { setConfirm(false); onSaved(); }
          }}>
          Giá mới {tiers} tầng × {columns} cột. Sau đó phải kiểm tra lại mọi điểm dừng ở thẻ Hiệu chuẩn.
        </ConfirmModal>
      )}
    </Card>
  );
}
LayoutForm.propTypes = { rail: PropTypes.object.isRequired, onSaved: PropTypes.func.isRequired };

function RailBoard({ areaId, rail, status, areaRails, reloadRails, onChanged, onStop }) {
  const load = useCallback(async signal => {
    const [boxes, ...slotLists] = await Promise.all([
      farmManagementService.getBoxes({ farmingAreaId: areaId }),
      ...areaRails.map(item => railService.slots(item.id, signal)),
    ]);
    return { boxes, slotsByRail: new Map(areaRails.map((item, index) => [item.id, slotLists[index]])) };
  }, [areaId, areaRails]);
  const state = useRailData(load);
  const [cell, setCell] = useState(null);
  const [notice, setNotice] = useState("");

  if (!state.data) return <Card><Waiting state={state} /></Card>;
  const slots = state.data.slotsByRail.get(rail.id) || [];
  const used = new Set([...state.data.slotsByRail.values()].flat().map(slot => slot.boxId));
  const free = state.data.boxes.filter(box => !used.has(box.id));
  const slot = cell && slots.find(item => item.tier === cell.tier && item.column === cell.column);
  const done = (message, close = Boolean(message)) => {
    if (close) setCell(null);
    setNotice(message);
    state.reload();
    onChanged();
  };
  const summary = railSummary(rail.tiers, rail.columns, slots);
  // 2026-12-01 18:11 (+07): số liệu bình thường gộp một dòng, chỉ hiện nhãn khi có việc cần xử lý.
  const runs = new Map(slotList(slots).map(item => [item.slot.boxId, item]));
  const noStop = summary.placed - summary.withStop;

  return (
    <Card title="Ô và hộp">
      <div className="rail-actions">
        <span className="rail-note">{summary.placed}/{summary.cells} ô có hộp · {summary.scheduled} hộp chụp theo lịch</span>
        {summary.off > 0 && <Pill>{summary.off} hộp đang tắt</Pill>}
        {noStop > 0 && <Pill tone="warn">{noStop} hộp cần gán hoặc kiểm tra điểm dừng</Pill>}
        {summary.placed < summary.cells && <Pill>{free.length} hộp của khu chưa xếp</Pill>}
        <button type="button" className="rail-button" onClick={() => { setNotice(""); state.reload(); reloadRails(); }}><RefreshCw size={15} aria-hidden="true" />Làm mới</button>
      </div>
      <ActionMessage error={state.error} notice={notice} />
      <SlotGrid tiers={rail.tiers} columns={rail.columns} slots={slots}
        linkedToRow={!!rail.farmingRowId}
        onSelect={selected => { setNotice(""); setCell(selected); }}
        renderCell={item => {
          if (!item.slot) return { title: "+ Xếp hộp", lines: [], label: item.name + ", ô trống, bấm để xếp hộp" };
          const stop = stopInfo(item.slot.stopStatus);
          const { order, status } = runs.get(item.slot.boxId);
          const point = item.slot.stopX == null ? null : "X " + formatMm(item.slot.stopX) + " · Z " + formatMm(item.slot.stopZ);
          const lines = [
            [order ? "Lượt " + order : null, point].filter(Boolean).join(" · "),
            item.slot.crabCodes?.length ? crabText(item.slot) : null,
            !item.slot.enabled || item.slot.paused ? status.label : null,
            item.slot.stopStatus === "valid" ? null : stop.label,
          ].filter(Boolean);
          return {
            title: item.slot.boxCode,
            tone: !item.slot.enabled ? "neutral" : item.slot.paused || item.slot.stopStatus !== "valid" ? "warn" : "ok",
            lines,
            label: [item.name, "hộp " + item.slot.boxCode, ...lines].join(", "),
          };
        }} />
      <p className="rail-note">Bấm ô để xếp hộp; bấm hộp để đưa camera tới, xem camera, xem lịch sử chụp, chuyển ô hoặc bật tắt.</p>
      {cell && !slot && <AssignModal rail={rail} cell={cell} boxes={free} onClose={() => setCell(null)} onDone={done} />}
      {cell && slot && <SlotModal key={slot.boxId} rail={rail} status={status} slot={slot} slots={slots} onChanged={onChanged}
        onClose={() => setCell(null)} onDone={done} onStop={onStop} />}
    </Card>
  );
}
RailBoard.propTypes = {
  areaId: PropTypes.string.isRequired, rail: PropTypes.object.isRequired, status: PropTypes.object,
  areaRails: PropTypes.array.isRequired, reloadRails: PropTypes.func.isRequired,
  onChanged: PropTypes.func.isRequired, onStop: PropTypes.func.isRequired,
};

function RailRowForm({ rail, areaRails, onSaved }) {
  const load = useCallback(signal => railService.rows(rail.farmingAreaId, signal), [rail.farmingAreaId]);
  const rows = useRailData(load);
  const [editing, setEditing] = useState(false);
  const [rowId, setRowId] = useState(rail.farmingRowId || "");
  const { busy, run, error, notice, clear } = useRailAction();
  const used = new Set(areaRails.filter(item => item.id !== rail.id).map(item => item.farmingRowId).filter(Boolean));
  const changed = rowId !== (rail.farmingRowId || "");
  const currentRow = rows.data?.find(row => row.id === rail.farmingRowId);
  return (
    <Card title="Dãy nuôi của khung">
      <div className="rail-actions">
        <span>{currentRow ? `${currentRow.code} · ${currentRow.name}` : (rail.farmingRowId ? "Đã gắn dãy" : "Chưa gắn dãy")}</span>
        <button type="button" className="rail-button" aria-expanded={editing} disabled={busy} onClick={() => {
          clear();
          setRowId(rail.farmingRowId || "");
          setEditing(!editing);
        }}>{editing ? "Đóng chọn dãy" : rail.farmingRowId ? "Chuyển dãy" : "Gắn dãy"}</button>
      </div>
      {editing && <form className="rail-form" onSubmit={async event => {
        event.preventDefault();
        if (changed && await run(() => railService.setRow(rail.id, rowId || null), "Đã lưu dãy của khung.")) onSaved();
      }}>
        <Field label="Dãy đích">
          <select value={rowId} onChange={e => { clear(); setRowId(e.target.value); }} disabled={busy || !rows.data}>
            <option value="">Không gắn dãy</option>
            {(rows.data || []).map(row => (
              <option key={row.id} value={row.id} disabled={used.has(row.id)}>
                {row.code} · {row.name}{used.has(row.id) ? " (đã có khung)" : ""}
              </option>
            ))}
          </select>
        </Field>
        <button type="submit" className="rail-button" disabled={busy || !changed}>Lưu dãy</button>
      </form>}
      {editing && changed && <p className="rail-note">Đổi dãy xong, cần hiệu chuẩn lại và kiểm tra điểm dừng trước khi chạy lịch chụp.</p>}
      <ActionMessage error={error || rows.error} notice={notice} />
    </Card>
  );
}
RailRowForm.propTypes = {
  rail: PropTypes.object.isRequired, areaRails: PropTypes.array.isRequired, onSaved: PropTypes.func.isRequired,
};

function PlaceForm({ rail, areas, placed, onMoved }) {
  const [areaId, setAreaId] = useState(rail.farmingAreaId);
  const [confirm, setConfirm] = useState(false);
  const move = useRailAction();
  const moving = areaId !== rail.farmingAreaId;
  const areaName = areas.find(area => area.id === areaId)?.name || "khu đã chọn";
  return (
    <Card title="Chuyển khu nuôi">
      <form className="rail-form" onSubmit={event => { event.preventDefault(); if (moving && !placed) { move.clear(); setConfirm(true); } }}>
        <Field label="Khu nuôi">
          <select value={areaId} onChange={e => { move.clear(); setAreaId(e.target.value); }} disabled={placed > 0}>
            {areas.map(area => <option key={area.id} value={area.id}>{area.name}</option>)}
          </select>
        </Field>
        <button type="submit" className="rail-button" disabled={move.busy || !moving || placed > 0}>Chuyển khu</button>
      </form>
      {placed > 0 && <p className="rail-note">Muốn chuyển khu thì gỡ hết hộp khỏi ô trước.</p>}
      <ActionMessage error={confirm ? "" : move.error} />
      {confirm && (
        <ConfirmModal title="Chuyển khung sang khu khác?" confirmLabel="Chuyển khu" busy={move.busy} error={move.error}
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            if (await move.run(() => railService.setArea(rail.id, areaId))) { setConfirm(false); onMoved(areaId); }
          }}>
          Khung {rail.code} chuyển sang {areaName}. Dãy đã chọn và gốc bị xóa, phải đặt gốc lại. Kiểm tra Kiosk của khu mới có khai địa chỉ mạch.
        </ConfirmModal>
      )}
    </Card>
  );
}
PlaceForm.propTypes = {
  rail: PropTypes.object.isRequired, areas: PropTypes.array.isRequired,
  placed: PropTypes.number.isRequired, onMoved: PropTypes.func.isRequired,
};

const TABS = [
  ["layout", "Cấu trúc và hộp", Grid3x3, null],
  ["calibration", "Hiệu chuẩn", Ruler, CalibrationTab],
  ["preview-scan", "Quét xem tạm", ScanLine, PreviewScan],
  ["control", "Lịch và điều khiển", CalendarClock, ControlTab],
  ["settings", "Cài đặt chụp", Camera, SettingsTab],
  ["status", "Trạng thái", Activity, StatusTab],
  ["history", "Lịch sử chụp", History, HistoryTab],
];
// Thẻ chỉ để xem vẫn mở được khi khung bị khóa.
const VIEW_ONLY = ["status", "history"];

function RailWorkspace({ rail, tab, onTab, areas, areaRails, reloadRails, reloadLinks, onMoved, focusBox, onStop }) {
  const load = useCallback(async signal => {
    const [status, slots] = await Promise.all([railService.status(rail.id, signal), railService.slots(rail.id, signal)]);
    return { status, slots };
  }, [rail.id]);
  // Khung đang chạy thì làm mới nhanh hơn.
  const { data, loading, error, loadedAt, reload } = useRailData(load, value => (value?.status?.currentKind ? 1000 : 10000));
  const status = data?.status;
  const watchLimits = tab === "calibration" && status?.online === true;
  const limitOpen = status?.limitOpen;
  const limitsEnabled = status?.limitsEnabled;
  useEffect(() => {
    if (!watchLimits) return;
    const controller = new AbortController();
    async function watch() {
      try {
        while (!controller.signal.aborted) {
          const next = await railService.liveLimits(rail.id, limitOpen, limitsEnabled, controller.signal);
          if (!next?.online || next.limitOpen !== limitOpen || next.limitsEnabled !== limitsEnabled) {
            if (!controller.signal.aborted) reload();
            break;
          }
        }
      } catch {
        // The normal status refresh continues if live updates are unavailable.
      }
    }
    watch();
    return () => controller.abort();
  }, [rail.id, watchLimits, limitOpen, limitsEnabled, reload]);
  const state = railState(status);
  const locked = status?.enabled === false;
  const Content = tab[0] === "calibration" && status?.farmingRowId ? RackCalibration : tab[3];
  const body = Content
    ? data && <Content key={tab[0]} rail={status} slots={data.slots} reload={reload} loadedAt={loadedAt} focusBox={focusBox} />
    : (
      <div className="rail-stack">
        <RailRowForm key={`row-${rail.id}-${rail.farmingAreaId}-${rail.farmingRowId}`} rail={rail} areaRails={areaRails}
          onSaved={() => { reloadRails(); reload(); }} />
        <RailBoard key={"board-" + rail.id + rail.farmingAreaId} areaId={rail.farmingAreaId} rail={rail} status={status} areaRails={areaRails}
          reloadRails={reloadRails} onChanged={reload} onStop={onStop} />
        <LayoutForm key={"size-" + rail.id} rail={rail} onSaved={reloadRails} />
        <details className="rail-more">
          <summary>Khu nuôi của khung</summary>
          <div className="rail-stack">
            <PlaceForm key={"place-" + rail.id + rail.farmingAreaId} rail={rail} areas={areas}
              placed={data?.slots.length ?? 0} onMoved={onMoved} />
          </div>
        </details>
      </div>
    );
  return (
    <div className="rail-stack">
      {status && !error && <RailLink rail={status} onChange={() => { reload(); reloadLinks(); }}/>}
      {status && !error && (
        <div className="rail-actions">
          {!status.connection && status.controllerCode && <Pill>{status.controllerCode}</Pill>}
          {(!status.connection || state.key !== "offline") && <Pill tone={state.tone}>{state.label}</Pill>}
          {status.schedulePaused && <Pill tone="warn">Lịch đang dừng</Pill>}
          {status.gap && <Pill tone="warn">Có hụt ảnh</Pill>}
          {!status.connection && !status.kioskId && <Pill tone="warn">Chưa ghép Kiosk</Pill>}
        </div>
      )}
      {locked && <p role="alert" className="rail-warning">Quản trị hệ thống đang tạm khóa khung ray này. Bạn xem được trạng thái và lịch sử, chưa thiết lập hay điều khiển được.</p>}
      <div>
        <nav className="rail-tabs" aria-label="Chức năng của khung ray">
          {TABS.map(([id, label, Icon]) => (
            <button key={id} type="button" aria-current={tab[0] === id ? "page" : undefined} onClick={() => onTab(id)}>
              <Icon size={16} aria-hidden="true" />{label}
            </button>
          ))}
        </nav>
        <LoadState loading={loading} error={data ? "" : error} onRetry={reload}>
          <div className="rail-stack">
            {data && error && <p role="alert" className="rail-alert">Chưa làm mới được: {error}</p>}
            <fieldset className="rail-fieldset" disabled={locked && !VIEW_ONLY.includes(tab[0])}>{body}</fieldset>
          </div>
        </LoadState>
      </div>
    </div>
  );
}
RailWorkspace.propTypes = {
  rail: PropTypes.object.isRequired, tab: PropTypes.array.isRequired, onTab: PropTypes.func.isRequired,
  areas: PropTypes.array.isRequired, areaRails: PropTypes.array.isRequired, reloadRails: PropTypes.func.isRequired,
  reloadLinks: PropTypes.func.isRequired,
  onMoved: PropTypes.func.isRequired, focusBox: PropTypes.string, onStop: PropTypes.func.isRequired,
};

const NO_RAILS = [];

export default function RailSetup() {
  // Khu được chọn ở đầu trang; chưa chọn khu nào thì liệt kê khung của mọi khu.
  const { areas, selectedAreaId, setSelectedAreaId, areasLoading, areasError } = useSelectedArea();
  const layouts = useRailData(railService.layouts);
  const [creating, setCreating] = useState(false);
  const [paired, setPaired] = useState(null);
  useEffect(() => onRackChange(layouts.reload), [layouts.reload]);
  const [params, setParams] = useSearchParams();
  const railId = params.get("rail");
  const tab = TABS.find(item => item[0] === params.get("tab")) || TABS[0];
  // Đổi khung hoặc thẻ thì bỏ hộp đang được chọn sẵn.
  const choose = (key, value, box) => setParams(current => {
    const next = new URLSearchParams(current);
    next.set(key, value);
    if (box) next.set("box", box);
    else next.delete("box");
    return next;
  }, { replace: true });

  const rails = layouts.data || NO_RAILS;
  const choices = selectedAreaId ? rails.filter(item => item.farmingAreaId === selectedAreaId) : rails;
  const rail = choices.find(item => item.id === railId) || choices[0];
  const hasHardware = choices.some(item => item.operationMode === "Hardware");
  const loadLinks = useCallback(signal => hasHardware ? railService.connections(signal) : NO_RAILS, [hasHardware]);
  const links = useRailData(loadLinks, hasHardware ? 10000 : 0);
  const areaId = rail?.farmingAreaId || "";
  const areaRails = useMemo(() => rails.filter(item => item.farmingAreaId === areaId), [rails, areaId]);
  const areaName = id => areas.find(area => area.id === id)?.name || "Khu chưa rõ";

  function saved(id, area, controllerCode) {
    setPaired(controllerCode ? { id, controllerCode } : null);
    if (controllerCode) links.reload();
    setCreating(false);
    if (area && selectedAreaId !== area) setSelectedAreaId(area);
    setParams(id ? { rail: id } : {}, { replace: true });
    // The active page also subscribes on a separate channel.
    if (!notifyRackChange(area)) layouts.reload();
  }
  return (
    <RailTheme.Provider value="light">
    <div className="rail-light mx-auto flex w-full max-w-[1600px] flex-col gap-5">
      <PageReveal>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[30px] font-bold tracking-tight text-[#153b56]">Khung ray camera</h1>
            <p className="mt-1 text-sm text-[#526f79]">Tạo ray mô phỏng theo dãy hoặc thiết lập khung đã gắn thiết bị.</p>
          </div>
          <button type="button" className="rail-button rail-button-primary" onClick={() => setCreating(true)}
            disabled={!layouts.data || areasLoading || !areas.length}><Plus size={17}/> Tạo ray mô phỏng</button>
        </header>
      </PageReveal>
      <Card>
        {layouts.data && !areasLoading ? (
          <div className="rail-form">
            <Field label="Khung ray" hint="Chọn khu nuôi ở thanh trên cùng.">
              <select value={rail?.id || ""} onChange={e => choose("rail", e.target.value)} disabled={!choices.length}>
                {!choices.length && <option value="">Khu này chưa có khung</option>}
                {choices.map(item => <option key={item.id} value={item.id}>{item.code} · {areaName(item.farmingAreaId)} · {item.operationMode === "Simulation" ? "Mô phỏng" : "Phần cứng"}</option>)}
              </select>
            </Field>
          </div>
        ) : <Waiting state={layouts} />}
        <ActionMessage error={areasError} />
        {hasHardware && !areasLoading && <ConnectionOverview rails={choices} activeId={rail?.id} areaName={areaName}
          onChoose={id => choose("rail", id)} links={links}/>}
        {layouts.data && !areasLoading && !rail && <p className="rail-note">Chưa có khung ray. Chọn “Tạo ray mô phỏng” để gắn ray vào một dãy.</p>}
      </Card>
      {paired && paired.id === rail?.id && <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">
        <span>Đã ghép <strong>{paired.controllerCode}</strong> với {rail.code}. Vị trí hộp được giữ nguyên. Hãy hiệu chuẩn trước khi quét.</span>
        <button type="button" className="font-semibold underline" onClick={() => setPaired(null)}>Đóng</button>
      </div>}
      {creating && <CreateSimulationRail areas={areas} rails={rails} selectedAreaId={selectedAreaId}
        onClose={() => setCreating(false)} onSaved={saved}/>}
      {rail?.operationMode === "Simulation" ? (
        <SimulationRailPanel key={rail.id} rail={rail} onSaved={saved} />
      ) : rail && (
        <RailWorkspace key={rail.id} rail={rail} tab={tab} onTab={id => choose("tab", id)}
          areas={areas} areaRails={areaRails} reloadRails={layouts.reload} reloadLinks={links.reload}
          focusBox={params.get("box") || undefined} onStop={boxId => choose("tab", "calibration", boxId)}
          onMoved={areaId => {
            // Đang lọc theo khu thì đổi bộ lọc theo, để khung vừa chuyển vẫn hiện.
            if (selectedAreaId) setSelectedAreaId(areaId);
            choose("rail", rail.id);
            layouts.reload();
          }} />
      )}
    </div>
    </RailTheme.Provider>
  );
}
