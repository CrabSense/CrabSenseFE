export const names = ["NO₂", "NO₃", "NH₃/NH₄"];
export const dosing = [[1,2], [3,4,5], [6,7]];
export const ALL_VIALS = "all";
export const vialDrains = names.map((_,i)=>"OUT"+(i+3));
export const reagentRounds = Array.from({length:Math.max(...dosing.map(row=>row.length))},
  (_,i)=>dosing.flatMap(row=>row[i]?["CH"+row[i]]:[]));
export const colors = { water: "#44c7ff", dose: "#ffb354", drain: "#b49aff" };
export const sumpCapacity=3; // One collector holds three full sample vials.
export const groups = [
  { kind: "water", label: ["Bơm nước", "Water pumps"], rows: [
    ["OUT2", "Bơm mẫu · 3 ly", "Sample · 3 vials"], ["OUT6", "Nước cất · 3 ly", "Distilled · 3 vials"],
  ] },
  { kind: "dose", label: ["Bơm định lượng", "Dosing pumps"], rows: dosing.flatMap((channels, i) =>
    channels.map((c,j) => ["CH"+c, names[i]+" · Thuốc thử "+(j+1), names[i]+" · Reagent "+(j+1)])) },
  { kind: "drain", label: ["Van xả", "Drain valves"], rows: [
    ...names.map((s,i) => [vialDrains[i], "Xả lọ "+s, s+" drain"]),
    ["OUT7", "Xả tổng", "Common drain"],
  ] },
];
export const devices = Object.fromEntries(groups.flatMap(g => g.rows.map(([id,vi,en]) =>
  [id, { id, vi, en, kind:g.kind, board:g.kind === "dose" ? "ESP32-S3" : "EITEK" }])));
export const channelId = ({local,dosing}) => local ? "OUT"+local : dosing ? "CH"+dosing : null;
const singleRelay=r=>r.local?1<<(r.local-1):0;
function validChannels(r){
  if(![0,2,3,4,5,6,7,8].includes(r?.local)||!Number.isInteger(r.dosing)||r.dosing<0||r.dosing>7||
    (r.local&&r.dosing)||![0,1,2,3].includes(r.vial)||(r.local===6&&r.vial!==0))return false;
  const mask=r.relayMask,single=singleRelay(r);
  if(mask==null||mask===single)return true;
  if(!Number.isInteger(mask)||mask<=0||mask>255||!r.local||r.vial!==0)return false;
  return mask===60?r.local===6:(mask&~28)===0&&(mask&-mask)===single;
}
function channelIds(r){
  if(r.dosing)return [channelId(r)];
  const mask=r.relayMask??singleRelay(r);
  return [2,3,4,5,6,7,8].filter(n=>mask&(1<<(n-1))).map(n=>"OUT"+n);
}
const time = x => typeof x === "string" ? Date.parse(x) : NaN;
const guid = s => typeof s === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s) &&
  s !== "00000000-0000-0000-0000-000000000000";

// Never use the PC clock to prolong a board signal. Honour both the server
// age and the elapsed time since receipt, even if the next request hangs.
export function decodeTwin(data, station, previous, now, transit=0) {
  if (data?.state !== "live") return {state: ["unregistered","waiting","unavailable","disconnected"].includes(data?.state)
    ? data.state : "invalid"};
  if (!guid(station?.stationId) || station.stationId !== data.stationId ||
      station.configurationVersion !== data.configurationVersion || !Number.isInteger(data.configurationVersion))
    return {state:"invalid"};
  return decodeObservation(data, [data.stationId, data.configurationVersion].join("/"), previous, now, transit);
}

// Both transports must enforce the same channel, session and expiry checks.
export function decodeObservation(data, source, previous, now, transit=0) {
  const r=data.reading, served=time(data.serverTime), observed=time(r?.observedAt), age=served-observed;
  if (data.state !== "live" || !guid(data.connectionId) || !/^[a-f0-9]{16}$/.test(data.bootId) || data.physicalFlowMeasured !== false ||
      !validChannels(r) || r.linked !== true || !Number.isSafeInteger(r.sequence) || r.sequence<1 ||
      !Number.isFinite(age) || age < -500 || !Array.isArray(r.recent) || r.recent.length>12) return {state:"invalid"};
  const scope = [source, data.connectionId, data.bootId].join("/");
  const prior = previous?.scope===scope ? previous : null;
  if (age>=3000 || (prior && (r.sequence<prior.sequence || observed<prior.observed)))
    return {state:"stale"};
  let last=0;
  const history=[];
  for (const event of r.recent) {
    const at=time(event?.at);
    if (!validChannels(event) || !Number.isSafeInteger(event.sequence) || event.sequence<=last ||
        event.sequence>r.sequence || !Number.isFinite(at) || at>served+500) return {state:"invalid"};
    last=event.sequence;
    history.unshift({id:event.sequence,at,channel:channelId(event),channels:channelIds(event),vial:event.vial});
  }
  if (!Number.isFinite(transit) || transit<0 || Math.max(0,age)+transit>=3000) return {state:"stale"};
  if (prior && r.sequence===prior.sequence) {
    if (prior.channels.join()!==channelIds(r).join() || prior.vial!==r.vial || observed!==prior.observed) return {state:"invalid"};
    return prior.expires>now ? prior : {state:"stale"};
  }
  const expires=now+3000-Math.max(0,age)-transit;
  return {state:"live", active:channelId(r), channels:channelIds(r), flows:channelIds(r), vial:r.vial, scope, sequence:r.sequence, history,
    observed, expires:prior?.observed===observed ? Math.min(prior.expires,expires) : expires};
}

export function visibleTwin(snapshot,now) {
  if (snapshot.state!=="live" || now<snapshot.expires) return snapshot;
  return {state:"stale"};
}

// Demonstration durations in seconds only, never sent to an actuator.
export function demoSteps(vial) {
  const phases=[],order=vial===ALL_VIALS?[3,1,2]:[vial];
  function add(channels,seconds,vi,en,from=0,to=0) {
    phases.push({vial,channels,id:channels.length===1?channels[0]:null,seconds,vi,en,from,to});
  }
  const drain=id=>add([vialDrains[id-1]],2,"Xả ly "+names[id-1],"Drain "+names[id-1]);
  const empty=()=>add(["OUT7"],3,"Xả tổng","Drain collector");
  add(["OUT2"],5,"Cấp mẫu · 5 mL/ly","Sample · 5 mL/vial",0,.25);
  add([],2,"Kiểm tra mẫu","Check sample");
  for(const id of order){
    const assay=names[id-1];
    for(const ch of dosing[id-1]){
      if(ch===5)add([],2.4,"Thêm bột và lắc lọ NO₃","Add powder and shake NO₃");
      add(["CH"+ch],2,"Định lượng · "+assay,"Dose · "+assay,0,.07);
      add([],1.6,"Trộn thủ công · "+assay,"Manual mixing · "+assay);
    }
  }
  add([],4,"Chờ phản ứng · tua nhanh","Reaction · accelerated");
  add([],2.5,"Chụp và duyệt ảnh","Capture and review");
  for(const id of [1,2,3])if(order.includes(id))drain(id);
  empty();
  add([],1,"Rửa chung · xả ban đầu","Cleaning · initial drain");
  for(const id of [1,2,3])drain(id);
  empty();
  add(["OUT6"],4,"Nước cất · 10 mL/ly","Distilled water · 10 mL/vial",0,.5);
  add([],5,"Ngâm 60 giây · tua nhanh","Soak 60 s · accelerated");
  add([...vialDrains,"OUT6"],4,"Rửa xả · 10 mL/ly","Flush · 10 mL/vial",.5,.25);
  add(vialDrains,3,"Xả thêm theo hiệu chỉnh từng van","Drain for calibrated valve times");
  empty();
  return phases;
}

export function demoFrame(steps,seconds) {
  let start=0;
  const history=[];
  const levels=names.map(()=>0);
  const doses=Array(7).fill(0);
  const tankDoses=Array(7).fill(0);
  let collected=0;
  for (const [index,step] of steps.entries()) {
    history.unshift({id:index,at:start,channel:step.id,vi:step.vi,en:step.en});
    // Rebuild the mixture from the timeline, including after a backwards seek.
    const progress=Math.max(0,Math.min(1,(seconds-start)/step.seconds));
    const fill=step.from+(step.to-step.from)*progress;
    if(step.id==="OUT2"||step.id==="OUT6")levels.fill(fill);
    for(const id of step.channels){
      if(!id.startsWith("CH"))continue;
      const n=Number(id.slice(2));
      doses[n-1]=fill;
      levels[dosing.findIndex(row=>row.includes(n))]+=fill;
    }
    vialDrains.forEach((valve,i)=>{
      if(!step.channels.includes(valve))return;
      // The second rinse adds half a vial while the open outlet drains.
      const incoming=step.channels.includes("OUT6") ? .5*progress:0;
      const drained=incoming ? incoming+(.5-fill) : levels[i]*progress;
      levels[i]+=incoming-drained;
      collected+=drained;
      for(const ch of dosing[i]){
        const removed=doses[ch-1]*progress;
        tankDoses[ch-1]+=removed;
        doses[ch-1]-=removed;
      }
    });
    if(step.id==="OUT7"){
      collected*=1-progress;
      for(let k=0;k<tankDoses.length;k++)tankDoses[k]*=1-progress;
    }
    if (seconds < start+step.seconds || index===steps.length-1) {
      return {state:"demo",vial:step.vial,active:step.id,channels:step.channels,flows:step.channels,
        index,progress,start,history,step,fill,levels,doses,
        tankLevel:collected/sumpCapacity,tankDoses};
    }
    start+=step.seconds;
  }
}

// The palette illustrates mixing only. It does not estimate a test result.
export const reagentColors=["#fa4074","#b92dd3","#ffbd18","#ff7412","#f04036","#92d722","#00bb89"];
function sampleColor(level,amount,channels,doses,base=colors.water){
  if(!level||!amount)return base;
  const strength=1-Math.exp(-18*amount/level);
  const component=(hex,offset)=>parseInt(hex.slice(offset,offset+2),16);
  return "#"+[1,3,5].map(offset=>{
    const pigment=channels.reduce((sum,n)=>sum+doses[n-1]*component(reagentColors[n-1],offset),0)/amount;
    const value=component(base,offset)*(1-strength)+pigment*strength;
    return Math.round(value).toString(16).padStart(2,"0");
  }).join("");
}

const allReagents=dosing.flat();
export function collectorSample(frame){
  const manual=frame.state==="manual",demo=frame.state==="demo";
  const level=manual?frame.levels[3]:demo?frame.tankLevel:null;
  const amount=frame.tankDoses?.reduce((a,b)=>a+b,0)??0;
  return {
    level,
    color:sampleColor(level*sumpCapacity,amount,allReagents,frame.tankDoses,"#7a91ef"),
    draining:manual?frame.flows.includes("OUT7"):demo&&frame.active==="OUT7"&&level>0,
  };
}

export function vialSamples(frame){
  const simulated=frame.state==="manual"||frame.state==="demo";
  const flowing=id=>simulated&&(frame.flows?.includes(id)??frame.active===id);
  return dosing.map((channels,i)=>{
    const level=simulated?frame.levels[i]:null;
    const draining=flowing(vialDrains[i]);
    const amount=channels.reduce((sum,n)=>sum+(frame.doses?.[n-1]||0),0);
    return {
      level,color:sampleColor(level,amount,channels,frame.doses),mixed:amount>1e-9,
      sampling:(flowing("OUT2")||flowing("OUT6"))&&(level<1||draining),draining,
      drops:channels.filter(n=>flowing("CH"+n)),
    };
  });
}
