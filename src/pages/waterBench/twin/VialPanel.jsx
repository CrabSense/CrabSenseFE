import PropTypes from "prop-types";
import { Droplet, FlaskConical, Waves } from "lucide-react";
import { ALL_VIALS, devices, dosing, names, vialDrains } from "./twinModel";
import { manualGroups } from "./manualModel";

function describe(sample,t){
  if(sample.level==null)return t("Chưa có số đo","No measurement");
  if(sample.draining && (sample.sampling||sample.drops.length))return t("Đang cấp và xả","Filling and draining");
  if(sample.draining)return t("Đang xả","Draining");
  if(sample.drops.length)return t("Đang thêm thuốc thử","Adding reagent");
  if(sample.sampling)return t("Đang cấp nước","Filling");
  if(sample.level>=1)return t("Lọ đầy · Xả bớt để bơm tiếp","Full · Drain before filling");
  if(sample.level<=1e-9)return t("Lọ trống","Empty vial");
  return sample.mixed?t("Đã pha thuốc thử","Reagent added"):t("Nước","Water");
}

export function DrainAll({frame,pick,t}){
  const open=vialDrains.every(id=>frame.channels.includes(id));
  const partial=!open&&vialDrains.some(id=>frame.channels.includes(id));
  return <button type="button" data-drain-all="" data-kind="drain"
    aria-pressed={partial?"mixed":open} onClick={()=>pick("drain-all")}>
    <Waves size={15}/><span>{open?t("Đóng 3 van","Close all 3"):t("Xả cả 3 lọ","Drain all 3")}</span>
    <code>OUT3–5</code><i aria-hidden="true"/>
  </button>;
}
DrainAll.propTypes={frame:PropTypes.object.isRequired,pick:PropTypes.func.isRequired,t:PropTypes.func.isRequired};

export default function VialPanel({frame,vial,samples,choose,pick,simulate,t}){
  const all=vial===ALL_VIALS,sample=all?null:samples[vial-1];
  const ids=all?["OUT2","OUT6","dose-1","dose-2","CH5"]:["OUT2","OUT6",...dosing[vial-1].map(n=>"CH"+n),vialDrains[vial-1]];
  const manual=frame.state==="manual";
  const percent=sample?.level==null?null:Math.round(sample.level*100);
  const color=percent===null||!sample.level?"#afc4cc":sample.color;
  return <section className="wt-vial-panel" aria-label={t("Cận cảnh lọ mẫu","Sample vial close-up")}>
    <div className="wt-segment">
      {(manual||frame.state==="demo")&&<button type="button" aria-pressed={all}
        aria-label={t("Xem tất cả lọ","Inspect all vials")} onClick={()=>choose(ALL_VIALS)}>{t("Tất cả","All")}</button>}
      {names.map((name,i)=><button key={name} type="button" aria-pressed={vial===i+1}
        aria-label={t("Xem lọ ","Inspect vial ")+name} onClick={()=>choose(i+1)}>{name}</button>)}
    </div>
    {all?<div className="wt-all-samples">
      {samples.map((s,i)=><div className="wt-sample" key={names[i]} style={{"--sample":s.color}} title={describe(s,t)}>
        <span>{names[i]}</span><strong>{Math.round(s.level*100)}%</strong>
        <div><i style={{width:s.level*100+"%"}}/></div>
      </div>)}
    </div>:<div className="wt-sample" style={{"--sample":color}}>
      <span><Droplet size={16} fill={color}/>{describe(sample,t)}</span>
      <strong>{percent===null?"—":percent+"%"}</strong>
      <div><i style={{width:(percent??0)+"%"}}/></div>
    </div>}
    {manual?<div className="wt-vial-controls">
      {ids.map((id,i)=>{
        const group=manualGroups[id],device=devices[id];
        const kind=group?"dose":device.kind;
        const on=group?group.every(ch=>frame.channels.includes(ch)):frame.channels.includes(id);
        const partial=group&&!on&&group.some(ch=>frame.channels.includes(ch));
        const text=kind==="water"?(id==="OUT2"?t("Mẫu ×3","Sample ×3"):t("Nước cất ×3","Rinse ×3")):kind==="drain"?t("Xả lọ","Drain vial"):
          t("Thuốc thử ","Reagent ")+(i-1);
        const Icon=kind==="water"?Droplet:kind==="dose"?FlaskConical:Waves;
        return <button type="button" key={id} data-vial-control={id} data-kind={kind}
          aria-pressed={partial?"mixed":on} onClick={()=>pick(id)} title={group?group.join(" · "):t(device.vi,device.en)}>
          <Icon size={15}/><span>{text}</span><code>{group?"×3":all&&id==="CH5"?"NO₃":id}</code>
          <i aria-hidden="true"/>
        </button>;
      })}
      {all&&<DrainAll frame={frame} pick={pick} t={t}/>}
    </div>:frame.state==="demo"?<p>{t(frame.step.vi,frame.step.en)}</p>:<>
      <p>{t("Trạm không gửi mực nước hoặc màu của mẫu.","The station reports neither level nor sample color.")}</p>
      {simulate&&<button className="wt-vial-demo" type="button" onClick={()=>simulate(vial)}>
        <FlaskConical size={15}/>{t("Mô phỏng thủ công","Manual simulation")}
      </button>}
    </>}
  </section>;
}
VialPanel.propTypes={frame:PropTypes.object.isRequired,vial:PropTypes.oneOf([1,2,3,ALL_VIALS]).isRequired,samples:PropTypes.array.isRequired,
  choose:PropTypes.func.isRequired,pick:PropTypes.func.isRequired,simulate:PropTypes.func,t:PropTypes.func.isRequired};
