import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createConnection, isIPv4 } from "node:net";
import { networkInterfaces } from "node:os";
import { performance } from "node:perf_hooks";
import { argv } from "node:process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildViewer } from "./waterbench-html.mjs";

// The startup profile contains board identities and paths only. Never open the
// credentials, certificate or firmware headers. No operator key is needed.
const config = new URL("../../CrabSenseKiosk/waterbench-start.local.json",import.meta.url);
const pipeName = "\\\\.\\pipe\\CrabSense.WaterBench.View.v1";
const states = new Set(["boards","inspection","disabled","handshake","signals","live","disconnected"]);
function profile() {
  try {
    const {kioskAddress,masterHardwareId,slaveHardwareId}=JSON.parse(
      readFileSync(config,"utf8").replace(/^\uFEFF/,""));
    if(isIPv4(kioskAddress) && masterHardwareId!==slaveHardwareId &&
      [masterHardwareId,slaveHardwareId].every(id=>/^[0-9a-f]{12}$/.test(id)))
      return {kioskAddress,masterHardwareId,slaveHardwareId};
  } catch { /* A missing or incomplete profile is shown in the UI. */ }
  return null;
}

export function publicFrame(expected, network, raw, now=Date.now()){
  if(!expected) return {state:"profile"};
  if(!network) return {state:"network"};
  if(!raw) return {state:"kiosk",network};
  const age=now-Date.parse(raw.sentAt);
  if(!Number.isFinite(age)||age>1200||age< -500) return {state:"stale",network};
  if(raw.masterHardwareId!==expected.masterHardwareId || raw.slaveHardwareId!==expected.slaveHardwareId ||
    raw.physicalFlowMeasured!==false || !states.has(raw.state)) return {state:"invalid",network};
  const {state,master,slave,connectionId,bootId,reading}=raw;
  const base={state,network,kiosk:true,master:master===true,slave:slave===true};
  if(state!=="live") return base;
  if(!base.master||!base.slave||reading?.linked!==true||!Array.isArray(reading.recent)||reading.recent.length>12)
    return {state:"invalid",network};
  const channels=({sequence,local,dosing,vial,at})=>({sequence,local,dosing,vial,at});
  return {...base,connectionId,bootId,serverTime:new Date(now).toISOString(),physicalFlowMeasured:false,
    reading:{...channels(reading),observedAt:reading.observedAt,linked:true,recent:reading.recent.map(channels)}};
}

export function localFeed(path=pipeName, readProfile=profile) {
  let peer, sample, nextAttempt=0;
  function clear(){
    peer?.destroy();
    peer=sample=null;
  }
  function connect(){
    const stream=createConnection(path);
    peer=stream;
    let buffer="";
    stream.setEncoding("utf8").setTimeout(1600,()=>stream.destroy());
    stream.on("error",()=>stream.destroy());
    stream.on("close",()=>{if(peer===stream) clear()});
    // This client has no write path. The only endpoint is a local Windows pipe.
    stream.on("data",text=>{
      if(peer!==stream) return;
      buffer+=text;
      if(buffer.length>16384) return clear();
      const lines=buffer.split("\n");
      buffer=lines.pop();
      try {
        for(const line of lines) sample=JSON.parse(line);
      } catch { clear() }
    });
  }
  return {
    clear,
    current(){
      const expected=readProfile();
      const network=!!expected && Object.values(networkInterfaces()).flat().some(iface=>iface?.address===expected.kioskAddress);
      if(!network) clear();
      else if(!peer && performance.now()>=nextAttempt) {
        nextAttempt=performance.now()+900;
        connect();
      }
      return publicFrame(expected,network,sample);
    },
  };
}

export function viewerServer(html,feed=localFeed()) {
  const body=Buffer.from(html);
  const host="127.0.0.1";
  const server=createServer((req,res)=>{
    const target=host+":"+req.socket.localPort;
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("X-Frame-Options","DENY");
    res.setHeader("Cross-Origin-Resource-Policy","same-origin");
    res.setHeader("Referrer-Policy","no-referrer");
    if(req.method!=="GET" || req.headers.host!==target ||
       (req.headers.origin && req.headers.origin!=="http://"+target)) return res.writeHead(403).end();
    if(req.url==="/") return res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end(body);
    if(req.url==="/twin" && req.headers["x-waterbench-viewer"]==="1"){
      try {return res.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify(feed.current()))}
      catch {feed.clear();return res.end('{"state":"invalid"}')}
    }
    res.writeHead(req.url==="/favicon.ico"?204:404).end();
  });
  server.on("close",feed.clear);
  return server;
}

if (argv[1] && resolve(argv[1])===fileURLToPath(import.meta.url)) {
  const port=5188, url="http://127.0.0.1:"+port+"/";
  const show=()=>{
    console.log("WaterBench 3D · "+url);
    if(argv.includes("--open")) execFile("explorer.exe",[url],{windowsHide:true},()=>{});
  };
  const server=viewerServer(await buildViewer(true));
  server.on("error",async error=>{
    if(error.code!=="EADDRINUSE") throw error;
    const response=await fetch(url+"twin",{redirect:"error",headers:{"X-WaterBench-Viewer":"1"},signal:AbortSignal.timeout(2000)});
    if(!response.ok || !(await response.json()).state) throw error;
    show();
  });
  server.listen(port,"127.0.0.1",show);
}
