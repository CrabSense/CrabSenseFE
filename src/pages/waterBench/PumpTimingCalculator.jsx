import {useState} from "react";
import PropTypes from "prop-types";
import {doseEstimate,sampleEstimate,sharedFeedEstimate,tubeEstimate} from "./pumpTimingModel";

const inputClass="mt-1 w-full rounded-lg border border-[#c9dfd9] bg-white px-3 py-2 text-sm";
const cardClass="space-y-3 rounded-lg border border-[#dcebe8] bg-white p-3";
const errors={
 invalid_measurement:["Nhập xung thử từ 250 đến 10.000 ms, thể tích dương ở cả 3 ly và dung sai dương tối đa 100%.","Enter a 250–10,000 ms test pulse, positive volumes for all three vials and a positive tolerance up to 100%."],
 pulse_range:["Xung nằm ngoài giới hạn thử hoặc không còn thời gian xả. Kiểm tra lại lưu lượng.","Pulse outside the test range or no time left for drainage. Check flow."],
 unbalanced:["Không có thời gian chung đạt dung sai. Cân lại ba nhánh và đo lại.","No common pulse meets this tolerance. Balance the branches and repeat the measurement."],
 invalid_drop_volume:["Nhập thể tích mỗi giọt từ 1 đến 1.000 µL, số nguyên.","Enter a whole-number drop volume from 1 to 1,000 µL."],
 invalid_drops:["Số giọt phải là số nguyên từ 1 đến 1.000.","Drop count must be a whole number from 1 to 1,000."],
 invalid_flow:["Nhập lưu lượng nguyên từ 1 đến 10.000 mL/phút.","Enter a whole-number flow from 1 to 10,000 mL/min."],
 invalid_volume:["Nhập thể tích nước lớn hơn 0 và không quá 10.000 mL.","Enter a water volume greater than 0 and no more than 10,000 mL."],
 invalid_flow_range:["Nhập khoảng từ thấp đến cao trong 0,001–10 L/phút, theo bước 0,001 L/phút.","Enter a low-to-high range within 0.001–10 L/min, in 0.001 L/min steps."],
 invalid_inner_diameter:["Nhập đường kính trong 0,001–10 mm, theo bước 0,001 mm.","Enter an inner diameter of 0.001–10 mm, in 0.001 mm steps."],
 invalid_length:["Nhập chiều dài 0,1–10.000 cm, theo bước 0,1 cm.","Enter a length of 0.1–10,000 cm, in 0.1 cm steps."],
 estimate_out_of_range:["Kết quả ngoài miền tính hợp lệ; kiểm tra lại số và đơn vị.","The estimate is outside the supported calculation range; check the numbers and units."]
};
const constraints={flowMlMin:{min:1,max:10000,step:1},dropUl:{min:1,max:1000,step:1},
 volumeMl:{min:Number.MIN_VALUE,max:10000,step:"any"},minFlowLMin:{min:0.001,max:10,step:0.001},maxFlowLMin:{min:0.001,max:10,step:0.001},
 innerDiameterMm:{min:0.001,max:10,step:0.001},lengthCm:{min:0.1,max:10000,step:0.1}};

function calculate(fn){try{return {value:fn(),error:""};}catch(error){return {value:null,error:error.message};}}

function SharedFeedCalculator({language}){
 const t=(vi,en)=>language==="en"?en:vi;
 const [pump,setPump]=useState("Y2");
 const [runs,setRuns]=useState({});
 const run=runs[pump]??{ms:"",v1:"",v2:"",v3:"",tolerance:"5"};
 const {ms,v1,v2,v3,tolerance}=run;
 const result=[ms,v1,v2,v3,tolerance].includes("")?{}:calculate(()=>sharedFeedEstimate({pump,ms,volumes:[v1,v2,v3],tolerance}));
 const input=(key,label,step="any")=><label className="text-sm">{label}
  <input aria-label={pump+" "+key} type="number" step={step} min="0" className={inputClass} value={run[key]}
   onChange={e=>setRuns({...runs,[pump]:{...run,[key]:e.target.value}})}/></label>;
 return <div className={cardClass}>
  <h6 className="font-medium">{t("Đo cùng lúc ba nhánh","Measure all three outlets together")}</h6>
  <p className="text-sm">{t("Nhập lượng nước hứng được ở từng ly trong cùng một xung thử. Đo lại để xác nhận trước khi nạp.","Enter volumes collected in one pulse. Repeat to verify before loading.")}</p>
  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
   <label className="text-sm">{t("Bơm · mL/ly","Pump · mL/vial")}
    <select className={inputClass} aria-label="Shared feed" value={pump} onChange={e=>setPump(e.target.value)}>
     <option value="Y2">{t("Y2 · Mẫu · 5","Y2 · Sample · 5")}</option>
     <option value="Y6">{t("Y6 · Nước cất · 10","Y6 · Distilled · 10")}</option>
    </select>
   </label>
   {input("ms",t("Xung thử (ms)","Test pulse (ms)"),1)}
   {input("v1","NO₂ (mL)")}{input("v2","NO₃ (mL)")}{input("v3","NH₃/NH₄ (mL)")}
   {input("tolerance",t("Dung sai (±%)","Tolerance (±%)"))}
  </div>
  {result.error&&<p role="alert" className="text-sm text-red-700">{t(...errors[result.error])}</p>}
  {result.value&&<output data-testid="shared-pulse" className="block rounded bg-[#edf6f5] p-3 text-sm">
   <strong>{pump} · {result.value.durationMs} ms</strong> · {result.value.predicted.map(v=>v.toFixed(2)+" mL").join(" / ")}
   {pump==="Y6"&&<span className="block">{t("Thời gian xả thêm tối đa của từng van Y3–Y5 là ","Maximum additional drain time per valve Y3–Y5 is ")}{result.value.maxTailMs} ms</span>}
  </output>}
 </div>;
}
SharedFeedCalculator.propTypes={language:PropTypes.string};

export default function PumpTimingCalculator({language}){
 const en=language==="en",t=(vi,eng)=>en?eng:vi;
 const [dose,setDose]=useState({flowMlMin:"50",dropUl:"50"});
 const [sample,setSample]=useState({volumeMl:"5",minFlowLMin:"1.5",maxFlowLMin:"2"});
 const [tube,setTube]=useState({innerDiameterMm:"",lengthCm:"",flowMlMin:"50"});
 const doses=calculate(()=>[5,7].map(drops=>({drops,...doseEstimate({...dose,drops})})));
 const water=calculate(()=>sampleEstimate(sample));
 const tubeEmpty=tube.innerDiameterMm.trim()===""||tube.lengthCm.trim()==="";
 const priming=tubeEmpty?{value:null,error:""}:calculate(()=>tubeEstimate(tube));
 const number=(value,digits=3)=>value>0&&value<0.001?value.toExponential(3):value.toLocaleString(en?"en-GB":"vi-VN",{maximumFractionDigits:digits});
 const field=(state,setState,key,label,ariaLabel,unit)=><label className="block text-sm">{label} ({unit})<input aria-label={ariaLabel} className={inputClass} type="number" {...constraints[key]} value={state[key]} onChange={event=>setState(previous=>({...previous,[key]:event.target.value}))}/></label>;
 const errorMessage=code=>code&&<p role="alert" className="text-sm text-red-700">{t(...(errors[code]??errors.estimate_out_of_range))}</p>;
 const shortPulse=result=>result?.belowCalibrationMin&&<p role="status" className="text-xs text-amber-900">{result.belowMillisecondResolution?t("Thời gian quá nhỏ so với độ phân giải 1 ms. Giá trị 0 ms sau làm tròn chỉ là kết quả tính, không phải lệnh chạy.","Timing is below 1 ms resolution. A rounded 0 ms is a calculation result, not a runnable command."):t("Ước tính thấp hơn mức xung hiệu chuẩn 250 ms; cần đo xác nhận, không tự nâng lên 250 ms.","The estimate is below the 250 ms calibration pulse minimum; verify by measurement, without automatically raising it to 250 ms.")}</p>;
 return <section data-testid="pump-timing-calculator" className="space-y-3 rounded-lg border border-[#c9dfd9] bg-[#f4f9f7] p-3">
  <div className="flex flex-wrap items-center gap-2"><h5 className="font-semibold">{t("Ước tính thời gian bơm","Pump timing estimates")}</h5><span className="rounded bg-amber-100 px-2 py-1 text-xs text-amber-900">{t("Giả định chưa đo","Unmeasured assumptions")}</span></div>
  <p className="text-sm text-[#526f79]">{t("Điều chỉnh số liệu để tính tham khảo, rồi đo xác nhận tại trạm. Bộ tính không đếm giọt thực tế, không xác nhận hiệu chuẩn và không nạp thông số hay chạy bơm.","Adjust the inputs to estimate timing, then verify by measurement at the station. This helper does not count physical drops, certify calibration, load profiles or run a pump.")}</p>
  <SharedFeedCalculator language={language}/>
  <div className="grid gap-3 xl:grid-cols-3">
   <div className={cardClass}>
    <h6 className="font-medium">{t("Liều thuốc thử","Reagent dose")}</h6>
    {field(dose,setDose,"flowMlMin",t("Lưu lượng dosing","Dosing flow"),"Calculator dosing flow","mL/min")}
    {field(dose,setDose,"dropUl",t("Thể tích mỗi giọt","Volume per drop"),"Calculator drop volume","µL")}
    <p className="text-xs text-amber-900">{t("Giá trị ban đầu 50 mL/phút là danh nghĩa; 50 µL/giọt là giả định chưa đo. Thay bằng số đã đo khi có.","The initial 50 mL/min is nominal; 50 µL/drop is an unmeasured assumption. Replace these inputs with measured values when available.")}</p>
    {errorMessage(doses.error)}
    {doses.value&&<table className="w-full text-left text-sm"><caption className="sr-only">{t("Liều và thời gian ước tính","Estimated dose volumes and times")}</caption><thead><tr className="border-b border-[#dcebe8]"><th className="py-2">{t("Liều","Dose")}</th><th>{t("Thể tích","Volume")}</th><th>{t("Thời gian","Time")}</th></tr></thead><tbody>{doses.value.map(result=><tr key={result.drops} data-testid={"dose-estimate-"+result.drops}><th className="py-2 font-normal">{result.drops} {t("giọt","drops")}</th><td>≈ {number(result.volumeUl)} µL</td><td><output>≈ {number(result.durationMs,0)} ms</output></td></tr>)}</tbody></table>}
    {shortPulse(doses.value?.find(result=>result.belowCalibrationMin))}
    {doses.value?.some(result=>result.durationMs>10000)&&<p role="status" className="text-sm text-amber-900">{t("Ước tính vượt giới hạn xung thuốc thử 10 giây. Cần kiểm tra lưu lượng và hiệu chuẩn; bộ tính không cắt hoặc chia liều.","The estimate exceeds the 10-second reagent pulse limit. Check flow and calibration; the calculator does not cap or split the dose.")}</p>}
   </div>
   <div className={cardClass}>
    <h6 className="font-medium">{t("Chuyển nước lý thuyết","Ideal water transfer")}</h6>
    {field(sample,setSample,"volumeMl",t("Thể tích nước","Water volume"),"Calculator sample volume","mL")}
    <div className="grid grid-cols-2 gap-2">
     {field(sample,setSample,"minFlowLMin",t("Lưu lượng thấp","Low flow"),"Calculator minimum sample flow","L/min")}
     {field(sample,setSample,"maxFlowLMin",t("Lưu lượng cao","High flow"),"Calculator maximum sample flow","L/min")}
    </div>
    {errorMessage(water.error)}
    {water.value&&<p data-testid="sample-time-estimate" className="rounded bg-[#edf6f5] p-3 text-sm"><span className="block">{t("Thời gian chuyển thể tích lý tưởng","Ideal volume transfer time")}</span><output className="text-lg font-semibold">≈ {number(water.value.minDurationMs,0)}–{number(water.value.maxDurationMs,0)} ms</output></p>}
    {shortPulse(water.value)}
    {water.value?.abovePulseMax&&<p role="status" className="text-xs text-amber-900">{t("Ước tính vượt giới hạn xung 10 giây; không tự cắt hoặc chia xung.","The estimate exceeds the 10-second pulse limit; it is not automatically capped or split.")}</p>}
    <p className="text-xs text-[#526f79]">{t("Để tính xung Y2 hoặc Y6, dùng số đo ba nhánh ở trên.","Use the three measured outlets above for Y2 and Y6 timing.")}</p>
   </div>
   <div className={cardClass}>
    <h6 className="font-medium">{t("Thể tích ống và mồi riêng","Tube volume and separate priming")}</h6>
    <div className="grid grid-cols-2 gap-2">
     {field(tube,setTube,"innerDiameterMm",t("Đường kính trong","Inner diameter"),"Calculator tube inner diameter","mm")}
     {field(tube,setTube,"lengthCm",t("Chiều dài ống","Tube length"),"Calculator tube length","cm")}
    </div>
    {field(tube,setTube,"flowMlMin",t("Lưu lượng mồi","Priming flow"),"Calculator priming flow","mL/min")}
    {tubeEmpty&&<p role="status" className="text-sm text-[#526f79]">{t("Nhập đường kính trong và chiều dài ống đã xác định. Cỡ 8 mm hoặc 2,5–3 mm chưa đủ để suy ra đường kính trong.","Enter the confirmed inner diameter and tube length. An 8 mm or 2.5–3 mm tube size alone does not establish its inner diameter.")}</p>}
    {errorMessage(priming.error)}
    {priming.value&&<dl data-testid="tube-estimate" className="space-y-2 rounded bg-[#edf6f5] p-3 text-sm"><div><dt>{t("Thể tích lòng ống","Internal tube volume")}</dt><dd>≈ {number(priming.value.volumeMl,6)} mL</dd></div><div><dt>{t("Thời gian lấp đầy lý tưởng","Ideal tube replacement time")}</dt><dd><output className="text-lg font-semibold">≈ {number(priming.value.durationMs,0)} ms</output></dd></div></dl>}
    {shortPulse(priming.value)}
    {priming.value?.exceedsPrimeLimit&&<p role="status" data-testid="prime-limit-exceeded" className="text-sm text-amber-900">{t("Ước tính vượt giới hạn mồi 60 giây. Kiểm tra lại đường ống và lưu lượng tại trạm; bộ tính không cắt xuống 60 giây hoặc chia thành nhiều xung.","The estimate exceeds the 60-second priming limit. Check tubing and flow at the station; the calculator does not cap the result at 60 seconds or split it into pulses.")}</p>}
    <p className="text-xs text-[#526f79]">{t("Lượng mồi được tính riêng; không cộng thể tích ống vào mỗi liều khi ống đã đầy. Thời gian được làm tròn đến ms từ thể tích ống chưa làm tròn.","Priming is separate; do not add tube volume to each dose once the line is filled. Time is rounded to the nearest ms from the unrounded tube volume.")}</p>
   </div>
  </div>
 </section>;
}
PumpTimingCalculator.propTypes={language:PropTypes.string};
