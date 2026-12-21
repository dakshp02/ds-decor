import { getAdminAuth } from "./firebase-admin.mjs";
import {
  forbiddenResponse,
  jsonResponse,
  unauthorizedResponse
} from "./responses.mjs";

/**
 * Verifies a Firebase ID token and restricts access to explicitly configured admin UIDs.
 * ADMIN_UID accepts one UID or a comma-separated list of UIDs.
 * Never trust a UID, email, role, or admin flag supplied in the request body.
 */
export async function requireAdmin(event) {
  const authorization = event.headers?.authorization
    || event.headers?.Authorization
    || "";

  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { response: unauthorizedResponse() };
  }

  const allowedUids = (process.env.ADMIN_UID || "")
    .split(",")
    .map((uid) => uid.trim())
    .filter(Boolean);

  if (!allowedUids.length) {
    console.error("ADMIN_UID is not configured.");
    return { response: jsonResponse(500, { error: "Server configuration error." }) };
  }

  try {
    const decodedToken = await getAdminAuth().verifyIdToken(match[1], true);

    if (!allowedUids.includes(decodedToken.uid)) {
      return { response: forbiddenResponse() };
    }

    return { user: decodedToken };
  } catch (error) {
    console.warn("Admin token verification failed:", error?.code || "unknown");
    return { response: unauthorizedResponse() };
  }
}
