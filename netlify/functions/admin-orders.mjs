import { getAdminDb } from "./lib/firebase-admin.mjs";
import { requireAdmin } from "./lib/auth.mjs";
import { jsonResponse, methodNotAllowed, serverErrorResponse } from "./lib/responses.mjs";
function bodyOf(e){try{return JSON.parse(e.body||"{}")}catch{return null}}
export default async function handler(event){
 if(!["GET","PUT","DELETE"].includes(event.httpMethod))return methodNotAllowed(["GET","PUT","DELETE"]);
 const auth=await requireAdmin(event);if(auth.response)return auth.response;
 try{
  const col=getAdminDb().collection("orders"),id=event.queryStringParameters?.id;
  if(event.httpMethod==="GET"){const s=await col.get();return jsonResponse(200,{orders:s.docs.map(d=>({id:d.id,...d.data()}))})}
  if(!id)return jsonResponse(400,{error:"Order id required."});const ref=col.doc(id),snap=await ref.get();if(!snap.exists)return jsonResponse(404,{error:"Order not found."});
  if(event.httpMethod==="DELETE"){await ref.delete();return jsonResponse(200,{success:true})}
  const x=bodyOf(event);if(!x)return jsonResponse(400,{error:"Invalid JSON body."});
  const update={};
  if(typeof x.orderStatus==="string"&&["Pending","Confirmed","Processing","Shipped","Delivered","Cancelled"].includes(x.orderStatus))update.orderStatus=x.orderStatus;
  if(x.deliveryCharge!==undefined){const n=Number(x.deliveryCharge);if(!Number.isFinite(n)||n<0)return jsonResponse(400,{error:"Invalid delivery charge."});const old=snap.data(),subtotal=Number(old.pricing?.subtotal||0),discount=Number(old.pricing?.discount||old.coupon?.discountAmount||0);update.pricing={...(old.pricing||{}),delivery:n,total:Math.max(0,subtotal-discount)+n};update.deliveryChargeStatus="Confirmed";}
  if(!Object.keys(update).length)return jsonResponse(400,{error:"No valid order changes supplied."});
  await ref.update(update);return jsonResponse(200,{success:true});
 }catch(e){console.error("Admin orders failed:",e?.message);return serverErrorResponse()}
}
