import { Link, useSearchParams } from "react-router-dom";
import { CalendarClock, Film } from "lucide-react";
import RecordingHistory from "./RecordingHistory";
import CameraRecordingAgents from "./CameraRecordingAgents";
import "./recording-history.css";

import { SystemPage } from "../../components/system/SystemChrome";

import ScheduleWorkspace from "./CameraScheduleWorkspace";
export default function CameraRecording(){
  const [params,setParams]=useSearchParams();
  const tab=["schedule","agents"].includes(params.get("tab"))?params.get("tab"):"history";
  const changeTab=value=>setParams(prev=>{const next=new URLSearchParams(prev);if(value==="schedule"||value==="agents")next.set("tab",value);else next.delete("tab");return next;},{replace:true});
  return <SystemPage title="Video cam hộp cũ" description="Cam hộp không ghi video nữa. AI nhận diện cua đã lột dùng ảnh khung ray. Trang này chỉ xem file mp4 đã lưu.">
    <div className="recording-workspace">
      <p className="mb-3 rounded-xl border border-[#cce5dc] bg-[#e8f6ee] p-3 text-sm text-[#187f75]">Cam hộp không ghi video mới. <Link className="font-semibold underline" to="/system/rails">Mở khung ray</Link> để chụp ảnh và chạy AI lột.</p>
      <div className="rec-tabs" role="group" aria-label="Video cam hộp đã lưu">
        <button type="button" aria-pressed={tab==="history"} onClick={()=>changeTab("history")}><Film size={18}/> File đã lưu</button>
        <button type="button" aria-pressed={tab==="schedule"} onClick={()=>changeTab("schedule")}><CalendarClock size={18}/> Lịch cũ</button>
        <button type="button" aria-pressed={tab==="agents"} onClick={()=>changeTab("agents")}>Recording Agent</button>
      </div>
      {tab==="history"?<RecordingHistory key={(params.get("deviceId")||"all")+":"+(params.get("recordingId")||"")} initialDeviceId={params.get("deviceId")||""} initialRecordingId={params.get("recordingId")||""}/>:tab==="agents"?<CameraRecordingAgents/>:<ScheduleWorkspace key={params.get("deviceId")||"all"}/>}
    </div>
  </SystemPage>;
}
