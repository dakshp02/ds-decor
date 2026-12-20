const CART_KEY = "dsDecoartCart";

export function getCart() {
  try {
    const cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(cart) ? cart : [];
  } catch {
    return [];
  }
}

export function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartCount();
}

export function addToCart(product, quantity = 1) {
  if (!product || !product.productId) return;
  const cart = getCart();
  const existing = cart.find((item) => item.productId === product.productId);
  if (existing) {
    existing.quantity = Number(existing.quantity || 0) + quantity;
  } else {
    cart.push({
      productId: product.productId,
      name: product.name || "Untitled Gift",
      category: product.category || "Customized Gift",
      image: product.image || "",
      price: Number(product.price || 0),
      quantity
    });
  }
  saveCart(cart);
  return cart;
}

export function updateCartCount() {
  const count = getCart().reduce((total, item) => total + Number(item.quantity || 0), 0);
  document.querySelectorAll("[data-cart-count]").forEach((element) => {
    element.textContent = String(count);
    element.hidden = count === 0;
  });
}

export function setupCart() {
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
