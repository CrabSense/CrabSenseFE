import {useEffect,useState} from "react";
import waterBench from "../../services/waterBenchService";
import {verifiedImageBlob} from "./evidenceImageModel";

export default function EvidencePanel({proof,language,onClose}){
 const t=(vi,en)=>language==="en"?en:vi;
 const sample=proof.kind==="evidence"&&proof.data?.status==="estimate_review_required"?proof.data.image:null;
 const [preview,setPreview]=useState({url:"",error:"",loading:false});
 useEffect(()=>{
  const controller=new AbortController();let active=true,objectUrl;
  setPreview({url:"",error:"",loading:!!sample});
  if(sample)waterBench.image(sample.mediaId,controller.signal).then(blob=>verifiedImageBlob(blob,sample.sha256)).then(blob=>{
   if(active){objectUrl=URL.createObjectURL(blob);setPreview({url:objectUrl,error:"",loading:false});}
  }).catch(error=>{if(active)setPreview({url:"",error:error.message,loading:false});});
  return()=>{active=false;controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[sample]);
 return <section data-testid="evidence-panel" className="space-y-3 rounded-lg border border-[#c9dfd9] p-3">
  <div className="flex items-center justify-between gap-3"><h4 className="font-semibold">{proof.analyte} · {t("Bằng chứng đã lưu","Saved evidence")}</h4>
   <button type="button" onClick={onClose} className="rounded border px-3 py-1 text-sm">{t("Đóng","Close")}</button></div>
  {preview.loading&&<p role="status">{t("Đang kiểm tra ảnh mẫu…","Verifying sample image…")}</p>}
  {preview.error&&<p role="alert" className="text-red-700">{preview.error}</p>}
  {preview.url&&<figure className="space-y-2"><img src={preview.url} alt={proof.analyte+" sample image"} className="max-h-96 max-w-full rounded object-contain" onError={()=>setPreview({url:"",error:t("Không đọc được ảnh mẫu.","Cannot decode sample image."),loading:false})}/>
   <figcaption className="text-xs">{t("Ảnh khớp mã kiểm tra SHA-256 trong bằng chứng đã lưu.","Image matches the SHA-256 hash in the saved evidence.")}</figcaption></figure>}
  <details><summary className="cursor-pointer text-sm">{t("Chi tiết truy vết","Trace details")}</summary><pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-all rounded bg-[#edf6f5] p-3 text-xs">{JSON.stringify(proof.data,null,2)}</pre></details>
 </section>;
}
