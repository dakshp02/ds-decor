import {
    doc,
    getDoc,
    collection,
    getDocs,
    runTransaction,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

import { db } from "./firebase.js";


/* =====================================================
                DOM ELEMENTS
===================================================== */

const checkoutItems =
    document.querySelector("#checkoutItems");

const subtotalElement =
    document.querySelector("#subtotal");

const totalElement =
    document.querySelector("#grandTotal");

const deliveryChargeElement =
    document.querySelector("#deliveryCharge");

const discountRow =
    document.querySelector("#discountRow");

const discountAmountElement =
    document.querySelector("#discountAmount");

const couponCodeInput =
    document.querySelector("#couponCode");

const applyCouponButton =
    document.querySelector("#applyCouponBtn");

const couponMessage =
    document.querySelector("#couponMessage");

const checkoutForm =
    document.querySelector("#checkoutForm");

const placeOrderButton =
    document.querySelector("#placeOrderBtn");

const termsAccepted =
    document.querySelector("#termsAccepted");


/* =====================================================
                STATE
===================================================== */

let currentProduct = null;

let currentProducts = [];

let subtotal = 0;

let appliedCoupon = null;

let discountAmount = 0;


/* =====================================================
                INITIALIZE CHECKOUT
===================================================== */

initializeCheckout();


async function initializeCheckout() {
    const params = new URLSearchParams(window.location.search);
    const cartMode = params.get("cart") === "1";

    try {
        if (cartMode) {
            const savedCart = JSON.parse(localStorage.getItem("dsDecoartCart") || "[]");
            if (!Array.isArray(savedCart) || !savedCart.length) {
                renderEmptyState("Your cart is empty.", "Please add products before checkout.");
                return;
            }

            const cartProducts = await Promise.all(savedCart.map(async (item) => {
                const product = await getProduct(item.productId);
                if (!product || product.available === false) return null;
                const quantity = Number(item.quantity);
                if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return null;
                return { ...product, quantity };
            }));

            if (cartProducts.some((product) => !product)) {
                renderEmptyState(
                    "Cart needs review.",
                    "One or more items are unavailable or have invalid cart details. Return to your cart, remove or update those items, and try again."
                );
                return;
            }

            currentProducts = cartProducts;
            if (!currentProducts.length) {
                renderEmptyState("Products unavailable.", "The items in your cart are no longer available.");
                return;
            }
        } else {
            const productId = getProductIdFromUrl();
            if (!productId) {
                renderEmptyState("No product selected.", "Please go back and choose a product.");
                return;
            }
            const product = await getProduct(productId);
            if (!product || product.available === false) {
                renderEmptyState("Product not found.", "The requested product is unavailable.");
                return;
            }
            currentProducts = [{ ...product, quantity: 1 }];
        }

        currentProduct = currentProducts[0];
        renderCheckoutProducts(currentProducts);
    } catch (error) {
        console.error("Unable to initialize checkout:", error);
        renderEmptyState("Something went wrong.", "Unable to load your order. Please try again.");
    }
}


/* =====================================================
                GET PRODUCT ID
===================================================== */

function getProductIdFromUrl() {

    const params =
        new URLSearchParams(
            window.location.search
        );


    return params.get(
        "id"
    );

}


/* =====================================================
                GET PRODUCT
===================================================== */

async function getProduct(
    productId
) {

    const reference =
        doc(
            db,
            "products",
            productId
        );


    const snapshot =
        await getDoc(
            reference
        );


    if (!snapshot.exists()) {
        return null;
    }

    const product = {
        productId: snapshot.id,
        ...snapshot.data()
    };
    const price = Number(product.price);

    if (!Number.isFinite(price) || price < 0) {
        return null;
    }

    return { ...product, price };

}


/* =====================================================
                RENDER PRODUCT
===================================================== */

function renderCheckoutProducts(products) {
    subtotal = products.reduce((sum, product) =>
        sum + Number(product.price || 0) * Number(product.quantity || 1), 0);

    checkoutItems.innerHTML = products.map((product) => {
        const price = Number(product.price || 0);
        const quantity = Number(product.quantity || 1);
        return `
        <div class="checkout-item">
            <img src="${escapeHtml(product.image || "")}" alt="${escapeHtml(product.name)}">
            <div class="checkout-item-info">
                <h3>${escapeHtml(product.name)}</h3>
                <p>${escapeHtml(product.category || "Gift")} · Qty: ${quantity}</p>
            </div>
            <div class="checkout-price">₹${(price * quantity).toLocaleString("en-IN")}</div>
        </div>`;
    }).join("");

    updateOrderSummary();
}


/* =====================================================
                UPDATE ORDER SUMMARY
===================================================== */

function updateOrderSummary() {

    const finalTotal =
        Math.max(
            0,
            subtotal - discountAmount
        );


    subtotalElement.textContent =
        formatCurrency(
            subtotal
        );


    discountAmountElement.textContent =
        `-${formatCurrency(
            discountAmount
        )}`;


    totalElement.textContent =
        formatCurrency(
            finalTotal
        );


    deliveryChargeElement.textContent =
        "To be confirmed on WhatsApp";


    if (discountAmount > 0) {

        discountRow.style.display =
            "flex";

    } else {

        discountRow.style.display =
            "none";

    }

}


/* =====================================================
                COUPON APPLY
===================================================== */

applyCouponButton.addEventListener(
    "click",
    applyCoupon
);


async function applyCoupon() {

    const code =
        couponCodeInput.value
            .trim()
            .toUpperCase();


    if (!code) {

        showCouponMessage(
            "Please enter a coupon code.",
            "error"
        );

        return;

    }


    if (!currentProduct) {

        showCouponMessage(
            "Product information is not available.",
            "error"
        );

        return;

    }


    try {

        applyCouponButton.disabled =
            true;

        applyCouponButton.textContent =
            "Checking...";


        const couponsSnapshot =
            await getDocs(
                collection(
                    db,
                    "coupons"
                )
            );


        let matchedCoupon = null;


        couponsSnapshot.forEach(
            (couponDocument) => {

                const coupon =
                    couponDocument.data();


                if (
                    String(
                        coupon.code || ""
                    ).toUpperCase() ===
                    code
                ) {

                    matchedCoupon = {

                        id:
                            couponDocument.id,

                        ...coupon

                    };

                }

            }
        );


        if (!matchedCoupon) {

            removeAppliedCoupon();

            showCouponMessage(
                "Invalid coupon code.",
                "error"
            );

            return;

        }


        const validation =
            validateCoupon(
                matchedCoupon
            );


        if (!validation.valid) {

            removeAppliedCoupon();

            showCouponMessage(
                validation.message,
                "error"
            );

            return;

        }


        const calculatedDiscount =
            calculateDiscount(
                matchedCoupon
            );


        if (
            calculatedDiscount <= 0
        ) {

            removeAppliedCoupon();

            showCouponMessage(
                "This coupon does not provide a discount for this order.",
                "error"
            );

            return;

        }


        appliedCoupon = {

            id:
                matchedCoupon.id,

            code:
                matchedCoupon.code,

            discountType:
                matchedCoupon.discountType,

            discountValue:
                Number(
                    matchedCoupon.discountValue || 0
                ),

            minimumOrder:
                Number(
                    matchedCoupon.minimumOrder || 0
                ),

            maximumDiscount:
                Number(
                    matchedCoupon.maximumDiscount || 0
                )

        };


        discountAmount =
            calculatedDiscount;


        updateOrderSummary();


        showCouponMessage(
            `${matchedCoupon.code} applied successfully. You saved ${formatCurrency(
                discountAmount
            )}.`,
            "success"
        );


        couponCodeInput.value =
            matchedCoupon.code;


    } catch (error) {

        console.error(
            "Unable to apply coupon:",
            error
        );


        showCouponMessage(
            "Unable to verify coupon. Please try again.",
            "error"
        );

    } finally {

        applyCouponButton.disabled =
            false;

        applyCouponButton.textContent =
            "Apply";

    }

}


/* =====================================================
                VALIDATE COUPON
===================================================== */

function validateCoupon(
    coupon
) {

    const today =
        getTodayDate();


    if (
        coupon.active === false
    ) {

        return {

            valid: false,

            message:
                "This coupon is currently inactive."

        };

    }


    if (
        coupon.startDate &&
        today < coupon.startDate
    ) {

        return {

            valid: false,

            message:
                "This coupon is not active yet."

        };

    }


    if (
        coupon.expiryDate &&
        today > coupon.expiryDate
    ) {

        return {

            valid: false,

            message:
                "This coupon has expired."

        };

    }


    const discountValue = Number(coupon.discountValue);
    const minimumOrderValue = Number(coupon.minimumOrder || 0);
    const maximumDiscountValue = Number(coupon.maximumDiscount || 0);

    if (
        !["percentage", "fixed"].includes(coupon.discountType) ||
        !Number.isFinite(discountValue) ||
        discountValue <= 0 ||
        (coupon.discountType === "percentage" && discountValue > 100) ||
        !Number.isFinite(minimumOrderValue) ||
        minimumOrderValue < 0 ||
        !Number.isFinite(maximumDiscountValue) ||
        maximumDiscountValue < 0
    ) {
        return {
            valid: false,
            message: "This coupon has invalid discount settings. Please contact the shop."
        };
    }

    const usageLimit =
        Number(
            coupon.usageLimit || 0
        );


    const usageCount =
        Number(
            coupon.usageCount || 0
        );

    if (
        !Number.isFinite(usageLimit) ||
        usageLimit < 0 ||
        !Number.isFinite(usageCount) ||
        usageCount < 0
    ) {
        return {
            valid: false,
            message: "This coupon has invalid usage settings. Please contact the shop."
        };
    }

    if (
        usageLimit > 0 &&
        usageCount >= usageLimit
    ) {

        return {

            valid: false,

            message:
                "This coupon has reached its usage limit."

        };

    }


    const minimumOrder =
        Number(
            coupon.minimumOrder || 0
        );


    if (
        subtotal < minimumOrder
    ) {

        return {

            valid: false,

            message:
                `Minimum order value for this coupon is ${formatCurrency(
                    minimumOrder
                )}.`

        };

    }


    return {

        valid: true

    };

}


/* =====================================================
                CALCULATE DISCOUNT
===================================================== */

function calculateDiscount(
    coupon
) {
    return calculateDiscountForSubtotal(coupon, subtotal);
}

function calculateDiscountForSubtotal(coupon, orderSubtotal) {

    const value =
        Number(
            coupon.discountValue || 0
        );


    let discount = 0;


    if (
        coupon.discountType ===
        "percentage"
    ) {

        discount =
            orderSubtotal *
            (value / 100);


        const maximumDiscount =
            Number(
                coupon.maximumDiscount || 0
            );


        if (
            maximumDiscount > 0 &&
            discount > maximumDiscount
        ) {

            discount =
                maximumDiscount;

        }

    } else if (
        coupon.discountType ===
        "fixed"
    ) {

        discount =
            value;

    }


    return Math.min(
        Math.max(
            0,
            discount
        ),
        orderSubtotal
    );

}


/* =====================================================
                REMOVE COUPON
===================================================== */

function removeAppliedCoupon() {

    appliedCoupon =
        null;


    discountAmount =
        0;


    updateOrderSummary();

}


/* =====================================================
                COUPON MESSAGE
===================================================== */

function showCouponMessage(
    message,
    type
) {

    couponMessage.textContent =
        message;


    couponMessage.className =
        `coupon-message ${type}`;

}


/* =====================================================
                CHECKOUT SUBMIT
===================================================== */

checkoutForm.addEventListener(
    "submit",
    submitOrder
);


async function submitOrder(
    event
) {

    event.preventDefault();


    /* =====================================================
                    TERMS CHECK
    ===================================================== */

    if (
        !termsAccepted.checked
    ) {

        alert(
            "Please accept the Terms & Conditions before placing your order."
        );


        termsAccepted.focus();

        return;

    }


    if (!currentProduct) {

        alert(
            "Product information is missing."
        );

        return;

    }


    /* =====================================================
                    CUSTOMER DATA
    ===================================================== */

    const customer = {

        name:
            document
                .querySelector("#customerName")
                .value
                .trim(),

        phone:
            document
                .querySelector("#customerPhone")
                .value
                .trim(),

        email:
            document
                .querySelector("#customerEmail")
                .value
                .trim()

    };


    /* =====================================================
                    ADDRESS DATA
    ===================================================== */

    const address = {

        line1:
            document
                .querySelector("#addressLine1")
                .value
                .trim(),

        line2:
            document
                .querySelector("#addressLine2")
                .value
                .trim(),

        city:
            document
                .querySelector("#city")
                .value
                .trim(),

        state:
            document
                .querySelector("#state")
                .value
                .trim(),

        pincode:
            document
                .querySelector("#pincode")
                .value
                .trim(),

        instructions:
            document
                .querySelector("#instructions")
                .value
                .trim()

    };


    const notes =
        document
            .querySelector("#orderNotes")
            .value
            .trim();


    const deliveryDate =
        document
            .querySelector("#deliveryDate")
            .value;

    if (deliveryDate && deliveryDate < getTodayDate()) {
        alert("Please choose today or a future delivery date.");
        document.querySelector("#deliveryDate").focus();
        return;
    }


    /* =====================================================
                    VALIDATE CUSTOMER
    ===================================================== */

    if (
        !customer.name ||
        !customer.phone ||
        !address.line1 ||
        !address.city ||
        !address.state ||
        !address.pincode
    ) {

        alert(
            "Please fill all required fields."
        );

        return;

    }


    if (
        !validatePhone(
            customer.phone
        )
    ) {

        alert(
            "Please enter a valid 10-digit mobile number."
        );

        return;

    }


    if (
        !validateEmail(
            customer.email
        )
    ) {

        alert(
            "Please enter a valid email address."
        );

        return;

    }


    if (
        !/^\d{6}$/.test(
            address.pincode
        )
    ) {

        alert(
            "Please enter a valid 6-digit pincode."
        );

        return;

    }


    /* =====================================================
                    FINAL TOTAL
    ===================================================== */

    const finalTotal =
        Math.max(
            0,
            subtotal - discountAmount
        );


    /* =====================================================
                    ORDER DATA
    ===================================================== */

    const orderData = {

        customer,

        address,

        notes,

        deliveryDate,

        product: {
            id: currentProduct.productId,
            name: currentProduct.name,
            category: currentProduct.category,
            image: currentProduct.image,
            price: Number(currentProduct.price || 0)
        },

        products: currentProducts.map((product) => ({
            id: product.productId,
            name: product.name,
            category: product.category || "Gift",
            image: product.image || "",
            price: Number(product.price || 0),
            quantity: Number(product.quantity || 1),
            lineTotal: Number(product.price || 0) * Number(product.quantity || 1)
        })),

        pricing: {

            subtotal:
                subtotal,

            discount:
                discountAmount,

            // Owner will confirm delivery charges directly on WhatsApp.
            delivery:
                null,

            total:
                finalTotal

        },

        coupon:
            appliedCoupon
                ? {

                    id:
                        appliedCoupon.id,

                    code:
                        appliedCoupon.code,

                    discountType:
                        appliedCoupon.discountType,

                    discountValue:
                        appliedCoupon.discountValue,

                    discountAmount:
                        discountAmount

                }
                : null,

        orderStatus:
            "Pending",

        paymentStatus:
            "Pending",

        createdAt:
            serverTimestamp()

    };


    let whatsappWindow = null;

    try {

        placeOrderButton.disabled =
            true;


        placeOrderButton.innerHTML =
            `<i class="fa-solid fa-spinner fa-spin"></i> Placing Order...`;


        // Open the WhatsApp tab during the user action to avoid popup blocking.
        whatsappWindow = window.open("about:blank", "_blank");

        await saveOrder(
            orderData,
            whatsappWindow
        );


    } catch (error) {

        console.error(
            "Unable to place order:",
            error
        );

        if (whatsappWindow && !whatsappWindow.closed) {
            whatsappWindow.close();
        }

        alert(
            error.message ||
            "Unable to place order. Please try again."
        );


        placeOrderButton.disabled =
            false;


        placeOrderButton.innerHTML =
            `<i class="fa-solid fa-lock"></i> Place Order`;

    }

}


/* =====================================================
                VALIDATE CURRENT PRODUCTS
===================================================== */

async function validateOrderProducts(transaction, orderData) {
    const productSnapshots = await Promise.all(
        orderData.products.map((item) =>
            transaction.get(
                doc(db, "products", item.id)
            )
        )
    );

    productSnapshots.forEach((snapshot, index) => {
        const orderedProduct = orderData.products[index];

        if (!snapshot.exists()) {
            throw new Error(
                `${orderedProduct.name} is no longer available. Please return to the cart and review your order.`
            );
        }

        const latestProduct = snapshot.data();

        if (latestProduct.available === false) {
            throw new Error(
                `${orderedProduct.name} is currently unavailable. Please remove it from your cart.`
            );
        }

        const latestPrice = Number(latestProduct.price);

        if (
            !Number.isFinite(latestPrice) ||
            latestPrice < 0 ||
            latestPrice !== Number(orderedProduct.price)
        ) {
            throw new Error(
                `The price of ${orderedProduct.name} has changed. Please review the updated price before placing your order.`
            );
        }
    });
}


/* =====================================================
                SAVE ORDER
===================================================== */

async function saveOrder(
    orderData,
    whatsappWindow
) {

    const orderId =
        `DS-${Date.now()}`;


    orderData.orderId =
        orderId;


    const orderRef =
        doc(
            collection(
                db,
                "orders"
            )
        );

    if (orderData.coupon) {

        const couponRef =
            doc(
                db,
                "coupons",
                orderData.coupon.id
            );

        await runTransaction(
            db,
            async (transaction) => {

                const couponSnapshot =
                    await transaction.get(
                        couponRef
                    );

                if (!couponSnapshot.exists()) {
                    throw new Error(
                        "This coupon no longer exists. Please remove it and try again."
                    );
                }

                const currentCoupon =
                    couponSnapshot.data();

                // Recheck every product inside the same transaction as the order.
                // This prevents an order being saved with a stale price or unavailable item.
                await validateOrderProducts(transaction, orderData);

                const today =
                    getTodayDate();

                if (String(currentCoupon.code || "").trim().toUpperCase() !== String(orderData.coupon.code || "").trim().toUpperCase()) {
                    throw new Error("This coupon has changed. Please apply it again.");
                }

                if (currentCoupon.active === false) {
                    throw new Error(
                        "This coupon is no longer active."
                    );
                }

                if (
                    currentCoupon.startDate &&
                    today < currentCoupon.startDate
                ) {
                    throw new Error(
                        "This coupon is not active yet."
                    );
                }

                if (
                    currentCoupon.expiryDate &&
                    today > currentCoupon.expiryDate
                ) {
                    throw new Error(
                        "This coupon has expired."
                    );
                }

                const currentMinimumOrder = Number(currentCoupon.minimumOrder || 0);
                if (!Number.isFinite(currentMinimumOrder) || currentMinimumOrder < 0 || Number(orderData.pricing.subtotal || 0) < currentMinimumOrder) {
                    throw new Error("The minimum order for this coupon has changed. Please review the coupon.");
                }

                const usageLimit =
                    Number(currentCoupon.usageLimit || 0);

                const usageCount =
                    Number(currentCoupon.usageCount || 0);

                if (
                    !Number.isFinite(usageLimit) ||
                    usageLimit < 0 ||
                    !Number.isFinite(usageCount) ||
                    usageCount < 0
                ) {
                    throw new Error("This coupon has invalid usage settings. Please contact the shop.");
                }

                if (
                    usageLimit > 0 &&
                    usageCount >= usageLimit
                ) {
                    throw new Error(
                        "Sorry, this coupon has reached its usage limit."
                    );
                }

                const currentDiscount = calculateDiscountForSubtotal(currentCoupon, Number(orderData.pricing.subtotal || 0));
                if (!Number.isFinite(currentDiscount) || currentDiscount <= 0 || Math.abs(currentDiscount - Number(orderData.pricing.discount || 0)) > 0.01) {
                    throw new Error("The coupon discount has changed. Please apply the coupon again.");
                }

                transaction.update(
                    couponRef,
                    {
                        usageCount: usageCount + 1
                    }
                );

                transaction.set(
                    orderRef,
                    orderData
                );

            }
        );

    } else {

        await runTransaction(
            db,
            async (transaction) => {
                await validateOrderProducts(transaction, orderData);

                transaction.set(
                    orderRef,
                    orderData
                );
            }
        );

    }


    // Clear the saved cart only after Firestore confirms the order was saved.
    // This also covers the WhatsApp popup-blocked fallback below.
    localStorage.removeItem("dsDecoartCart");

    const whatsappMessage =
        buildWhatsAppOrderMessage(orderData);

    const whatsappUrl =
        `https://wa.me/919309454344?text=${encodeURIComponent(
            whatsappMessage
        )}`;


    if (whatsappWindow && !whatsappWindow.closed) {

        whatsappWindow.location.href =
            whatsappUrl;

    } else {

        // Fallback if the browser blocks the new tab.
        window.location.href =
            whatsappUrl;

        return;

    }


    checkoutForm.reset();


    window.location.href =
        `success.html?order=${encodeURIComponent(
            orderId
        )}`;

}


/* =====================================================
                WHATSAPP ORDER MESSAGE
===================================================== */

function buildWhatsAppOrderMessage(
    order
) {

    const productTotal =
        Math.max(
            0,
            Number(order.pricing.subtotal || 0) -
            Number(order.pricing.discount || 0)
        );

    const fullAddress = [
        order.address.line1,
        order.address.line2,
        order.address.city,
        order.address.state,
        order.address.pincode
    ].filter(Boolean).join(", ");

    return [
        "*NEW WEBSITE ORDER - D's Decoart*",
        "",
        `Order ID: ${order.orderId}`,
        "",
        "*CUSTOMER DETAILS*",
        `Name: ${order.customer.name}`,
        `Phone: ${order.customer.phone}`,
        `Email: ${order.customer.email || "Not provided"}`,
        "",
        "*ORDER DETAILS*",
        "*Items ordered*",
        ...(order.products || [{
            name: order.product.name,
            category: order.product.category,
            price: order.product.price,
            quantity: 1,
            lineTotal: order.product.price
        }]).map((product, index) =>
            `${index + 1}. ${product.name} | Qty: ${product.quantity} | ${formatCurrency(product.lineTotal)}`
        ),
        `Subtotal: ${formatCurrency(order.pricing.subtotal)}`,
        `Discount: ${formatCurrency(order.pricing.discount)}`,
        `Product total (excluding delivery): ${formatCurrency(productTotal)}`,
        "",
        "*DELIVERY DETAILS*",
        `Address: ${fullAddress}`,
        `Preferred delivery date: ${order.deliveryDate || "Not specified"}`,
        `Delivery instructions: ${order.address.instructions || "None"}`,
        `Order notes: ${order.notes || "None"}`,
        "",
        "Please check order availability and confirm delivery charges and the final payable amount with the customer on WhatsApp."
    ].join("\n");

}


/* =====================================================
                EMPTY STATE
===================================================== */

function renderEmptyState(
    title,
    message
) {

    checkoutItems.innerHTML = `

        <div class="empty-cart">

            <i class="fa-solid fa-bag-shopping"></i>

            <h2>
                ${escapeHtml(title)}
            </h2>

            <p>
                ${escapeHtml(message)}
            </p>

            <a
                href="products.html"
                class="btn btn-primary">

                Browse Products

            </a>

        </div>

    `;

}


/* =====================================================
                PHONE VALIDATION
===================================================== */

function validatePhone(
    phone
) {

    return /^[6-9]\d{9}$/.test(
        phone
    );

}


/* =====================================================
                EMAIL VALIDATION
===================================================== */

function validateEmail(
    email
) {

    if (!email) {

        return true;

    }


    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        email
    );

}


/* =====================================================
                TODAY DATE
===================================================== */

function getTodayDate() {

    const now =
        new Date();


    const year =
        now.getFullYear();


    const month =
        String(
            now.getMonth() + 1
        ).padStart(
            2,
            "0"
        );


    const day =
        String(
            now.getDate()
        ).padStart(
            2,
            "0"
        );


    return `${year}-${month}-${day}`;

}


/* =====================================================
                CURRENCY FORMAT
===================================================== */

function formatCurrency(
    amount
) {

    return `₹${Number(
        amount
    ).toLocaleString(
        "en-IN"
    )}`;

}


/* =====================================================
                HTML ESCAPE
===================================================== */

function escapeHtml(
    value
) {

    return String(value)

        .replaceAll(
            "&",
            "&amp;"
        )

        .replaceAll(
            "<",
            "&lt;"
        )

        .replaceAll(
            ">",
            "&gt;"
        )

        .replaceAll(
            '"',
            "&quot;"
        )

        .replaceAll(
            "'",
            "&#039;"
        );

}


/* =====================================================
                INPUT ERROR CLEANUP
===================================================== */

document
    .querySelectorAll(
        "input, textarea"
    )
    .forEach(
        (field) => {

            field.addEventListener(
                "input",
                () => {

                    field.classList.remove(
                        "input-error"
                    );

                }
            );

        }
    );


/* =====================================================
                ENABLE PLACE ORDER
===================================================== */

window.addEventListener(
    "DOMContentLoaded",
    () => {

        if (placeOrderButton) {

            placeOrderButton.disabled =
                false;

        }

    }
);


console.log(
    "D's Decoart Checkout Loaded"
);