import { auth } from "../js/firebase.js";

/**
 * Calls a same-origin protected Netlify Function with the current Firebase ID token.
 * The server remains responsible for verifying the token and exact admin UID.
 */
export async function adminApi(path, { method = "GET", body } = {}) {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Your admin session has expired. Please sign in again.");
  }

  const token = await user.getIdToken();
  const response = await fetch(path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" })
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("The server returned an invalid response.");
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Admin authorization failed. Please sign in again or contact the site owner.");
    }
    throw new Error(result.error || "The request could not be completed.");
  }

  return result;
}
