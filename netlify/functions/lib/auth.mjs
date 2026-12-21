import { getAdminAuth } from "./firebase-admin.mjs";
import {
  forbiddenResponse,
  jsonResponse,
  unauthorizedResponse
} from "./responses.mjs";

/**
 * Verifies a Firebase ID token and restricts access to the configured admin UID.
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

  const expectedUid = process.env.ADMIN_UID;
  if (!expectedUid) {
    console.error("ADMIN_UID is not configured.");
    return { response: jsonResponse(500, { error: "Server configuration error." }) };
  }

  try {
    const decodedToken = await getAdminAuth().verifyIdToken(match[1], true);

    if (decodedToken.uid !== expectedUid) {
      return { response: forbiddenResponse() };
    }

    return { user: decodedToken };
  } catch (error) {
    console.warn("Admin token verification failed:", error?.code || "unknown");
    return { response: unauthorizedResponse() };
  }
}
