import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Box, CircuitBoard, Layers3, Network, Tags, Plus, Minus, Scan, RotateCw, AlertCircle, Maximize2, Minimize2, ZoomIn, ZoomOut, TestTubes, Waves } from "lucide-react";
import { ALL_VIALS, colors, devices, dosing, names } from "./twinModel";
import VialPanel from "./VialPanel";
import TankPanel from "./TankPanel";
import { pins } from "./routing";
import { createScene } from "./twinScene";

const views=[
  ["assembly",Box,"Toàn cảnh","Overview"],["split",Layers3,"Tách tầng","Explode"],
  ["board",CircuitBoard,"Bo mạch","Boards"],["vials",TestTubes,"Lọ mẫu","Vials"],
  ["tank",Waves,"Bể xả","Tank"],["diagram",Network,"Sơ đồ","Flow"],
];

function Diagram({frame,samples,tank,selected,pick,t}){
  const manual=frame.state==="manual";
  const enabled=id=>frame.channels?.includes(id)??frame.active===id;
  const flowing=id=>frame.flows?.includes(id)??frame.active===id;
  const box=(id,x,y,w=58)=>{
    const lit=enabled(id),marked=id===selected;
    return <g key={id} transform={`translate(${x} ${y})`} data-node={id} onClick={()=>pick(id)} className="wt-node"
      role="button" tabIndex={0} aria-label={id} aria-pressed={manual?lit:marked}
      onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pick(id)}}}>
      <rect x={-w/2} y="-14" width={w} height="28" rx="7" data-kind={devices[id].kind}
        fill={lit?"var(--kind)":"var(--cs-surface)"} stroke={marked||lit?"var(--kind)":"#96b8bf"}/>
      <text y="4" fontWeight="600" fill={lit?"white":"var(--cs-text)"}>{id}</text>
    </g>;
  };
  const pipe=(id,d,show=true)=> <g data-kind={devices[id].kind}>
    <path d={d} fill="none" stroke={selected===id&&show?"var(--kind)":"#a8c4cb"} strokeWidth="3"/>
    {flowing(id) && show && <path d={d} className="wt-stream"/>}
  </g>;
  return <svg className="wt-diagram" viewBox="0 0 430 435" aria-label={t("Sơ đồ bơm và van","Pump and valve schematic")}>
    <text x="115" y="20">{t("Mẫu","Sample")}</text>
    <text x="315" y="20">{t("Nước cất","Distilled")}</text>
    {pipe("OUT2","M115 28V76")}{pipe("OUT6","M315 28V90")}
    {box("OUT2",115,51)}{box("OUT6",315,51)}
    {names.map((name,i)=>{
      const x=74+i*141,chs=dosing[i],out="OUT"+(i+3);
      return <g key={name}>
        {pipe("OUT2",`M115 76 H${x-4} V218`,samples[i].level==null||samples[i].sampling)}
        {pipe("OUT6",`M315 90 H${x+4} V218`,samples[i].level==null||samples[i].sampling)}
        {chs.map((c,j)=>{
          const y=117+j*36,lane=x+35-j*11;
          return <g key={c}>
            {pipe("CH"+c,`M${x-30} ${y} H${lane} V200 L${lane-7} 221`)}
            {box("CH"+c,x-30,y,48)}
          </g>;
        })}
        <rect x={x-40} y="221" width="80" height="56" rx="11" stroke="#81abc1" fill="var(--cs-surface)"/>
        {samples[i].level!=null&&<rect x={x-37} y={274-50*samples[i].level} width="74" height={50*samples[i].level}
          rx="6" fill={samples[i].color} fillOpacity=".56"/>}
        <text x={x} y="254" fontWeight="600">{name}</text>
        {pipe(out,tank.level!=null?`M${x} 277 V340 H${215+(i-1)*44} V353`:`M${x} 277 V350 H215 V369`)}
        {box(out,x,313)}
      </g>;
    })}
    {tank.level!=null&&<g>
      <rect x="149" y="353" width="132" height="23" rx="6" fill="var(--cs-surface)" stroke="#9285bb"/>
      <rect x="151" y={374-19*tank.level} width="128" height={19*tank.level} rx="4" fill={tank.color} fillOpacity=".53"/>
      <text x="215" y="369" fontSize="12">{t("Bể xả","Waste")} · {Math.round(tank.level*100)}%</text>
    </g>}
    {pipe("OUT7",tank.level!=null?"M215 376 V427 H303":"M215 366 V427 H303")}
    {box("OUT7",215,394)}
    <text x="363" y="429">{t("Nước thải","Waste")}</text>
  </svg>;
}
Diagram.propTypes={frame:PropTypes.object,samples:PropTypes.array,tank:PropTypes.object,selected:PropTypes.string,pick:PropTypes.func,t:PropTypes.func};

export default function TwinViewport({frame,samples,tank,selected,pick,chooseVial,simulate,view,setView,t,playing,speed=1}){
  const viewport=useRef(),engine=useRef(),panel=useRef(),pickRef=useRef(pick);
  const [showRoute,setShowRoute]=useState(false),[labels,setLabels]=useState(true);
  const [liveVial,setLiveVial]=useState(null);
  const [expanded,setExpanded]=useState(null);
  const [status,setStatus]=useState("loading"),[fullscreen,setFullscreen]=useState(false),[attempt,retry]=useState(0);
  const failed=status==="failed",diagram=view==="diagram"||failed;
  const active=devices[frame.active]||devices[frame.channels?.[0]],target=active||devices[selected];
  const manual=frame.state==="manual";
  const viewingTank=view==="tank"&&!diagram;
  const inspecting=viewingTank||view==="vials"&&!diagram;
  const inspected=chooseVial?frame.vial:liveVial||frame.vial||1;
  const allVials=view==="vials"&&inspected===ALL_VIALS;
  const surface=viewingTank?tank:samples[inspected-1];
  function inspect(vial){
    if(vial!==inspected)(chooseVial||setLiveVial)(vial);
    setView("vials");
  }
  pickRef.current=id=>id==="tank"?setView("tank"):typeof id==="number"?inspect(id):pick(id);
  const focus=manual?frame.valveFocus||frame.channels.at(-1):
    frame.active||(frame.channels?.includes(selected)?selected:null);
  const lens=!devices[focus]||diagram||inspecting||view==="board"||status!=="ready"?null:focus;
  const isValve=devices[lens]?.kind==="drain";
  const open=isValve && (frame.channels?.includes(lens)??frame.active===lens);
  const valveLabel=open?t("Mở","Open"):t("Đóng","Closed");
  const zoomTitle=isValve?t("Phóng to van","Magnify valve"):t("Phóng to đầu bơm","Magnify pump head");
  const shrinkTitle=isValve?t("Thu nhỏ van","Shrink valve"):t("Thu nhỏ đầu bơm","Shrink pump head");
  const enlarged=!!lens && expanded===lens;
  const flowIds=frame.flows??(active?[active.id]:[]);
  useEffect(()=>{
    if(!enlarged){setExpanded(null);return}
    const escape=e=>{if(e.key==="Escape")setExpanded(null)};
    document.addEventListener("keydown",escape);
    return ()=>document.removeEventListener("keydown",escape);
  },[enlarged]);
  useEffect(()=>{
    let closed=false;
    const fail=()=>{if(!closed)setStatus("failed")};
    try {
      engine.current=createScene(viewport.current,()=>{if(!closed)setStatus("ready")},fail,id=>pickRef.current(id));
    }catch{fail()}
    return ()=>{closed=true;engine.current?.dispose();engine.current=null};
  },[attempt]);
  useEffect(()=>{
    engine.current?.update({view:diagram?"diagram":view,labels,active:frame.active,vial:frame.vial,inspected,samples,selected,
      lens,enlarged,playing,speed,manual,
      channels:frame.channels,flows:frame.flows,tank,showRoute});
  },[view,diagram,labels,frame.active,frame.vial,inspected,samples,tank,showRoute,frame.channels,frame.flows,selected,attempt,t,lens,enlarged,playing,speed,manual]);
  useEffect(()=>{
    const onChange=()=>setFullscreen(document.fullscreenElement===panel.current);
    document.addEventListener("fullscreenchange",onChange);
    return ()=>document.removeEventListener("fullscreenchange",onChange);
  },[]);
  const anchorText=view==="board"?["EITEK R5.1","ESP32-S3"]: [
    t("Điều khiển","Controllers"),t("Thuốc thử","Reagents"),
    t("Cấp mẫu","Sampling"),t("Van xả lọ","Vial drains"),t("Xả tổng","Waste drain")];
  const lit=view==="board"?(active?.kind==="dose"?1:0):
    active?.kind==="dose"?1:active?.kind==="water"?2:frame.active==="OUT7"?4:3;
  return <section ref={panel} className={"wt-stage"+(!playing?" wt-paused":"")}
    data-kind={target?.kind || "water"} data-view={diagram?"diagram":view} data-detail={inspecting} data-all-vials={allVials}>
    <div className="wt-views">
      <div className="wt-segment">
        {views.map(([id,Icon,vi,en])=><button type="button" key={id} disabled={failed&&id!=="diagram"}
          onClick={()=>setView(id)} aria-pressed={(diagram?"diagram":view)===id}>
          <Icon size={15}/>{t(vi,en)}
        </button>)}
      </div>
      <div className="wt-stage-tools">
        {!diagram&&!inspecting&&<button type="button" title={t("Nhãn chi tiết","Part labels")} aria-pressed={labels}
          onClick={()=>setLabels(!labels)}><Tags size={17}/></button>}
        {document.fullscreenEnabled&&<button type="button" title={t("Toàn màn hình","Fullscreen")}
          onClick={()=>fullscreen?document.exitFullscreen():panel.current.requestFullscreen()}>
          {fullscreen?<Minimize2 size={17}/>:<Maximize2 size={17}/>}
        </button>}
      </div>
    </div>
    <div ref={viewport} className="wt-screen" hidden={diagram} data-enlarged={enlarged}>
      <div className="wt-floor"/><div className="wt-plinth"/>
      <canvas aria-label={t("Mô hình WaterBench 3D. Kéo để xoay, cuộn để phóng to.","WaterBench 3D. Drag to orbit, scroll to zoom.")}
        data-flow={flowIds.join(" ")} data-pump={isValve?"":lens||""} data-valve={isValve?lens:""}/>
      <button type="button" className="wt-lens" hidden={!lens} aria-expanded={enlarged}
        title={enlarged?shrinkTitle:zoomTitle} aria-label={(enlarged?shrinkTitle:zoomTitle)+" "+(lens||"")}
        onClick={()=>setExpanded(enlarged?null:lens)} data-kind={devices[lens]?.kind}>
        <span>{lens}</span>{enlarged?<ZoomOut size={18}/>:<ZoomIn size={14}/>}
        {isValve&&<em className="wt-valve-position" data-open={open}>
          {valveLabel}{open && enlarged && !flowIds.includes(lens)?t(" · Không có dòng chảy"," · No flow"):""}
        </em>}
      </button>
      {manual&&enlarged&&isValve&&<button type="button" className="wt-valve-toggle"
        onClick={()=>pick(lens)}>{open?t("Đóng van","Close valve"):t("Mở van","Open valve")} {lens}</button>}
      <svg className="wt-annotations" aria-hidden="true">
        {samples.map((s,i)=><g key={names[i]} data-inlet="" data-pouring={s.draining}>
          <path/><rect x={i===2?-31:-22} y="-10" width={i===2?62:44} height="20" rx="6"/>
          <text textAnchor="middle" y="4">{names[i]}</text>
        </g>)}
        <g data-surface=""><path/><circle r="3"/>
          <text textAnchor="end" y="5">{surface?.level!=null?Math.round(surface.level*100)+"%":""}</text>
        </g>
        {Array.from({length:5},(_,i)=><g data-anchor="" key={i} className={active&&i===lit?"wt-lit":""}>
          <path/><circle r="3.5"/><text>{anchorText[i]}</text>
        </g>)}
        {manual&&!inspecting&&pins.map(({id})=>{
          const d=devices[id],on=frame.channels.includes(id);
          return <g key={"pin-"+id} data-pin={id} data-on={on} data-kind={d.kind}>
            <path/><circle r="3"/>
            <g className="wt-pin-button" onClick={()=>pick(id)}>
              <title>{id+" · "+t(d.vi,d.en)}</title>
              <rect x="-28" y="-12" width="56" height="24" rx="7"/>
              <circle cx="-18" cy="0" r="3.2"/><text x="4" y="4" textAnchor="middle">{id}</text>
            </g>
          </g>;
        })}
      </svg>
    </div>
    {viewingTank?<TankPanel frame={frame} tank={tank} samples={samples} showRoute={showRoute}
      setShowRoute={setShowRoute} pick={pick} simulate={simulate} t={t}/>:
      inspecting&&<VialPanel frame={frame} vial={inspected} samples={samples} choose={inspect} pick={pick} simulate={simulate} t={t}/>}
    {diagram&&<Diagram frame={frame} samples={samples} tank={tank} selected={selected} pick={pick} t={t}/>}
    {status==="loading"&&!diagram&&<div className="wt-loading">{t("Đang tải khung V20…","Loading V20…")}</div>}
    {failed&&<button type="button" className="wt-fallback" onClick={()=>{setStatus("loading");setView("assembly");retry(i=>i+1)}}>
      <AlertCircle size={15}/>{t("3D chưa khả dụng · Thử lại","3D unavailable · Retry")}<RotateCw size={13}/></button>}
    {!diagram&&<div className="wt-zoom">
      <button type="button" onClick={()=>engine.current?.zoom(1.2)} title={t("Phóng to","Zoom in")}><Plus size={17}/></button>
      <button type="button" onClick={()=>engine.current?.zoom(1/1.2)} title={t("Thu nhỏ","Zoom out")}><Minus size={17}/></button>
      <button type="button" onClick={()=>engine.current?.reset()} title={t("Đặt lại góc nhìn","Reset view")}><Scan size={16}/></button>
    </div>}
    {inspecting?<div className="wt-legend">{tank.level==null?t("Chỉ xem cấu tạo","Structure only"):
      t("Màu và mực nước mô phỏng","Simulated color and level")}</div>:<div className="wt-legend">
      {Object.keys(colors).map((kind,i)=><span key={kind} data-kind={kind}>
        <i/>{[t("Nước mẫu","Sample"),t("Thuốc thử","Reagents"),t("Nước xả","Waste")][i]}</span>)}
    </div>}
    <span className="wt-caption">{diagram?t("Sơ đồ nguyên lý","Schematic"):
      viewingTank&&manual?t("Chạm van để đóng mở","Tap a valve to toggle"):
      manual&&view!=="board"&&!inspecting?t("Chạm mã để bật tắt","Tap a code to toggle"):t("Kéo để xoay · Cuộn để thu phóng","Drag to orbit · Scroll to zoom")}</span>
  </section>;
}
TwinViewport.propTypes={frame:PropTypes.object.isRequired,samples:PropTypes.array.isRequired,selected:PropTypes.string,pick:PropTypes.func.isRequired,
  chooseVial:PropTypes.func,simulate:PropTypes.func,tank:PropTypes.object.isRequired,view:PropTypes.string.isRequired,
  setView:PropTypes.func.isRequired,t:PropTypes.func.isRequired,playing:PropTypes.bool,speed:PropTypes.number};
