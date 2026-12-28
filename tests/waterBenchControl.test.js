import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {analysisAvailability} from "../src/pages/waterBench/operationModel.js";
import {controlIssue,actionIssue,controlScope,controlRequest,profileValues,profileFields} from "../src/pages/waterBench/controlModel.js";
import {privateImagePayload,verifyUploadedImage,maxImageBytes} from "../src/pages/waterBench/mediaUploadModel.js";
import {verifiedImageBlob} from "../src/pages/waterBench/evidenceImageModel.js";
import {liveCaptureScope,liveCaptureReceipt} from "../src/pages/waterBench/liveCaptureModel.js";
const guid=n=>"00000000-0000-0000-0000-"+String(n).padStart(12,"0");
const now=Date.parse("2026-12-07T01:00:00Z");
function snapshot(){return {stationId:guid(1),configurationVersion:4,receivedAt:new Date(now).toISOString(),observedAt:new Date(now).toISOString(),stale:false,hardwareControlDisabled:false,
 status:{master:{revision:3},pumpProfiles:{assay:{1:[0,200,300,400,600,700],2:[0,200,300,400,500,600,700],3:[0,200,300,400,600,700]},clean:{1:[0,900,60000,300,400,2],2:[0,900,60000,400,400,2],3:[0,900,60000,500,400,2]}},enabled:true,controlEnabled:true,remoteControlEnabled:true,identified:true,connection:guid(2),gatewayBootId:"0123456789abcdef",activeBatch:null,pendingCommandId:null,startPending:false,recoveryRequired:false,spoolCapacity:true,scheduleReadiness:"ready",batch:{state:0},clean:{step:"idle",storage_ok:true}},commands:[]};}
const form=(s,action,patch={})=>({scope:controlScope(s,action),reason:"Observed and inspected",confirmed:true,...patch});
test("physical actions require fresh connection, exact scope and explicit confirmation",()=>{
 const s=snapshot(),selection={action:"manual",mask:5};
 const p=controlRequest(s,selection,form(s,"manual"),guid(3),{now});
 assert.equal(p.mask,5);assert.equal(p.expectedConnectionId,guid(2));assert.equal(p.expectedBootId,s.status.gatewayBootId);assert.equal(p.expectedBatchId,null);assert.equal(p.expectedConfigurationVersion,4);
 assert.throws(()=>controlRequest(s,selection,form(s,"manual",{confirmed:false}),guid(3),{now}),/confirmation/);
 assert.throws(()=>controlRequest(s,selection,form(s,"manual",{reason:"a\nb"}),guid(3),{now}),/reason/);
 const changed=structuredClone(s);changed.status.connection=guid(9);
 assert.throws(()=>controlRequest(changed,selection,form(s,"manual"),guid(3),{now}),/scope_changed/);
 assert.equal(controlIssue(s,now+15001),"stale");
 assert.equal(controlIssue({...s,stale:true},now),"stale");
 assert.equal(controlIssue({...s,observedAt:new Date(now-15001).toISOString()},now),"stale");
 assert.equal(controlIssue({...s,hardwareControlDisabled:true},now),"hardware_disabled");
 assert.equal(actionIssue(s,selection,{now,profilesReady:false}),"calibration_required");
});
test("STOP remains available during pending requests, while unsafe starts remain blocked",()=>{
 const s=snapshot();s.commands=[{status:"awaiting_ack"}];s.status.pendingCommandId=guid(7);s.status.startPending=true;
 assert.equal(actionIssue(s,{action:"manual",mask:7},{now}),"command_pending");
 assert.equal(actionIssue(s,{action:"stop"},{now}),"");
 s.commands=[{status:"unknown_no_replay"}];s.status.pendingCommandId=null;s.status.startPending=false;s.status.recoveryRequired=true;
 assert.equal(actionIssue(s,{action:"manual",mask:7},{now}),"recovery_required");
});
test("prompts bind channel, batch, prompt ID, saved capture and minimum mixing duration",()=>{
 const s=snapshot();s.status.activeBatch="abcdef0123456789";s.status.operatorPrompt={promptId:guid(10),action:"confirm",channel:2,batchId:s.status.activeBatch,notBefore:new Date(now+10000).toISOString()};
 const pick={action:"confirm",id:2};
 assert.equal(actionIssue(s,pick,{now}),"step_wait");
 s.status.operatorPrompt.notBefore=null;
 const original=form(s,"confirm");
 assert.equal(controlRequest(s,pick,original,guid(3),{now}).expectedPromptId,guid(10));
 s.status.operatorPrompt.promptId=guid(11);
 assert.throws(()=>controlRequest(s,pick,original,guid(3),{now}),/scope_changed/);
 s.status.operatorPrompt={...s.status.operatorPrompt,action:"image",captureId:8,analyte:"NO3"};
 assert.equal(actionIssue(s,{action:"image",id:2,captureId:8},{now}),"capture_unavailable");
 s.status.savedCaptures=[{captureId:8,analyte:"NO3",sessionId:"saved-session"}];
 assert.equal(actionIssue(s,{action:"image",id:2,captureId:8},{now}),"capture_preview_required");
 const image=controlRequest(s,{action:"image",id:2,captureId:8},form(s,"image"),guid(3),{now,verifiedCaptureKey:liveCaptureScope(s).key});
 assert.equal(image.captureId,8);assert.equal(image.id,2);
});
test("recovery and inspected reset retain required physical attestation",()=>{
 const s=snapshot();s.status.recoveryRequired=true;s.status.recoveryReadiness="operator_inspection_required";
 assert.throws(()=>controlRequest(s,{action:"recovery"},form(s,"recovery"),guid(3),{now}),/inspection_required/);
 assert.equal(controlRequest(s,{action:"recovery"},form(s,"recovery",{inspectionConfirmed:true}),guid(3),{now}).inspectionConfirmed,true);
 s.status.activeBatch="abcdef0123456789";s.status.batch.state=3;s.status.recoveryResetReadiness={batchReset:"operator_inspection_required"};
 assert.equal(actionIssue(s,{action:"batchReset"},{now}),"");
 assert.throws(()=>controlRequest(s,{action:"batchReset"},form(s,"batchReset"),guid(3),{now}),/inspection_required/);
 assert.equal(controlRequest(s,{action:"batchReset"},form(s,"batchReset",{inspectionConfirmed:true}),guid(3),{now}).inspectionConfirmed,true);
 assert.equal(actionIssue(s,{action:"cleanReset"},{now}),"inspection_unavailable");
});
test("schedule approval requires a current backend slot inside its approval window",()=>{
 const s=snapshot();s.schedule={enabled:true,backendFresh:true,backendOwned:true,backendVersion:4,approvalRequired:true,lastSlot:{id:guid(8),state:"due",expiresUtc:new Date(now+60000).toISOString()}};
 const pick={action:"scheduleApprove",slotId:guid(8)};
 assert.equal(controlRequest(s,pick,form(s,pick.action),guid(3),{now}).slotId,guid(8));
 assert.equal(actionIssue(s,{...pick,slotId:guid(9)},{now}),"slot_unavailable");
 s.schedule.backendVersion=3;assert.equal(actionIssue(s,pick,{now}),"slot_unavailable");
});
test("profile values are measured inputs with firmware ordering and bounds",()=>{
 const f={sampleMs:"200",reagent1Ul:"300",reagent2Ul:"400",reagent3Ul:"500",drainMs:"600",totalDrainMs:"700"};
 assert.deepEqual(profileValues("assayProfile",2,f),[0,200,300,400,500,600,700]);
 assert.deepEqual(profileValues("assayProfile",1,f),[0,200,300,400,600,700]);
 assert.throws(()=>profileValues("assayProfile",1,{}));
 assert.throws(()=>profileValues("assayProfile",1,{...f,sourceMs:"1"}));
 assert.throws(()=>profileValues("assayProfile",2,{...f,reagent3Ul:"65536"}));
 assert.throws(()=>profileValues("assayProfile",1,{...f,sampleMs:"1.2"}));
 assert.deepEqual(profileFields("cleanProfile",3).map(f=>f.key),["fillMs","drainMs","totalMs"]);
 assert.deepEqual(profileValues("cleanProfile",3,{fillMs:9000,drainMs:1000,totalMs:1}),[0,9000,60000,1000,1,2]);
 for(const extra of [{drainMs:1001},{cycles:1},{settleMs:5000},{sourceMs:1}])
   assert.throws(()=>profileValues("cleanProfile",3,{fillMs:9000,drainMs:1000,totalMs:1,...extra}));
});
test("scheduled partial preparation exposes only remaining unattempted channels",()=>{
 const channels=["NO2","NO3","NH3"].map(analyte=>({analyte}));
 const result={channels},ready={channels:channels.map(r=>({...r,status:"operator_confirmation_required"}))},retry={channels:channels.map(r=>({...r,status:"not_attempted",attempts:0}))};
 assert.deepEqual(analysisAvailability("scheduled",result,ready,retry),{initial:["NO2","NO3","NH3"],batch:true,single:[],partial:false});
 result.channels=[{...channels[0],assessment:{id:guid(3)}},channels[1],channels[2]];
 retry.channels[0]={analyte:"NO2",status:"estimate_review_required",attempts:1};
 assert.deepEqual(analysisAvailability("scheduled",result,ready,retry).single,["NO3","NH3"]);
 retry.channels[1]={analyte:"NO3",status:"retry_available",attempts:1};
 assert.deepEqual(analysisAvailability("scheduled",result,ready,retry).single,["NH3"]);
 assert.equal(analysisAvailability("scheduled",result,ready,retry).batch,false);
});
test("image upload is private, device related and limited to area cameras and supported bytes",()=>{
 const file=new File(["image"],"standard.png",{type:"image/png"}),camera=guid(2),cameras=[{id:camera}];
 const p=privateImagePayload(file,camera,cameras);
 assert.deepEqual([...p.keys()],["file","category","deviceId","relatedEntityType","relatedEntityId","sharePublic"]);
 assert.equal(p.get("sharePublic"),"false");assert.equal(p.get("relatedEntityId"),camera);assert.equal(p.get("relatedEntityType"),"device");
 for(const bad of [new File([],"x.png",{type:"image/png"}),new File(["x"],"x.svg",{type:"image/svg+xml"}),{type:"image/png",size:maxImageBytes+1}])assert.throws(()=>privateImagePayload(bad,camera,cameras));
 assert.throws(()=>privateImagePayload(file,guid(9),cameras));
 const media={id:guid(7),category:"image",isShared:false,deviceId:camera,relatedEntityType:"device",relatedEntityId:camera,contentType:"image/png",sizeBytes:5};
 assert.equal(verifyUploadedImage(media,camera),media);
 for(const patch of [{isShared:true},{relatedEntityId:guid(8)},{deviceId:guid(8)},{boxId:guid(4)}])assert.throws(()=>verifyUploadedImage({...media,...patch},camera));
});
test("evidence preview displays only image bytes matching the saved SHA-256",async()=>{
 const bytes=Buffer.from("sample fixture"),blob=new Blob([bytes],{type:"image/png"}),sha=createHash("sha256").update(bytes).digest("hex");
 assert.equal(await verifiedImageBlob(blob,sha),blob);
 await assert.rejects(()=>verifiedImageBlob(new Blob(["corrupt"],{type:"image/png"}),sha),/does not match/);
 await assert.rejects(()=>verifiedImageBlob(blob,"not a digest"),/unavailable/);
 await assert.rejects(()=>verifiedImageBlob(new Blob([bytes],{type:"text/html"}),sha),/unavailable/);
});
test("live capture selects a unique private receipt bound to every prompt identity",()=>{
 const s=snapshot();s.status.activeBatch="abcdef0123456789";
 s.status.operatorPrompt={promptId:guid(10),action:"image",channel:2,analyte:"NO3",batchId:s.status.activeBatch,captureId:8};
 s.status.savedCaptures=[{captureId:8,analyte:"NO3",sessionId:"saved-session"}];
 const scope=liveCaptureScope(s),receipt={receiptId:guid(20),kind:"media",evidenceKind:"jpeg",connectionId:guid(2),sessionId:"saved-session",analyte:"NO3",captureId:8,mediaId:guid(21),sha256:"a".repeat(64),privateMediaMetadataPresent:true};
 const inventory={stationId:guid(1),bootId:s.status.gatewayBootId,batchId:s.status.activeBatch,inventoryComplete:true,receiptBasis:"persisted_backend_evidence",items:[receipt],total:1};
 assert.equal(liveCaptureReceipt(scope,inventory),receipt);
 for(const patch of [{captureId:9},{connectionId:guid(9)},{sessionId:"another-session"},{analyte:"NO2"}])assert.equal(liveCaptureReceipt(scope,{...inventory,items:[{...receipt,...patch}]}),null);
 assert.throws(()=>liveCaptureReceipt(scope,{...inventory,stationId:guid(9)}),/scope/);
 assert.throws(()=>liveCaptureReceipt(scope,{...inventory,items:[{...receipt,privateMediaMetadataPresent:false}]}),/private/);
 assert.throws(()=>liveCaptureReceipt(scope,{...inventory,items:[receipt,receipt],total:2}),/ambiguous/);
 const priorKey=scope.key;s.status.operatorPrompt.promptId=guid(11);
 assert.notEqual(liveCaptureScope(s).key,priorKey);
 assert.equal(actionIssue(s,{action:"image",id:2,captureId:8},{now,verifiedCaptureKey:priorKey}),"capture_preview_required");
 s.status.savedCaptures[0].sessionId=null;assert.equal(liveCaptureScope(s),null);
});

test("Shared wiring checks every required staged profile against the selected mask",()=>{
 const s=snapshot(),check=(action,mask)=>actionIssue(s,{action,mask},{now});
 s.status.master={revision:2};
 assert.equal(check("manual",1),"old_wiring");
 assert.equal(check("stop"),"");
 s.status.master.revision=3;
 delete s.status.pumpProfiles;
 assert.equal(check("manual",1),"assay_profiles_required");
 const assay={1:[0,300,20,30,100,500],2:[0,300,25,40,30,200,500],3:[0,301,20,30,100,500]};
 const clean=Object.fromEntries([1,2,3].map(i=>[i,[0,550,60000,200*i,700,2]]));
 s.status.pumpProfiles={assay,clean};
 assert.equal(check("manual",3),"");
 assert.equal(check("manual",7),"assay_profiles_required");
 assert.equal(check("cleanStart",1),"selection_required");
 assert.equal(check("cleanStart",7),"");
 clean[2][4]++;
 assert.equal(check("cleanStart",7),"rinse_profiles_required");
});
