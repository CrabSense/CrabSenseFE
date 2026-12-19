import { useEffect, useState } from "react";
import waterBench from "../../../services/waterBenchService";
import { decodeTwin, visibleTwin } from "./twinModel";

const waiting = { state: "waiting" };

// One read-only long poll at a time. The component is keyed by area so
// samples, selection and event history never cross a farm boundary.
export default function useTwinStream(area, enabled, revision) {
  const [frame,setFrame] = useState(waiting);
  useEffect(()=>{
    setFrame(waiting);
    if (!enabled || !area) return;
    let disposed=false, request, timer, expiry, station=null, previous=null;
    const reset=(state)=>{
      clearTimeout(expiry);
      previous=null;
      station=null;
      setFrame({state});
    };
    async function read(){
      const controller=new AbortController();
      request=controller;
      const timeout=setTimeout(()=>controller.abort(),4500);
      let delay=1600;
      try {
        if (!station) station=await waterBench.station(area,controller.signal);
        if (disposed || request!==controller) return;
        if (!station) { reset("unregistered"); return; }
        const started=performance.now();
        const value=await waterBench.twin(area,previous?.sequence??0,controller.signal);
        if (disposed || request!==controller) return;
        const now=performance.now();
        // Bound the age even if a response stalls in transit. The backend
        // supplies its wait time separately from board observation age.
        const elapsed=now-started;
        const wait=value?.waitMs;
        const held=Number.isFinite(wait) && wait>=0 && wait<=1650 ? Math.min(wait,elapsed) : 0;
        const result=decodeTwin(value,station,previous,now,elapsed-held);
        if(result.state!=="live"){reset(result.state);return;}
        previous=result;
        setFrame(result);
        clearTimeout(expiry);
        expiry=setTimeout(()=>{
          if(!disposed && previous===result) setFrame(visibleTwin(result,Math.max(performance.now(),result.expires)));
        },Math.max(0,result.expires-now));
        delay=40;
      } catch(e) {
        if(!disposed && request===controller) {
          reset(e.status===403 ? "forbidden" : e.status===404 ? "unsupported" : "offline");
          delay=e.status===403 ? 15000 : 3000;
        }
      } finally {
        clearTimeout(timeout);
        if(!disposed && request===controller) timer=setTimeout(read,delay);
      }
    }
    const wake=()=>{
      clearTimeout(timer);
      request?.abort();
      request=null;
      reset(navigator.onLine?"waiting":"offline");
      if(!document.hidden && navigator.onLine) read();
    };
    document.addEventListener("visibilitychange",wake);
    window.addEventListener("online",wake);
    window.addEventListener("offline",wake);
    wake();
    return ()=>{
      disposed=true;
      request?.abort();
      clearTimeout(timer);
      clearTimeout(expiry);
      document.removeEventListener("visibilitychange",wake);
      window.removeEventListener("online",wake);
      window.removeEventListener("offline",wake);
    };
  },[area,enabled,revision]);
  return frame;
}
