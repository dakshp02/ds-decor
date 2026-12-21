import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "./lib/firebase-admin.mjs";
import { jsonResponse, methodNotAllowed, serverErrorResponse } from "./lib/responses.mjs";
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
export default async function handler(event){
 if(event.httpMethod!=="POST")return methodNotAllowed(["POST"]);
 try{
  const x=JSON.parse(event.body||"{}"),customer=x.customer||{},address=x.address||{},items=Array.isArray(x.products)?x.products:[];
  if(!customer.name||!/^[6-9]\d{9}$/.test(String(customer.phone||""))||!address.line1||!address.city||!address.state||!/^\d{6}$/.test(String(address.pincode||"")))return jsonResponse(400,{error:"Please provide valid customer and delivery details."});
  if(!items.length||items.length>30)return jsonResponse(400,{error:"Your cart is empty or contains too many items."});
  const db=getAdminDb(),result=await db.runTransaction(async tx=>{
   const productRefs=items.map(i=>db.collection("products").doc(String(i.id||"")));
   const productSnaps=await Promise.all(productRefs.map(r=>tx.get(r)));
   let subtotal=0;const products=[];
   productSnaps.forEach((s,i)=>{const qty=Number(items[i].quantity||1);if(!s.exists||s.data().available===false)throw new Error("A product in your cart is no longer available.");if(!Number.isInteger(qty)||qty<1||qty>99)throw new Error("Invalid product quantity.");const p=s.data(),price=Number(p.price);if(!Number.isFinite(price)||price<0)throw new Error("A product has an invalid price.");subtotal+=price*qty;products.push({id:s.id,name:p.name||"Product",category:p.category||"Gift",image:p.image||"",price,quantity:qty,lineTotal:price*qty})});
   let discount=0,coupon=null,couponRef=null,couponData=null;
   const code=String(x.couponCode||"").trim().toUpperCase();
   if(code){const qs=await tx.get(db.collection("coupons").where("code","==",code));if(qs.empty)throw new Error("Coupon is invalid.");couponRef=qs.docs[0].ref;couponData=qs.docs[0].data();const c=couponData,now=today();if(c.active===false||(c.startDate&&now<c.startDate)||(c.expiryDate&&now>c.expiryDate))throw new Error("This coupon is not currently active.");if(Number(c.usageLimit||0)>0&&Number(c.usageCount||0)>=Number(c.usageLimit))throw new Error("This coupon has reached its usage limit.");if(subtotal<Number(c.minimumOrder||0))throw new Error("Your order does not meet this coupon's minimum value.");discount=c.discountType==="fixed"?Number(c.discountValue):subtotal*Number(c.discountValue)/100;if(c.discountType==="percentage"&&Number(c.maximumDiscount||0)>0)discount=Math.min(discount,Number(c.maximumDiscount));discount=Math.min(subtotal,Math.max(0,discount));coupon={id:qs.docs[0].id,code:c.code,discountType:c.discountType,discountValue:c.discountValue,discountAmount:discount};}
   const total=Math.max(0,subtotal-discount),orderId="DS-"+Date.now(),ref=db.collection("orders").doc();
   const order={orderId,customer:{name:String(customer.name).trim(),phone:String(customer.phone),email:String(customer.email||"").trim()},address:{line1:String(address.line1).trim(),line2:String(address.line2||"").trim(),city:String(address.city).trim(),state:String(address.state).trim(),pincode:String(address.pincode),instructions:String(address.instructions||"").trim()},notes:String(x.notes||""),deliveryDate:String(x.deliveryDate||""),product:products[0],products,pricing:{subtotal,discount,delivery:null,total},coupon,orderStatus:"Pending",paymentStatus:"Pending",createdAt:FieldValue.serverTimestamp()};
   tx.set(ref,order);if(couponRef)tx.update(couponRef,{usageCount:Number(couponData.usageCount||0)+1});return {id:ref.id,order};
  });
  return jsonResponse(201,{success:true,id:result.id,order:result.order});
 }catch(e){const msg=e?.message||"";if(/Coupon|cart|product|quantity|order|valid|delivery|customer|minimum|invalid|active|limit/i.test(msg))return jsonResponse(400,{error:msg});console.error("Checkout API failed:",msg);return serverErrorResponse()}
}