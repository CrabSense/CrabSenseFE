import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PropTypes from "prop-types";
import { Activity, ArrowLeft, Box, ChevronDown, CircleHelp, Clock3, Droplets, FlaskConical, Gauge, History,
  Pause, Play, Radio, RefreshCw, SkipBack, SkipForward, SlidersHorizontal, Waves, X } from "lucide-react";
import useSelectedArea from "../../../hooks/useSelectedArea";
import useTranslation from "../../../hooks/useTranslation";
import useTwinStream from "./useTwinStream";
import TwinViewport from "./TwinViewport";
import { ManualControls } from "./ManualControls";
import { manualTitle, useManual } from "./useManual";
import { ALL_VIALS, collectorSample, demoFrame, demoSteps, devices, dosing, groups, names, vialSamples } from "./twinModel";
import "./twin.css";

const noAreaFrame={state:"noarea"};
const statuses={
  waiting:["Chờ tín hiệu từ hai bo","Waiting for both boards"],
  stale:["Tín hiệu đã cũ","Signal expired"],
  unregistered:["Chưa đăng ký trạm","No registered station"],
  invalid:["Dữ liệu không khớp trạm","Station data mismatch"],
  unavailable:["Chưa xác nhận kết nối trạm","Station connection not verified"],
  disconnected:["Mất liên kết hai bo","Controller link lost"],
  forbidden:["Không có quyền xem trạm","Access denied"],
  unsupported:["Máy chủ chưa hỗ trợ Digital Twin","Twin service not installed"],
  offline:["Không kết nối được máy chủ","Server unavailable"],
  noarea:["Chọn khu nuôi để theo dõi","Select an area to monitor"],
};
const formatTime=s=>Math.floor(s/60).toString().padStart(2,"0")+":"+Math.floor(s%60).toString().padStart(2,"0");
const clock=ms=>new Date(ms).toLocaleTimeString("en-GB",{hour12:false});
const label=(item,t)=>t(item.vi,item.en);

function readout(active,t){
  if(!active)return t("Đang chờ","Idle");
  return label(active,t)+(active.kind==="drain"?t(" đang mở"," open"):t(" đang chạy"," running"));
}

function Rack({frame,selected,pick,t}){
  const [log,setLog]=useState(false);
  const manual=frame.state==="manual";
  const known=manual||frame.state==="live"||frame.state==="demo";
  const item=devices[selected];
  return <aside className={"wt-rack"+(manual?" wt-switches":"")}>
    <div className="wt-tabs">
      <button onClick={()=>setLog(false)} aria-pressed={!log}><SlidersHorizontal size={15}/>{manual?t("Điều khiển","Controls"):t("Thiết bị","Devices")}</button>
      <button onClick={()=>setLog(true)} aria-pressed={log}><History size={16}/>{t("Nhật ký","Activity")}</button>
    </div>
    {log?<div className="wt-log">
      <h3>{t("Sự kiện gần nhất","Recent events")}</h3>
      {!frame.history?.length&&<p>{t("Chưa nhận sự kiện.","No events received.")}</p>}
      {frame.history?.map(e=>{
        const d=devices[e.channel];
        return <div key={e.id}>
          <time>{frame.state==="demo"?formatTime(e.at):clock(e.at)}</time>
          <i data-kind={d?.kind}/>
          <span>{e.vi?label(e,t):readout(d,t)} {d&&<b>{d.id}</b>}</span>
        </div>;
      })}
    </div>:<>
      <div className="wt-channels">
        {groups.map(({kind,label:heading,rows},idx)=>{
          const Icon=[Droplets,FlaskConical,Waves][idx];
          return <section key={kind} data-kind={kind}>
            <h3><Icon size={15}/>{t(...heading)}<span>{rows.length}</span></h3>
            {rows.map(([id,vi,en])=>{
              const active=frame.channels?.includes(id)??frame.active===id;
              const blocked=manual && active && !frame.flows.includes(id);
              const name=t(vi,en);
              return <button type="button" key={id} data-channel={id} data-active={active}
                role={manual?"switch":undefined} aria-checked={manual?active:undefined}
                aria-label={manual?id+" · "+name:undefined}
                aria-pressed={manual?undefined:selected===id} onClick={()=>pick(id)}>
                <code>{id}</code>
                <span>{name}</span>
                <small>{!manual&&<i/>}{blocked?t("Không chảy","No flow"):!known?"—":kind==="drain"?active?t("Mở","Open"):t("Đóng","Closed"):
                  active?t("Chạy","On"):t("Tắt","Off")}{manual&&<b className="wt-toggle" aria-hidden="true"/>}</small>
              </button>;
            })}
          </section>;
        })}
      </div>
      {item&&<div className="wt-inspect">
        <div><strong>{item.board} · {item.id}</strong><span>{label(item,t)}</span></div>
        <button onClick={()=>pick(selected)} aria-label={t("Bỏ chọn","Deselect")}><X size={16}/></button>
      </div>}
    </>}
  </aside>;
}
Rack.propTypes={frame:PropTypes.object,selected:PropTypes.string,pick:PropTypes.func,t:PropTypes.func};

function useDemo(enabled,initialVial){
  const [vial,setVial]=useState(initialVial),[speed,setSpeed]=useState(1);
  const [playing,setPlaying]=useState(true),[seconds,setSeconds]=useState(0);
  const steps=useMemo(()=>demoSteps(vial),[vial]);
  const duration=steps.reduce((a,s)=>a+s.seconds,0);
  useEffect(()=>{
    if(!enabled||!playing)return;
    let last=performance.now();
    const timer=setInterval(()=>{
      const now=performance.now(),delta=Math.min(250,now-last)/1000;
      last=now;
      if(!document.hidden)setSeconds(x=>(x+delta*speed)%duration);
    },80);
    return ()=>clearInterval(timer);
  },[enabled,playing,duration,speed]);
  const frame=demoFrame(steps,seconds);
  const select=v=>{setVial(v);setSeconds(0)};
  const stepBy=d=>{
    const idx=(steps.length+frame.index+d)%steps.length;
    setSeconds(steps.slice(0,idx).reduce((a,s)=>a+s.seconds,0));
  };
  return {frame,select,stepBy,seconds,setSeconds,playing,setPlaying,speed,setSpeed,duration,steps};
}

function DemoPlayer({demo,t}){
  const {frame,select,stepBy,seconds,setSeconds,playing,setPlaying,speed,setSpeed,duration,steps}=demo;
  return <div className="wt-player">
    <div className="wt-transport">
      <div className="wt-buttons">
        <button onClick={()=>stepBy(-1)} aria-label={t("Bước trước","Previous step")}><SkipBack size={16}/></button>
        <button className="wt-play" onClick={()=>setPlaying(!playing)} aria-label={playing?t("Tạm dừng","Pause"):t("Phát","Play")}>
          {playing?<Pause size={17} fill="currentColor"/>:<Play size={17} fill="currentColor"/>}
        </button>
        <button onClick={()=>stepBy(1)} aria-label={t("Bước tiếp","Next step")}><SkipForward size={16}/></button>
      </div>
      <div className="wt-now"><span>{label(frame.step,t)}</span><small>{t("Bước","Step")} {frame.index+1}/{steps.length}</small></div>
      <div className="wt-options">
        <div className="wt-segment">
          <button type="button" aria-pressed={frame.vial===ALL_VIALS} onClick={()=>select(ALL_VIALS)}>{t("Tất cả","All")}</button>
          {names.map((a,i)=><button type="button" key={a} aria-pressed={frame.vial===i+1} onClick={()=>select(i+1)}>{a}</button>)}
        </div>
        <label className="wt-speed"><Gauge size={14}/><select value={speed} onChange={e=>setSpeed(+e.target.value)} aria-label={t("Tốc độ","Speed")}>
          {[.5,1,2,4].map(s=><option key={s} value={s}>{s}×</option>)}
        </select><ChevronDown size={12}/></label>
      </div>
    </div>
    <div className="wt-scrub">
      <span>{formatTime(seconds)}</span>
      <input type="range" aria-label={t("Thời gian mô phỏng","Simulation time")} min={0} max={duration} step=".01"
        value={seconds} onChange={e=>setSeconds(+e.target.value)} style={{"--progress":(100*seconds/duration)+"%"}}/>
      <span>{formatTime(duration)}</span>
    </div>
  </div>;
}
DemoPlayer.propTypes={demo:PropTypes.object,t:PropTypes.func};

export function Twin({demoOnly=false,area,local,manualAtStart=false}){
  const {language}=useTranslation();
  const t=useCallback((vi,en)=>language==="en"?en:vi,[language]);
  const [params]=useSearchParams();
  const [view,setView]=useState(()=>["vials","tank"].includes(params.get("view"))?params.get("view"):"assembly");
  const startManual=!local&&(manualAtStart||params.get("mode")==="manual");
  const startAuto=!local&&params.get("mode")==="auto";
  const initialVial=params.get("vial")===ALL_VIALS?ALL_VIALS:1;
  const [isDemo,setDemo]=useState(demoOnly||startManual||startAuto),[selected,setSelected]=useState(null);
  const [revision,retry]=useState(0),[help,showHelp]=useState(false);
  const [manualMode,setManualMode]=useState(startManual);
  const isManual=isDemo&&!local&&manualMode;
  const manual=useManual(isManual,initialVial);
  const demo=useDemo(isDemo&&!isManual,initialVial);
  const live=useTwinStream(area,!isDemo&&!local,revision);
  const frame=local?.frame || (isManual?manual.frame:isDemo?demo.frame:area?live:noAreaFrame);
  const samples=useMemo(()=>vialSamples(frame),[frame]);
  const tank=useMemo(()=>collectorSample(frame),[frame]);
  const ready=frame.state==="live",active=devices[frame.active];
  const headline=isManual?manualTitle(frame,t):isDemo?label(frame.step,t):ready?readout(active,t):local?.headline || t(...statuses[frame.state]);
  const pick=isManual?manual.change:id=>setSelected(old=>old===id?null:id);
  const toggle=d=>{
    if(d===isDemo)return;
    manual.change("reset");setSelected(null);setManualMode(false);setDemo(d);
  };
  const switchMode=value=>{
    if(value===isManual)return;
    setSelected(null);manual.change("reset");setManualMode(value);
    if(value&&frame.vial!==1)manual.change(frame.vial);
    if(!value&&frame.vial!==demo.frame.vial)demo.select(frame.vial);
  };
  const simulate=id=>{
    toggle(true);
    setManualMode(true);
    if(id)manual.change(id);
  };
  const vial=ready&&frame.active?.startsWith("CH") ? dosing.findIndex(list=>list.includes(+frame.active.slice(2)))+1 : frame.vial;
  const standalone=demoOnly||!!local;
  const Container=standalone?"main":"section";
  return <Container className={standalone?"wt wt-standalone":"wt"} data-testid="waterbench-twin" data-state={frame.state}>
    <header className="wt-header">
      <div className="wt-brand">
        {standalone?<Box size={24}/>:<Link className="wt-back" to="/water-bench" title={t("Phân tích nước","Water analysis")}
          aria-label={t("Quay lại Phân tích nước","Back to water analysis")}><ArrowLeft size={20}/></Link>}
        <h1 className="text-2xl font-semibold">WaterBench 3D</h1>
      </div>
      <div className="wt-source">
        {local?<div className="wt-local-tag"><Radio size={16}/>{t("Kiosk cục bộ","Local Kiosk")}</div>:
          demoOnly?<div className="wt-sim-tag"><FlaskConical size={16}/>{t("Mô phỏng","Simulation")}</div>:
          <div className="wt-segment">
            <button type="button" aria-pressed={!isDemo} onClick={()=>toggle(false)}><Radio size={15}/>{t("Trực tiếp","Live")}</button>
            <button type="button" aria-pressed={isDemo} onClick={()=>toggle(true)}><FlaskConical size={15}/>{t("Mô phỏng","Simulation")}</button>
          </div>}
        <button className="wt-help" aria-label={t("Thông tin mô hình","Model information")} aria-expanded={help} onClick={()=>showHelp(!help)}><CircleHelp size={19}/></button>
      </div>
    </header>
    {help&&<section className="wt-info">
      <strong>WaterBench V20</strong>
      {isDemo&&<p>{t("Chọn Lọ mẫu → Tất cả để xem cả ba lọ cùng chạy. Ở chế độ Thủ công, OUT2 chia nước cho ba lọ. Thuốc thử 1 và 2 bật từng nhóm ba bơm, thuốc thử 3 chỉ cấp cho NO₃. Xả cả 3 lọ mở OUT3, OUT4 và OUT5. Van xả tổng OUT7 hoạt động riêng.","Choose Vials → All to watch the three vials together. In Manual mode OUT2 splits the sample across the vials. Reagents 1 and 2 each run three pumps, while reagent 3 goes only to NO₃. Drain all 3 opens OUT3, OUT4 and OUT5. OUT7 drains the tank separately.")}</p>}
      <p>{t("Chọn Bể xả hoặc chạm vào bể trên mô hình. Trong chế độ Thủ công, bật OUT3, OUT4 hoặc OUT5 để xả từng lọ, rồi mở OUT7 để xả bể. Chọn Đường xả để xem cả ba lọ và các van. Mực nước thay đổi theo lượng vào và ra.","Choose Tank or tap the collector. In Manual mode, open OUT3, OUT4 or OUT5 to drain each vial, then OUT7 to empty the tank. Drain path shows all three vials and the valves. The level reflects both inflow and outflow.")}</p>
      <p>{t("Chọn Lọ mẫu hoặc chạm trực tiếp vào lọ trên mô hình. Trong Mô phỏng thủ công, chọn lọ nhận OUT2 rồi bật Bơm mẫu, Thuốc thử hoặc Xả lọ ngay bên cạnh. Màu minh họa lượng thuốc đã pha, không phải kết quả đo.","Choose Vials or tap a vial on the model. In Manual simulation, select the OUT2 destination and use Fill vial, Reagent or Drain vial. The colors illustrate mixing and do not represent measurements.")}</p>
      <p>{t("Bấm ô cận cảnh để phóng to con lăn của bơm hoặc mặt cắt van. Trong chế độ Thủ công, bấm nút bên dưới van để mở và đóng ngay trong ô. Lỗ thông dọc theo ống khi van mở và xoay ngang khi van đóng. Van bi xoay 90°, tốc độ quay và kích thước ống dùng để minh họa.","Click the preview to magnify the rollers or valve cutaway. In Manual mode the button below the valve opens and closes it. The bore aligns with the tube when open and turns sideways when closed. The quarter-turn mechanism, rotation speeds and tube dimensions are illustrative.")}</p>
      {isDemo&&<p>{t("Trong chế độ Thủ công, bấm mã trên mô hình, nút trên sơ đồ hoặc công tắc để bật tắt từng kênh. OUT1 cấp nước vào đường ống đã mồi. OUT2 bơm vào lọ bạn chọn. OUT3–5 xả từng lọ vào bể, OUT7 xả bể. Van mở khi hết nước và bơm vào lọ đầy đều có thể không có dòng chảy. Đặt lại sẽ khôi phục lượng nước ban đầu.","In Manual mode use a model label, diagram node or switch. OUT1 feeds a primed line. OUT2 fills the selected vial. OUT3–5 drain vials into the collector and OUT7 empties it. Empty drains and full containers can stop flow. Reset restores the initial levels.")}</p>}
      <p>{t("Kéo để xoay, cuộn để phóng to. Chọn kênh trong danh sách để định vị thiết bị. Nhãn CH là bơm định lượng, OUT là bơm nước hoặc van xả. Tầng 2 và 3 dùng chung vách.","Drag to orbit and scroll to zoom. Select a channel to locate the device. CH indicates a dosing pump. OUT is a water pump or drain. Trays 2 and 3 share a wall.")}</p>
      <p>{t("Khung và bo mạch lấy từ thiết kế V20 và KiCad. Ống, bơm, van và vị trí lắp là phương án minh họa. Tín hiệu ngõ ra không xác nhận lưu lượng hay vị trí cơ khí. Mô phỏng tua nhanh từng phép đo, gồm cả các thao tác tay.","The frame and boards come from V20 and KiCad. Tubing, pumps, valves and mountings are illustrative. Output signals cannot verify fluid flow or physical valve position. Simulation compresses time and illustrates manual steps.")}</p>
    </section>}
    <div className="wt-layout">
      <div className="wt-left">
        <div className="wt-readout" data-kind={active?.kind??devices[frame.channels?.[0]]?.kind} data-waiting={!isDemo&&!ready}>
          <span className="wt-pulse"><Activity size={18}/></span>
          <div className="wt-report">
            <span>{isManual?t("Mô phỏng thủ công","Manual simulation"):isDemo?t("Chu trình mô phỏng","Simulated cycle"):ready?t("Tín hiệu ngõ ra","Output signal"):t("Chưa có dữ liệu","No live data")}{vial===ALL_VIALS?t(" · Cả 3 lọ"," · All 3 vials"):!isManual&&vial>0?" · "+names[vial-1]:""}</span>
            <h2>{headline} {active&&<code>{active.id}</code>}{isManual&&frame.channels.length===1&&<code>{frame.channels[0]}</code>}</h2>
          </div>
          <div className="wt-read-side">
            {isDemo?<div className="wt-segment wt-mode">
              <button type="button" aria-pressed={isManual} onClick={()=>switchMode(true)}><SlidersHorizontal size={14}/>{t("Thủ công","Manual")}</button>
              <button type="button" aria-pressed={!isManual} onClick={()=>switchMode(false)}><Play size={13}/>{t("Tự động","Auto")}</button>
            </div>:ready?
              <span><i/>{clock(frame.observed)}</span>:area&&<button onClick={()=>retry(n=>n+1)}><RefreshCw size={13}/>{t("Thử lại","Retry")}</button>}
          </div>
        </div>
        <TwinViewport frame={frame} samples={samples} selected={selected} pick={pick} t={t} playing={isManual||(isDemo?demo.playing:ready)}
          tank={tank} view={view} setView={setView}
          chooseVial={isManual?manual.change:isDemo?demo.select:undefined} simulate={!local&&!isDemo?simulate:undefined}
          speed={isDemo&&!isManual?demo.speed:1}/>
        {local?local.diagnostics:isManual?<ManualControls manual={manual} samples={samples} tank={tank}
          viewingTank={view==="tank"} openTank={()=>setView("tank")} t={t}/>:isDemo?<DemoPlayer demo={demo} t={t}/>:<div className="wt-live-foot">
          <div><Clock3 size={16}/>{ready?t("Cập nhật từ EITEK và ESP32-S3","Updated by EITEK and ESP32-S3"):
            t("Đang chờ dữ liệu mới từ Kiosk","Waiting for Kiosk observations")}</div>
          <p>{ready?t("Nguồn chỉ đọc. Xem các xung ngắn ở Nhật ký.","Read-only feed. Short pulses appear in Activity."):
            t("Các kênh chưa xác định hiển thị dấu gạch ngang. Bạn có thể xem chế độ mô phỏng riêng.","Unknown outputs show a dash. Simulation is available separately.")}</p>
        </div>}
      </div>
      <Rack key={isManual?"manual":isDemo?"demo":"live"} frame={frame} selected={selected} pick={pick} t={t}/>
    </div>
    <footer><span>{isManual?t("Mực nước mô phỏng · Không gửi lệnh đến máy thật","Simulated levels · No hardware commands"):isDemo?t("Mô phỏng rút gọn · Không điều khiển thiết bị","Accelerated simulation · No device control"):
      t("Chỉ đọc · Dòng nước minh họa theo tín hiệu, chưa đo lưu lượng","Read only · Flow illustrates signals, not measured rates")}</span>
      <span>WaterBench V20</span>
    </footer>
  </Container>;
}
Twin.propTypes={demoOnly:PropTypes.bool,manualAtStart:PropTypes.bool,area:PropTypes.string,local:PropTypes.object};

function Station(){
  const {selectedArea}=useSelectedArea();
  return <Twin key={selectedArea?.id||"none"} area={selectedArea?.id}/>;
}

export default function WaterBenchTwin({demoOnly=false,manualAtStart=false}){
  return demoOnly?<Twin demoOnly manualAtStart={manualAtStart}/>:<Station/>;
}
WaterBenchTwin.propTypes={demoOnly:PropTypes.bool,manualAtStart:PropTypes.bool};
