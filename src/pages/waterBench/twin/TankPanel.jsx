import PropTypes from "prop-types";
import { ArrowDownToLine, ArrowDownFromLine, Waves } from "lucide-react";
import { names } from "./twinModel";
import { vialDrains } from "./routing";
import { DrainAll } from "./VialPanel";

function describe(tank,samples,t){
  if(tank.level==null)return t("Chưa có số đo","No measurement");
  const filling=samples.some(s=>s.draining);
  if(filling&&tank.draining)return t("Đang nhận và xả","Inflow and outflow");
  if(tank.draining)return t("Đang xả tổng","Draining tank");
  if(filling)return t("Đang nhận nước","Filling tank");
  if(tank.level>=1)return t("Bể đầy · Mở OUT7","Full · Open OUT7");
  if(tank.level<=1e-9)return t("Bể trống","Empty tank");
  return t("Mực nước bể","Tank level");
}

export default function TankPanel({frame,tank,samples,showRoute,setShowRoute,pick,simulate,t}){
  const manual=frame.state==="manual",percent=tank.level==null?null:Math.round(tank.level*100);
  return <section className="wt-vial-panel wt-tank-panel" aria-label={t("Cận cảnh bể xả","Waste tank close-up")}>
    <div className="wt-segment">
      <button type="button" aria-pressed={!showRoute} onClick={()=>setShowRoute(false)}>{t("Cận bể","Close-up")}</button>
      <button type="button" aria-pressed={showRoute} onClick={()=>setShowRoute(true)}>{t("Đường xả","Drain path")}</button>
    </div>
    <div className="wt-sample" style={{"--sample":tank.color}}>
      <span><Waves size={16}/>{describe(tank,samples,t)}</span>
      <strong>{percent==null?"—":percent+"%"}</strong>
      <div><i style={{width:(percent??0)+"%"}}/></div>
    </div>
    {manual?<div className="wt-vial-controls wt-drains">
      <DrainAll frame={frame} pick={pick} t={t}/>
      {[...vialDrains,"OUT7"].map((id,i)=>{
        const open=frame.channels.includes(id),flow=frame.flows.includes(id);
        const main=id==="OUT7",Icon=main?ArrowDownFromLine:ArrowDownToLine;
        const title=main?t("Xả tổng","Drain tank"):names[i];
        const action=open?t("Đóng","Close"):t("Mở","Open");
        const label=action+" "+id+" · "+title;
        return <button type="button" key={id} data-tank-control={id} data-kind="drain"
          aria-label={label} aria-pressed={open} onClick={()=>pick(id)}
          title={open&&!flow?t("Van mở · Không có dòng chảy","Open · No flow"):label}>
          <Icon size={15}/><span>{title}{!main&&<small>{Math.round(samples[i].level*100)}%</small>}</span>
          <code>{id}</code><i data-flowing={flow} aria-hidden="true"/>
        </button>;
      })}
    </div>:frame.state==="demo"?<p>{t(frame.step.vi,frame.step.en)}</p>:<>
      <p>{t("Trạm chưa gửi mực nước bể xả.","The station does not report the tank level.")}</p>
      {simulate&&<button type="button" className="wt-vial-demo" onClick={()=>simulate()}>
        {t("Mô phỏng thủ công","Manual simulation")}
      </button>}
    </>}
  </section>;
}
TankPanel.propTypes={frame:PropTypes.object.isRequired,tank:PropTypes.object.isRequired,samples:PropTypes.array.isRequired,
  showRoute:PropTypes.bool.isRequired,setShowRoute:PropTypes.func.isRequired,pick:PropTypes.func.isRequired,
  simulate:PropTypes.func,t:PropTypes.func.isRequired};
