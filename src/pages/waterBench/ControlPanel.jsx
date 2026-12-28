import {useEffect,useRef,useState} from "react";
import PropTypes from "prop-types";
import authService from "../../services/authService";
import waterBench from "../../services/waterBenchService";
import {analytes} from "./operationModel";
import {actionIssue,controlIssue,controlScope,controlRequest,profileFields,profileValues,profileDraft,matchingProfiles} from "./controlModel";
import LiveCapturePreview from "./LiveCapturePreview";
import PumpTimingCalculator from "./PumpTimingCalculator";

const field="w-full rounded-lg border border-[#c9dfd9] bg-white px-3 py-2 text-sm";
const button="rounded-lg border border-[#c9dfd9] px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40";
const primary=button+" bg-[#147e75] text-white font-semibold";
const actionLabels={manual:["Chạy các chất đã chọn","Start selected assays"],scheduled:["Chạy phiên đủ 3 chất","Start all 3 assays"],scheduleApprove:["Xác nhận lượt theo lịch","Approve scheduled slot"],route:["Đã đặt đường nước","Water route positioned"],confirm:["Đã thực hiện bước thủ công","Manual step completed"],optical:["Đã đặt mẫu trước camera","Sample positioned for camera"],image:["Xác nhận ảnh đã lưu","Confirm saved image"],stop:["DỪNG THIẾT BỊ","STOP DEVICE"],batchReset:["Kết thúc giữ phiên","Release held batch"],batchStatus:["Đọc trạng thái phiên","Read batch status"],cleanStatus:["Đọc trạng thái rửa","Read cleaning status"],cleanStart:["Rửa cả 3 ly","Clean all 3 vials"],cleanRoute:["Đã đặt đường nước rửa","Cleaning route positioned"],cleanVerify:["Xác nhận lọ đã sạch","Verify clean vial"],cleanReset:["Đặt lại phiên rửa","Reset cleaning run"],recovery:["Khôi phục sau kiểm tra","Recover after inspection"],assayProfile:["Nạp thông số đo","Load assay profile"],cleanProfile:["Nạp thông số rửa","Load cleaning profile"]};
const issues={old_wiring:["Cần EITEK phiên bản 3 để dùng hai bơm chung.","Shared pumps require EITEK revision 3."],
 assay_profiles_required:["Nạp đủ thông số đã đo cho các chỉ tiêu đã chọn. Thời gian Y2 và Y7 phải khớp.","Load all selected profiles with matching Y2 and Y7 times."],
 rinse_profiles_required:["Nạp thông số rửa cho cả ba ly với cùng thời gian Y6 và Y7.","Load all three rinse profiles with matching Y6 and Y7 times."],
 capture_preview_required:["Chờ xem ảnh đúng mẫu đã được kiểm tra SHA-256.","Wait for the matching image to be displayed and verified by SHA-256."],no_snapshot:["Chưa nhận trạng thái Kiosk.","No Kiosk observation received."],invalid_snapshot:["Trạng thái thiếu định danh hợp lệ.","Observation identity is incomplete."],stale:["Trạng thái đã cũ. Chờ đồng bộ lại Kiosk.","Observation is stale. Wait for Kiosk synchronization."],hardware_disabled:["Điều khiển phần cứng đang bị tắt trên máy chủ.","Hardware control is disabled on the server."],control_disabled:["Kiosk chưa bật điều khiển Web có giám sát.","Supervised web control is not enabled on the Kiosk."],unidentified:["Chưa nhận diện đủ bo điều khiển.","Controller identification is incomplete."],command_pending:["Đang chờ lệnh trước được xử lý.","A prior command is awaiting acknowledgement."],inspection_unavailable:["Chưa đủ điều kiện khôi phục; kiểm tra trạng thái tại thiết bị.","Recovery conditions are not ready; inspect the device state."],recovery_required:["Cần kiểm tra và khôi phục trạm.","Inspection and recovery are required."],gateway_unavailable:["Chưa sẵn sàng kết nối firmware.","Firmware gateway is not ready."],spool_full:["Bộ đệm bằng chứng đã đầy.","Evidence storage is full."],calibration_required:["Cần hiệu chuẩn hiện hành cho cả 3 chất.","Current calibrations for all 3 analytes are required."],start_unavailable:["Trạm chưa sẵn sàng bắt đầu phiên.","The station is not ready to start."],slot_unavailable:["Lượt theo lịch đã thay đổi hoặc hết hạn.","The scheduled slot changed or expired."],prompt_changed:["Bước yêu cầu đã thay đổi. Chọn lại thao tác hiện tại.","The requested step changed. Select the current action again."],scope_changed:["Kết nối, phiên hoặc bước đã thay đổi. Kiểm tra rồi chọn lại thao tác.","Connection, batch or step changed. Inspect and select the action again."],step_wait:["Chờ hết thời gian tối thiểu của bước này.","Wait for the minimum step duration."],capture_unavailable:["Chưa có ảnh đã lưu khớp với bước này.","No matching saved capture is available."],batch_held:["Cần kết thúc giữ phiên trước khi thao tác.","Release the held batch before this action."],batch_running:["Phiên đang chạy.","A batch is running."],clean_not_idle:["Phiên rửa chưa ở trạng thái cho phép.","The cleaning run is not in an eligible state."],confirmation_required:["Xác nhận đã kiểm tra thao tác thực tế.","Confirm that you inspected the actual action."],inspection_required:["Xác nhận đã kiểm tra thiết bị tại chỗ.","Confirm the physical device inspection."],reason_required:["Nhập ghi chú từ 1 đến 200 ký tự, trên một dòng.","Enter a single-line note from 1 to 200 characters."],selection_required:["Chọn ít nhất một chất.","Select at least one analyte."],unsupported:["Thao tác không được hỗ trợ.","Unsupported action."]};
const readinessLabels={known_gateway_sequence_required:["Chưa xác định chắc boot hoặc thứ tự lệnh. Kiểm tra và xử lý tại trạm trước khi thao tác tiếp trên Web.","Firmware boot or command sequence is uncertain. Inspect and resolve this at the station before continuing on the web."],clean_storage_not_ready:["Bộ nhớ trạng thái vệ sinh chưa sẵn sàng.","Cleaning state storage is not ready."],historical_batch_recovery_failed:["Không khôi phục được hồ sơ phiên trước; cần kiểm tra tại trạm.","The prior batch record could not be recovered; inspect at the station."],reset_not_required:["Chưa có trạng thái cần đặt lại.","No reset is currently required."],ready:["Sẵn sàng","Ready"],supervised_control_disabled:["Điều khiển chưa bật","Control disabled"],connection_or_recovery_required:["Cần kết nối hoặc khôi phục","Connection or recovery required"],gateway_busy:["Gateway đang xử lý lệnh","Gateway busy"],batch_already_held_or_start_pending:["Đang giữ phiên hoặc chờ bắt đầu","Batch held or start pending"],fresh_status_required:["Chờ trạng thái thiết bị mới","Fresh device status required"],firmware_capability_disabled:["Tính năng firmware chưa bật","Firmware capability disabled"],batch_not_idle:["Phiên chưa về trạng thái rảnh","Batch not idle"],cleaning_required:["Cần rửa lọ","Cleaning required"],controller_not_ready:["Bo điều khiển chưa sẵn sàng","Controller not ready"],operator_inspection_required:["Cần xác nhận kiểm tra tại chỗ","Physical inspection confirmation required"],held_batch_requires_local_reset:["Cần đặt lại phiên đang giữ sau kiểm tra","Inspect and reset held batch"],cleaning_inspection_or_reset_required:["Cần kiểm tra hoặc đặt lại phiên rửa","Inspect or reset cleaning run"],controller_not_idle:["Các ngõ ra chưa xác nhận dừng","Outputs not confirmed idle"]};
const cleaningLabels={initial_drain:["Xả sơ bộ từng ly","Initial vial drain"],initial_total:["Y7 · Xả sơ bộ","Y7 · Initial drain"],total:["Y7 · Xả tổng","Y7 · Final drain"],idle:["Rảnh","Idle"],route:["Kiểm tra đường rửa chung","Check shared rinse supply"],fill:["Nạp nước rửa","Rinse fill"],settle:["Ngâm 60 giây","Soak for 60 seconds"],drain:["Xả lọ","Vial drain"],verify:["Chờ xác nhận lọ sạch","Awaiting clean-vial verification"],complete:["Hoàn tất rửa","Cleaning complete"],fault:["Báo lỗi","Fault"]};
const commandLabels={pending:["Đang chờ Kiosk","Queued for Kiosk"],dispatched:["Đã chuyển một lần","Delivered once"],awaiting_ack:["Chờ phản hồi firmware","Awaiting firmware acknowledgement"],acknowledged:["Bo đã xác nhận lệnh","Firmware accepted command"],accepted:["Kiosk đã nhận yêu cầu","Kiosk accepted request"],rejected:["Đã từ chối","Rejected"],unknown_no_replay:["Chưa rõ kết quả; không phát lại","Outcome unknown; no replay"],expired:["Hết hạn trước khi chuyển","Expired before delivery"]};
const steps={confirm_sample:["Kiểm tra mẫu","Check sample"],mix1:["Trộn lần 1","Mix 1"],mix2:["Trộn lần 2","Mix 2"],mix3:["Trộn lần 3","Mix 3"],powder_add:["Thêm bột thuốc thử","Add reagent powder"],powder_mix:["Trộn bột thuốc thử","Mix reagent powder"],image_saved:["Ảnh đã lưu tại Kiosk","Image saved on Kiosk"],route:["Kiểm tra ly và đường cấp","Check vials and feed"],optical:["Đặt mẫu trước camera","Position sample for camera"]};
const time=(value,en)=>value?new Date(value).toLocaleTimeString(en?"en-GB":"vi-VN"):"—";
function pendingKey(area){
 const user=authService.getStoredUser();
 if(user?.role!=="FarmAdministrator"||!(user.id??user.userId))throw new Error("Farm administrator identity required");
 return "crabsense:water-bench:control:"+(user.id??user.userId)+":"+area;
}
function restorePending(key){try{const value=JSON.parse(sessionStorage.getItem(key)||"[]");return Array.isArray(value)?value.filter(p=>p?.requestId&&p?.stationId&&p?.action):[];}catch{return [];}}

function RinseProgress({status,t}){
 const clean=status.clean;
 if(status.master?.revision!==3||!clean||clean.step==="idle")return null;
 const cycle=clean.cycle,verified=clean.verified_mask??0;
 const step=clean.step==="fill"&&cycle===2?t("Y3–Y5 mở cùng Y6","Y3–Y5 open with Y6"):clean.step==="drain"?t("Tắt Y6, xả thêm theo từng van","Y6 off, timed valve drains"):null;
 return <div className="rounded-lg bg-[#edf6f5] p-3 text-sm" data-testid="rinse-progress">
   <strong>{t("Rửa cả 3 ly","Shared rinse")} {cycle>0&&" · "+t("Lượt ","Pass ")+cycle+"/2"}</strong>
   {clean.step==="initial_drain"&&<p>Y{clean.vial+2} · {analytes[clean.vial-1]}</p>}
   {clean.step==="fill"&&cycle===1&&<p>{t("Y6 cấp 10 mL/ly, các van đóng","Y6 fills 10 mL/vial with valves closed")}</p>}
   {step&&<p>{step}</p>}
   <div>{t("Đã kiểm tra","Verified")} · {analytes.filter((_,i)=>verified&(1<<i)).join(", ")||"0/3"}</div>
 </div>;
}

function PumpEditors({areaId,control,language,choose,issueFor,normalBusy}){
 const t=(vi,en)=>language==="en"?en:vi;
 const [saved,setSaved]=useState([]),[note,setNote]=useState(""),[busy,setBusy]=useState(false);
 const loadSaved=async()=>{
  setBusy(true);
  try{
   const response=await waterBench.pumpProfiles(areaId);
   if(response?.stationId!==control.stationId||response?.configurationVersion!==control.configurationVersion||!Array.isArray(response.profiles))throw new Error();
   setSaved(response.profiles);
   setNote(response.profiles.length?t("Đã tìm thấy bản lưu. Chọn từng ly và kiểm tra trước khi nạp.","Saved values available. Review each vial before sending."):t("Chưa có thông số được chấp nhận cho cấu hình này.","No accepted settings for this configuration."));
  }catch{setNote(t("Không đọc được thông số của trạm.","Could not load station settings."));}
  finally{setBusy(false);}
 };
 return <div className="space-y-3">
  <button type="button" className={button} disabled={busy||normalBusy} onClick={loadSaved}>{t("Tìm thông số đã được bo chấp nhận","Find previously accepted settings")}</button>
  {note&&<p role="status" className="text-sm">{note}</p>}
  <div className="grid gap-3 xl:grid-cols-2">{["assayProfile","cleanProfile"].map(kind=>
   <ProfileEditor key={kind} kind={kind} language={language} saved={saved.filter(p=>p.action===kind)}
    staged={control.status.pumpProfiles?.[kind==="cleanProfile"?"clean":"assay"]}
    disabled={normalBusy||!!issueFor({action:kind})} onChoose={choose}/>)}</div>
 </div>;
}

function ProfileEditor({kind,language,disabled,onChoose,staged,saved}){
 const en=language==="en",t=(vi,eng)=>en?eng:vi,rinse=kind==="cleanProfile";
 const [channel,setChannel]=useState(1),[shared,setShared]=useState({}),[perVial,setPerVial]=useState({}),[error,setError]=useState("");
 const fields=profileFields(kind,channel),common=fields.filter(x=>x.key!=="drainMs"&&x.unit==="ms");
 const local=fields.filter(x=>!common.includes(x)),values={...shared,...perVial[channel]};
 const previous=saved.find(p=>p.id===channel),template=profileDraft(kind,channel,previous?.values);
 const input=(f,global)=><label key={f.key} className="block text-sm">{en?f.en:f.vi} ({f.unit})
   <input aria-label={kind+" "+f.key} type="number" min={f.min} max={f.max} step="1" value={values[f.key]??""}
    onChange={e=>{const updated={[f.key]:e.target.value};if(global)setShared({...shared,...updated});else setPerVial({...perVial,[channel]:{...perVial[channel],...updated}});setError("");}} className={field}/>
 </label>;
 function restore(){
  const pick=list=>Object.fromEntries(list.map(f=>[f.key,template[f.key]]));
  setShared(pick(common));setPerVial({...perVial,[channel]:pick(local)});setError("");
 }
 return <section className="space-y-3 rounded-xl border border-[#c9dfd9] bg-white p-4">
  <h5 className="font-semibold">{rinse?t("Rửa bằng nước cất","Distilled-water rinse"):t("Nước mẫu và thuốc thử","Sample and reagents")}</h5>
  <p className="text-sm text-[#526f79]">{rinse?t("Y6 cấp 10 mL/ly × 2 lượt. Ngâm 60 giây. Lượt hai mở Y3–Y5 rồi xả tổng riêng.","Y6 delivers two passes of 10 mL per vial separated by 60 s. Open all three valves on pass two, then drain separately."):t("Y2 cấp một lần cho cả ba ly, kể cả khi chỉ đo một chỉ tiêu. Y1 để trống.","Y2 fills all three vials once, even for one assay. Leave Y1 unconnected.")}</p>
  <div className="grid gap-3 rounded-lg bg-[#edf6f5] p-3 sm:grid-cols-2"><strong className="text-xs sm:col-span-2">{t("Thông số chung","Shared timings")}</strong>{common.map(f=>input(f,true))}</div>
  <div className="flex flex-wrap gap-2">{analytes.map((name,i)=>{
    const current=profileDraft(kind,i+1,staged?.[i+1]);
    const draft={...shared,...perVial[i+1]};
    const changed=current&&Object.entries(draft).some(([key,v])=>Number(v)!==Number(current[key]));
    return <span key={name} className={"rounded-md px-2 py-1 text-xs "+(current&&!changed?"bg-emerald-50 text-emerald-800":"bg-amber-50 text-amber-900")}>{name} · {changed?t("Đã đổi","Changed"):current?t("Đã nạp","Staged"):t("Chưa nạp","Missing")}</span>;
  })}</div>
  <label className="block text-sm">{t("Thông số riêng","Vial settings")}<select aria-label={kind+" channel"} className={field} value={channel} onChange={e=>{setChannel(Number(e.target.value));setError("");}}>{analytes.map((a,i)=><option key={a} value={i+1}>{a} · Y{i+3}</option>)}</select></label>
  <div className="grid gap-2 sm:grid-cols-2">{local.map(f=>input(f,false))}</div>
  {rinse&&<p className="text-xs">{t("Y6 + thời gian xả thêm ≤ 10.000 ms mỗi van.","Y6 + additional drain ≤ 10,000 ms per valve.")}</p>}
  {template&&<button type="button" className={button} onClick={restore}>{t("Điền bản lưu","Use saved draft")} · {new Date(previous.createdAt).toLocaleString(en?"en-GB":"vi-VN")}</button>}
  {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
  <button type="button" className={primary} disabled={disabled} onClick={()=>{try{profileValues(kind,channel,values);setError("");onChoose({action:kind,id:channel,fields:{...values}});}catch(e){setError(e.message);}}}>{t(...actionLabels[kind])} · {analytes[channel-1]}</button>
 </section>;
}

export default function ControlPanel({areaId,station,language,onBatchChange}){
 const en=language==="en",t=(vi,eng)=>en?eng:vi,label=a=>actionLabels[a]?.[en?1:0]??a,explain=code=>issues[code]?.[en?1:0]??code;
 const storageKey=pendingKey(areaId);
 const [pending,setPending]=useState(()=>restorePending(storageKey)),pendingRef=useRef(pending);
 const [query,setQuery]=useState({value:null,loading:true,error:""}),[revision,setRevision]=useState(0),[now,setNow]=useState(Date.now);
 const [mask,setMask]=useState(7),[draft,setDraft]=useState(null),[error,setError]=useState("");
 const [sending,setSending]=useState([]),[notice,setNotice]=useState(null),[capturePreview,setCapturePreview]=useState({key:"",ready:false});
 const inFlight=useRef(new Set()),alive=useRef(true),previousBatch=useRef(null),changed=useRef(onBatchChange),lastReason=useRef("");
 changed.current=onBatchChange;
 const replacePending=(next)=>{sessionStorage.setItem(storageKey,JSON.stringify(next));pendingRef.current=next;if(alive.current)setPending(next);};
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  let active=true,timer;const controller=new AbortController();
  const poll=async()=>{
   try{
    const value=await waterBench.control(areaId,controller.signal);
    if(value!==null&&(!value?.stationId||!Array.isArray(value.commands)))throw new Error("Invalid control snapshot");
    if(!active)return;
    setNow(Date.now());setQuery({value,loading:false,error:""});
    setNotice(previous=>previous?(value?.commands?.find(c=>c.requestId===previous.requestId)??previous):null);
    const remaining=pendingRef.current.filter(p=>!value?.commands?.some(c=>c.requestId===p.requestId));
    if(remaining.length!==pendingRef.current.length)replacePending(remaining);
    const status=value?.status;
    const signature=JSON.stringify([status?.activeBatch,status?.batch?.state,status?.savedCaptures?.length]);
    if(previousBatch.current!==null&&signature!==previousBatch.current)changed.current?.(value);
    previousBatch.current=signature;
   }catch(e){if(active){setNow(Date.now());setQuery(q=>({...q,loading:false,error:e.message}));}}
   finally{if(active)timer=setTimeout(poll,2000);}
  };
  poll();
  return()=>{active=false;clearTimeout(timer);controller.abort();};
  // Poll ownership is scoped to this area. Stable refs retain in-flight request identities.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[areaId,revision]);
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
 const control=query.error&&query.value?{...query.value,stale:true}:query.value,status=control?.status;
 const baseIssue=controlIssue(control,now),options={now,profilesReady:station?.profilesReady===true,verifiedCaptureKey:capturePreview.ready?capturePreview.key:""};
 const issueFor=selection=>actionIssue(control,selection,options);
 const normalBusy=pending.length>0||sending.length>0;
 const choose=selection=>{
  setError("");setNotice(null);
  setDraft({selection,scope:controlScope(control,selection.action),reason:lastReason.current,confirmed:false,inspectionConfirmed:false});
 };
 const send=async(payload,isReplay=false)=>{
  if(inFlight.current.has(payload.requestId)||payload.action==="stop"&&pendingRef.current.some(p=>p.action==="stop"&&inFlight.current.has(p.requestId))||(!isReplay&&payload.action!=="stop"&&(inFlight.current.size||pendingRef.current.length)))return;
  inFlight.current.add(payload.requestId);setSending([...inFlight.current]);setError("");
  try{
   if(!pendingRef.current.some(p=>p.requestId===payload.requestId))replacePending([...pendingRef.current,payload]);
   const receipt=await waterBench.command(areaId,payload);
   if(receipt?.requestId!==payload.requestId||receipt?.stationId!==payload.stationId||receipt?.action!==payload.action)throw new Error("Command response identity mismatch");
   replacePending(pendingRef.current.filter(p=>p.requestId!==payload.requestId));
   if(alive.current){setNotice(receipt);setDraft(null);setQuery(q=>q.value?{...q,value:{...q.value,commands:[receipt,...q.value.commands.filter(c=>c.requestId!==receipt.requestId)]}}:q);setRevision(n=>n+1);}
  }catch(e){
   // A definitive HTTP rejection did not enqueue a new command. A lost response
   // stays recorded locally; polling or an explicit identical request resolves it.
   if(Number.isInteger(e.status)&&e.status>=400&&e.status<500&&![408,429].includes(e.status))replacePending(pendingRef.current.filter(p=>p.requestId!==payload.requestId));
   if(alive.current){setError(explain(e.message));setRevision(n=>n+1);}
  }finally{inFlight.current.delete(payload.requestId);if(alive.current)setSending([...inFlight.current]);}
 };
 const confirm=()=>{
  try{const payload=controlRequest(control,draft.selection,draft,crypto.randomUUID(),{...options,now:Date.now()});lastReason.current=payload.reason;send(payload);}
  catch(e){setError(explain(e.message));}
 };
 const actionButton=(selection,extra="",text=label(selection.action))=><button key={selection.action+text} type="button" className={(extra||button)} disabled={!!issueFor(selection)||(selection.action==="stop"?sending.some(id=>pendingRef.current.find(p=>p.requestId===id)?.action==="stop"):normalBusy)} title={explain(issueFor(selection))} onClick={()=>choose(selection)}>{text}</button>;
 const selectChannels=(value,setValue,name)=><div className="flex flex-wrap gap-4">{analytes.map((a,i)=><label key={a} className="flex items-center gap-2 text-sm"><input type="checkbox" aria-label={name+" "+a} checked={!!(value&(1<<i))} onChange={e=>setValue(mask=>e.target.checked?mask|(1<<i):mask&~(1<<i))}/>{a}</label>)}</div>;
 const prompt=status?.operatorPrompt,slot=control?.schedule?.lastSlot;
 const promptSelection=prompt?{action:prompt.action,id:prompt.channel,captureId:prompt.captureId??0}:null;
 const draftIssue=draft&&(draft.scope!==controlScope(control,draft.selection.action)?"scope_changed":issueFor(draft.selection));
 const confirmation=draft&&<section data-testid="command-confirmation" className="space-y-3 rounded-lg border-2 border-[#147e75] p-4" aria-label={t("Xác nhận thao tác","Confirm action")}>
   <h4 className="font-semibold">{label(draft.selection.action)}{draft.selection.action==="cleanRoute"?t(" · Cả 3 ly"," · All 3 vials"):draft.selection.id?" · "+analytes[draft.selection.id-1]:""}</h4>
   {draft.selection.mask>0&&<p className="text-sm">{analytes.filter((_,i)=>draft.selection.mask&(1<<i)).join(", ")}</p>}
   {draft.selection.fields&&<dl className="grid gap-1 text-sm sm:grid-cols-2">{profileFields(draft.selection.action,draft.selection.id).map(f=><div key={f.key}>{en?f.en:f.vi}: {draft.selection.fields[f.key]} {f.unit}</div>)}</dl>}
   {["cleanStart","cleanRoute","cleanProfile"].includes(draft.selection.action)&&<p className="text-sm">{t("Hai lượt Y6, mỗi lượt 10 mL/ly. Ngâm 60 giây. Lượt hai mở Y3–Y5 cùng Y6, sau đó chạy Y7 riêng.","Two Y6 passes of 10 mL per vial, 60 s apart. Y3–Y5 open with Y6 on pass two. Y7 runs separately.")}</p>}
   {draft.selection.action==="stop"&&<p className="text-sm text-red-700">{t("Lệnh dừng qua kết nối cần được kiểm tra tại thiết bị; phản hồi lệnh không xác nhận máy đã dừng.","Inspect the device after sending STOP; a command response does not confirm physical stopping.")}</p>}
   {draftIssue&&<p role="alert" className="text-amber-800">{explain(draftIssue)}</p>}
   <label className="block text-sm">{t("Ghi chú thao tác","Action note")}<input aria-label="Action note" className={field} maxLength={200} value={draft.reason} onChange={e=>setDraft(d=>({...d,reason:e.target.value}))}/></label>
   <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={draft.confirmed} onChange={e=>setDraft(d=>({...d,confirmed:e.target.checked}))}/>{t("Tôi đã kiểm tra trạng thái hiện tại và xác nhận thao tác thực tế này.","I inspected the current state and confirm this physical action.")}</label>
   {(draft.selection.action==="recovery"||status?.recoveryRequired&&["batchReset","cleanReset"].includes(draft.selection.action))&&<label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={draft.inspectionConfirmed} onChange={e=>setDraft(d=>({...d,inspectionConfirmed:e.target.checked}))}/>{t("Tôi đã kiểm tra trạm, đường nước và các lọ; xác nhận các ngõ ra đã dừng.","I inspected the station, water routes and vials and confirmed all outputs have stopped.")}</label>}
   <div className="flex flex-wrap gap-2"><button type="button" className={primary} disabled={!!draftIssue||!draft.confirmed||!draft.reason.trim()||(draft.selection.action==="recovery"||status?.recoveryRequired&&["batchReset","cleanReset"].includes(draft.selection.action))&&!draft.inspectionConfirmed||draft.selection.action!=="stop"&&normalBusy} onClick={confirm}>{t("Gửi thao tác đã xác nhận","Send confirmed action")}</button><button type="button" className={button} onClick={()=>{setDraft(null);setError("");}}>{t("Hủy","Cancel")}</button></div>
  </section>;
 return <section data-testid="water-bench-control" className="space-y-4 rounded-xl border border-[#c9dfd9] bg-white p-5">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-semibold">{t("Vận hành WaterBench","Operate WaterBench")}</h3><p className="text-sm text-[#526f79]">{t("Theo dõi thiết bị và xác nhận từng bước tại chỗ.","Monitor the device and confirm each physical step.")}</p></div>{actionButton({action:"stop"},button+" border-red-700 bg-red-700 font-semibold text-white")}</div>
  {query.loading&&<p role="status">{t("Đang tải trạng thái thiết bị…","Loading device state…")}</p>}
  {query.error&&<p role="alert" className="text-red-700">{query.error}</p>}
  {baseIssue&&<p role="status" className="rounded bg-amber-50 p-3 text-sm text-amber-900">{explain(baseIssue)}</p>}
  <div className="flex flex-wrap items-center gap-3 text-xs text-[#526f79]"><span>{t("Quan sát gần nhất","Latest observation")}: <time data-testid="control-observation" dateTime={control?.receivedAt??undefined}>{time(control?.receivedAt,en)}</time></span><span>{t("Tự cập nhật mỗi 2 giây","Updates every 2 seconds")}</span><button type="button" className={button} onClick={()=>setRevision(n=>n+1)}>{t("Cập nhật trạng thái","Refresh device state")}</button><button type="button" className={button} onClick={()=>onBatchChange?.(control)}>{t("Tải phiên và ảnh mới","Refresh batches and images")}</button></div>
  {status&&<>
   <div className="grid gap-3 sm:grid-cols-3">{analytes.map(a=><div key={a} className="rounded-lg bg-[#edf6f5] p-3"><h4 className="font-semibold">{a}</h4><p className="mt-1 text-sm">{steps[status.channelSteps?.[a]]?.[en?1:0]??status.channelSteps?.[a]??t("Chưa có bước quan sát","No step observed")}</p><p className="mt-2 text-xs">{t("Ảnh tại Kiosk","Images on Kiosk")}: {(status.savedCaptures??[]).filter(c=>c.analyte===a).length}</p>{(status.reactions??[]).filter(r=>r.analyte===a&&Number.isFinite(Date.parse(r.dueAt))).map(r=><p key={r.dueAt} className="mt-2 text-sm font-medium">{Date.parse(r.dueAt)>now?t("Khoảng ","About ")+Math.ceil((Date.parse(r.dueAt)-now)/1000)+t(" s đến bước chụp; chuẩn bị camera."," s until capture; prepare the camera."):t("Đến giờ chụp: theo dõi yêu cầu camera.","Capture due: watch for the camera prompt.")}</p>)}</div>)}</div>
   <dl className="grid gap-2 text-sm sm:grid-cols-2"><div>{t("Phiên đang giữ","Held batch")}: <span className="break-all">{status.activeBatch??"—"}</span></div><div>{t("Trạng thái phiên","Batch state")}: {({0:t("Rảnh","Idle"),1:t("Đang chạy","Running"),2:t("Firmware báo hoàn tất","Firmware reports complete"),3:t("Báo lỗi","Fault")})[status.batch?.state]??"—"}</div><div>{t("Sẵn sàng chạy đủ 3 ly","Full batch readiness")}: {status.master?.revision===3&&status.scheduleReadiness==="ready"&&!matchingProfiles(status.pumpProfiles?.assay,7,false)?explain("assay_profiles_required"):readinessLabels[status.scheduleReadiness]?.[en?1:0]??status.scheduleReadiness??"—"}</div><div>{t("Bước rửa","Cleaning step")}: {cleaningLabels[status.clean?.step]?.[en?1:0]??status.clean?.step??"—"}</div></dl>
   <RinseProgress status={status} t={t}/>
   {status.error&&<p role="alert" className="text-sm text-red-700">{status.error}</p>}
   {status.recoveryRequired&&<div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3"><h4 className="font-semibold">{t("Kiểm tra và khôi phục","Inspect and recover")}</h4><p className="text-sm">{readinessLabels[status.recoveryReadiness]?.[en?1:0]??status.recoveryReadiness}</p><dl className="space-y-2 text-sm">{["batchReset","cleanReset"].filter(action=>status.recoveryResetReadiness?.[action]).map(action=><div key={action}><dt className="font-medium">{label(action)}</dt><dd>{readinessLabels[status.recoveryResetReadiness[action]]?.[en?1:0]??status.recoveryResetReadiness[action]}</dd></div>)}</dl><div className="flex flex-wrap gap-2">{actionButton({action:"recovery"})}{["batchReset","cleanReset"].filter(action=>status.recoveryResetReadiness?.[action]==="operator_inspection_required").map(action=>actionButton({action}))}</div></div>}
   {prompt&&<div data-testid="operator-prompt" className="space-y-3 rounded-lg border-2 border-[#147e75] bg-[#edf6f5] p-4"><h4 className="font-semibold">{prompt.action==="cleanRoute"?t("Cả 3 ly","All 3 vials"):prompt.analyte} · {(prompt.action?.startsWith("clean")?cleaningLabels:steps)[prompt.step]?.[en?1:0]??prompt.step}</h4><p>{prompt.message}</p>{prompt.notBefore&&Date.parse(prompt.notBefore)>now&&<p role="status" className="text-sm">{t("Còn ít nhất","At least")} {Math.ceil((Date.parse(prompt.notBefore)-now)/1000)} {t("giây trước khi xác nhận.","seconds before confirmation.")}</p>}{prompt.action==="image"&&<LiveCapturePreview areaId={areaId} control={control} language={language} now={now} onReady={setCapturePreview}/>} {actionButton(promptSelection,primary)}</div>}
   {prompt&&draft?.selection.action===prompt.action&&confirmation}
   <div className="space-y-3 rounded-lg border border-[#dcebe8] p-3"><h4 className="font-semibold">{t("Bắt đầu đo","Start an assay")}</h4>
    <p className="text-sm">{t("Y2 cấp 5 mL vào mỗi ly, kể cả ly không đo. Sau mẻ cần rửa cả 3 ly.","Y2 fills each vial with 5 mL, including unselected vials. Rinse all three after the batch.")}</p>{selectChannels(mask,setMask,"Assay")}<div className="flex flex-wrap gap-2">{actionButton({action:"manual",mask},primary)}{actionButton({action:"manual",mask:7},button,t("Chạy đủ 3 chất thủ công","Start all 3 manually"))}</div>{issueFor({action:"manual",mask})&&<p className="text-xs text-[#526f79]">{explain(issueFor({action:"manual",mask}))}</p>}</div>
   {slot&&<div className="space-y-2 rounded-lg border border-[#dcebe8] p-3"><h4 className="font-semibold">{t("Lượt theo lịch","Scheduled slot")}</h4><p className="text-sm">{time(slot.dueUtc,en)}–{time(slot.expiresUtc,en)} · {slot.state}</p>{slot.reason&&<p className="text-xs">{slot.reason}</p>}{slot.state==="due"&&actionButton({action:"scheduleApprove",slotId:slot.id},primary)}</div>}
   <details className="space-y-3"><summary className="cursor-pointer font-medium">{t("Rửa lọ, thông số và bảo trì","Cleaning, profiles and maintenance")}</summary>
    <PumpTimingCalculator language={language}/>
    <p className="text-sm text-[#526f79]">{t("Nhập thông số đã đo hiệu chuẩn tại trạm. Thông số nằm trong RAM: nạp lại thông số đo sau khi kết thúc giữ phiên, thông số rửa sau khi đặt lại phiên rửa và mọi thông số cần dùng sau khi khởi động lại.","Enter the values calibrated at this station. Profiles are stored in RAM: reload the assay profile after releasing a batch, the cleaning profile after resetting cleaning, and all required profiles after a restart.")}</p>
    <PumpEditors key={[areaId,control.stationId,control.configurationVersion,status.connection,status.gatewayBootId].join("/")} {...{areaId,control,language,choose,issueFor,normalBusy}}/>
    <div className="space-y-2">{actionButton({action:"cleanStart",mask:7},primary,t("Rửa cả 3 ly","Rinse all 3 vials"))}
     {issueFor({action:"cleanStart",mask:7})&&<p className="text-xs text-amber-900">{explain(issueFor({action:"cleanStart",mask:7}))}</p>}</div>
    <div className="flex flex-wrap gap-2">{["batchStatus","cleanStatus","batchReset","cleanReset"].map(action=>actionButton({action}))}</div>
   </details>
  </>}
  {(!prompt||draft?.selection.action!==prompt.action)&&confirmation}
  {pending.length>0&&<div className="space-y-2 rounded-lg bg-amber-50 p-3"><p role="status" className="text-sm">{t("Đang xác minh yêu cầu đã gửi. Giữ nguyên mã yêu cầu khi kiểm tra lại kết nối.","Verifying submitted requests. Keep the same request ID when checking an uncertain response.")}</p>{pending.map(p=><div key={p.requestId} className="flex flex-wrap items-center gap-2 text-xs"><span className="break-all">{label(p.action)} · {p.requestId}</span><button type="button" className={button} disabled={inFlight.current.has(p.requestId)} onClick={()=>send(p,true)}>{t("Kiểm tra lại cùng yêu cầu","Check same request")}</button></div>)}</div>}
  {error&&<p role="alert" className="text-red-700">{error}</p>}
  {notice&&<p role="status" className="text-sm">{label(notice.action)}: {commandLabels[notice.status]?.[en?1:0]??notice.status}</p>}
  <p className="text-xs text-[#526f79]">{t("Lệnh được gửi một lần. Phản hồi chấp nhận lệnh khác với hoàn tất đo; theo dõi tiến trình và bằng chứng phiên bên dưới.","Commands are delivered once. Acceptance is separate from assay completion; follow progress and batch evidence below.")}</p>
  {control?.commands?.length>0&&<details open className="space-y-2"><summary className="cursor-pointer font-medium">{t("Lịch sử thao tác gần đây","Recent command history")}</summary><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-[#dcebe8]"><th className="p-2">{t("Thao tác","Action")}</th><th className="p-2">{t("Trạng thái","Status")}</th><th className="p-2">{t("Ghi nhận","Recorded")}</th></tr></thead><tbody>{control.commands.slice(0,10).map(c=><tr key={c.requestId} data-testid={"command-"+c.requestId} className="border-b border-[#dcebe8]"><td className="p-2 align-top">{label(c.action)}<details className="text-xs"><summary className="cursor-pointer">{t("Chi tiết","Details")}</summary><p className="mt-1 max-w-sm break-all">{c.requestId}</p><p>{c.reason}</p></details></td><td className="p-2 align-top"><span>{commandLabels[c.status]?.[en?1:0]??c.status}</span>{c.resultMessage&&<p className="mt-1 max-w-lg text-xs">{c.resultMessage}</p>}</td><td className="whitespace-nowrap p-2 align-top">{time(c.outcomeAt??c.createdAt,en)}</td></tr>)}</tbody></table></div></details>}
 </section>;
}

RinseProgress.propTypes={status:PropTypes.object.isRequired,t:PropTypes.func.isRequired};
PumpEditors.propTypes={areaId:PropTypes.string,control:PropTypes.object.isRequired,language:PropTypes.string,
 choose:PropTypes.func.isRequired,issueFor:PropTypes.func.isRequired,normalBusy:PropTypes.bool};
ProfileEditor.propTypes={kind:PropTypes.string.isRequired,language:PropTypes.string,disabled:PropTypes.bool,
 onChoose:PropTypes.func.isRequired,staged:PropTypes.object,saved:PropTypes.array.isRequired};
ControlPanel.propTypes={areaId:PropTypes.string,station:PropTypes.object,language:PropTypes.string,onBatchChange:PropTypes.func};
