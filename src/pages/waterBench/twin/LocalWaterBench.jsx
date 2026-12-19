import { useEffect, useState } from "react";
import { CheckCircle2, CircleDashed } from "lucide-react";
import { Twin } from "./WaterBenchTwin";
import { decodeObservation } from "./twinModel";
import useTranslation from "../../../hooks/useTranslation";

const messages = {
  waiting: ["Đang kiểm tra kết nối", "Checking connection"],
  profile: ["Chưa có hồ sơ trạm", "No station profile"],
  network: ["Chưa vào mạng của trạm", "Station network unavailable"],
  kiosk: ["Đang chờ Kiosk", "Waiting for Kiosk"],
  boards: ["Chờ nhận diện hai bo", "Waiting for board identity"],
  inspection: ["Trạm cần kiểm tra tại chỗ", "Station inspection required"],
  disabled: ["Ngõ ra chưa được kích hoạt", "Outputs disabled"],
  handshake: ["Đang xác nhận phiên kết nối", "Verifying connection"],
  signals: ["Chưa có tín hiệu TWIN", "No TWIN signal"],
  disconnected: ["Mất liên kết hoặc xung đột kênh", "Link lost or conflicting channels"],
  stale: ["Tín hiệu đã cũ", "Signal expired"],
  invalid: ["Dữ liệu không khớp trạm", "Station data mismatch"],
  offline: ["Mất kết nối trang xem", "Viewer disconnected"],
};

function useLocalFrame() {
  const [frame,setFrame] = useState({state:"waiting"});
  useEffect(()=>{
    let stopped=false, poll, expiry, pending, previous;
    function clear(state){
      clearTimeout(expiry);
      previous=null;
      setFrame({state});
    }
    async function read(){
      const controller = new AbortController();
      pending=controller;
      const timeout=setTimeout(()=>controller.abort(),1500);
      const start=performance.now();
      let delay=1000;
      try {
        const res=await fetch("/twin",{headers:{"X-WaterBench-Viewer":"1"},signal:controller.signal,cache:"no-store"});
        if(!res.ok) throw new Error("Viewer unavailable");
        const data=await res.json();
        if(stopped||pending!==controller) return;
        const now=performance.now();
        const checks={network:data.network===true,kiosk:data.kiosk===true,master:data.master===true,slave:data.slave===true};
        const current=data.state==="live"&&Object.values(checks).every(Boolean)
          ?decodeObservation(data,"local",previous,now,now-start)
          :{state:Object.hasOwn(messages,data.state)?data.state:"invalid"};
        clearTimeout(expiry);
        previous=current.state==="live"?current:null;
        setFrame({...current,checks});
        if(previous) expiry=setTimeout(()=>clear("stale"),Math.max(0,previous.expires-now));
        delay=checks.kiosk?220:1200;
      } catch {
        if(!stopped && pending===controller) clear("offline");
      } finally {
        clearTimeout(timeout);
        if(!stopped && pending===controller) poll=setTimeout(read,delay);
      }
    }
    const wake=()=>{
      clearTimeout(poll);
      pending?.abort();
      pending=null;
      clear("waiting");
      if(!document.hidden) read();
    };
    document.addEventListener("visibilitychange",wake);
    wake();
    return ()=>{
      stopped=true;
      clearTimeout(poll);
      clearTimeout(expiry);
      pending?.abort();
      document.removeEventListener("visibilitychange",wake);
    };
  },[]);
  return frame;
}

export default function LocalWaterBench(){
  const frame=useLocalFrame();
  const en=useTranslation().language==="en";
  const description={
    profile:["Kiểm tra hồ sơ khởi động WaterBench của Kiosk trên máy này.","Check the local WaterBench startup profile."],
    network:["Địa chỉ IP của Kiosk chưa có trên máy. Kiểm tra Wi-Fi và cấu hình IP đã lưu.","The configured Kiosk IP is missing on this PC. Check Wi-Fi and the saved address."],
    kiosk:["Kiosk cần chạy với tùy chọn -LocalTwin dưới cùng tài khoản Windows.","Start Kiosk with -LocalTwin under the same Windows account."],
    boards:["Kiểm tra nguồn và Wi-Fi của cả hai bo tại trạm.","Check power and Wi-Fi for both boards at the station."],
    inspection:["Cần người vận hành kiểm tra trạm theo quy trình WF04.","The operator needs to inspect the station according to WF04."],
    signals:["Kiểm tra phiên bản firmware hỗ trợ TWIN trên cả hai bo.","Check for firmware that supports TWIN on both boards."],
    live:["Đang nhận ngõ ra từ hai bo. Xem các thay đổi gần nhất ở Nhật ký.","Receiving board outputs. See Activity for recent changes."],
    offline:["Mở lại WaterBench-Live.cmd trên máy Kiosk.","Reopen WaterBench-Live.cmd on the Kiosk PC."],
  }[frame.state]||["Trang tự kiểm tra lại kết nối. Kênh chưa có dữ liệu hiển thị dấu gạch ngang.","Rechecking automatically. Dashes indicate unknown outputs."];
  const diagnostics=<div className="wt-live-foot wt-checks">
    <div>{[["network",en?"Station IP":"IP trạm"],["kiosk","Kiosk"],["master","EITEK"],["slave","ESP32-S3"]].map(([key,title])=>{
      const ok=frame.checks?.[key], Icon=ok?CheckCircle2:CircleDashed;
      return <span key={key} data-ready={!!ok}>
        <Icon size={15} aria-label={ok?(en?"Ready":"Đã nhận"):(en?"Pending":"Chưa xác nhận")}/>{title}
      </span>;
    })}</div>
    <p>{description[+en]}</p>
  </div>;
  return <Twin local={{frame,headline:messages[frame.state]?.[+en],diagnostics}}/>;
}
