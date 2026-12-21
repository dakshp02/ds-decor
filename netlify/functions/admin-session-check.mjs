import { requireAdmin } from "./lib/auth.mjs";
import { jsonResponse, methodNotAllowed, serverErrorResponse } from "./lib/responses.mjs";

export async function handler(event) {
  if (event.httpMethod !== "GET") {
    return methodNotAllowed(["GET"]);
  }

  try {
    const auth = await requireAdmin(event);
    if (auth.response) return auth.response;

    return jsonResponse(200, {
      authenticated: true,
      uid: auth.user.uid
    });
  } catch (error) {
    console.error("Admin session check failed:", error);
    return serverErrorResponse();
  }
}
