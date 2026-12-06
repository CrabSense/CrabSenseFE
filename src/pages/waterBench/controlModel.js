import {analytes,requireId} from "./operationModel.js";
import {liveCaptureScope} from "./liveCaptureModel.js";

export const unsettledStatuses=["pending","dispatched","awaiting_ack"];
const promptActions=["route","confirm","optical","image","cleanRoute","cleanVerify"];
const actions=["manual","scheduled",...promptActions,"stop","batchReset","batchStatus","cleanStatus","cleanStart","cleanReset","recovery","scheduleApprove","assayProfile","cleanProfile"];
const hex16=value=>typeof value==="string"&&/^[0-9a-f]{16}$/.test(value);
const validId=value=>{try{requireId(value);return true;}catch{return false;}};

export function controlScope(control,action){
 const status=control?.status;
 return JSON.stringify([control?.stationId,control?.configurationVersion,status?.connection,status?.gatewayBootId??null,status?.activeBatch??null,
   promptActions.includes(action)?status?.operatorPrompt?.promptId:null,action==="scheduleApprove"?control?.schedule?.lastSlot?.id:null]);
}

export function controlIssue(control,now=Date.now()){
 const status=control?.status,received=Date.parse(control?.receivedAt),observed=Date.parse(control?.observedAt);
 if(!control||!status)return "no_snapshot";
 if(!validId(control.stationId)||!Number.isInteger(control.configurationVersion)||control.configurationVersion<0||!validId(status.connection)||
   !(status.gatewayBootId==null||hex16(status.gatewayBootId))||!(status.activeBatch==null||hex16(status.activeBatch)))return "invalid_snapshot";
 if(control.stale!==false||!Number.isFinite(received)||!Number.isFinite(observed)||now-received>15000||received-now>5000||now-observed>15000||observed-now>5000)return "stale";
 if(control.hardwareControlDisabled===true)return "hardware_disabled";
 if(status.enabled!==true||status.controlEnabled!==true||status.remoteControlEnabled!==true)return "control_disabled";
 return "";
}

export function actionIssue(control,selection,{now=Date.now(),profilesReady=true,verifiedCaptureKey=""}={}){
 const common=controlIssue(control,now);
 if(common)return common;
 const status=control.status,action=selection?.action;
 if(!actions.includes(action))return "unsupported";
 if(["manual","scheduled","cleanStart"].includes(action)&&(!Number.isInteger(selection.mask)||selection.mask<1||selection.mask>7||action==="scheduled"&&selection.mask!==7))return "selection_required";
 if(action==="stop")return "";
 if(status.identified!==true)return "unidentified";
 if((control.commands??[]).some(c=>unsettledStatuses.includes(c.status))||status.pendingCommandId||status.startPending)return "command_pending";
 if(action==="batchStatus"||action==="cleanStatus")return "";
 if(action==="recovery")return status.recoveryRequired===true&&status.recoveryReadiness==="operator_inspection_required"?"":"inspection_unavailable";
 if(status.recoveryRequired===true&&["batchReset","cleanReset"].includes(action))return status.recoveryResetReadiness?.[action]==="operator_inspection_required"?"":"inspection_unavailable";
 if(status.recoveryRequired!==false)return "recovery_required";
 if(!hex16(status.gatewayBootId))return "gateway_unavailable";
 if(status.spoolCapacity!==true)return "spool_full";
 if(["manual","scheduled","scheduleApprove"].includes(action)){
   if(!profilesReady)return "calibration_required";
   if(status.scheduleReadiness!=="ready"||status.activeBatch)return "start_unavailable";
   if(action==="scheduleApprove"){
     const schedule=control.schedule,slot=schedule?.lastSlot;
     if(schedule?.enabled!==true||schedule.backendFresh!==true||schedule.backendOwned!==true||schedule.backendVersion!==control.configurationVersion||
       schedule.approvalRequired!==true||slot?.state!=="due"||!validId(slot.id)||slot.id!==selection.slotId||
       !Number.isFinite(Date.parse(slot.expiresUtc))||Date.parse(slot.expiresUtc)<=now)return "slot_unavailable";
   }
 }
 if(promptActions.includes(action)){
   const prompt=status.operatorPrompt;
   if(!prompt||!validId(prompt.promptId)||prompt.action!==action||prompt.channel!==selection.id||prompt.batchId!==(status.activeBatch??null))return "prompt_changed";
   if(prompt.notBefore!=null&&(!Number.isFinite(Date.parse(prompt.notBefore))||Date.parse(prompt.notBefore)>now))return "step_wait";
   if(["route","confirm","optical","image"].includes(action)&&!status.activeBatch)return "prompt_changed";
   if(action==="image"&&(selection.captureId!==prompt.captureId||!(status.savedCaptures??[]).some(c=>c.captureId===selection.captureId&&c.analyte===analytes[selection.id-1])))return "capture_unavailable";
   if(action==="image"&&(!verifiedCaptureKey||liveCaptureScope(control)?.key!==verifiedCaptureKey))return "capture_preview_required";
 }
 if(["assayProfile","cleanProfile","cleanStart"].includes(action)&&status.activeBatch)return "batch_held";
 if(["assayProfile","cleanProfile","cleanStart","batchReset"].includes(action)&&status.batch?.state===1)return "batch_running";
 if(action==="cleanStart"&&(status.clean?.step!=="idle"||status.clean?.storage_ok!==true))return "clean_not_idle";
 if(action==="cleanReset"&&!['idle','fault','complete'].includes(status.clean?.step))return "clean_not_idle";
 return "";
}

const pulse=(key,vi,en)=>({key,vi,en,unit:"ms",min:1,max:10000});
const reagent=(n)=>({key:"reagent"+n+"Ul",vi:"Thuốc thử "+n,en:"Reagent "+n,unit:"µL",min:1,max:65535});
export function profileFields(action,id){
 if(![1,2,3].includes(Number(id)))throw new Error("Select an assay channel");
 if(action==="assayProfile")return [pulse("sourceMs","Bơm nguồn","Source pump"),pulse("sampleMs","Bơm mẫu","Sample pump"),reagent(1),reagent(2),...(Number(id)===2?[reagent(3)]:[]),pulse("drainMs","Xả lọ","Vial drain"),pulse("totalDrainMs","Xả tổng","Total drain")];
 if(action==="cleanProfile")return [pulse("sourceMs","Bơm nguồn","Source pump"),pulse("fillMs","Nạp nước rửa","Rinse fill"),{key:"settleMs",vi:"Chờ lắng",en:"Settle",unit:"ms",min:0,max:60000},pulse("drainMs","Xả lọ","Vial drain"),pulse("totalMs","Xả tổng","Total drain"),{key:"cycles",vi:"Số chu kỳ",en:"Cycles",unit:"",min:1,max:5}];
 throw new Error("Unsupported profile");
}
export function profileValues(action,id,fields){
 return profileFields(action,id).map(f=>{
   const raw=fields?.[f.key],number=Number(raw);
   if(raw==null||String(raw).trim()===""||!Number.isInteger(number)||number<f.min||number>f.max)throw new Error(f.en+" must be an integer from "+f.min+" to "+f.max+" "+f.unit);
   return number;
 });
}

// The scope is captured when the operator selects an action, then compared again
// at confirmation. Polls can never silently move a confirmation to a new batch.
export function controlRequest(control,selection,form,requestId,options={}){
 const issue=actionIssue(control,selection,options);
 if(issue)throw new Error(issue);
 if(form.scope!==controlScope(control,selection.action))throw new Error("scope_changed");
 if(form.confirmed!==true)throw new Error("confirmation_required");
 const reason=String(form.reason??"").trim();
 if(!reason||reason.length>200||Array.from(reason).some(c=>c.charCodeAt(0)<32||(c.charCodeAt(0)>=127&&c.charCodeAt(0)<=159)))throw new Error("reason_required");
 const action=selection.action;
 const request={requestId:requireId(requestId),stationId:control.stationId,expectedConfigurationVersion:control.configurationVersion,
   expectedConnectionId:control.status.connection,expectedBootId:control.status.gatewayBootId??null,expectedBatchId:control.status.activeBatch??null,
   action,id:0,mask:0,captureId:0,inspectionConfirmed:false,reason};
 if(["manual","scheduled","cleanStart"].includes(action)){
   if(!Number.isInteger(selection.mask)||selection.mask<1||selection.mask>7||action==="scheduled"&&selection.mask!==7)throw new Error("selection_required");
   request.mask=selection.mask;
 }
 if(promptActions.includes(action)){
   request.id=control.status.operatorPrompt.channel;
   request.expectedPromptId=control.status.operatorPrompt.promptId;
   if(action==="image"){
     if(!Number.isInteger(selection.captureId)||selection.captureId<1||selection.captureId>65536)throw new Error("capture_unavailable");
     request.captureId=selection.captureId;
   }
 }
 if(action==="scheduleApprove")request.slotId=requireId(selection.slotId);
 if(action==="recovery"||control.status.recoveryRequired===true&&["batchReset","cleanReset"].includes(action)){
   if(form.inspectionConfirmed!==true)throw new Error("inspection_required");
   request.inspectionConfirmed=true;
 }
 if(["assayProfile","cleanProfile"].includes(action)){
   request.id=Number(selection.id);
   request.values=profileValues(action,request.id,selection.fields);
 }
 return request;
}
