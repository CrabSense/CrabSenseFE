import { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import rasService from "../../services/rasService";
import { suggestWiring } from "./wiringDefaults";

const selectStyle = "mt-1 w-full min-w-0 rounded-lg border border-[#c9dfd9] bg-white px-3 py-2 text-sm";

export default function PhysicalWiring({ diagram, busy, execute, error, farmMode = false }) {
  const [boards, setBoards] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [controllerId, setControllerId] = useState(diagram.controllerDeviceId ?? "");
  const [outputs, setOutputs] = useState({});
  const [floats, setFloats] = useState({});
  const [attempt, setAttempt] = useState(0);
  const equipment = useMemo(() => diagram.nodes.flatMap(node => (node.equipment ?? []).map(item => ({ ...item, tankName: node.displayLabel }))), [diagram]);
  const controllableEquipment = equipment.filter(item => !["INLET_VALVE", "DRAIN_VALVE", "VALVE"].includes(item.type));
  const tanks = useMemo(() => diagram.nodes, [diagram]);

  useEffect(() => {
    const request = new AbortController();
    setBoards(null);
    setLoadError("");
    rasService.getControllers(diagram.areaId, request.signal).then(setBoards)
      .catch(cause => { if (!request.signal.aborted) setLoadError(cause.message || "Không tải được Controller."); });
    return () => request.abort();
  }, [diagram.areaId, attempt]);
  useEffect(() => {
    setControllerId(diagram.controllerDeviceId ?? "");
    setOutputs(Object.fromEntries(equipment.map(item => [item.id, item.controlPortId ?? ""])));
    setFloats(Object.fromEntries(tanks.map(tank => [tank.id, {
      bottom: tank.bottomFloatPortId ?? "", top: tank.topFloatPortId ?? "",
    }])));
  }, [diagram, equipment, tanks]);

  const board = boards?.find(item => item.id === controllerId);
  const outputPorts = board?.outputs ?? [];
  const inputPorts = board?.inputs ?? [];
  const chosenOutputs = Object.values(outputs).filter(Boolean);
  const chosenInputs = Object.values(floats).flatMap(value => [value.bottom, value.top]).filter(Boolean);
  const duplicate = new Set(chosenOutputs).size !== chosenOutputs.length || new Set(chosenInputs).size !== chosenInputs.length;
  const changed = controllerId !== (diagram.controllerDeviceId ?? "") ||
    equipment.some(item => (outputs[item.id] ?? "") !== (item.controlPortId ?? "")) ||
    tanks.some(tank => (floats[tank.id]?.bottom ?? "") !== (tank.bottomFloatPortId ?? "") ||
      (floats[tank.id]?.top ?? "") !== (tank.topFloatPortId ?? ""));

  function chooseBoard(id) {
    setControllerId(id);
    const selected = boards?.find(item => item.id === id);
    if (id === diagram.controllerDeviceId) {
      const savedOutputs = Object.fromEntries(equipment.map(item => [item.id, item.controlPortId ?? ""]));
      const savedFloats = Object.fromEntries(tanks.map(tank => [tank.id, {
        bottom: tank.bottomFloatPortId ?? "", top: tank.topFloatPortId ?? "",
      }]));
      const next = selected ? suggestWiring(diagram, selected, savedOutputs, savedFloats) :
        { outputs: savedOutputs, floats: savedFloats };
      setOutputs(next.outputs);
      setFloats(next.floats);
    } else {
      const next = selected ? suggestWiring(diagram, selected) : { outputs: {}, floats: {} };
      setOutputs(next.outputs);
      setFloats(next.floats);
    }
  }

  function fillDefaults() {
    if (!board) return;
    const next = suggestWiring(diagram, board, outputs, floats);
    setOutputs(next.outputs);
    setFloats(next.floats);
  }

  async function save(event) {
    event.preventDefault();
    if (!board || duplicate || !changed || busy) return;
    await execute(id => (farmMode ? rasService.setFarmWiring : rasService.setWiring)(id, {
      controllerDeviceId: board.id,
      expectedControllerDeviceId: diagram.controllerDeviceId ?? null,
      equipment: equipment.map(item => ({
        equipmentId: item.id, portId: outputs[item.id] || null, expectedPortId: item.controlPortId ?? null,
      })),
      tanks: tanks.map(tank => ({
        componentId: tank.id, bottomPortId: floats[tank.id]?.bottom || null,
        topPortId: floats[tank.id]?.top || null,
        expectedBottomPortId: tank.bottomFloatPortId ?? null,
        expectedTopPortId: tank.topFloatPortId ?? null,
      })),
    }));
  }

  return <form onSubmit={save} className="mt-5 space-y-5 border-t border-[#dcebe8] pt-5 text-sm">
    <div>
      <h3 className="font-semibold">{farmMode ? "Đổi vị trí SSR và phao" : "Gắn Controller, SSR và phao vào hệ RAS"}</h3>
      <p className="mt-1 text-[#526f79]">Chọn SSR cho thiết bị điện và phao cho thành phần cần theo dõi. Mỗi kênh chỉ được dùng tại một vị trí.</p>
    </div>
    {loadError && <p role="alert" className="text-red-700">{loadError} <button type="button" className="underline" onClick={() => setAttempt(n => n + 1)}>Tải lại</button></p>}
    {!boards && !loadError && <p>Đang tải Controller…</p>}
    {!farmMode && <label className="block font-medium">Controller của hệ RAS
      <select className={selectStyle} value={controllerId} onChange={event => chooseBoard(event.target.value)} disabled={!boards || busy}>
        <option value="">Chọn Controller</option>
        {boards?.map(item => <option key={item.id} value={item.id}>{item.deviceCode} · {item.name || item.deviceType}</option>)}
      </select>
    </label>}
    {farmMode && <p className="font-medium">Controller: {board?.deviceCode || "Chưa có Controller hợp lệ"}</p>}
    {board && <button type="button" onClick={fillDefaults} disabled={busy}
      className="rounded-lg border border-[#147e75] px-3 py-2 font-medium text-[#147e75] disabled:opacity-50">
      Điền kênh theo mẫu
    </button>}
    {board && <>
      <section>
        <h4 className="font-semibold">Thiết bị và kênh SSR ({controllableEquipment.length})</h4>
        <div className="mt-2 grid gap-3 md:grid-cols-2">
          {controllableEquipment.map(item => <label key={item.id} className="block min-w-0 rounded-lg border border-[#dcebe8] p-3 font-medium">
            <span className="block truncate">{item.name} · {item.tankName}</span>
            <span className="block text-xs font-normal text-[#526f79]">{item.code}{!item.catalogItemId && " · Chưa chọn thiết bị trong danh mục"}</span>
            <select className={selectStyle} aria-label={`SSR cho ${item.name}`} value={outputs[item.id] ?? ""}
              disabled={busy || !item.catalogItemId} onChange={event => setOutputs({ ...outputs, [item.id]: event.target.value })}>
              <option value="">Chưa gán SSR</option>
              {outputPorts.map(port => <option key={port.id} value={port.id} disabled={chosenOutputs.includes(port.id) && outputs[item.id] !== port.id}>
                SSR {port.channel} · {port.code}
              </option>)}
            </select>
          </label>)}
        </div>
      </section>
      <section>
        <h4 className="font-semibold">Phao theo thành phần ({tanks.length})</h4>
        <div className="mt-2 grid gap-3 md:grid-cols-2">
          {tanks.map(tank => <div key={tank.id} className="min-w-0 rounded-lg border border-[#dcebe8] p-3">
            <p className="font-medium">{tank.displayLabel}</p>
            {[["bottom", "Phao đáy"], ["top", "Phao mặt"]].map(([kind, label]) => <label key={kind} className="mt-2 block">
              {label}
              <select className={selectStyle} value={floats[tank.id]?.[kind] ?? ""} disabled={busy}
                onChange={event => setFloats({ ...floats, [tank.id]: { ...floats[tank.id], [kind]: event.target.value } })}>
                <option value="">Chưa gán phao</option>
                {inputPorts.map(port => <option key={port.id} value={port.id}
                  disabled={chosenInputs.includes(port.id) && floats[tank.id]?.[kind] !== port.id}>
                  Phao {port.channel} · {port.code}
                </option>)}
              </select>
              {(() => {
                const input = inputPorts.find(port => port.id === floats[tank.id]?.[kind]);
                if (!input) return null;
                const at = input.lastReportedAt ? new Date(input.lastReportedAt) : null;
                const known = typeof input.reportedOn === "boolean";
                return <span className="mt-1 block text-xs text-[#526f79]">{known
                  ? `${input.reportedOn ? "Đang chạm phao" : "Không chạm phao"}${at && Date.now() - at.getTime() >= 30000 ? ` · báo lúc ${at.toLocaleString("vi-VN")}` : ""}`
                  : "Chưa có mẫu đo phao"}</span>;
              })()}
            </label>)}
          </div>)}
        </div>
      </section>
    </>}
    {duplicate && <p role="alert" className="text-red-700">Một kênh đang được chọn nhiều lần.</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <button type="submit" disabled={!board || !changed || duplicate || busy || !diagram.nodes.length}
      className="rounded-lg bg-[#147e75] px-4 py-2.5 font-semibold text-white disabled:opacity-50">
      {busy ? "Đang lưu…" : "Lưu liên kết hệ RAS"}
    </button>
  </form>;
}

PhysicalWiring.propTypes = {
  diagram: PropTypes.object.isRequired,
  busy: PropTypes.bool.isRequired,
  execute: PropTypes.func.isRequired,
  error: PropTypes.string,
  farmMode: PropTypes.bool,
};
