import {useEffect,useId,useRef,useState} from "react";
import waterBench from "../../services/waterBenchService";
import {privateImagePayload,verifyUploadedImage} from "./mediaUploadModel";

const field="w-full rounded-lg border border-[#c9dfd9] bg-[#edf6f5] px-3 py-2 text-sm";
const btn="rounded-lg border border-[#c9dfd9] px-3 py-2 text-sm disabled:opacity-40";

export default function MediaPicker({areaId,camera,value,onChange,label,testId,language="en"}){
 const t=(vi,en)=>language==="en"?en:vi;
 const inputId=useId(),fileId=useId();
 const [skip,setSkip]=useState(0),[revision,setRevision]=useState(0);
 const [query,setQuery]=useState({loading:true,value:null,error:""});
 const [uploadCamera,setUploadCamera]=useState(""),[uploaded,setUploaded]=useState(null);
 const [uploading,setUploading]=useState(false),[uploadError,setUploadError]=useState("");
 const activeUpload=useRef(null);
 useEffect(()=>{
   const controller=new AbortController();let active=true;
   setQuery({loading:true,value:null,error:""});
   waterBench.adminMedia(areaId,camera,skip,controller.signal).then(data=>{
     if(!Array.isArray(data?.items)||!Array.isArray(data?.cameras))throw new Error("Invalid image list");
     if(active)setQuery({loading:false,value:data,error:""});
   }).catch(error=>{if(active)setQuery({loading:false,value:null,error:error.message});});
   return()=>{active=false;controller.abort();};
 },[areaId,camera,skip,revision]);
 useEffect(()=>{
   setSkip(0);setUploaded(null);setUploadCamera("");setUploadError("");setUploading(false);
   return()=>{activeUpload.current?.abort();activeUpload.current=null;};
 },[areaId,camera]);
 const rows=query.value?.items??[],cameras=query.value?.cameras??[];
 const selectedCamera=camera||uploadCamera||(cameras.length===1?cameras[0].id:"");
 const upload=async event=>{
   const file=event.target.files?.[0];event.target.value="";
   if(!file||activeUpload.current)return;
   let payload;
   try{payload=privateImagePayload(file,selectedCamera,cameras);setUploadError("");}
   catch(error){setUploadError(error.message);return;}
   const controller=new AbortController();activeUpload.current=controller;setUploading(true);
   try{
     const image=verifyUploadedImage(await waterBench.uploadImage(payload,controller.signal),selectedCamera);
     if(activeUpload.current!==controller||controller.signal.aborted)return;
     setUploaded(image);onChange(image.id);setSkip(0);setRevision(n=>n+1);
   }catch(error){if(activeUpload.current===controller&&!controller.signal.aborted)setUploadError(error.message);}
   finally{if(activeUpload.current===controller){activeUpload.current=null;setUploading(false);}}
 };
 return <div className="space-y-2" data-testid={testId?testId+"-picker":undefined}>
   <label className="block text-sm" htmlFor={inputId}>{label}</label>
   <select id={inputId} aria-label={label} data-testid={testId} className={field} value={value} onChange={e=>onChange(e.target.value)} disabled={query.loading||!!query.error||uploading}>
     <option value="">—</option>
     {value&&!rows.some(a=>a.id===value)&&<option value={value}>{uploaded?.id===value?uploaded.fileName:value}</option>}
     {rows.map(a=><option key={a.id} value={a.id}>{a.fileName} · {new Date(a.createdAt).toLocaleString()}</option>)}
   </select>
   {query.loading&&<p role="status" className="text-xs">{t("Đang tải ảnh…","Loading images…")}</p>}
   {!query.loading&&!query.error&&!rows.length&&<p className="text-xs text-amber-700">{t("Chưa có ảnh phù hợp trên trang này.","No matching images on this page.")}</p>}
   {query.error&&<p role="alert" className="text-red-700">{query.error}</p>}
   <div className="flex gap-2"><button type="button" className={btn} disabled={skip===0||uploading} onClick={()=>setSkip(s=>Math.max(0,s-50))} aria-label={label+" previous images"}>‹</button><button type="button" className={btn} disabled={skip+50>=(query.value?.total??0)||uploading} onClick={()=>setSkip(s=>s+50)} aria-label={label+" next images"}>›</button></div>
   <details className="rounded border border-[#dcebe8] p-2">
     <summary className="cursor-pointer text-sm">{t("Tải ảnh mới","Upload a new image")}</summary>
     <div className="mt-2 space-y-2">
       {!camera&&<label className="block text-sm">{t("Camera của ảnh","Image camera")}<select aria-label={label+" upload camera"} className={field} value={selectedCamera} disabled={query.loading||!!query.error||uploading} onChange={e=>setUploadCamera(e.target.value)}><option value="">—</option>{cameras.map(c=><option key={c.id} value={c.id}>{c.deviceCode}</option>)}</select></label>}
       <label htmlFor={fileId} className="block text-sm">{t("Ảnh JPEG hoặc PNG, tối đa 5 MiB","JPEG or PNG image, up to 5 MiB")}</label>
       <input id={fileId} type="file" accept="image/jpeg,image/png" aria-label={label+" upload file"} className="block w-full text-sm" disabled={query.loading||!!query.error||!selectedCamera||uploading} onChange={upload}/>
       <p className="text-xs text-[#526f79]">{t("Ảnh được lưu riêng tư trong khu nuôi và tự chọn sau khi tải lên.","The image stays private in this area and is selected after upload.")}</p>
       {uploading&&<p role="status" className="text-sm">{t("Đang tải ảnh lên…","Uploading image…")}</p>}
       {uploadError&&<p role="alert" className="text-sm text-red-700">{uploadError}</p>}
     </div>
   </details>
 </div>;
}
