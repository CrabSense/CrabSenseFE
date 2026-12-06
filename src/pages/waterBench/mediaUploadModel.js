import {requireId} from "./operationModel.js";

export const maxImageBytes=5*1024*1024;
const imageTypes=["image/jpeg","image/png"];

export function privateImagePayload(file,cameraId,cameras){
 requireId(cameraId);
 if(!Array.isArray(cameras)||!cameras.some(c=>c.id===cameraId))throw new Error("Select a camera in this area");
 if(!file||!imageTypes.includes(file.type)||!Number.isInteger(file.size)||file.size<1||file.size>maxImageBytes)
   throw new Error("Use a JPEG or PNG image between 1 byte and 5 MiB");
 const body=new FormData();
 body.append("file",file,file.name);
 body.append("category","image");
 body.append("deviceId",cameraId);
 body.append("relatedEntityType","device");
 body.append("relatedEntityId",cameraId);
 body.append("sharePublic","false");
 return body;
}

export function verifyUploadedImage(value,cameraId){
 requireId(value?.id);
 if(value.category!=="image"||value.isShared!==false||value.deviceId!==cameraId||
   value.relatedEntityType!=="device"||value.relatedEntityId!==cameraId||value.boxId!=null||value.crabId!=null||
   !imageTypes.includes(value.contentType)||!Number.isInteger(value.sizeBytes)||value.sizeBytes<1||value.sizeBytes>maxImageBytes)
   throw new Error("Uploaded image does not match the selected private camera scope");
 return value;
}
