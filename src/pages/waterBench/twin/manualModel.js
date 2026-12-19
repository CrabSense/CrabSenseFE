import { ALL_VIALS, devices, dosing, names, reagentRounds, sumpCapacity, vialDrains } from "./twinModel.js";

// Illustrative volumes in vial units. The supply line starts primed. OUT1
// circulates source water, OUT2 routes a sample, and the sump holds three vials.
// This model is local to the simulator and has no transport or hardware output.
const limit = x => Math.min(1,Math.max(0,x));
const sum = items => items.reduce((a,b)=>a+b,0);
const doseLines = dosing.map(group=>group.map(n=>"CH"+n));
export const manualGroups = {
  "dose-1":reagentRounds[0],
  "dose-2":reagentRounds[1],
  "drain-all":vialDrains,
};

export function initialManual(vial=1){
  return {state:"manual",channels:[],flows:[],vial,levels:[.4,.4,.4,.25],
    doses:Array(7).fill(0),tankDoses:Array(7).fill(0),history:[]};
}

function calculate(frame, seconds){
  const {channels,vial,levels}=frame;
  const enabled=id=>channels.includes(id);
  const all=vial===ALL_VIALS;
  const supply=enabled("OUT2") ? .105/(all?names.length:1):0;
  const doseRate=.032;
  const incoming=doseLines.map((lines,i)=>seconds*(
    (all||vial===i+1?supply:0) + doseRate*lines.filter(enabled).length));
  const drains=vialDrains.map((id,i)=>enabled(id)?Math.min(.10*seconds,levels[i]+incoming[i]):0);
  const volume=levels[3]*sumpCapacity;
  const total=sum(drains);
  const discharge=enabled("OUT7")?Math.min(.18*seconds,volume+total):0;
  // Respect a full collector, sharing remaining capacity across all open valves.
  const portion=total>0?limit((sumpCapacity-volume+discharge)/total):0;
  const drained=drains.map(q=>q*portion);
  const intake=incoming.map((q,i)=>Math.min(q,1-levels[i]+drained[i]));
  const next=intake.map((q,i)=>limit(levels[i]+q-drained[i]));
  const collected=volume+sum(drained);
  next.push(limit((collected-discharge)/sumpCapacity));
  // Only admitted liquid changes the mixture. A drain removes the same
  // fraction of each dissolved reagent as of the total well-mixed volume.
  const doses=frame.doses.slice(),tankDoses=frame.tankDoses.slice();
  const keptInTank=next[3]>1e-9?limit(1-discharge/collected):0;
  doseLines.forEach((lines,i)=>{
    const accepted=incoming[i]>0?intake[i]/incoming[i]:0;
    const retained=next[i]>1e-9?next[i]/(levels[i]+intake[i]):0;
    lines.forEach((id,j)=>{
      const k=dosing[i][j]-1;
      const added=enabled(id)?doseRate*seconds*accepted:0;
      const beforeDrain=doses[k]+added;
      doses[k]=beforeDrain*retained;
      tankDoses[k]=(tankDoses[k]+(beforeDrain-doses[k]))*keptInTank;
    });
  });
  const flows=channels.filter(id=>{
    if(id==="OUT1")return true;
    if(id==="OUT2")return all?intake.some(q=>q>1e-9):intake[vial-1]>1e-9;
    if(id==="OUT7")return discharge>1e-9;
    if(devices[id].kind==="drain")return drained[vialDrains.indexOf(id)]>1e-9;
    return intake[doseLines.findIndex(lines=>lines.includes(id))]>1e-9;
  });
  return {levels:next,flows,doses,tankDoses};
}

export function stepManual(frame,seconds){
  if(!Number.isFinite(seconds)||seconds<=0||!frame.channels.length)return frame;
  const {levels,flows,doses,tankDoses}=calculate(frame,Math.min(.25,seconds));
  const sameFlows=flows.join()===frame.flows.join();
  if(sameFlows && levels.every((n,i)=>n===frame.levels[i]) && doses.every((n,i)=>n===frame.doses[i])
    && tankDoses.every((n,i)=>n===frame.tankDoses[i]))return frame;
  return {...frame,levels,doses,tankDoses,flows:sameFlows?frame.flows:flows};
}

export function changeManual(frame,action,at){
  if(action==="reset")return initialManual();
  let {channels,vial,valveFocus}=frame;
  let event;
  if(action==="stop"){
    valveFocus=channels.findLast(id=>devices[id].kind==="drain");
    channels=[];
    event={vi:"Tắt tất cả bơm và đóng các van",en:"Stopped all pumps and closed valves"};
  }else if([1,2,3,ALL_VIALS].includes(action)){
    vial=action;
    event=vial===ALL_VIALS?{channel:"OUT2",vi:"Chọn cả 3 lọ",en:"Selected all 3 vials"}:
      {channel:"OUT2",vi:"Chọn lọ "+names[vial-1],en:"Selected "+names[vial-1]};
  }else if(Object.hasOwn(manualGroups,action)){
    const group=manualGroups[action],valves=action==="drain-all";
    const turnOn=group.some(id=>!channels.includes(id));
    channels=channels.filter(id=>!group.includes(id));
    if(turnOn)channels.push(...group);
    valveFocus=undefined;
    const ids=group.join(" · ");
    event={vi:(valves?turnOn?"Mở ":"Đóng ":turnOn?"Bật ":"Tắt ")+ids,
      en:ids+(valves?turnOn?" opened":" closed":turnOn?" on":" off")};
  }else if(Object.hasOwn(devices,action)){
    const d=devices[action], turningOn=!channels.includes(action), valve=d.kind==="drain";
    // Keep the closing valve in view even after it leaves the active list.
    valveFocus=valve?action:undefined;
    channels=turningOn?[...channels,action]:channels.filter(id=>id!==action);
    event={channel:action,vi:(valve?turningOn?"Mở ":"Đóng ":turningOn?"Bật ":"Tắt ")+d.vi,
      en:d.en+(valve?turningOn?" opened":" closed":turningOn?" on":" off")};
  }else return frame;
  const history=[{...event,at,id:(frame.history[0]?.id||0)+1},...frame.history.slice(0,11)];
  const next={...frame,channels,vial,history,valveFocus};
  return {...next,flows:calculate(next,.01).flows};
}
