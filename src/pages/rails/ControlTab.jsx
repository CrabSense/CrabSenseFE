// 2026-11-30 00:24 (+07): M03 lịch chụp và điều khiển.
// 2026-11-30 23:52 (+07): chuyển sang trang của quản trị viên trại.
// 2026-12-01 10:42 (+07): liệt kê hộp sẽ được chụp theo lịch và cho bật tắt từng hộp.
import { useCallback, useState } from "react";
import PropTypes from "prop-types";
import { Plus } from "lucide-react";
import { DataTable, LoadState, Panel } from "../../components/rails/RailPanels";
import railService from "../../services/railService";
import useRailData, { useRailAction } from "../../components/rails/useRailData";
import { ActionMessage, ConfirmModal, Field, Pill, RailModal } from "../../components/rails/RailUi";
import { DAY_LABELS, daysText, minuteToTime, timeToMinute } from "../../components/rails/railModel";
import SlotList from "../../components/rails/SlotList";
import MovePanel from "./MovePanel";
import { tabProps } from "./railProps";

function ScheduleForm({ railId, schedule, onClose, onSaved }) {
  const [time, setTime] = useState(schedule ? minuteToTime(schedule.minuteOfDay) : "06:00");
  const [days, setDays] = useState(schedule?.days || "1111111");
  const [enabled, setEnabled] = useState(schedule?.enabled ?? true);
  const { busy, run, error } = useRailAction();
  const minute = timeToMinute(time);
  const invalid = minute == null ? "Chọn giờ chụp." : days.includes("1") ? "" : "Chọn ít nhất một ngày.";
  const toggle = index => setDays(value => value.slice(0, index) + (value[index] === "1" ? "0" : "1") + value.slice(index + 1));
  const submit = event => {
    event.preventDefault();
    if (invalid) return;
    run(async () => {
      if (schedule) await railService.updateSchedule(railId, schedule.id, { minuteOfDay: minute, days, enabled });
      else await railService.addSchedule(railId, { minuteOfDay: minute, days });
      onSaved();
    });
  };
  return (
    <RailModal title={schedule ? "Sửa lịch chụp" : "Thêm lịch chụp"} busy={busy} onClose={onClose}>
      <form onSubmit={submit} className="rail-stack">
        <Field label="Giờ bắt đầu (giờ tại trại)"><input type="time" value={time} onChange={e => setTime(e.target.value)} required /></Field>
        <fieldset className="rail-days">
          <legend>Ngày chụp</legend>
          {DAY_LABELS.map((label, index) => (
            <label key={label} className="rail-day"><input type="checkbox" checked={days[index] === "1"} onChange={() => toggle(index)} />{label}</label>
          ))}
        </fieldset>
        {schedule && <label className="rail-check"><input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} />Bật mốc lịch này</label>}
        <ActionMessage error={error || invalid} />
        <div className="rail-actions rail-actions-end">
          <button type="button" className="rail-button" onClick={onClose} disabled={busy}>Đóng</button>
          <button type="submit" className="rail-button rail-button-primary" disabled={busy || Boolean(invalid)}>{busy ? "Đang lưu..." : "Lưu lịch"}</button>
        </div>
      </form>
    </RailModal>
  );
}
ScheduleForm.propTypes = {
  railId: PropTypes.string.isRequired,
  schedule: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
};

export default function ControlTab({ rail, slots, reload }) {
  const load = useCallback(signal => railService.schedules(rail.id, signal), [rail.id]);
  const schedules = useRailData(load);
  const action = useRailAction(schedules.reload);
  const resume = useRailAction(reload);
  const toggle = useRailAction(reload);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);

  const columns = [
    { key: "time", label: "Giờ", render: row => <strong>{minuteToTime(row.minuteOfDay)}</strong> },
    { key: "days", label: "Ngày", render: row => daysText(row.days) },
    { key: "enabled", label: "Trạng thái", render: row => <Pill tone={row.enabled ? "ok" : "neutral"}>{row.enabled ? "Bật" : "Tắt"}</Pill> },
    { key: "actions", label: "Thao tác", render: row => (
      <span className="rail-actions">
        <button type="button" className="rail-button" disabled={action.busy}
          onClick={() => action.run(() => railService.updateSchedule(rail.id, row.id, { minuteOfDay: row.minuteOfDay, days: row.days, enabled: !row.enabled }))}>
          {row.enabled ? "Tắt" : "Bật"}
        </button>
        <button type="button" className="rail-button" onClick={() => setEditing(row)}>Sửa</button>
        <button type="button" className="rail-button rail-button-danger" onClick={() => { action.clear(); setRemoving(row); }}>Xóa</button>
      </span>
    ) },
  ];

  return (
    <div className="rail-split">
      <Panel title="Lịch chụp">
        <div className="rail-stack">
          {rail.schedulePaused && (
            <div className="rail-warning">
              <span>Lịch đang dừng (sau khi đổi giới hạn hoặc mất liên lạc). Kiểm tra điểm dừng rồi cho chạy lại.</span>
              <button type="button" className="rail-button" disabled={resume.busy}
                onClick={() => resume.run(() => railService.resume(rail.id), "Lịch đã chạy lại.")}>Cho lịch chạy lại</button>
            </div>
          )}
          <ActionMessage error={resume.error} notice={resume.notice} />
          <div className="rail-actions">
            <button type="button" className="rail-button rail-button-primary" onClick={() => setEditing({})}><Plus size={16} aria-hidden="true" />Thêm lịch</button>
          </div>
          <LoadState loading={schedules.loading} error={schedules.data ? "" : schedules.error} onRetry={schedules.reload}>
            <DataTable columns={columns} rows={schedules.data || []} empty="Chưa có lịch chụp." />
          </LoadState>
          <ActionMessage error={removing ? "" : action.error} />
          <p className="rail-note">Mỗi mốc mở một cửa sổ chụp 15 phút. Hộp chưa chụp xong khi hết cửa sổ được ghi là hụt ảnh.</p>
        </div>
      </Panel>
      <MovePanel rail={rail} reload={reload} />
      <Panel title="Hộp được chụp theo lịch">
        <div className="rail-stack">
          <p className="rail-note">Khung đi lần lượt từ hàng trên xuống, mỗi hàng từ trái qua phải. Hộp đang tắt, bị tạm dừng hoặc chưa có điểm dừng hợp lệ thì không có lượt.</p>
          <SlotList slots={slots} busy={toggle.busy}
            onToggle={slot => toggle.run(() => railService.setSlotEnabled(rail.id, slot.boxId, !slot.enabled),
              "Đã " + (slot.enabled ? "tắt" : "bật") + " hộp " + slot.boxCode + ".")} />
          <ActionMessage error={toggle.error} notice={toggle.notice} />
        </div>
      </Panel>
      {editing && (
        <ScheduleForm railId={rail.id} schedule={editing.id ? editing : null} onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); schedules.reload(); }} />
      )}
      {removing && (
        <ConfirmModal title="Xóa mốc lịch?" confirmLabel="Xóa lịch" danger busy={action.busy} error={action.error}
          onClose={() => setRemoving(null)}
          onConfirm={async () => { if (await action.run(() => railService.deleteSchedule(rail.id, removing.id))) setRemoving(null); }}>
          Mốc {minuteToTime(removing.minuteOfDay)} ({daysText(removing.days)}) sẽ không chạy nữa.
        </ConfirmModal>
      )}
    </div>
  );
}
ControlTab.propTypes = tabProps;
