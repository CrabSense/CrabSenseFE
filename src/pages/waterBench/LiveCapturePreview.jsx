import {useEffect,useState} from "react";
import waterBench from "../../services/waterBenchService";
import {verifiedImageBlob} from "./evidenceImageModel";
import {liveCaptureScope,liveCaptureReceipt} from "./liveCaptureModel";

export default function LiveCapturePreview({areaId,control,language,now,onReady}){
 const t=(vi,en)=>language==="en"?en:vi;
 const scope=liveCaptureScope(control),key=scope?.key??"";
 const [preview,setPreview]=useState({key:"",url:"",error:"",decoded:false});
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();let active=true,timer,objectUrl;
  setPreview({key,url:"",error:"",decoded:false});onReady({key,ready:false});
  const poll=async()=>{
   try{
    if(!scope)throw new Error("Live capture identity is incomplete");
    const receipts=await waterBench.receipts(areaId,scope,controller.signal);
    const receipt=liveCaptureReceipt(scope,receipts);
    if(!active)return;
    if(receipt){
     const blob=await waterBench.image(receipt.mediaId,controller.signal);
     await verifiedImageBlob(blob,receipt.sha256);
     if(!active)return;
     objectUrl=URL.createObjectURL(blob);setPreview({key,url:objectUrl,error:"",decoded:false});
     return; // Enable confirmation only after the browser also decodes this image.
    }
    setPreview({key,url:"",error:"",decoded:false});
   }catch(e){if(active)setPreview({key,url:"",error:e.status===404?"":e.message,decoded:false});}
   if(active&&scope)timer=setTimeout(poll,2000);
  };
  poll();
  return()=>{active=false;clearTimeout(timer);controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
  // The serialized key contains every identity field; polling must not restart
  // merely because the parent receives another observation of the same prompt.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[areaId,key,revision,onReady]);
 const current=preview.key===key?preview:{url:"",error:"",decoded:false};
 const observed=Date.parse(control?.status?.operatorPrompt?.observedAt),elapsed=Number.isFinite(observed)?Math.max(0,Math.floor((now-observed)/1000)):null;
 return <div data-testid="live-capture-preview" className="space-y-2">
  {!current.decoded&&<p role="status" className="text-sm">{t("Đang chờ đồng bộ và kiểm tra ảnh đúng mẫu…","Waiting for the matching sample image to synchronize and verify…")}{elapsed!==null?" "+elapsed+" s":""}</p>}
  {!current.decoded&&elapsed>=15&&<p className="text-sm text-amber-900">{t("Ảnh chưa sẵn sàng. Kiểm tra kết nối Kiosk; giao diện chưa gửi xác nhận ảnh.","The image is not ready. Check the Kiosk connection; no image confirmation has been sent.")}</p>}
  {current.error&&<p role="alert" className="text-sm text-red-700">{current.error}</p>}
  {current.url&&<figure className="space-y-2"><img key={key+current.url} src={current.url} alt={(scope?.analyte??"")+" current capture"} className="max-h-80 max-w-full rounded bg-white object-contain" onLoad={()=>{setPreview(p=>({...p,decoded:true}));onReady({key,ready:true});}} onError={()=>{setPreview(p=>({...p,url:"",decoded:false,error:t("Không đọc được ảnh mẫu.","Cannot decode sample image.")}));onReady({key,ready:false});}}/>
    {current.decoded&&<figcaption className="text-xs">{t("Ảnh đúng phiên, kênh và capture; SHA-256 đã khớp. Kiểm tra ảnh trước khi xác nhận.","Batch, channel, capture and SHA-256 match. Inspect the image before confirming.")}</figcaption>}</figure>}
  <button type="button" className="rounded border border-[#c9dfd9] bg-white px-3 py-1 text-sm" onClick={()=>{onReady({key,ready:false});setRevision(n=>n+1);}}>{t("Tải lại ảnh hiện tại","Reload current image")}</button>
 </div>;
}
