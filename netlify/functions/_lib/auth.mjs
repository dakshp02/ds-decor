import { getAuth } from "firebase-admin/auth";

const ADMIN_UID = process.env.ADMIN_UID;

export async function requireAdmin(request) {
  if (!ADMIN_UID) {
    throw new Error("ADMIN_UID is not configured on the server.");
  }

  const header = request.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { ok: false, status: 401, error: "Authentication required." };
  }

  try {
    const decoded = await getAuth().verifyIdToken(match[1]);
    if (decoded.uid !== ADMIN_UID) {
      return { ok: false, status: 403, error: "Admin access denied." };
    }
    return { ok: true, user: decoded };
  } catch {
    return { ok: false, status: 401, error: "Invalid or expired session." };
  }
}

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
