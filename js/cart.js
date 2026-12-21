const CART_KEY = "dsDecoartCart";
let floatingCartCollapseTimer = null;

function normalizeCart(cart) {
  if (!Array.isArray(cart)) return [];
  const normalized = new Map();

  cart.forEach((item) => {
    if (!item || typeof item !== "object" || !item.productId) return;
    const price = Number(item.price);
    const quantity = Number(item.quantity);
    if (!Number.isFinite(price) || price < 0 || !Number.isFinite(quantity) || quantity < 1) return;

    const productId = String(item.productId);
    const safeQuantity = Math.min(99, Math.floor(quantity));
    const existing = normalized.get(productId);
    if (existing) {
      existing.quantity = Math.min(99, existing.quantity + safeQuantity);
      return;
    }

    normalized.set(productId, {
      productId,
      name: String(item.name || "Untitled Gift"),
      category: String(item.category || "Customized Gift"),
      image: String(item.image || ""),
      price,
      quantity: safeQuantity
    });
  });

  return [...normalized.values()];
}

export function getCart() {
  try {
    return normalizeCart(JSON.parse(localStorage.getItem(CART_KEY) || "[]"));
  } catch {
    return [];
  }
}

export function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(normalizeCart(cart)));
  updateCartCount();
}

export function addToCart(product, quantity = 1) {
  if (!product || !product.productId) return;
  const price = Number(product.price);
  const safeQuantity = Number(quantity);
  if (!Number.isFinite(price) || price < 0 || !Number.isFinite(safeQuantity) || safeQuantity < 1) return;
  quantity = Math.min(99, Math.floor(safeQuantity));
  const cart = getCart();
  const existing = cart.find((item) => item.productId === product.productId);
  if (existing) {
    existing.quantity = Math.min(99, Number(existing.quantity || 0) + quantity);
  } else {
    cart.push({
      productId: product.productId,
      name: product.name || "Untitled Gift",
      category: product.category || "Customized Gift",
      image: product.image || "",
      price,
      quantity
    });
  }
  saveCart(cart);
  revealFloatingCart();
  return cart;
}

export function updateCartCount() {
  const cart = getCart();
  const count = cart.reduce((total, item) => total + Number(item.quantity || 0), 0);
  const subtotal = cart.reduce((total, item) => total + Number(item.price || 0) * Number(item.quantity || 0), 0);

  document.querySelectorAll("[data-cart-count]").forEach((element) => {
    element.textContent = String(count);
    element.hidden = count === 0;
  });

  const floatingCart = document.querySelector("#floatingCartBar");
  if (floatingCart) {
    floatingCart.hidden = count === 0;
    floatingCart.querySelector("[data-floating-count]").textContent = String(count);
    floatingCart.querySelector("[data-floating-label]").textContent = count === 1 ? "1 item" : String(count) + " items";
    floatingCart.querySelector("[data-floating-total]").textContent = "₹" + subtotal.toLocaleString("en-IN");
  }
}

function revealFloatingCart() {
  const bar = document.querySelector("#floatingCartBar");
  if (!bar) return;
  bar.classList.add("is-expanded");
  if (floatingCartCollapseTimer) window.clearTimeout(floatingCartCollapseTimer);
  floatingCartCollapseTimer = window.setTimeout(() => {
    if (!bar.matches(":hover")) bar.classList.remove("is-expanded");
  }, 3200);
}

function createFloatingCart() {
  if (document.querySelector("#floatingCartBar") || window.location.pathname.endsWith("/cart.html")) return;

  const bar = document.createElement("a");
  bar.id = "floatingCartBar";
  bar.className = "floating-cart-bar";
  bar.href = "cart.html";
  bar.setAttribute("aria-label", "View your shopping cart");
  bar.hidden = true;
  bar.innerHTML = `
    <span class="floating-cart-icon" aria-hidden="true">🛒<span data-floating-count>0</span></span>
    <span class="floating-cart-copy"><strong data-floating-label>0 items</strong><small>View your cart</small></span>
    <strong class="floating-cart-total" data-floating-total>₹0</strong>
    <span class="floating-cart-arrow" aria-hidden="true">›</span>
  `;
  document.body.appendChild(bar);
}

export function setupCart() {
  createFloatingCart();
  updateCartCount();
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-add-to-cart]");
    if (!button) return;
    const product = {
      productId: button.dataset.productId,
      name: button.dataset.productName,
      category: button.dataset.productCategory,
      image: button.dataset.productImage,
      price: Number(button.dataset.productPrice || 0)
    };
    addToCart(product);
    const original = button.textContent;
    button.textContent = "Added";
    button.disabled = true;
    window.setTimeout(() => {
      button.textContent = original;
      button.disabled = false;
    }, 1100);
  });
}
