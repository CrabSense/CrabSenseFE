import { useEffect, useState } from "react";
import { devices } from "./twinModel";
import { initialManual, changeManual, stepManual } from "./manualModel";

export function useManual(enabled,initialVial){
  const [frame,setFrame]=useState(()=>initialManual(initialVial));
  const running=enabled && frame.channels.length>0;
  useEffect(()=>{
    if(!running)return;
    let last=performance.now();
    const timer=setInterval(()=>{
      const now=performance.now(),seconds=(now-last)/1000;
      last=now;
      if(!document.hidden)setFrame(value=>stepManual(value,seconds));
    },80);
    return ()=>clearInterval(timer);
  },[running]);
  const change=action=>{
    const now=Date.now();
    setFrame(value=>changeManual(value,action,now));
  };
  return {frame,change};
}

export function manualTitle(frame,t){
  const open=frame.channels.filter(id=>devices[id].kind==="drain").length;
  const pumps=frame.channels.length-open;
  if(!open&&!pumps)return t("Chọn bơm hoặc van trên mô hình","Select a pump or valve on the model");
  if(open+pumps===1){
    const id=frame.channels[0],device=devices[id];
    const text=t(device.vi,device.en);
    if(!frame.flows.includes(id))return text+t(" · Không có dòng chảy"," · No flow");
    return text+(open?t(" đang mở"," open"):t(" đang chạy"," running"));
  }
  const motorCount=pumps+t(" bơm chạy",pumps===1?" pump on":" pumps on");
  const valveCount=open+t(" van mở",open===1?" valve open":" valves open");
  return motorCount+" · "+valveCount;
}
