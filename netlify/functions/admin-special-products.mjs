import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "./lib/firebase-admin.mjs";
import { requireAdmin } from "./lib/auth.mjs";
import { jsonResponse, methodNotAllowed, serverErrorResponse } from "./lib/responses.mjs";
function bodyOf(e){try{return JSON.parse(e.body||"{}")}catch{return null}}
export default async function handler(event){
 if(!["GET","POST","PUT","DELETE"].includes(event.httpMethod)) return methodNotAllowed(["GET","POST","PUT","DELETE"]);
 const auth=await requireAdmin(event); if(auth.response)return auth.response;
 try{
  const col=getAdminDb().collection("specialProducts"), id=event.queryStringParameters?.id;
  if(event.httpMethod==="GET"){const s=await col.get();return jsonResponse(200,{products:s.docs.map(d=>({id:d.id,...d.data()}))})}
  if(event.httpMethod==="DELETE"){if(!id)return jsonResponse(400,{error:"Product id required."});const r=col.doc(id);if(!(await r.get()).exists)return jsonResponse(404,{error:"Product not found."});await r.delete();return jsonResponse(200,{success:true})}
  const x=bodyOf(event);if(!x)return jsonResponse(400,{error:"Invalid JSON body."});
  const name=String(x.name||"").trim(),description=String(x.description||""),image=String(x.image||"");
  if(!name||name.length>100||description.length>1000)return jsonResponse(400,{error:"Valid name and description are required."});
  if(image&&!/^https:\/\//i.test(image))return jsonResponse(400,{error:"Image must be an HTTPS URL."});
  const data={name,description,image,active:x.active===true,updatedAt:FieldValue.serverTimestamp()};
  if(event.httpMethod==="POST"){if(!image)return jsonResponse(400,{error:"An image is required."});const r=await col.add({...data,createdAt:FieldValue.serverTimestamp()});return jsonResponse(201,{id:r.id,success:true})}
  if(!id)return jsonResponse(400,{error:"Product id required."});const r=col.doc(id);if(!(await r.get()).exists)return jsonResponse(404,{error:"Product not found."});await r.update(data);return jsonResponse(200,{id,success:true});
 }catch(e){console.error("Admin special products failed:",e?.message);return serverErrorResponse()}
}
