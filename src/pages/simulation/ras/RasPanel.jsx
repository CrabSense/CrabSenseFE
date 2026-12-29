import { useState } from "react";
import PropTypes from "prop-types";
import { ArrowRight, Check, ChevronRight, Waves, X } from "lucide-react";
import { countEquipment, equipmentTypes } from "../../ras/circulationText";
import { signalText } from "./equipmentStatus.js";
import RasControls from "./RasControls";
import authService from "../../../services/authService";
import { FARM_MANAGER_ROLE } from "../../../constants/roles";

const flowLabels = {
  flowing: ["Đang chảy", "Flowing"], stopped: ["Đã dừng", "Stopped"],
  washing: ["Đang rửa lưới", "Rinsing"], draining: ["Đang xả nước còn lại", "Draining"],
  unknown: ["Chưa có tín hiệu", "No signal"], both: ["Ống đáy và vòi DC9", "Bottom pipe and DC9"],
  bypass: ["Chỉ qua ống đáy", "Bottom pipe only"], dc9: ["Chỉ qua vòi DC9", "DC9 only"],
};

export default function RasPanel({ diagram, readings, refreshOutputs, pumpSteps, chooseSpeed, flowStates, scaled, selection, select, close, en }) {
  const [tab, setTab] = useState("nodes");
  const {nodes, flows}=diagram;
  const byId=new Map(nodes.map(n=>[n.id,n]));
  const total=countEquipment(nodes);
  const canOperate=authService.getStoredUser()?.role===FARM_MANAGER_ROLE;
  const button="block w-full rounded-xl border p-3 text-left transition-colors ";
  const tone=active=>active?"border-teal-500 bg-teal-50":"border-slate-200 hover:border-teal-400 hover:bg-slate-50";
  const tabs=[["nodes",en?"Components":"Thành phần",nodes.length],["flows",en?"Pipes":"Đường nước",flows.length]];
  if (canOperate && nodes.some(n => n.equipment.some(e => e.controllerGroup))) tabs.push(["controls", en ? "Control" : "Điều khiển"]);

  return <aside data-ras-panel aria-label={en?"RAS circuit":"Hệ thống tuần hoàn"}
    className="absolute inset-y-0 right-0 flex w-[324px] flex-col border-l border-[#dce6ea] bg-white text-[#11334b] @max-[820px]:inset-x-0 @max-[820px]:top-auto @max-[820px]:h-[min(370px,47%)] @max-[820px]:w-full @max-[820px]:border-t">
    <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4">
      <div>
        <h3 className="flex items-center gap-2 text-base font-semibold"><Waves size={19} className="text-teal-700"/>
          {en?"RAS circuit":"Hệ thống tuần hoàn"}</h3>
        <p className="mt-0.5 text-xs text-slate-600">{total} {en?"devices":"thiết bị"} · {en?"Simulated flow":"Dòng chảy mô phỏng"}</p>
        {readings && <p className="mt-1 flex flex-wrap gap-x-1.5 text-xs font-medium text-teal-800">
          <span>{en ? "Controller outputs" : "Tín hiệu đầu ra"}</span>
          <span className="[overflow-wrap:anywhere]">{nodes.flatMap(n => n.equipment).find(e => e.controllerCode)?.controllerCode}</span>
        </p>}
      </div>
      <button type="button" data-close-ras onClick={close} aria-label={en?"Close RAS":"Đóng RAS"} className="rounded-lg p-2 hover:bg-slate-100"><X size={18}/></button>
    </div>
    <div className="mx-3 mb-2 flex gap-0.5 rounded-lg bg-slate-100 p-1">
      {tabs.map(([key,label,n])=><button type="button" key={key} data-ras-tab={key} aria-pressed={tab===key}
        className={"flex-1 whitespace-nowrap rounded-md px-1 py-2 text-xs font-semibold "+(tab===key?"bg-white text-teal-800 shadow-sm":"text-slate-600")}
        onClick={()=>{setTab(key);if(key !== "controls") select({});}}>{label}{n != null && " · " + n}</button>)}
    </div>
    <div key={tab} className="min-h-0 flex-1 space-y-2 overflow-auto px-3 pb-3 text-sm">
      {tab==="controls" && <RasControls diagram={diagram} readings={readings} en={en} refreshOutputs={refreshOutputs}
        pumpSteps={pumpSteps} chooseSpeed={chooseSpeed}
        selected={selection.nodeId} select={select} />}
      {tab==="nodes" && nodes.map((node,i)=>{
        const active=selection.nodeId===node.id;
        return <button type="button" key={node.id} data-ras-node={node.id} aria-pressed={active}
          onClick={()=>select(active?{}:{nodeId:node.id})} className={button+tone(active)}>
          <span className="flex items-center gap-2">
            <span className="rounded-md bg-[#16455b] px-1.5 py-1 text-[11px] font-semibold tabular-nums text-white">{String(i+1).padStart(2,"0")}</span>
            <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{node.name}</span>
            {node.capacity>0 && <span className="text-xs text-slate-600">{node.capacity} L</span>}
            {active?<Check size={15}/>:<ChevronRight size={15}/>}
          </span>
          {node.equipment.map(e=><span key={e.id} data-ras-device={e.id} title={equipmentTypes.get(e.type)}
            className="mt-1.5 flex items-baseline justify-between gap-2 pl-8 text-xs leading-5 text-slate-600">
            <span className="min-w-0 [overflow-wrap:anywhere]">{e.name || equipmentTypes.get(e.type)}</span>
            {readings?.has(e.id)
              ? <Signal row={readings.get(e.id)} en={en} />
              : e.speedLevels>0 && <span className="shrink-0 text-teal-700">{e.speedLevels} {en?"speeds":"cấp"}</span>}
          </span>)}
        </button>;
      })}
      {tab==="flows" && !flows.length && <p className="p-3 text-center text-slate-600">{en?"No pipes configured.":"Chưa cấu hình đường nước."}</p>}
      {tab==="flows" && flows.map(flow=>{
        const from=byId.get(flow.from), to=byId.get(flow.to);
        const active=selection.flowId===flow.id;
        const activity=flowStates?.get(flow.id);
        const running=activity!=="unknown" && activity!=="stopped";
        const color=["WASTE_PIT","DRAIN_TANK"].includes(to.type)?"text-amber-700":from.type==="CULTURE"?"text-blue-700":"text-teal-700";
        return <button type="button" key={flow.id} data-ras-flow={flow.id} aria-pressed={active}
          onClick={()=>select(active?{}:{flowId:flow.id})} className={button+tone(active)}>
          <span className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-[13px] font-medium [overflow-wrap:anywhere]">
            <span>{from.name}</span><ArrowRight size={19} className={color}/><span>{to.name}</span>
          </span>
          {flowLabels[activity] && <span data-flow-state={activity}
            className={"mt-1.5 flex items-center gap-1.5 text-xs font-medium " +
              (activity==="unknown" ? "text-amber-800" : running ? "text-teal-800" : "text-slate-500")}>
            <span aria-hidden className={"size-1.5 rounded-full bg-current " + (running ? "motion-safe:animate-pulse" : "")}/>
            {flowLabels[activity][en ? 1 : 0]}
          </span>}
        </button>;
      })}
      {diagram.skipped>0 && <p role="alert" className="text-xs text-amber-800">{en?"Missing endpoints":"Đường nước thiếu đầu nối"} · {diagram.skipped}</p>}
      {scaled && <p className="px-1 pt-1 text-xs leading-5 text-slate-500">{en?"Models are scaled to fit the floor plan.":"Mô hình được thu theo khoảng trống trên mặt bằng."}</p>}
    </div>
  </aside>;
}

function Signal({ row, en }) {
  const tone = ["on", "supply_on"].includes(row.state) ? "bg-emerald-100 text-emerald-900" :
    ["off", "supply_off"].includes(row.state) ? "bg-slate-100 text-slate-700" : "bg-amber-100 text-amber-900";
  return <span data-output={row.state} title={row.reportedAt && new Date(row.reportedAt).toLocaleString(en ? "en" : "vi-VN")}
    className={"inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 font-medium " + tone}>
    <span aria-hidden className="size-1.5 rounded-full bg-current" />{signalText(row.state, en)}
  </span>;
}
Signal.propTypes = {row: PropTypes.object.isRequired, en: PropTypes.bool.isRequired};

RasPanel.propTypes={
  flowStates:PropTypes.instanceOf(Map),
  pumpSteps:PropTypes.object, chooseSpeed:PropTypes.func.isRequired,
  readings:PropTypes.instanceOf(Map),
  refreshOutputs:PropTypes.func.isRequired,
  scaled:PropTypes.bool,
  diagram:PropTypes.object.isRequired, selection:PropTypes.object.isRequired,
  select:PropTypes.func.isRequired, close:PropTypes.func.isRequired, en:PropTypes.bool.isRequired,
};
