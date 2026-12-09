import {useEffect,useState,useRef} from "react";
import {Link,useSearchParams} from "react-router-dom";
import api from "../../services/systemAdminService";
import {Panel,DataTable,SystemState} from "../../components/system/SystemChrome";
import {formatWhen} from "./deviceModel";
import {controllerLinkReason} from "./controllerLinkReason.js";
import ControllerConnectGuide from "./ControllerConnectGuide";
const field="mt-1 w-full rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] px-3 py-2 text-sm";
const col=(key,label,render)=>({key,label,render});
// 2026-12-03 14:15 (+07): trạng thái Kiosk và Kết nối controller hiện nhãn tiếng Việt có màu (Online / Cảnh báo / Mất kết nối...), lấy theo heartbeat do BE tính.
const LINK={Approved:["Đã duyệt","bg-[#dff5e8] text-[#13794e]"],Unprovisioned:["Chờ đăng ký","bg-[#eef2f3] text-[#526f79]"],Provisioning:["Chờ đăng ký","bg-[#eef2f3] text-[#526f79]"],Online:["Trực tuyến","bg-[#dff5e8] text-[#13794e]"],Warning:["Chậm heartbeat","bg-[#fdf1d6] text-[#9a6a0c]"],Offline:["Mất kết nối","bg-[#eef2f3] text-[#526f79]"],Pending:["Chờ duyệt","bg-[#fdf1d6] text-[#9a6a0c]"],Rejected:["Bị từ chối","bg-[#fde4e4] text-[#b93838]"],Revoked:["Đã thu hồi","bg-[#fde4e4] text-[#b93838]"],Created:["Chưa đăng ký","bg-[#eef2f3] text-[#526f79]"],Maintenance:["Bảo trì","bg-[#e6eefb] text-[#2a5fa8]"]};
const linkBadge=value=>{const [label,tone]=LINK[value]||[value||"—","bg-[#eef2f3] text-[#526f79]"];return <span className={"inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold "+tone}>{label}</span>};
export default function ControllerProvisioning(){
 const [params]=useSearchParams();const initialArea=params.get("areaId")||"";const initialKiosk=params.get("kioskId")||"";
 const [areas,setAreas]=useState([]),[area,setArea]=useState(""),[name,setName]=useState(""),[rows,setRows]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0),[loading,setLoading]=useState(true);
 const lock=useRef(false);
 const [feedback,setFeedback]=useState(null);
 const [showRevokedKiosks,setShowRevokedKiosks]=useState(false);
 const revokedKioskCount=rows?.[0].filter(kiosk=>kiosk.status==="Revoked").length??0;
 const visibleKiosks=showRevokedKiosks?rows?.[0]:rows?.[0].filter(kiosk=>kiosk.status!=="Revoked");
 useEffect(()=>{let active=true;api.getDeviceLocations().then(v=>{if(active){setAreas(v);setArea(a=>a||v.find(x=>x.id===initialArea&&x.isActive)?.id||v.find(x=>x.isActive)?.id||"");}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[initialArea]);
 useEffect(()=>{if(!area)return;let active=true;const ctrl=new AbortController();setRows(null);setError("");setLoading(true);Promise.all([api.getKiosks(area,ctrl.signal),api.getEdgeControllers(area,ctrl.signal)]).then(v=>{if(active)setRows(v);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;ctrl.abort();};},[area,revision]);
 async function act(label,fn,success){
   if(lock.current||(label&&!window.confirm(label)))return;
   lock.current=true;setBusy(true);setFeedback(null);
   try{await fn();setFeedback({message:success});setRevision(v=>v+1);}
   catch(e){setFeedback({message:e.message||"Vui lòng thử lại.",failed:true});}
   finally{lock.current=false;setBusy(false);}
 }
 const action=(label,fn,disabled=false,confirmation=label,success="Đã lưu thao tác.")=><button type="button" className="system-secondary-button" disabled={busy||loading||disabled} onClick={()=>act(confirmation,fn,success)}>{label}</button>;
 function kioskActions(kiosk) {
   const revoked=kiosk.status==="Revoked";
   const linkedCount=rows[1].filter(device=>device.kioskId===kiosk.id).length;
   return <div className="flex flex-wrap gap-2">
     <button type="button" className="system-secondary-button" disabled={busy||loading} onClick={()=>{
       const nextName=window.prompt("Tên mới của "+kiosk.code,kiosk.name||"")?.trim();
       if(nextName&&nextName!==kiosk.name) act("",()=>api.renameKiosk(kiosk.id,nextName),"Đã đổi tên "+kiosk.code+" thành "+nextName+".");
     }}>Đổi tên</button>
     {revoked
       ? action("Khôi phục và cấp mã",()=>api.reactivateKiosk(kiosk.id),false,"Khôi phục "+kiosk.code+" và cấp mã đăng ký mới?","Đã khôi phục "+kiosk.code+". Mã đăng ký mới nằm trong danh sách Kiosk.")
       : <>{action("Cấp mã mới",()=>api.issueKioskCode(kiosk.id),false,"Cấp mã đăng ký mới cho "+kiosk.code+"?","Đã cấp mã đăng ký mới cho "+kiosk.code+".")}
         {action("Thu hồi và ẩn",()=>api.revokeKiosk(kiosk.id),false,"Thu hồi quyền kết nối của "+kiosk.code+" và "+linkedCount+" controller đang gắn? Kiosk sẽ ẩn khỏi danh sách mặc định.","Đã thu hồi "+kiosk.code+". Bật Hiện Kiosk đã thu hồi để xem hoặc khôi phục.")}</>}

   </div>;
 }
 function controllerActions(device) {
   const detached=!device.kioskId;
   const revoked=["Rejected","Revoked"].includes(device.edgeState);
   const owner=rows[0].find(kiosk=>kiosk.id===device.kioskId);
   const targets=rows[0].filter(kiosk=>kiosk.status!=="Revoked"&&kiosk.id!==device.kioskId);
   return <div className="flex flex-wrap items-center gap-2">
     {!detached&&owner?.status!=="Revoked"&&["Pending","Rejected","Revoked"].includes(device.edgeState)&&
       action(revoked?"Duyệt lại":"Duyệt",()=>api.approveEdgeController(device.id),false,"Duyệt "+device.deviceCode+"?","Đã duyệt "+device.deviceCode+". Trạng thái kết nối sẽ cập nhật khi mạch báo về.")}
     {!detached&&!revoked&&action("Thu hồi",()=>api.rejectEdgeController(device.id),false,"Thu hồi quyền kết nối của "+device.deviceCode+"?","Đã thu hồi quyền kết nối của "+device.deviceCode+".")}
     {revoked&&targets.length>0&&<select className={field} value="" aria-label={"Chọn Kiosk cho "+device.deviceCode}
       disabled={busy||loading} onChange={event=>{
         const target=targets.find(kiosk=>kiosk.id===event.target.value);
         if(target) act("Chuyển "+device.deviceCode+" sang "+target.code+"? Sau khi kết nối lại, controller cần được duyệt.",
           ()=>api.changeControllerKiosk(device.id,target.id,device.kioskId||null),"Đã chuyển "+device.deviceCode+" sang "+target.code+". Kết nối lại rồi duyệt controller.");
       }}>
       <option value="">{detached?"Gắn với Kiosk":"Chuyển sang Kiosk"}</option>
       {targets.map(kiosk=><option key={kiosk.id} value={kiosk.id}>{kiosk.code}{kiosk.name?" · "+kiosk.name:""}</option>)}
     </select>}
     {!detached&&revoked&&action("Gỡ khỏi Kiosk",()=>api.changeControllerKiosk(device.id,null,device.kioskId),false,"Gỡ "+device.deviceCode+" khỏi "+device.kioskCode+"? Controller vẫn bị thu hồi.","Đã gỡ "+device.deviceCode+" khỏi "+device.kioskCode+".")}
     {detached&&revoked&&action("Xóa hồ sơ",()=>api.deleteDevice(device.id),false,"Xóa hồ sơ "+device.deviceCode+"? Hãy ngắt mạch để mạch không tự đăng ký lại.","Đã xóa hồ sơ "+device.deviceCode+".")}
   </div>;
 }
 return <div className="space-y-4">
 <Panel title="Đăng ký và quản lý Kiosk"><p className="mb-3 text-sm text-[#526f79]">Chọn khu nuôi để quản lý Kiosk và Controller tự đăng ký. Mã provisioning có thời hạn, chỉ cung cấp cho kỹ thuật viên được ủy quyền. Không phải mật khẩu thiết bị.</p>
 <div className="grid gap-3 md:grid-cols-3"><label>Khu nuôi<select className={field} value={area} disabled={busy} onChange={e=>{setArea(e.target.value);setFeedback(null);}}><option value="">Chọn khu</option>{areas.map(a=><option key={a.id} value={a.id}>{a.name||a.code}</option>)}</select></label><label>Tên Kiosk<input className={field} value={name} maxLength={100} disabled={busy} onChange={e=>setName(e.target.value)}/></label><div className="flex items-end gap-2">{action("Tạo Kiosk",()=>api.createKiosk({farmingAreaId:area,name:name.trim()||null}),!area||!areas.find(a=>a.id===area)?.isActive,"Tạo Kiosk trong khu đang chọn?","Đã tạo Kiosk. Mã đăng ký nằm trong danh sách Kiosk.")}<button className="system-secondary-button" disabled={busy||!area} onClick={()=>setRevision(v=>v+1)}>Làm mới</button></div></div>
 {error&&<p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
 </Panel>
 <SystemState loading={loading} error={error} onRetry={()=>setRevision(v=>v+1)}>
 {rows&&<><Panel title="Danh sách Kiosk">{revokedKioskCount>0&&<label className="mb-3 flex items-center gap-2 text-sm text-[#526f79]"><input type="checkbox" checked={showRevokedKiosks} onChange={event=>setShowRevokedKiosks(event.target.checked)}/>Hiện Kiosk đã thu hồi ({revokedKioskCount})</label>}<DataTable rows={visibleKiosks} empty={revokedKioskCount&&!showRevokedKiosks?"Không có Kiosk đang sử dụng.":"Chưa có Kiosk."} columns={[col("code","Mã",x=><span className={x.id===initialKiosk&&area===initialArea?"font-bold text-[#13796e]":""}>{x.code}{x.id===initialKiosk&&area===initialArea?" · Đã chọn":""}</span>),col("name","Tên"),col("status","Trạng thái",x=>linkBadge(x.status)),col("lanIp","IP LAN"),col("lastSeenAt","Heartbeat",x=>formatWhen(x.lastSeenAt)),col("provisioningCode","Mã đăng ký",x=>x.provisioningCode?<span>{x.provisioningCode}<br/>{formatWhen(x.provisioningExpiresAt)}</span>:"—"),col("actions","Thao tác",kioskActions)]}/></Panel>
 <Panel title="Controller tự đăng ký"><p className="mb-3 text-xs text-[#526f79]">Thu hồi quyền kết nối trước khi chuyển hoặc gỡ Kiosk. Nếu controller còn gắn với khung ray, vào <Link className="underline" to="/system/rails">Khung ray camera</Link>, mở Sửa và chọn Khóa và gỡ bộ mạch (hoặc Gỡ bộ mạch nếu khung đã khóa). Sau khi chuyển Kiosk, nối lại và duyệt controller. Heartbeat chỉ xác nhận kết nối.</p><DataTable rows={rows[1]} empty="Chưa có Controller tự đăng ký." columns={[col("deviceCode","Controller",x=><Link className="text-[#13796e] underline" to={"/system/devices/controllers?tab="+(typeof x.deviceCode==="string"&&(x.deviceCode.startsWith("waterbench-master-")||x.deviceCode.startsWith("waterbench-slave-"))?"ports":"monitor")+"&controllerId="+encodeURIComponent(x.id)}>{x.deviceCode}</Link>),col("kioskCode","Kiosk"),col("mac","MAC"),col("ipAddress","IP"),col("edgeState","Xác thực",x=>linkBadge(x.edgeState)),col("linkStatus","Trạng thái controller",x=><div>{linkBadge(x.linkStatus)}<p className="mt-1 max-w-56 text-xs text-[#526f79]">{controllerLinkReason(x)}</p></div>),col("lastSeenAt","Heartbeat",x=>formatWhen(x.lastSeenAt)),col("actions","Thao tác",controllerActions)]}/></Panel></>}
 </SystemState>
 {feedback&&<div className={"fixed bottom-6 right-6 z-50 flex max-w-[min(26rem,calc(100vw-3rem))] items-start gap-3 rounded-xl border p-4 shadow-lg "+(feedback.failed?"border-red-200 bg-red-50 text-red-900":"border-emerald-200 bg-white text-emerald-900")}>
   <div role={feedback.failed?"alert":"status"}>
     <p className="text-sm font-semibold">{feedback.failed?"Thao tác chưa thành công":"Đã cập nhật"}</p>
     <p className="mt-1 text-sm">{feedback.message}</p>
   </div>
   <button type="button" className="ml-auto px-1" aria-label="Đóng thông báo thao tác" onClick={()=>setFeedback(null)}>×</button>
 </div>}
 <ControllerConnectGuide key={area+":"+initialKiosk} initialKioskId={area===initialArea?initialKiosk:""}
   kiosks={rows?rows[0]:[]} controllers={rows?rows[1]:[]}/>
</div>;
// 2026-12-02 21:45 (+07): thêm thẻ hướng dẫn nối controller; trả nút Duyệt cho mọi controller kể cả RailCam.
}
