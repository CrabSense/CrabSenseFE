import {useEffect,useState,useRef} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {Database,List} from "lucide-react";
import api from "../../services/systemAdminService";
import {Panel,DataTable,SystemPage,SystemState} from "../../components/system/SystemChrome";
import {controllerLinkReason} from "./controllerLinkReason.js";
import {formatWhen} from "./deviceModel";
import ControllerConnectGuide from "./ControllerConnectGuide";
import KioskHdf5PolicyPanel from "./KioskHdf5PolicyPanel";
import "./controller-management.css";
import { CONTROLLER_KINDS, isRailController, liveCode, needsRailBoard } from "./controllerGuide";
const field="mt-1 w-full rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] px-3 py-2 text-sm";
const col=(key,label,render)=>({key,label,render});
const areaStorageKey="crabsense.kiosk.selectedArea";
const tabs=[
   ["kiosks","Kiosk và Controller",List],
   ["hdf5","Lưu trữ HDF5",Database],
];
const readSavedArea=()=>{
   try{return localStorage.getItem(areaStorageKey)||"";}
   catch{return "";}
};
// 2026-12-03 14:15 (+07): trạng thái Kiosk và Kết nối controller hiện nhãn tiếng Việt có màu (Online / Cảnh báo / Mất kết nối...), lấy theo heartbeat do BE tính.
const LINK={Approved:["Đã duyệt","bg-[#dff5e8] text-[#13794e]"],Unprovisioned:["Chờ đăng ký","bg-[#eef2f3] text-[#526f79]"],Provisioning:["Chờ đăng ký","bg-[#eef2f3] text-[#526f79]"],Online:["Trực tuyến","bg-[#dff5e8] text-[#13794e]"],Warning:["Chậm heartbeat","bg-[#fdf1d6] text-[#9a6a0c]"],Offline:["Mất kết nối","bg-[#eef2f3] text-[#526f79]"],Pending:["Chờ duyệt","bg-[#fdf1d6] text-[#9a6a0c]"],Rejected:["Bị từ chối","bg-[#fde4e4] text-[#b93838]"],Revoked:["Đã thu hồi","bg-[#fde4e4] text-[#b93838]"],Created:["Chưa đăng ký","bg-[#eef2f3] text-[#526f79]"],Maintenance:["Bảo trì","bg-[#e6eefb] text-[#2a5fa8]"]};
const linkBadge=value=>{const [label,tone]=LINK[value]||[value||"—","bg-[#eef2f3] text-[#526f79]"];return <span className={"inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold "+tone}>{label}</span>};
export default function KioskManagement(){
 const [params,setParams]=useSearchParams();const initialArea=params.get("areaId");const initialKiosk=params.get("kioskId")||"";const setupCode=params.get("setupCode")||"";
 const setupId=params.get("setupId")||"";
 const initialKind=CONTROLLER_KINDS.find(kind=>kind.key===params.get("controllerKind"))?.key||"";
 const reconnect=params.get("reconnect")==="1";
 const tab=params.get("tab")==="hdf5"?"hdf5":"kiosks";
 const [areas,setAreas]=useState([]),[savedArea,setSavedArea]=useState(readSavedArea),[name,setName]=useState(""),[list,setList]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0),[loading,setLoading]=useState(true);
 const area=initialArea===""?"":areas.find(item=>item.id===initialArea)?.id
   ||areas.find(item=>item.id===savedArea)?.id||areas.find(item=>item.isActive)?.id||"";
 const rows=list?.area===area?list.rows:null;
 const lock=useRef(false);
 const reconnectSection=useRef(null);
 const [transferTargets,setTransferTargets]=useState({});
 const [feedback,setFeedback]=useState(null);
 const [deviceNames,setDeviceNames]=useState(()=>new Map());
 useEffect(()=>{
   const abort=new AbortController();
   api.getDevices(abort.signal).then(devices=>{
     if(!abort.signal.aborted)setDeviceNames(new Map(devices.map(device=>[device.id,device.name])));
   }).catch(()=>{ /* Controller codes remain available if names cannot be loaded. */ });
   return()=>abort.abort();
 },[revision]);
 const [showRevokedKiosks,setShowRevokedKiosks]=useState(false);
 const revokedKioskCount=rows?.[0].filter(kiosk=>kiosk.status==="Revoked").length??0;
 const visibleKiosks=showRevokedKiosks?rows?.[0]:rows?.[0].filter(kiosk=>kiosk.status!=="Revoked");
 useEffect(()=>{let active=true;api.getDeviceLocations().then(v=>{if(active)setAreas(v);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
 useEffect(()=>{
   if(!area)return;
   const abort=new AbortController();
   setError("");
   setLoading(true);
   Promise.all([api.getKiosks(area,abort.signal),api.getEdgeControllers(area,abort.signal)])
     .then(rows=>{if(!abort.signal.aborted)setList({area,rows});})
     .catch(e=>{if(!abort.signal.aborted)setError(e.message);})
     .finally(()=>{if(!abort.signal.aborted)setLoading(false);});
   return()=>abort.abort();
 },[area,revision]);
 const setupController=rows?.[1].find(device=>device.kioskId===initialKiosk&&
   (setupId?device.id===setupId:device.deviceCode.toLowerCase()===setupCode.toLowerCase()));
 const waitingForConnection=Boolean(setupController&&setupController.linkStatus!=="Online"
   &&(["Unprovisioned","Pending","Approved","Online"].includes(setupController.edgeState)
     ||(setupId&&needsRailBoard(setupController))));
 useEffect(()=>{
   if(busy||loading||!area)return;
   const abort=new AbortController();
   const interval=waitingForConnection?5000:15000;
   let nextPoll;
   async function poll(){
     try{
       if(document.visibilityState!=="visible")return;
       const rows=await Promise.all([api.getKiosks(area,abort.signal),api.getEdgeControllers(area,abort.signal)]);
       if(!abort.signal.aborted) setList(current=>current?.area===area?{area,rows}:current);
     }catch{
       // The regular refresh action remains available after a network error.
     }finally{
       if(!abort.signal.aborted) nextPoll=window.setTimeout(poll,interval);
     }
   }
   nextPoll=window.setTimeout(poll,interval);
   return()=>{abort.abort();window.clearTimeout(nextPoll);};
 },[waitingForConnection,busy,loading,area]);
 async function act(label,fn,success){
   if(lock.current||(label&&!window.confirm(label)))return;
   lock.current=true;setBusy(true);setFeedback(null);
   try{const message=await fn();setFeedback({message:typeof message==="string"?message:success});setRevision(v=>v+1);}
   catch(e){setFeedback({message:e.message||"Vui lòng thử lại.",failed:true});}
   finally{lock.current=false;setBusy(false);}
 }
 const action=(label,fn,disabled=false,confirmation=label,success="Đã lưu thao tác.")=><button type="button" className="system-secondary-button" disabled={busy||loading||disabled} onClick={()=>act(confirmation,fn,success)}>{label}</button>;
 function selectArea(value) {
   if(value===area)return;
   setList(null);
   if(!value)setLoading(false);
   setFeedback(null);
   setTransferTargets({});
   setShowRevokedKiosks(false);
   if(value){
     setSavedArea(value);
     try{localStorage.setItem(areaStorageKey,value);}catch{/* The URL still restores the selection. */}
   }
   setParams(current=>{
     const next=new URLSearchParams(current);
     next.set("areaId",value);
     next.delete("kioskId");
     next.delete("setupCode");
     next.delete("setupId");
     next.delete("reconnect");
     next.delete("controllerKind");
     return next;
   },{replace:true});
 }
 async function transferController(device,target) {
   const updated=await api.changeControllerKiosk(device.id,target.id,device.kioskId||null);
   if(updated?.id===device.id){
     setList(current=>current?.area===area?{
       area,
       rows:[current.rows[0],current.rows[1].map(item=>item.id===device.id?{...item,...updated}:item)],
     }:current);
   }
   setTransferTargets(current=>({...current,[device.id]:""}));
   const moved=updated?.id===device.id?{...device,...updated}:device;
   const needsBoard=needsRailBoard(moved);
   setParams(current=>{
     const next=new URLSearchParams(current);
     next.set("areaId",area);
     next.set("kioskId",target.id);
     next.set("setupCode",moved.deviceCode);
     next.set("setupId",moved.id);
     if(needsBoard)next.delete("reconnect");
     else next.set("reconnect","1");
     if(moved.deviceType==="esp32-rail"||isRailController(moved.deviceCode))next.set("controllerKind","rail");
     else next.delete("controllerKind");
     return next;
   });
   return "Đã chuyển "+moved.deviceCode+" sang "+target.code+". "+(needsBoard
     ?"Sao chép lệnh gán mạch ở Bước 3."
     :"Nối lại mạch và duyệt khi yêu cầu đăng ký xuất hiện.");
 }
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
   const needsBoard=needsRailBoard(device);
   const canBindBoard=needsBoard||(device.edgeState==="Unprovisioned"&&
     (device.deviceType==="esp32-rail"||isRailController(device.deviceCode)));
   const targets=rows[0].filter(kiosk=>kiosk.status!=="Revoked"&&kiosk.id!==device.kioskId);
   const selected=targets.find(kiosk=>kiosk.id===transferTargets[device.id]);
   return <div className="flex flex-wrap items-center gap-2 whitespace-nowrap">
     {canBindBoard&&owner&&owner.status!=="Revoked"&&<button type="button" className="system-secondary-button" disabled={busy||loading} onClick={()=>{
       setParams(current=>{
         const next=new URLSearchParams(current);
         next.set("areaId",area);
         next.set("kioskId",owner.id);
         next.set("setupCode",device.deviceCode);
         next.set("setupId",device.id);
         next.set("controllerKind","rail");
         next.delete("reconnect");
         return next;
       });
       reconnectSection.current?.scrollIntoView({block:"start"});
     }}>Gán mạch</button>}
     {!needsBoard&&!detached&&owner?.status!=="Revoked"&&["Pending","Rejected","Revoked"].includes(device.edgeState)&&
       action(revoked?"Duyệt lại":"Duyệt",()=>api.approveEdgeController(device.id))}
     {!needsBoard&&!detached&&!revoked&&action("Thu hồi",()=>api.rejectEdgeController(device.id),false,"Thu hồi quyền kết nối của "+device.deviceCode+"?")}
     {(!detached||revoked||needsBoard)&&targets.length>0&&<div className="inline-flex items-center gap-2">
       <select className="min-h-[38px] w-44 truncate rounded-lg border border-[#c9dfd9] bg-[#f7fbfa] px-3 py-2 text-sm" value={selected?.id||""} aria-label={"Kiosk đích cho "+device.deviceCode}
         disabled={busy||loading} onChange={event=>{
           const targetId=event.target.value;
           setTransferTargets(current=>({...current,[device.id]:targetId}));
         }}>
       <option value="">Chọn Kiosk đích</option>
       {targets.map(kiosk=><option key={kiosk.id} value={kiosk.id}>{kiosk.code}{kiosk.name?" · "+kiosk.name:""}</option>)}
       </select>
       {action(detached?"Gắn":"Chuyển",()=>transferController(device,selected),!selected,"")}
     </div>}
     {!detached&&revoked&&action("Gỡ khỏi Kiosk",()=>api.changeControllerKiosk(device.id,null,device.kioskId),false,"Gỡ "+device.deviceCode+" khỏi "+device.kioskCode+"? Controller vẫn bị thu hồi.")}
     {detached&&revoked&&action("Xóa hồ sơ",()=>api.deleteDevice(device.id),false,"Xóa hồ sơ "+device.deviceCode+"? Hãy ngắt mạch để mạch không tự đăng ký lại.")}
   </div>;
 }
 const guide =<ControllerConnectGuide key={area+":"+initialKiosk+":"+setupCode+":"+setupId+":"+initialKind+":"+reconnect} initialKioskId={area===initialArea?initialKiosk:""} initialDeviceCode={area===initialArea?setupCode:""} initialControllerId={area===initialArea?setupId:""} initialKind={area===initialArea?initialKind:""} reconnect={reconnect&&area===initialArea}
   kiosks={rows?rows[0]:[]} controllers={rows?rows[1]:[]}/>;
 const areaPicker=<label>Khu nuôi<select className={field} value={area} disabled={busy} onChange={event=>selectArea(event.target.value)}>
   <option value="">Chọn khu</option>
   {areas.map(item=><option key={item.id} value={item.id}>{item.name||item.code}</option>)}
 </select></label>;
 return <SystemPage title="Quản lý Kiosk" description="Đăng ký Kiosk theo khu nuôi, theo dõi kết nối và quản lý Controller của từng Kiosk.">
 <nav aria-label="Các chức năng quản lý Kiosk" className="controller-workspace ctrl-tabs">
   {tabs.map(([id,label,Icon])=><button key={id} type="button" className="ctrl-tab" aria-current={tab===id?"page":undefined}
     onClick={()=>{
       if(tab===id)return;
       const next=new URLSearchParams(params);
       if(id==="hdf5")next.set("tab",id);
       else next.delete("tab");
       setParams(next);
     }}>
     <Icon size={16} aria-hidden="true"/>{label}
   </button>)}
 </nav>
 <div className="space-y-4" hidden={tab==="hdf5"}>
 <Panel title="Đăng ký và quản lý Kiosk"><p className="mb-3 text-sm text-[#526f79]">Chọn khu nuôi để quản lý Kiosk và Controller tự đăng ký. Mã provisioning có thời hạn, chỉ cung cấp cho kỹ thuật viên được ủy quyền. Không phải mật khẩu thiết bị.</p>
 <div className="grid gap-3 md:grid-cols-3">{areaPicker}<label>Tên Kiosk<input className={field} value={name} maxLength={100} disabled={busy} onChange={e=>setName(e.target.value)}/></label><div className="flex items-end gap-2">{action("Tạo Kiosk",()=>api.createKiosk({farmingAreaId:area,name:name.trim()||null}),!area||!areas.find(a=>a.id===area)?.isActive,"Tạo Kiosk trong khu đang chọn?","Đã tạo Kiosk. Mã đăng ký nằm trong danh sách Kiosk.")}<button className="system-secondary-button" disabled={busy||!area} onClick={()=>setRevision(v=>v+1)}>Làm mới</button></div></div>
 </Panel>
 {(!rows||error)&&<SystemState loading={loading&&!rows} error={error} onRetry={()=>setRevision(v=>v+1)}/>}
 {rows&&<><Panel title="Danh sách Kiosk">{revokedKioskCount>0&&<label className="mb-3 flex items-center gap-2 text-sm text-[#526f79]"><input type="checkbox" checked={showRevokedKiosks} onChange={event=>setShowRevokedKiosks(event.target.checked)}/>Hiện Kiosk đã thu hồi ({revokedKioskCount})</label>}<DataTable rows={visibleKiosks} empty={revokedKioskCount&&!showRevokedKiosks?"Không có Kiosk đang sử dụng.":"Chưa có Kiosk."} columns={[col("code","Mã"),col("name","Tên"),col("status","Trạng thái",x=>linkBadge(x.status)),col("lanIp","IP LAN"),col("lastSeenAt","Heartbeat",x=>formatWhen(x.lastSeenAt)),col("provisioningCode","Mã đăng ký",x=>liveCode(x)?<span>{x.provisioningCode}<br/>{formatWhen(x.provisioningExpiresAt)}</span>:<span className="text-xs text-[#526f79]">{x.provisioningCode?"Mã đã hết hạn":"Chưa có mã hiệu lực"}</span>),col("actions","Thao tác",kioskActions)]}/></Panel>
 <Panel title="Controller theo Kiosk"><p className="mb-3 text-xs text-[#526f79]">Chọn Kiosk đích cùng khu rồi bấm Chuyển. Controller và khung ray giữ nguyên hồ sơ. Quyền kết nối sẽ được duyệt lại sau khi Controller đăng ký qua Kiosk đích.</p>
   <DataTable rows={rows[1]} empty="Chưa có Controller gắn với Kiosk." columns={[
     col("deviceCode","Mã Controller",x=><Link className="inline-block max-w-60 wrap-anywhere text-[#13796e] underline" to={"/system/devices/controllers?tab="+(/^waterbench-(master|slave)-/.test(x.deviceCode)?"ports":"monitor")+"&controllerId="+encodeURIComponent(x.id)}>{x.deviceCode}</Link>),
     col("name","Tên Controller",x=><span className="block max-w-48 wrap-anywhere">{deviceNames.get(x.id)?.trim()||"—"}</span>),
     col("kioskCode","Kiosk"),col("mac","MAC"),col("ipAddress","IP"),
     col("edgeState","Xác thực",x=>linkBadge(x.edgeState)),col("linkStatus","Trạng thái controller",x=><div>{linkBadge(x.linkStatus)}<p className="mt-1 max-w-56 text-xs text-[#526f79]">{controllerLinkReason(x)}</p></div>),
     col("lastSeenAt","Heartbeat",x=>formatWhen(x.lastSeenAt)),col("actions","Thao tác",controllerActions),
   ]}/>
 </Panel></>}
 {reconnect&&setupCode&&area===initialArea&&<button type="button" className="system-secondary-button" onClick={()=>reconnectSection.current?.scrollIntoView({block:"start"})}>Đến phần nối lại {setupCode}</button>}
 {feedback&&<div className={"fixed bottom-6 right-6 z-50 flex max-w-[min(26rem,calc(100vw-3rem))] items-start gap-3 rounded-xl border p-4 shadow-lg "+(feedback.failed?"border-red-200 bg-red-50 text-red-900":"border-emerald-200 bg-white text-emerald-900")}>
   <div role={feedback.failed?"alert":"status"}>
     <p className="text-sm font-semibold">{feedback.failed?"Thao tác chưa thành công":"Đã cập nhật"}</p>
     <p className="mt-1 text-sm">{feedback.message}</p>
   </div>
   <button type="button" className="ml-auto px-1" aria-label="Đóng thông báo thao tác" onClick={()=>setFeedback(null)}>×</button>
 </div>}
 <div ref={reconnectSection}>{guide}</div>
 </div>
 {tab==="hdf5"&&<KioskHdf5PolicyPanel key={area} areaId={area}
   kiosks={rows?.[0].filter(kiosk=>kiosk.status!=="Revoked")??[]} areaPicker={areaPicker}
   loading={loading||Boolean(area&&!rows&&!error)} loadError={error} onRetry={()=>setRevision(v=>v+1)}/>}
 </SystemPage>;
// 2026-12-02 21:45 (+07): thêm thẻ hướng dẫn nối controller; trả nút Duyệt cho mọi controller kể cả RailCam.
}
