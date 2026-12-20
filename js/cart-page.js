import { getCart, saveCart, setupCart } from "./cart.js";
import { escapeHtml, formatPrice } from "./catalog.js";

setupCart();
const itemsContainer = document.querySelector("#cartItems");
const summary = document.querySelector("#cartSummary");

function renderCart() {
  const cart = getCart();
  document.querySelector("#cartItemCount").textContent = `${cart.reduce((sum, item) => sum + item.quantity, 0)} item(s) in your cart`;
  if (!cart.length) {
    itemsContainer.innerHTML = '<div class="message-box"><h2>Your cart is empty</h2><p>Add products from the shop to see them here.</p><a class="btn btn-primary" href="products.html">Browse Products</a></div>';
    summary.hidden = true;
    return;
  }
  itemsContainer.innerHTML = cart.map((item) => `
    <article class="cart-item">
      <img src="${escapeHtml(item.image || "https://placehold.co/160x160/f8f8f8/e91e63?text=Gift")}" alt="${escapeHtml(item.name)}">
      <div class="cart-item-info"><p class="product-category">${escapeHtml(item.category || "Gift")}</p><h2>${escapeHtml(item.name)}</h2><strong>${formatPrice(item.price)}</strong></div>
      <div class="cart-item-controls"><button type="button" data-decrease="${escapeHtml(item.productId)}" aria-label="Decrease quantity">−</button><span>${item.quantity}</span><button type="button" data-increase="${escapeHtml(item.productId)}" aria-label="Increase quantity">+</button><button class="cart-remove" type="button" data-remove="${escapeHtml(item.productId)}">Remove</button></div>
    </article>`).join("");
  const subtotal = cart.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
  document.querySelector("#cartSubtotal").textContent = formatPrice(subtotal).replace("&#8377;", "₹");
  // Always use cart mode so checkout reads the saved quantity, even for one product.
  document.querySelector("#cartCheckout").href = "checkout.html?cart=1";
  summary.hidden = false;
}
itemsContainer.addEventListener("click", (event) => {
  const id = event.target.dataset.increase || event.target.dataset.decrease || event.target.dataset.remove;
  if (!id) return;
  let cart = getCart();
  if (event.target.dataset.remove) cart = cart.filter((item) => item.productId !== id);
  else cart = cart.map((item) => item.productId === id ? { ...item, quantity: Math.max(1, Number(item.quantity) + (event.target.dataset.increase ? 1 : -1)) } : item);
  saveCart(cart);
  renderCart();
});
renderCart();