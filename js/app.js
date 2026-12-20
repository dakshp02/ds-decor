import {
  collection,
  getDocs,
  query,
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { db } from "./firebase.js";
import { setupCart } from "./cart.js";

setupCart();

const navToggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelector("#navLinks");
const featuredProductGrid = document.querySelector("#featuredProductGrid");
const latestProductGrid = document.querySelector("#latestProductGrid");
const newsletterForm = document.querySelector(".newsletter-form");

if (navToggle && navLinks) {
  navToggle.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });
}

if (newsletterForm) {
  newsletterForm.addEventListener("submit", (event) => {
    event.preventDefault();
    newsletterForm.reset();
    alert("Thank you for subscribing to D's Decoart updates.");
  });
}

async function loadHomeProducts() {
  if (!featuredProductGrid && !latestProductGrid) {
    return;
  }

  try {
    const products = await getAvailableProducts();
    const featuredProducts = products.filter((product) => product.featured).slice(0, 4);
    const latestProducts = sortByNewest(products).slice(0, 4);

    renderProductList(
      featuredProductGrid,
      featuredProducts.length ? featuredProducts : products.slice(0, 4),
      "No featured products found. Mark products with featured: true in Firestore."
    );

    renderProductList(
      latestProductGrid,
      latestProducts,
      "No products found. Add products in Firestore to show latest arrivals."
    );
  } catch (error) {
    console.error("Error loading home products:", error);
    showMessage(featuredProductGrid, "Could not load featured products. Check Firebase and Firestore rules.");
    showMessage(latestProductGrid, "Could not load latest products. Check Firebase and Firestore rules.");
  }
}

async function getAvailableProducts() {
  const productsQuery = query(collection(db, "products"));
  const querySnapshot = await getDocs(productsQuery);

  return querySnapshot.docs
    .map((documentSnapshot) => ({
      productId: documentSnapshot.id,
      ...documentSnapshot.data(),
    }))
    .filter((product) => product.available !== false);
}

function sortByNewest(products) {
  return [...products].sort((firstProduct, secondProduct) => {
    const firstDate = getDateValue(firstProduct.createdAt);
    const secondDate = getDateValue(secondProduct.createdAt);

    return secondDate - firstDate;
  });
}

function getDateValue(value) {
  if (!value) {
    return 0;
  }

  if (typeof value.toMillis === "function") {
    return value.toMillis();
  }

  return new Date(value).getTime() || 0;
}

function renderProductList(container, products, emptyMessage) {
  if (!container) {
    return;
  }

  if (!products.length) {
    showMessage(container, emptyMessage);
    return;
  }

  container.innerHTML = products.map(createProductCard).join("");
}

function createProductCard(product) {
  const productId = encodeURIComponent(product.productId || product.id || "");
  const productName = escapeHtml(product.name || "Untitled Gift");
  const productCategory = escapeHtml(product.category || "Customized Gift");
  const productDescription = escapeHtml(
    getShortDescription(product.description || "Beautifully customized gift from D's Decoart.")
  );
  const productImage = escapeHtml(
    product.image || "https://placehold.co/900x700/f8f8f8/e91e63?text=DS+Decor"
  );
  const productPrice = Number(product.price || 0).toLocaleString("en-IN");

  return `
    <article class="product-card">
      <img
        class="product-image"
        src="${productImage}"
        alt="${productName}"
        loading="lazy"
      />
      <div class="product-card-body">
        <p class="product-category">${productCategory}</p>
        <h3 class="product-title">${productName}</h3>
        <p class="product-description">${productDescription}</p>
        <div class="product-footer">
          <span class="product-price">&#8377;${productPrice}</span>
          <div class="product-actions">
            <a class="btn btn-outline" href="product.html?id=${productId}">View Details</a>
            <button class="btn btn-primary" type="button" data-add-to-cart data-product-id="${productId}" data-product-name="${productName}" data-product-category="${productCategory}" data-product-image="${productImage}" data-product-price="${Number(product.price || 0)}">Add to Cart</button>
          </div>
        </div>
      </div>
    </article>
  `;
}

function getShortDescription(description) {
  if (description.length <= 95) {
    return description;
  }

  return `${description.slice(0, 92)}...`;
}

function showMessage(container, message) {
  if (!container) {
    return;
  }

  container.innerHTML = `<div class="message-box">${escapeHtml(message)}</div>`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

loadHomeProducts();


// =====================================================
// HERO CORNER SPECIAL PRODUCTS SLIDESHOW
// =====================================================

async function loadHomeSpecialProducts() {
  const track = document.querySelector("#homeSpecialProducts");
  if (!track) return;

  try {
    const snapshot = await getDocs(collection(db, "specialProducts"));
    const products = snapshot.docs
      .map((item) => ({ id: item.id, ...item.data() }))
      .filter((product) => product.active === true);

    if (!products.length) {
      const showcase = track.closest(".hero-special-showcase");
      if (showcase) showcase.hidden = true;
      return;
    }

    track.innerHTML = products.map((product) => {
      const name = escapeHtml(product.name || "Special creation");
      const image = escapeHtml(product.image || "https://placehold.co/900x700/f8f8f8/e91e63?text=DS+Decor");
      return `<a class="hero-special-slide" href="special-products.html">
        <img src="${image}" alt="${name}" loading="lazy">
        <span class="hero-special-product-name">${name}</span>
      </a>`;
    }).join("");

    let currentIndex = 0;
    const slides = [...track.querySelectorAll(".hero-special-slide")];
    const showSlide = (index) => {
      currentIndex = (index + slides.length) % slides.length;
      track.scrollTo({
        left: currentIndex * track.clientWidth,
        behavior: "smooth"
      });
    };

    document.querySelector("#specialPrev")?.addEventListener("click", () => showSlide(currentIndex - 1));
    document.querySelector("#specialNext")?.addEventListener("click", () => showSlide(currentIndex + 1));

    if (slides.length > 1) {
      let autoplay = window.setInterval(() => showSlide(currentIndex + 1), 4000);
      const showcase = track.closest(".hero-special-showcase");
      showcase?.addEventListener("mouseenter", () => window.clearInterval(autoplay));
      showcase?.addEventListener("mouseleave", () => {
        window.clearInterval(autoplay);
        autoplay = window.setInterval(() => showSlide(currentIndex + 1), 4000);
      });
      track.addEventListener("scroll", () => {
        currentIndex = Math.round(track.scrollLeft / track.clientWidth);
      });
    } else {
      document.querySelector("#specialPrev")?.setAttribute("hidden", "");
      document.querySelector("#specialNext")?.setAttribute("hidden", "");
    }
  } catch (error) {
    console.error("Error loading homepage special creations:", error);
    const showcase = track.closest(".hero-special-showcase");
    if (showcase) showcase.hidden = true;
  }
}

loadHomeSpecialProducts();
