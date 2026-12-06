import {fileSha256} from "../../utils/sha256.js";
import {maxImageBytes} from "./mediaUploadModel.js";

export async function verifiedImageBlob(blob,expectedSha256){
 if(!/^[0-9a-f]{64}$/.test(expectedSha256??"")||!blob||
   !["image/jpeg","image/png"].includes(blob.type)||blob.size<1||blob.size>maxImageBytes)
   throw new Error("Verified sample image is unavailable");
 if(await fileSha256(blob)!==expectedSha256)throw new Error("Sample image does not match its saved evidence");
 return blob;
}
