import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Cpu, X } from "lucide-react";
import { Dialog } from "radix-ui";
import rasService from "../../services/rasService";

const labels = {
  SOURCE_PUMP: "Bơm bể nguồn", SETTLING_PUMP: "Bơm bể lắng", AERATION: "Sủi oxy",
  SKIMMER: "Skimmer", DRUM: "Drum",
};
const secondary = "rounded-lg border border-[#c9dfd9] px-3 py-2 text-sm font-medium hover:bg-[#edf6f5] disabled:opacity-50";
const boardName = board => [board.name, board.deviceCode].filter(Boolean).join(" · ");

export default function SharedController({ diagram, busy, execute, open, onOpen, onClose, error }) {
  // The server determines group membership from the actual tank and equipment types.
  const machines = diagram.nodes.flatMap(node => node.equipment ?? []).filter(item => item.controllerGroup);
  const groups = [];
  for (const machine of machines) {
    const key = machine.controllerGroup === "DRUM" ? machine.rasComponentId : machine.id;
    let group = groups.find(g => g.key === key);
    if (!group) {
      group = { key, label: labels[machine.controllerGroup] ?? machine.controllerGroup, items: [] };
      groups.push(group);
    }
    group.items.push(machine);
  }
  const linked = machines.filter(item => item.controllerDeviceId);
  const current = linked[0];
  const complete = linked.length === machines.length;
  const [boards, setBoards] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selection, setSelection] = useState("");
  const [choices, setChoices] = useState({});
  const currentId = current?.controllerDeviceId;

  useEffect(() => {
    if (!open) return;
    const request = new AbortController();
    setSelection(currentId ?? "");
    setChoices({});
    setBoards(null);
    setFailed(false);
    rasService.getControllers(diagram.areaId, request.signal).then(data => {
      if (!request.signal.aborted) setBoards(data);
    }).catch(() => {
      if (!request.signal.aborted) setFailed(true);
    });
    return () => request.abort();
  }, [open, diagram.areaId, attempt, currentId]);

  if (!machines.length) return null;
  const summary = groups.length + " nhóm · " + machines.length + " thiết bị";
  const removing = selection === "remove";
  const same = selection === currentId;
  const board = boards?.find(item => item.id === selection);
  const ports = board?.outputs ?? [];
  const outputs = new Map();
  let changed = false;
  for (const group of groups) {
    const stored = group.items.find(item => item.observationPortId && item.controllerDeviceId === selection);
    const selected = choices[group.key];
    const port = selected === undefined
      ? ports.find(p => p.id === stored?.observationPortId && p.configVersion === stored?.observationConfigVersion)
      : ports.find(p => p.id === selected);
    group.port = port;
    group.outdated = !!stored && selected === undefined && !port;
    for (const item of group.items) {
      if (port) outputs.set(item.id, port);
      if ((port?.id ?? null) !== (item.observationPortId ?? null) ||
          (port?.configVersion ?? null) !== (item.observationConfigVersion ?? null)) changed = true;
    }
  }
  const canSave = !busy && (removing || (board && (!same || !complete || changed) && !groups.some(g => g.outdated)));
  const submitText = removing ? "Gỡ liên kết" : same ? "Lưu cổng theo dõi" : current ? "Đổi bộ điều khiển" : "Gắn bộ điều khiển";

  async function submit(event) {
    event.preventDefault();
    if (!canSave) return;
    const saved = await execute(
      id => rasService.setSharedController(id, removing ? null : selection, machines, outputs),
      removing ? "Đã gỡ bộ điều khiển chung." : same ? "Đã cập nhật cổng theo dõi trên mô phỏng 3D."
        : "Đã ghép bộ điều khiển chung cho " + machines.length + " thiết bị.",
      "controller",
    );
    if (saved) onClose();
  }

  return <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#dcebe8] pt-4 text-sm">
    <div className="flex min-w-0 items-start gap-2.5 [overflow-wrap:anywhere]">
      <Cpu size={18} className="mt-0.5 shrink-0 text-[#147e75]" />
      <div>
        <h3 className="font-semibold">Bộ điều khiển chung</h3>
        <p className="mt-1 text-[#526f79]">{current
          ? current.controller ? boardName(current.controller) : "Bộ điều khiển không còn khả dụng"
          : "Chưa ghép"} · {summary}</p>
        {current && !complete && <p className="mt-1 text-amber-800">Còn {machines.length - linked.length} thiết bị chưa ghép.</p>}
        {current && <p className="mt-1 text-xs text-[#526f79]">Cổng theo dõi 3D · {groups.filter(g => g.items.every(i => i.observationPortId)).length}/{groups.length} nhóm</p>}
      </div>
    </div>
    <button type="button" disabled={busy} className={secondary} onClick={onOpen}>
      {current ? "Quản lý liên kết" : "Gắn bộ điều khiển"}
    </button>

    <Dialog.Root open={open} onOpenChange={show => { if (!show && !busy) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[120] bg-[#0b3139]/25 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[121] max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-5 text-sm text-[#153b56] shadow-xl outline-none [overflow-wrap:anywhere]">
          <div className="flex items-center justify-between gap-2">
            <Dialog.Title className="text-lg font-semibold">Bộ điều khiển chung</Dialog.Title>
            <Dialog.Close aria-label="Đóng" className="rounded-lg p-1.5 hover:bg-[#edf6f5]" disabled={busy}><X size={18} /></Dialog.Close>
          </div>
          <Dialog.Description className="mt-1 text-[#526f79]">{diagram.areaName} · {summary}</Dialog.Description>
          <form onSubmit={submit} className="space-y-3">
            {current && <p>Đang ghép · <strong>{current.controller ? boardName(current.controller) : "Không còn khả dụng"}</strong></p>}
            {failed ? <p role="alert" className="text-red-700">Không tải được danh sách bộ điều khiển.{" "}
              <button type="button" className="font-medium underline" onClick={() => setAttempt(n => n + 1)}>Thử lại</button>
            </p> : !boards ? <p role="status">Đang tải bộ điều khiển…</p>
              : boards.length === 0 && <p role="status" className="rounded-lg bg-amber-50 p-3 text-amber-900">
                Khu này chưa có bộ điều khiển phù hợp. Hãy nhờ quản trị viên hệ thống đăng ký và duyệt bộ điều khiển RAS cho khu này.
              </p>}
            {(!!boards?.length || current) && <label className="block font-medium">Bộ điều khiển của khu
              <select className="mt-1.5 block w-full min-w-0 rounded-lg border border-[#c9dfd9] bg-white px-3 py-2.5 font-normal"
                disabled={busy} value={selection} onChange={event => { setSelection(event.target.value); setChoices({}); }}>
                <option value="">Chọn bộ điều khiển</option>
                {boards?.map(board => <option key={board.id} value={board.id}>
                  {boardName(board)}{board.id === current?.controllerDeviceId ? " (đang ghép)" : ""}
                </option>)}
                {current && <option value="remove">Gỡ liên kết chung</option>}
              </select>
            </label>}
            {board && !ports.length && <p className="text-xs text-amber-800">Bộ điều khiển chưa báo cổng đầu ra. Bạn có thể ghép trước rồi chọn cổng sau.</p>}
            <div className="divide-y divide-[#dcebe8] rounded-xl bg-[#f4f9f8] px-3">
              {groups.map(group => <div key={group.key} className="flex flex-wrap items-center gap-2 py-2.5">
                <div className="min-w-0 flex-[1_1_150px]">
                  <p className="font-semibold">{group.label}</p>
                  <p className="text-xs leading-5 text-[#526f79]">{group.items.map(item => item.name).join(" · ")}</p>
                </div>
                {board && (ports.length > 0 || group.outdated) && <select
                  aria-label={"Cổng theo dõi " + group.label} className="min-w-0 max-w-full flex-[1_1_135px] rounded-lg border border-[#c9dfd9] bg-white p-2 text-sm"
                  value={group.outdated ? "expired" : group.port?.id ?? ""} disabled={busy}
                  onChange={event => setChoices({ ...choices, [group.key]: event.target.value })}>
                  {group.outdated && <option value="expired" disabled>Chọn lại cổng</option>}
                  <option value="">Chưa gán cổng</option>
                  {ports.map(port => <option key={port.id} value={port.id}
                    disabled={groups.some(other => other !== group && other.port?.id === port.id)}>
                    Kênh {port.channel} · {port.code}
                  </option>)}
                </select>}
              </div>)}
            </div>
            {board && groups.some(g => g.outdated) && <p role="alert" className="text-amber-800">
              Cấu hình đầu ra đã thay đổi. Hãy kiểm tra lại các cổng theo dõi trước khi lưu.
            </p>}
            <p className="text-xs leading-5 text-[#526f79]">{removing ? "Bạn sẽ gỡ liên kết của tất cả thiết bị trong nhóm. " : ""}
              Thao tác này chỉ lưu liên kết. Cấu hình rơ-le và trạng thái các máy vẫn giữ nguyên.
            </p>
            {error && <p role="alert" className="text-red-700">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2 border-t border-[#dcebe8] pt-4">
              <button type="button" disabled={busy} className={secondary} onClick={onClose}>Hủy</button>
              <button type="submit" disabled={!canSave}
                className={"rounded-lg px-4 py-2 font-semibold text-white disabled:opacity-50 " + (removing ? "bg-red-700" : "bg-[#147e75]")}>
                {busy ? "Đang lưu…" : submitText}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </div>;
}

SharedController.propTypes = {
  diagram: PropTypes.object.isRequired,
  busy: PropTypes.bool.isRequired,
  execute: PropTypes.func.isRequired,
  open: PropTypes.bool.isRequired,
  onOpen: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  error: PropTypes.string,
};
