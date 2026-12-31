import {mockWebSession} from "./webSession.mjs";
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
const browser=await chromium.launch({headless:true});
const guid=n=>"00000000-0000-0000-0000-"+String(n).padStart(12,"0");
const area=guid(1),station=guid(2),connection=guid(3),boot="0123456789abcdef",batch="abcdef0123456789";
const base=process.env.WB_TEST_BASE||"http://127.0.0.1:5173";
const state={stationId:station,configurationVersion:4,receivedAt:new Date().toISOString(),observedAt:new Date().toISOString(),stale:false,hardwareControlDisabled:false,
 status:{master:{revision:3},pumpProfiles:{assay:{1:[0,200,300,400,600,700],2:[0,200,300,400,500,600,700],3:[0,200,300,400,600,700]},clean:{1:[0,900,60000,300,400,2],2:[0,900,60000,400,400,2],3:[0,900,60000,500,400,2]}},enabled:true,controlEnabled:true,remoteControlEnabled:true,identified:true,connection,gatewayBootId:boot,activeBatch:null,pendingCommandId:null,startPending:false,recoveryRequired:false,spoolCapacity:true,scheduleReadiness:"ready",batch:{state:0},clean:{step:"idle",storage_ok:true},channelSteps:{},savedCaptures:[]},
 schedule:{enabled:true,backendOwned:true,backendFresh:true,backendVersion:4,approvalRequired:true,lastSlot:null},commands:[]};
const calls=[],errors=[];
let loseResponse=false,page,receiptReads=0,contentReads=0,receiptMode="missing",corruptCapture=false;
const wait=async(fn,message)=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,100));}throw new Error(message);};
try{
 page=await browser.newPage({viewport:{width:1440,height:1100}});
 const jpeg=Buffer.from(await page.evaluate(()=>{
  const canvas=document.createElement("canvas");canvas.width=240;canvas.height=160;
  const ctx=canvas.getContext("2d");ctx.fillStyle="#ddd";ctx.fillRect(0,0,240,160);ctx.fillStyle="#879f4c";ctx.fillRect(40,20,60,120);
  return canvas.toDataURL("image/jpeg").split(",")[1];
 }),"base64");
 const captureHash=createHash("sha256").update(jpeg).digest("hex");
 page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(({area})=>{
  localStorage.setItem("crabsense:selectedFarmingAreaId:"+area,area);
  localStorage.setItem("crabsense-settings",JSON.stringify({language:"en",refreshInterval:30,alertsEnabled:true}));
 },{area});
 await page.route("**/api/**",async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;let data=[];
  if(path.endsWith("/farming-areas"))data=[{id:area,name:"WF04 demo area"}];
  else if(path.endsWith("/auth/me"))data={id:area,role:"FarmAdministrator",fullName:"Demo operator"};
  else if(path.endsWith("/station"))data={stationId:station,configurationVersion:4,profilesReady:true,enabled:true,times:["08:00"],timezone:"UTC+7"};
  else if(path.endsWith("/pump-profiles"))data={stationId:station,configurationVersion:4,profiles:[{action:"cleanProfile",id:1,values:[0,900,60000,300,400,2],createdAt:new Date().toISOString()}]};
  else if(path.endsWith("/control")){
   const observedAt=new Date().toISOString();data={...state,receivedAt:observedAt,observedAt};
  }else if(path.endsWith("/receipts")){
   receiptReads++;
   assert.equal(path,`/api/areas/${area}/water-bench/batches/${station}/${boot}/${batch}/receipts`);
   const items=receiptMode==="missing"?[]:[{receiptId:guid(20),kind:"media",evidenceKind:"jpeg",connectionId:connection,sessionId:"fixture-session",analyte:"NH3",captureId:receiptMode==="wrong_capture"?9:8,mediaId:guid(21),sha256:captureHash,privateMediaMetadataPresent:true}];
   data={stationId:station,bootId:boot,batchId:batch,inventoryComplete:true,receiptBasis:"persisted_backend_evidence",items,total:items.length};
  }else if(path===`/api/media/${guid(21)}/content`){
   contentReads++;assert.equal(request.headers().authorization,"Bearer synthetic");
   return route.fulfill({contentType:"image/jpeg",body:corruptCapture?Buffer.from("wrong image bytes"):jpeg});
  }else if(path.endsWith("/commands")&&request.method()==="POST"){
   const body=request.postDataJSON();calls.push(body);
   assert.equal(body.stationId,station);assert.equal(body.expectedConfigurationVersion,4);assert.equal(body.expectedConnectionId,state.status.connection);assert.equal(body.expectedBootId,boot);
   if(loseResponse){loseResponse=false;return route.abort("connectionfailed");}
   let receipt=state.commands.find(c=>c.requestId===body.requestId);
   if(!receipt){receipt={...body,status:"pending",createdAt:new Date().toISOString(),physicalCompletionConfirmed:false};state.commands.unshift(receipt);}
   data=receipt;
  }else if(path.endsWith("/admin-media"))data={cameras:[],items:[],total:0};
  else if(path.endsWith("/sensor-diagnostics"))return route.fulfill({status:503,json:{success:false,message:"No sensor diagnostic fixture"}});
  else if(request.method()!=="GET")throw new Error("Unexpected mutation: "+path);
  return route.fulfill({json:{success:true,data}});
 });
 state.receivedAt=new Date().toISOString();state.observedAt=state.receivedAt;
 await mockWebSession(page, {id:area,role:"FarmAdministrator",fullName:"Demo operator"});
  await page.goto(base+"/water-bench");
 let panel=page.getByTestId("water-bench-control");
 const button=name=>panel.getByRole("button",{name,exact:true});
 const refresh=async()=>{
  // Wait for the ControlPanel to render this particular fixture observation.
  // The sensor diagnostics panel also polls /control, so a request count alone is not enough.
  const previous=Date.parse(await panel.getByTestId("control-observation").getAttribute("datetime"));
  const minimum=Math.max(Date.now(),Number.isFinite(previous)?previous+1:0);
  await button("Refresh device state").click();
  await page.waitForFunction(stamp=>{
   const value=document.querySelector('[data-testid="control-observation"]')?.getAttribute("datetime");
   return Number.isFinite(Date.parse(value))&&Date.parse(value)>=stamp;
  },minimum);
 };
 const confirm=async(note="Observed fixture operation",inspection=false)=>{
  const form=panel.getByTestId("command-confirmation");
  await form.getByLabel("Action note",{exact:true}).fill(note);
  await form.getByLabel("I inspected the current state and confirm this physical action.",{exact:true}).check();
  if(inspection)await form.getByLabel("I inspected the station, water routes and vials and confirmed all outputs have stopped.",{exact:true}).check();
  const count=calls.length,expectLostResponse=loseResponse;
  await form.getByRole("button",{name:"Send confirmed action",exact:true}).click();
  await wait(()=>calls.length>count,"command not sent");
  if(expectLostResponse){
   const retry=panel.getByRole("button",{name:"Check same request",exact:true});
   await retry.waitFor();
   await page.waitForFunction(()=>[...document.querySelectorAll('[data-testid="water-bench-control"] button')].some(b=>b.textContent==="Check same request"&&!b.disabled));
  }else{
   // A received request does not mean the HTTP response has been rendered.
   const row=panel.getByTestId("command-"+calls[count].requestId);
   await row.getByText("Queued for Kiosk",{exact:true}).waitFor();
   await form.waitFor({state:"detached"});
  }
 };
 await button("Start selected assays").waitFor();
 // Measured profile inputs are blank. Ordering matches the exact firmware format.
 await panel.getByText("Cleaning, profiles and maintenance",{exact:true}).click();
 // Calculator inputs are estimates only: changing them must never load a profile or send a command.
 const calculator=panel.getByTestId("pump-timing-calculator");
 assert.match(await calculator.innerText(),/Unmeasured assumptions/);
 for(const [label,min,max,step] of [
  ["Calculator dosing flow",1,10000,1],["Calculator drop volume",1,1000,1],["Calculator priming flow",1,10000,1],
  ["Calculator tube inner diameter",0.001,10,0.001],["Calculator tube length",0.1,10000,0.1],
  ["Calculator minimum sample flow",0.001,10,0.001],["Calculator maximum sample flow",0.001,10,0.001]
 ]){
  const input=calculator.getByLabel(label,{exact:true});
  for(const [attribute,value] of Object.entries({min,max,step}))assert.equal(await input.getAttribute(attribute),String(value));
 }
 assert.ok(Number(await calculator.getByLabel("Calculator sample volume",{exact:true}).getAttribute("min"))>0);
 assert.match(await calculator.getByTestId("dose-estimate-5").innerText(),/250 µL.*300 ms/s);
 assert.match(await calculator.getByTestId("dose-estimate-7").innerText(),/350 µL.*420 ms/s);
 assert.match(await calculator.getByTestId("sample-time-estimate").innerText(),/150–200 ms/);
 assert.equal(await calculator.getByLabel("Calculator tube inner diameter",{exact:true}).inputValue(),"");
 assert.equal(await calculator.getByLabel("Calculator tube length",{exact:true}).inputValue(),"");
 assert.equal(await calculator.getByTestId("tube-estimate").count(),0);
 await calculator.getByLabel("Calculator drop volume",{exact:true}).fill("40");
 assert.match(await calculator.getByTestId("dose-estimate-5").innerText(),/200 µL.*240 ms/s);
 assert.ok(await calculator.getByText(/below the 250 ms calibration pulse minimum/).count()>=2);
 await calculator.getByLabel("Calculator drop volume",{exact:true}).fill("47.5");
 assert.equal(await calculator.getByTestId("dose-estimate-5").count(),0);
 assert.equal(await calculator.getByRole("alert").filter({hasText:"whole-number drop volume from 1 to 1,000 µL"}).isVisible(),true);
 await calculator.getByLabel("Calculator drop volume",{exact:true}).fill("");
 assert.equal(await calculator.getByTestId("dose-estimate-5").count(),0);
 await calculator.getByLabel("Calculator drop volume",{exact:true}).fill("50");
 await calculator.getByLabel("Calculator tube inner diameter",{exact:true}).fill("2.5");
 await calculator.getByLabel("Calculator tube length",{exact:true}).fill("5");
 assert.match(await calculator.getByTestId("tube-estimate").innerText(),/0\.245437 mL.*295 ms/s);
 await calculator.getByLabel("Calculator tube length",{exact:true}).fill("50");
 assert.match(await calculator.getByTestId("tube-estimate").innerText(),/2,945 ms/);
 await calculator.getByLabel("Calculator tube inner diameter",{exact:true}).fill("3");
 await calculator.getByLabel("Calculator tube length",{exact:true}).fill("1000");
 assert.match(await calculator.getByTestId("tube-estimate").innerText(),/84,823 ms/);
 assert.equal(await calculator.getByTestId("prime-limit-exceeded").isVisible(),true);
 for(const invalid of ["0","-1","2.5005","1e100"]){
  await calculator.getByLabel("Calculator tube inner diameter",{exact:true}).fill(invalid);
  assert.equal(await calculator.getByTestId("tube-estimate").count(),0);
  assert.ok(await calculator.getByRole("alert").count()>0);
 }
 await calculator.getByLabel("Calculator tube inner diameter",{exact:true}).fill("0.001");
 await calculator.getByLabel("Calculator tube length",{exact:true}).fill("0.1");
 await calculator.getByLabel("Calculator priming flow",{exact:true}).fill("10000");
 assert.match(await calculator.getByTestId("tube-estimate").innerText(),/≈ 0 ms/);
 assert.equal(await calculator.getByText(/Timing is below 1 ms resolution/).isVisible(),true);
 await calculator.getByLabel("Calculator tube inner diameter",{exact:true}).fill("3");
 await calculator.getByLabel("Calculator tube length",{exact:true}).fill("100");
 await calculator.getByLabel("Calculator priming flow",{exact:true}).fill("50");
 assert.match(await calculator.getByTestId("tube-estimate").innerText(),/8,482 ms/);
 assert.equal(calls.length,0,"calculator must not dispatch any hardware command");
 for(const kind of ["assayProfile","cleanProfile"]){
  for(const input of await panel.locator('input[aria-label^="'+kind+' "]').all())assert.equal(await input.inputValue(),"","calculator must not populate measured profile fields");
 }
 await mkdir("tests/browser/artifacts",{recursive:true});
 await calculator.screenshot({path:"tests/browser/artifacts/water-bench-pump-calculator.png"});
 await calculator.getByLabel("Shared feed").selectOption("Y6");
 for(const [field,value] of Object.entries({ms:1000,v1:5,v2:5,v3:5}))await calculator.getByLabel("Y6 "+field,{exact:true}).fill(String(value));
 assert.match(await calculator.getByTestId("shared-pulse").innerText(),/2000 ms.*[\s\S]*8000 ms/);
 await button("Find previously accepted settings").click();
 await panel.getByRole("button",{name:/Use saved draft/}).click();
 assert.equal(await panel.getByLabel("cleanProfile fillMs",{exact:true}).inputValue(),"900");
 assert.equal(calls.length,0);
 await panel.getByLabel("assayProfile channel",{exact:true}).selectOption("2");
 for(const key of ["sampleMs","reagent1Ul","reagent2Ul","reagent3Ul","drainMs","totalDrainMs"])assert.equal(await panel.getByLabel("assayProfile "+key,{exact:true}).inputValue(),"");
 await button("Load assay profile · NO3").click();
 assert.equal(calls.length,0);
 for(const [key,value] of Object.entries({sampleMs:200,reagent1Ul:300,reagent2Ul:400,reagent3Ul:500,drainMs:600,totalDrainMs:700}))await panel.getByLabel("assayProfile "+key,{exact:true}).fill(String(value));
 await button("Load assay profile · NO3").click();await confirm("Measured NO3 profile fixture");
 assert.equal(calls[0].action,"assayProfile");assert.deepEqual(calls[0].values,[0,200,300,400,500,600,700]);
 state.commands[0].status="acknowledged";await refresh();
 await panel.getByText("Cleaning, profiles and maintenance",{exact:true}).click();
 // A selected mask, explicit note and binding are sent once; pending disables start.
 await panel.getByLabel("Assay NO3",{exact:true}).uncheck();
 await button("Start selected assays").click();
 assert.equal(await panel.getByRole("button",{name:"Send confirmed action",exact:true}).isDisabled(),true);
 await confirm();
 assert.equal(calls[1].action,"manual");assert.equal(calls[1].mask,5);assert.equal(calls[1].expectedBatchId,null);
 await panel.getByTestId("command-"+calls[1].requestId).getByText("Queued for Kiosk",{exact:true}).waitFor();
 assert.equal(await button("Start selected assays").isDisabled(),true);
 assert.equal(await button("STOP DEVICE").isDisabled(),false);
 assert.equal(await panel.getByTestId("command-"+calls[1].requestId).getByText("Queued for Kiosk",{exact:true}).isVisible(),true);
 state.commands[0].status="acknowledged";state.status.activeBatch=batch;state.status.batch={state:1};state.status.scheduleReadiness="batch_already_held_or_start_pending";
 state.status.channelSteps={NO2:"mix1",NO3:"confirm_sample",NH3:"optical"};
 state.status.operatorPrompt={promptId:guid(5),action:"confirm",channel:1,analyte:"NO2",batchId:batch,captureId:null,step:"mix1",message:"Mix the NO2 vial, then confirm the completed step.",observedAt:new Date().toISOString(),notBefore:null};
 await refresh();
 assert.equal(await button("Start selected assays").isDisabled(),true);
 assert.ok(await panel.getByText("Firmware accepted command",{exact:true}).count()>0);
 await button("Manual step completed").click();
 state.status.operatorPrompt.promptId=guid(6);await refresh();
 await panel.getByRole("alert").filter({hasText:"Connection, batch or step changed"}).waitFor();
 assert.equal(await panel.getByRole("button",{name:"Send confirmed action",exact:true}).isDisabled(),true);
 await button("Cancel").click();await button("Manual step completed").click();await confirm("NO2 mixed and checked");
 assert.equal(calls[2].expectedPromptId,guid(6));assert.equal(calls[2].expectedBatchId,batch);assert.equal(calls[2].id,1);
 state.commands[0].status="accepted";
 state.status.operatorPrompt={...state.status.operatorPrompt,promptId:guid(7),action:"image",channel:3,analyte:"NH3",step:"image_saved",captureId:8,message:"Review the saved NH3 capture and confirm.",notBefore:null};
 state.status.savedCaptures=[{captureId:8,analyte:"NH3",sessionId:"fixture-session"}];
 await refresh();
 await button("Confirm saved image").waitFor();
 assert.equal(await button("Confirm saved image").isDisabled(),true);
 const preview=panel.getByTestId("live-capture-preview");
 receiptMode="wrong_capture";
 let receiptCount=receiptReads;
 await preview.getByRole("button",{name:"Reload current image",exact:true}).click();
 await wait(()=>receiptReads>receiptCount,"live receipt not checked");
 assert.equal(contentReads,0,"wrong capture must never be downloaded");
 assert.equal(await button("Confirm saved image").isDisabled(),true);
 receiptMode="ready";corruptCapture=true;
 await preview.getByRole("button",{name:"Reload current image",exact:true}).click();
 await preview.getByRole("alert").filter({hasText:"does not match"}).waitFor();
 assert.equal(await button("Confirm saved image").isDisabled(),true);
 corruptCapture=false;
 await preview.getByRole("button",{name:"Reload current image",exact:true}).click();
 await preview.getByText("Batch, channel, capture and SHA-256 match. Inspect the image before confirming.",{exact:true}).waitFor();
 await button("Confirm saved image").click();
 state.status.operatorPrompt.promptId=guid(8);receiptMode="wrong_capture";await refresh();
 await panel.getByRole("alert").filter({hasText:"Connection, batch or step changed"}).waitFor();
 assert.equal(await panel.getByRole("button",{name:"Send confirmed action",exact:true}).isDisabled(),true);
 assert.equal(await preview.getByRole("img").count(),0,"old preview must clear when the prompt changes");
 await button("Cancel").click();receiptMode="ready";
 await preview.getByRole("button",{name:"Reload current image",exact:true}).click();
 await preview.getByText("Batch, channel, capture and SHA-256 match. Inspect the image before confirming.",{exact:true}).waitFor();
 await page.evaluate(()=>window.scrollTo(0,0));
 await mkdir("tests/browser/artifacts",{recursive:true});
 await page.screenshot({path:process.env.WF04_SCREENSHOT_PATH||"tests/browser/artifacts/wf04-control.png",fullPage:true});
 await button("Confirm saved image").click();await confirm("NH3 capture checked");
 assert.equal(calls[3].captureId,8);assert.equal(calls[3].expectedPromptId,guid(8));assert.equal(calls[3].id,3);
 console.log("PASS profile inputs, selected assay mask, prompt binding and verified live capture before confirmation");
 // STOP has priority over an unsettled ordinary command; recovery remains separate.
 await button("STOP DEVICE").click();await confirm("Operator stop fixture");
 assert.equal(calls[4].action,"stop");
 state.commands.forEach(c=>c.status="acknowledged");state.status.recoveryRequired=true;state.status.recoveryReadiness="held_batch_requires_local_reset";state.status.recoveryResetReadiness={batchReset:"known_gateway_sequence_required",cleanReset:"reset_not_required"};state.status.batch={state:3};state.status.operatorPrompt=null;
 await refresh();
 await panel.getByText("Firmware boot or command sequence is uncertain. Inspect and resolve this at the station before continuing on the web.",{exact:true}).waitFor();
 assert.equal(await button("Release held batch").count(),0,"an uncertain sequence must not expose an executable reset");
 state.status.recoveryResetReadiness.batchReset="operator_inspection_required";
 await refresh();
 await button("Release held batch").first().click();
 const recoveryForm=panel.getByTestId("command-confirmation");
 await recoveryForm.getByLabel("Action note").fill("Inspected stopped outputs");
 await recoveryForm.getByLabel("I inspected the current state and confirm this physical action.").check();
 assert.equal(await recoveryForm.getByRole("button",{name:"Send confirmed action",exact:true}).isDisabled(),true);
 await confirm("Inspected stopped outputs",true);assert.equal(calls[5].inspectionConfirmed,true);assert.equal(calls[5].action,"batchReset");
 state.commands[0].status="accepted";state.status.activeBatch=null;state.status.batch={state:0};state.status.recoveryReadiness="operator_inspection_required";
 await refresh();await button("Recover after inspection").click();await confirm("Device ready after inspection",true);
 assert.equal(calls[6].action,"recovery");assert.equal(calls[6].inspectionConfirmed,true);
 state.commands[0].status="acknowledged";state.status.recoveryRequired=false;state.status.scheduleReadiness="ready";
 await refresh();
 // A lost response persists over reload. No automatic replay occurs; only an
 // explicit retry sends the exact same request ID/body, never a new physical action.
 loseResponse=true;
 await button("Start all 3 manually").click();await confirm("Full batch fixture");
 await panel.getByRole("button",{name:"Check same request",exact:true}).waitFor();
 const uncertain=calls.at(-1),count=calls.length;
 await page.reload();panel=page.getByTestId("water-bench-control");
 await panel.getByRole("button",{name:"Check same request",exact:true}).waitFor();
 assert.equal(calls.length,count);assert.equal(await button("Start selected assays").isDisabled(),true);
 await panel.getByRole("button",{name:"Check same request",exact:true}).click();
 await wait(()=>calls.length===count+1,"explicit request lookup not sent");assert.deepEqual(calls.at(-1),uncertain);
 await panel.getByTestId("command-"+uncertain.requestId).getByText("Queued for Kiosk",{exact:true}).waitFor();
 state.commands[0].status="accepted";await refresh();
 await panel.getByText("Cleaning, profiles and maintenance",{exact:true}).click();
 state.status.pumpProfiles.clean[2][1]++;
 await refresh();
 assert.equal(await button("Rinse all 3 vials").isDisabled(),true);
 state.status.pumpProfiles.clean[2][1]--;
 await refresh();
 await button("Rinse all 3 vials").click();
 await confirm("Simulated rinse after inspection");
 assert.equal(calls.at(-1).action,"cleanStart");
 assert.equal(calls.at(-1).mask,7);
 state.commands[0].status="acknowledged";
 state.status.clean={step:"fill",cycle:2,vial:1,verified_mask:0,dirty_mask:7,storage_ok:true};
 await refresh();
 assert.match(await panel.getByTestId("rinse-progress").innerText(),/Y3–Y5 open with Y6/);
 assert.equal(await button("Start selected assays").isDisabled(),true);
 state.status.clean.step="drain";
 await refresh();
 assert.match(await panel.getByTestId("rinse-progress").innerText(),/Y6 off, timed valve drains/);
 console.log("PASS matching profiles, full rinse mask and drain progress");
 state.stale=true;await refresh();
 await panel.getByRole("status").filter({hasText:"Observation is stale. Wait for Kiosk synchronization."}).waitFor();
 assert.equal(await button("Start selected assays").isDisabled(),true);assert.equal(await button("STOP DEVICE").isDisabled(),true);
 assert.deepEqual(errors,[]);
 console.log("PASS priority STOP, inspected reset/recovery, no automatic replay, reload recovery and stale controls");
}catch(error){
 await mkdir("tests/browser/artifacts",{recursive:true});
 if(page){await page.screenshot({path:"tests/browser/artifacts/control-failure.png",fullPage:true}).catch(()=>{});await writeFile("tests/browser/artifacts/control-diagnostics.json",JSON.stringify({errors,calls,body:await page.locator("body").innerText().catch(()=>"")},null,2));}
 throw error;
}finally{await browser.close();}
