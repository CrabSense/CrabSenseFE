import PropTypes from "prop-types";
import { RotateCcw, Square } from "lucide-react";
import { ALL_VIALS, names } from "./twinModel";

export function ManualControls({manual,samples,tank,viewingTank,openTank,t}){
  const {frame,change}=manual;
  return <div className="wt-manual-controls">
    <div className="wt-levels">
      <button type="button" className="wt-select-all" aria-pressed={frame.vial===ALL_VIALS}
        aria-label={t("Cấp mẫu vào tất cả lọ","Send sample to all vials")} onClick={()=>change(ALL_VIALS)}>
        <span>{t("Tất cả","All")}</span><code>OUT2</code>
      </button>
      {[...names,t("Bể xả","Waste")].map((name,i)=>{
        const level=Math.round(frame.levels[i]*100);
        const content=<><span>{name}</span><small>{level}%</small>
          <i><b style={{width:level+"%",backgroundColor:(samples[i]??tank).color}}/></i></>;
        return i===3?<button className="wt-tank" type="button" data-level="4" key="waste" aria-pressed={viewingTank}
          aria-label={t("Xem cận cảnh bể xả","Inspect waste tank")} onClick={openTank}>{content}</button>:
          <button key={name} type="button" data-level={i+1} aria-pressed={frame.vial===i+1}
            aria-label={t("Cấp mẫu vào lọ ","Send sample to ")+name} onClick={()=>change(i+1)}>{content}</button>;
      })}
    </div>
    <div className="wt-manual-actions">
      <button className="wt-stop" type="button" onClick={()=>change("stop")} disabled={!frame.channels.length}>
        <Square size={13} fill="currentColor"/>{t("Dừng tất cả","Stop all")}
      </button>
      <button type="button" className="wt-refill" onClick={()=>change("reset")}
        title={t("Đặt lại mực nước ban đầu","Restore initial levels")} aria-label={t("Đặt lại","Reset")}>
        <RotateCcw size={15}/><span>{t("Đặt lại","Reset")}</span>
      </button>
    </div>
  </div>;
}
ManualControls.propTypes={manual:PropTypes.object.isRequired,samples:PropTypes.array.isRequired,tank:PropTypes.object.isRequired,
  viewingTank:PropTypes.bool.isRequired,openTank:PropTypes.func.isRequired,t:PropTypes.func.isRequired};
