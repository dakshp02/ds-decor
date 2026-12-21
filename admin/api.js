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


export async function uploadAdminImage(file, folder = "products") {
  if (!(file instanceof File) || !["image/jpeg","image/png","image/webp","image/gif"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error("Choose a JPG, PNG, WEBP or GIF image smaller than 5 MB.");
  }
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
  });
  const ext = ({ "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp", "image/gif":"gif" })[file.type];
  return adminApi("/.netlify/functions/admin-image", {
    method: "POST",
    body: { path: folder + "/" + crypto.randomUUID() + "." + ext, contentType: file.type, data }
  });
}

export async function deleteAdminImage(path) {
  if (!path) return;
  return adminApi("/.netlify/functions/admin-image", { method: "DELETE", body: { path } });
}
