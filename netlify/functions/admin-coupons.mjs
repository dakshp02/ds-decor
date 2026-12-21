import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "./lib/firebase-admin.mjs";
import { requireAdmin } from "./lib/auth.mjs";
import { jsonResponse, methodNotAllowed, serverErrorResponse } from "./lib/responses.mjs";

function bodyOf(event) { try { return JSON.parse(event.body || "{}"); } catch { return null; } }
function validate(x) {
  if (!x || typeof x !== "object" || Array.isArray(x)) return "A coupon object is required.";
  const code = String(x.code || "").trim().toUpperCase();
  const discountType = x.discountType;
  const discountValue = Number(x.discountValue);
  const minimumOrder = Number(x.minimumOrder || 0);
  const maximumDiscount = Number(x.maximumDiscount || 0);
  const usageLimit = Number(x.usageLimit || 0);
  if (!/^[A-Z0-9]{1,30}$/.test(code)) return "Coupon code must contain 1–30 letters or numbers.";
  if (!["fixed", "percentage"].includes(discountType)) return "Invalid discount type.";
  if (!Number.isFinite(discountValue) || discountValue <= 0 || (discountType === "percentage" && discountValue > 100)) return "Invalid discount value.";
  if ([minimumOrder, maximumimumDiscountFix(maximumDiscount), usageLimit].some(v => !Number.isFinite(v) || v < 0)) return "Coupon limits cannot be negative.";
  if (x.startDate && x.expiryDate && x.expiryDate < x.startDate) return "Expiry date cannot be before start date.";
  return { code, discountType, discountValue, minimumOrder, maximumDiscount: discountType === "percentage" ? maximumDiscount : 0, startDate: String(x.startDate || ""), expiryDate: String(x.expiryDate || ""), usageLimit: Math.floor(usageLimit), active: x.active !== false };
}
function maximumimumDiscountFix(v) { return v; }
export default async function handler(event) {
  if (!["GET","POST","PUT","DELETE"].includes(event.httpMethod)) return methodNotAllowed(["GET","POST","PUT","DELETE"]);
  const auth = await requireAdmin(event); if (auth.response) return auth.response;
  try {
    const col = getAdminDb().collection("coupons"), id = event.queryStringParameters?.id;
    if (event.httpMethod === "GET") { const snap = await col.get(); return jsonResponse(200,{coupons:snap.docs.map(d=>({id:d.id,...d.data()}))}); }
    if (event.httpMethod === "DELETE") { if (!id) return jsonResponse(400,{error:"Coupon id is required."}); const ref=col.doc(id); if (!(await ref.get()).exists) return jsonResponse(404,{error:"Coupon not found."}); await ref.delete(); return jsonResponse(200,{success:true}); }
    const input=bodyOf(event); if (!input) return jsonResponse(400,{error:"Invalid JSON body."}); const coupon=validate(input); if (typeof coupon==="string") return jsonResponse(400,{error:coupon});
    const duplicate=await col.where("code","==",coupon.code).get(); if (duplicate.docs.some(d=>d.id!==id)) return jsonResponse(409,{error:"Coupon code already exists."});
    if (event.httpMethod==="POST") { const ref=await col.add({...coupon,usageCount:0,createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()}); return jsonResponse(201,{id:ref.id,success:true}); }
    if (!id) return jsonResponse(400,{error:"Coupon id is required."}); const ref=col.doc(id); const old=await ref.get(); if (!old.exists) return jsonResponse(404,{error:"Coupon not found."});
    await ref.update({...coupon,usageCount:Number(old.data().usageCount||0),updatedAt:FieldValue.serverTimestamp()}); return jsonResponse(200,{id,success:true});
  } catch(e) { console.error("Admin coupons failed:",e?.message); return serverErrorResponse(); }
}
