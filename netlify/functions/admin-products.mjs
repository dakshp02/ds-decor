import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "./lib/firebase-admin.mjs";
import { requireAdmin } from "./lib/auth.mjs";
import {
  jsonResponse,
  methodNotAllowed,
  serverErrorResponse
} from "./lib/responses.mjs";

function parseBody(event) {
  try {
    return JSON.parse(event.body || "{}");
  } catch {
    return null;
  }
}

function validateProduct(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return "A product object is required.";
  }

  const name = typeof input.name === "string" ? input.name.trim() : "";
  const category = typeof input.category === "string" ? input.category.trim() : "";
  const price = Number(input.price);
  const description = typeof input.description === "string" ? input.description.trim() : "";
  const image = typeof input.image === "string" ? input.image.trim() : "";

  if (!name || name.length > 180) return "Product name is required (maximum 180 characters).";
  if (!category || category.length > 100) return "A valid product category is required.";
  if (!Number.isFinite(price) || price < 0 || price > 100000000) return "A valid product price is required.";
  if (description.length > 5000) return "Product description is too long.";
  if (image && (!/^https:\/\//i.test(image) || image.length > 2048)) return "Product image must be a valid HTTPS URL.";

  return {
    name,
    category,
    price,
    featured: input.featured === true,
    description,
    image
  };
}

export default async function handler(event) {
  if (!["GET", "POST", "PUT", "DELETE"].includes(event.httpMethod)) {
    return methodNotAllowed(["GET", "POST", "PUT", "DELETE"]);
  }

  const auth = await requireAdmin(event);
  if (auth.response) return auth.response;

  try {
    const db = getAdminDb();
    const collection = db.collection("products");
    const productId = event.queryStringParameters?.id;

    if (event.httpMethod === "GET") {
      const snapshot = await collection.get();
      return jsonResponse(200, {
        products: snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      });
    }

    if (event.httpMethod === "DELETE") {
      if (!productId || productId.length > 150) {
        return jsonResponse(400, { error: "A valid product id is required." });
      }
      const ref = collection.doc(productId);
      const existing = await ref.get();
      if (!existing.exists) return jsonResponse(404, { error: "Product not found." });
      await ref.delete();
      return jsonResponse(200, { success: true });
    }

    const input = parseBody(event);
    if (!input) return jsonResponse(400, { error: "Request body must be valid JSON." });
    const product = validateProduct(input);
    if (typeof product === "string") return jsonResponse(400, { error: product });

    if (event.httpMethod === "POST") {
      const ref = await collection.add({
        ...product,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      });
      return jsonResponse(201, { id: ref.id, success: true });
    }

    if (!productId || productId.length > 150) {
      return jsonResponse(400, { error: "A valid product id is required." });
    }
    const ref = collection.doc(productId);
    const existing = await ref.get();
    if (!existing.exists) return jsonResponse(404, { error: "Product not found." });
    await ref.update({
      ...product,
      updatedAt: FieldValue.serverTimestamp()
    });
    return jsonResponse(200, { id: productId, success: true });
  } catch (error) {
    console.error("Admin products function failed:", error?.message || "unknown error");
    return serverErrorResponse();
  }
}
