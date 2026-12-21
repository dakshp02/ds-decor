import { requireAdmin } from "./lib/auth.mjs";
import { jsonResponse, methodNotAllowed, serverErrorResponse } from "./lib/responses.mjs";
const base=()=>String(process.env.SUPABASE_URL||"").replace(/\/$/,"");
function config(){const url=base(),key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw new Error("Supabase server configuration missing");return {url,key}}
export default async function handler(event){
 if(!["POST","DELETE"].includes(event.httpMethod))return methodNotAllowed(["POST","DELETE"]);
 const auth=await requireAdmin(event);if(auth.response)return auth.response;
 try{
  const {url,key}=config();
  if(event.httpMethod==="DELETE"){
   const x=JSON.parse(event.body||"{}"),path=String(x.path||"");
   if(!/^(products|special-products)\/[a-zA-Z0-9._-]+$/.test(path))return jsonResponse(400,{error:"Invalid image path."});
   const r=await fetch(url+"/storage/v1/object/products/"+path,{method:"DELETE",headers:{apikey:key,Authorization:"Bearer "+key}});
   if(!r.ok&&r.status!==404)throw new Error("Supabase image deletion failed");return jsonResponse(200,{success:true});
  }
  const x=JSON.parse(event.body||"{}"),path=String(x.path||""),type=String(x.contentType||""),data=String(x.data||"");
  if(!/^(products|special-products)\/[a-zA-Z0-9._-]+$/.test(path))return jsonResponse(400,{error:"Invalid image path."});
  if(!["image/jpeg","image/png","image/webp","image/gif"].includes(type))return jsonResponse(400,{error:"Only JPG, PNG, WEBP and GIF images are allowed."});
  if(!/^data:image\/(jpeg|png|webp|gif);base64,/.test(data)||data.length>7_000_000)return jsonResponse(400,{error:"Invalid image or image exceeds 5 MB."});
  const bytes=Buffer.from(data.split(",")[1],"base64");if(bytes.length>5*1024*1024)return jsonResponse(400,{error:"Image exceeds 5 MB."});
  const r=await fetch(url+"/storage/v1/object/products/"+path,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":type,"x-upsert":"false"},body:bytes});
  if(!r.ok)throw new Error("Supabase image upload failed: "+r.status);
  return jsonResponse(201,{path,url:url+"/storage/v1/object/public/products/"+path});
 }catch(e){console.error("Admin image API failed:",e?.message);return serverErrorResponse()}
}