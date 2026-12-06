import {analytes,requireId} from "./operationModel.js";

export function liveCaptureScope(control){
 const status=control?.status,prompt=status?.operatorPrompt;
 if(prompt?.action!=="image"||!Number.isInteger(prompt.channel)||prompt.channel<1||prompt.channel>3||
   prompt.analyte!==analytes[prompt.channel-1]||!Number.isInteger(prompt.captureId)||prompt.captureId<1||prompt.captureId>65536||
   !/^[0-9a-f]{16}$/.test(status.gatewayBootId??"")||!/^[0-9a-f]{16}$/.test(status.activeBatch??"")||prompt.batchId!==status.activeBatch)return null;
 try{requireId(control.stationId);requireId(status.connection);requireId(prompt.promptId);}catch{return null;}
 const saved=(status.savedCaptures??[]).filter(c=>c.captureId===prompt.captureId&&c.analyte===prompt.analyte);
 if(saved.length!==1||typeof saved[0].sessionId!=="string"||!saved[0].sessionId)return null;
 const scope={stationId:control.stationId,bootId:status.gatewayBootId,firmwareBatchId:status.activeBatch,
   connectionId:status.connection,promptId:prompt.promptId,sessionId:saved[0].sessionId,analyte:prompt.analyte,captureId:prompt.captureId};
 return {...scope,key:JSON.stringify(scope)};
}

// Live preview uses persisted media receipts before an AI assessment exists.
// Never substitute a different channel, session, capture or a public media URL.
export function liveCaptureReceipt(scope,receipts){
 if(!scope||receipts?.stationId!==scope.stationId||receipts.bootId!==scope.bootId||receipts.batchId!==scope.firmwareBatchId||
   receipts.inventoryComplete!==true||receipts.receiptBasis!=="persisted_backend_evidence"||!Array.isArray(receipts.items)||receipts.total!==receipts.items.length)
   throw new Error("Live capture receipt scope mismatch");
 const matching=receipts.items.filter(r=>r.kind==="media"&&r.connectionId===scope.connectionId&&r.analyte===scope.analyte&&r.sessionId===scope.sessionId&&r.captureId===scope.captureId);
 if(matching.length===0)return null;
 if(matching.length!==1)throw new Error("Live capture receipt is ambiguous");
 const receipt=matching[0];
 if(receipt.evidenceKind!=="jpeg"||receipt.privateMediaMetadataPresent!==true||!/^[0-9a-f]{64}$/.test(receipt.sha256??""))throw new Error("Live capture private image evidence is incomplete");
 requireId(receipt.receiptId);requireId(receipt.mediaId);
 return receipt;
}
