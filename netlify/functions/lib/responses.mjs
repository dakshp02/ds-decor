export function jsonResponse(statusCode, body, extraHeaders = {}) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders
    },
    body: JSON.stringify(body)
  };
}

export function methodNotAllowed(allowedMethods) {
  return jsonResponse(
    405,
    { error: "Method not allowed." },
    { Allow: allowedMethods.join(", ") }
  );
}

export function unauthorizedResponse() {
  return jsonResponse(401, { error: "Authentication required." });
}

export function forbiddenResponse() {
  return jsonResponse(403, { error: "You are not authorized to perform this operation." });
}

export function serverErrorResponse() {
  return jsonResponse(500, { error: "An unexpected server error occurred." });
}
