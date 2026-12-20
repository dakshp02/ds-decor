import { collection, getDocs } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { db } from "./firebase.js";

const grid = document.querySelector("#specialProductsGrid");

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[character]);
}

function shortDescription(value, limit = 150) {
  const description = String(value || "A custom creation from D's Decoart.");
  return description.length > limit ? description.slice(0, limit - 3) + "..." : description;
}

async function loadSpecialProducts() {
  if (!grid) return;
  try {
    const snapshot = await getDocs(collection(db, "specialProducts"));
    const products = snapshot.docs
      .map(item => ({ id: item.id, ...item.data() }))
      .filter(item => item.active === true);

    if (!products.length) {
      grid.innerHTML = '<div class="message-box">Our special creations will be showcased here soon. Please check back later.</div>';
      return;
    }

    grid.innerHTML = products.map(item => {
      const name = escapeHtml(item.name || "Special creation");
      const description = escapeHtml(shortDescription(item.description));
      const image = escapeHtml(item.image || "https://placehold.co/900x700/f8f8f8/e91e63?text=DS+Decor");
      return `<article class="special-product-card">
        <img src="${image}" alt="${name}" loading="lazy">
        <div class="special-product-body">
          <h3>${name}</h3>
          <p>${description}</p>
          <span class="special-request-label">Available on special request</span>
        </div>
      </article>`;
    }).join("");
  } catch (error) {
    console.error("Error loading special creations:", error);
    grid.innerHTML = '<div class="message-box">We could not load the special creations right now. Please try again later.</div>';
  }
}

const navToggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelector("#navLinks");
if (navToggle && navLinks) {
  navToggle.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });
}

loadSpecialProducts();
