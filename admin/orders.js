/* =====================================================
                D'S DECOART ORDERS
===================================================== */

import {

    db

} from "../js/firebase.js";

import {

    collection,

    getDocs,

    doc,

    updateDoc,

    deleteDoc

} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

import {

    observeAdmin,

    adminLogout

} from "./auth.js";


/* =====================================================
                DOM ELEMENTS
===================================================== */

const ordersTableBody = document.getElementById(

    "ordersTableBody"

);

const searchInput = document.getElementById(

    "searchInput"

);

const statusFilter = document.getElementById(

    "statusFilter"

);

const refreshButton = document.getElementById(

    "refreshBtn"

);

const exportExcelButton = document.getElementById("exportExcelBtn");

const logoutButton = document.getElementById(

    "logoutBtn"

);

const modal = document.getElementById(

    "orderModal"

);

const closeModalButton = document.getElementById(

    "closeModal"

);

const orderDetails = document.getElementById(

    "orderDetails"

);

const updateStatus = document.getElementById(

    "updateStatus"

);

const updateOrderButton = document.getElementById(

    "updateOrderBtn"

);

const deleteOrderButton = document.getElementById(

    "deleteOrderBtn"

);

const deliveryChargeInput = document.getElementById("deliveryChargeInput");
const billingSummary = document.getElementById("billingSummary");
const billingMessage = document.getElementById("billingMessage");
const saveBillButton = document.getElementById("saveBillBtn");
const sendBillWhatsAppButton = document.getElementById("sendBillWhatsAppBtn");

const emptyState = document.getElementById(

    "emptyState"

);


/* =====================================================
                GLOBAL VARIABLES
===================================================== */

let orders = [];

let selectedOrderId = null;
let selectedOrder = null;
let savedBillReady = false;

/* =====================================================
                LOAD ORDERS
===================================================== */

async function loadOrders(){

    try{

        ordersTableBody.innerHTML = `

            <tr>

                <td
                    colspan="8"
                    class="loading-cell"
                >

                    <i class="fa-solid fa-spinner fa-spin"></i>

                    Loading Orders...

                </td>

            </tr>

        `;

        emptyState.classList.add("hidden");


        const snapshot = await getDocs(

            collection(

                db,

                "orders"

            )

        );


        orders = snapshot.docs.map(

            (document) => ({

                id: document.id,

                ...document.data()

            })

        );


        console.log(

            "Manage Orders - Firestore documents:",

            orders

        );


        console.log(

            "Manage Orders - Total:",

            orders.length

        );


        filterOrders();


    }

    catch(error){

        console.error(

            "Manage Orders - Firestore error:",

            error

        );


        orders = [];

        ordersTableBody.innerHTML = `

            <tr>

                <td
                    colspan="8"
                    class="loading-cell"
                >

                    <i class="fa-solid fa-triangle-exclamation"></i>

                    Unable to load orders.

                </td>

            </tr>

        `;

    }

}


/* =====================================================
                    RENDER ORDERS
===================================================== */

function getOrderDisplayAmount(order) {
    const deliveryConfirmed = order.deliveryChargeStatus === "Confirmed";
    const savedFinalTotal = Number(order.pricing?.total);

    if (deliveryConfirmed && Number.isFinite(savedFinalTotal)) {
        return savedFinalTotal;
    }

    const subtotalValue = Number(order.pricing?.subtotal);
    const subtotal = Number.isFinite(subtotalValue)
        ? subtotalValue
        : Number(order.product?.price || order.totalAmount || 0);
    const discount = Number(
        order.pricing?.discount ?? order.coupon?.discountAmount ?? 0
    );

    return Math.max(0, subtotal - discount);
}

/* =====================================================
                    SAFE DISPLAY HELPERS
===================================================== */

function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
}

function getOrderProducts(order) {
    if (Array.isArray(order.products) && order.products.length) return order.products;
    if (order.product && typeof order.product === "object") return [order.product];
    return [];
}

function renderOrders(ordersList){

    ordersTableBody.innerHTML = "";

    if(!ordersList || ordersList.length === 0){

        emptyState.classList.remove("hidden");

        return;

    }

    emptyState.classList.add("hidden");


    ordersList.forEach((order) => {

        const row = document.createElement("tr");

        row.innerHTML = `

            <td>
                ${escapeHtml(order.orderId || order.id)}
            </td>

            <td>
                ${escapeHtml(order.customer?.name || order.customerName || "-")}
            </td>

            <td>
            ${escapeHtml(order.customer?.phone || order.phone || "-")}
            </td>

            <td>
                ₹${getOrderDisplayAmount(order).toLocaleString("en-IN")}
            </td>

            <td>

                <span class="status-badge status-${(["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"].includes(order.orderStatus) ? order.orderStatus : "Pending").toLowerCase()}">

                    ${escapeHtml(order.orderStatus || "Pending")}

                </span>

            </td>

            <td>
                ${escapeHtml(order.deliveryDate || "-")}
            </td>

            <td>
                ${escapeHtml(order.orderDate || "-")}
            </td>

            <td>

                <button
                    class="manage-btn"
                    data-id="${escapeHtml(order.id)}"
                >

                    <i class="fa-solid fa-eye"></i>

                    View Details

                </button>

            </td>

        `;

        ordersTableBody.appendChild(row);

    });

}

/* =====================================================
                FILTER ORDERS
===================================================== */

function getFilteredOrders(){

    const searchTerm = searchInput.value.trim().toLowerCase();
    const normalizedPhoneSearch = searchTerm.replace(/\\s+/g, "");
    const selectedStatus = statusFilter.value;

    return orders.filter((order) => {
        const orderId = String(order.orderId || order.id || "").toLowerCase();
        const customerName = String(order.customer?.name || order.customerName || "").toLowerCase();
        const phone = String(order.customer?.phone || order.phone || "")
            .replace(/\\s+/g, "").toLowerCase();
        const orderStatus = String(order.orderStatus || "Pending");

        const matchesSearch = orderId.includes(searchTerm) ||
            customerName.includes(searchTerm) ||
            phone.includes(normalizedPhoneSearch);
        const matchesStatus = selectedStatus === "All" ||
            orderStatus === selectedStatus;

        return matchesSearch && matchesStatus;
    });
}

function filterOrders(){
    renderOrders(getFilteredOrders());
}


/* =====================================================
                EXPORT FILTERED ORDERS TO EXCEL
===================================================== */

function safeExcelText(value = "") {
    const text = String(value);
    return /^[=+@\-\t\r]/.test(text) ? "'" + text : text;
}

function getOrderAddress(order) {
    const address = order.address || {};
    return [
        address.line1,
        address.line2,
        address.city,
        address.state,
        address.pincode
    ].filter(Boolean).join(", ");
}

function exportFilteredOrders() {
    const XLSX = window.XLSX;
    if (!XLSX) {
        alert("Excel export library could not be loaded. Check your internet connection and refresh the page.");
        return;
    }

    const filteredOrders = getFilteredOrders();
    if (!filteredOrders.length) {
        alert("There are no orders to export for the current search/filter.");
        return;
    }

    const orderRows = filteredOrders.map(order => ({
        "Order ID": safeExcelText(order.orderId || order.id || ""),
        "Customer Name": safeExcelText(order.customer?.name || order.customerName || ""),
        "Phone": safeExcelText(order.customer?.phone || order.phone || ""),
        "Email": safeExcelText(order.customer?.email || order.email || ""),
        "Products": safeExcelText(getOrderProducts(order).map(item => item.name || "Unnamed product").join("; ")),
        "Product Count": getOrderProducts(order).length,
        "Subtotal": Number(order.pricing?.subtotal ?? order.product?.price ?? order.totalAmount ?? 0),
        "Discount": Number(order.pricing?.discount ?? order.coupon?.discountAmount ?? 0),
        "Delivery Charge": order.pricing?.delivery ?? "",
        "Final Amount": getOrderDisplayAmount(order),
        "Payment Method": safeExcelText(order.paymentMethod || order.payment?.method || ""),
        "Order Status": safeExcelText(order.orderStatus || "Pending"),
        "Delivery Date": safeExcelText(order.deliveryDate || ""),
        "Order Date": safeExcelText(order.orderDate || ""),
        "Address": safeExcelText(getOrderAddress(order)),
        "Order Notes": safeExcelText(order.notes || "")
    }));

    const itemRows = filteredOrders.flatMap(order =>
        getOrderProducts(order).map(item => ({
            "Order ID": order.orderId || order.id || "",
            "Product ID": safeExcelText(item.id || item.productId || ""),
            "Product": safeExcelText(item.name || ""),
            "Quantity": Number(item.quantity || 1),
            "Unit Price": Number(item.price || 0),
            "Line Total": Number(item.price || 0) * Number(item.quantity || 1)
        }))
    );

    const workbook = XLSX.utils.book_new();
    const ordersSheet = XLSX.utils.json_to_sheet(orderRows);
    ordersSheet["!cols"] = [
        { wch: 20 }, { wch: 24 }, { wch: 16 }, { wch: 28 },
        { wch: 45 }, { wch: 14 }, { wch: 14 }, { wch: 12 },
        { wch: 16 }, { wch: 14 }, { wch: 18 }, { wch: 14 },
        { wch: 16 }, { wch: 22 }, { wch: 45 }, { wch: 35 }
    ];
    XLSX.utils.book_append_sheet(workbook, ordersSheet, "Orders");

    if (itemRows.length) {
        const itemsSheet = XLSX.utils.json_to_sheet(itemRows);
        itemsSheet["!cols"] = [
            { wch: 20 }, { wch: 24 }, { wch: 40 },
            { wch: 12 }, { wch: 14 }, { wch: 14 }
        ];
        XLSX.utils.book_append_sheet(workbook, itemsSheet, "Order Items");
    }

    const date = new Date().toISOString().slice(0, 10);
    const status = statusFilter.value === "All" ? "all" : statusFilter.value.toLowerCase();
    XLSX.writeFile(workbook, `ds-decoart-orders-${status}-${date}.xlsx`);
}
exportExcelButton.addEventListener("click", exportFilteredOrders);

searchInput.addEventListener(

    "input",

    filterOrders

);


/* =====================================================
                STATUS FILTER
===================================================== */

statusFilter.addEventListener(

    "change",

    filterOrders

);


/* =====================================================
                REFRESH ORDERS
===================================================== */

refreshButton.addEventListener(

    "click",

    async () => {

        refreshButton.disabled = true;

        refreshButton.classList.add("loading");

        try {

            await loadOrders();

        }

        finally {

            refreshButton.disabled = false;

            refreshButton.classList.remove("loading");

        }

    }

);
/* =====================================================
                BILLING HELPERS
===================================================== */

function formatCurrency(amount) {
    return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

function getProductSubtotal(order) {
    const subtotal = Number(order.pricing?.subtotal);
    if (Number.isFinite(subtotal)) return subtotal;

    return Number(order.product?.price || order.totalAmount || 0);
}

function getDiscount(order) {
    return Number(order.pricing?.discount ?? order.coupon?.discountAmount ?? 0);
}

function renderBillingSummary(order) {
    const subtotal = getProductSubtotal(order);
    const discount = getDiscount(order);
    const delivery = order.pricing?.delivery;
    const productTotal = Math.max(0, subtotal - discount);
    const deliveryConfirmed = delivery !== null && delivery !== undefined &&
        Number.isFinite(Number(delivery));
    const finalTotal = deliveryConfirmed
        ? productTotal + Number(delivery)
        : null;

    billingSummary.innerHTML = `
        <div class="billing-row"><span>Product subtotal</span><strong>${formatCurrency(subtotal)}</strong></div>
        <div class="billing-row"><span>Coupon discount</span><strong>-${formatCurrency(discount)}</strong></div>
        <div class="billing-row"><span>Product total</span><strong>${formatCurrency(productTotal)}</strong></div>
        <div class="billing-row"><span>Delivery charge</span><strong>${deliveryConfirmed ? formatCurrency(delivery) : "To be confirmed"}</strong></div>
        <div class="billing-row billing-total"><span>Final payable</span><strong>${deliveryConfirmed ? formatCurrency(finalTotal) : "Awaiting delivery charge"}</strong></div>
    `;

    deliveryChargeInput.value = deliveryConfirmed ? Number(delivery) : "";
    billingMessage.textContent = deliveryConfirmed
        ? "Delivery charge saved. You can send the final bill on WhatsApp."
        : "Delivery charge is pending confirmation.";

    savedBillReady = deliveryConfirmed;
    sendBillWhatsAppButton.disabled = !deliveryConfirmed;
}

/* =====================================================
                OPEN ORDER MODAL
===================================================== */

function openOrderModal(orderId) {

    const order = orders.find(

        (item) => item.id === orderId

    );

    if (!order) {

        return;

    }

    selectedOrderId = order.id;
    selectedOrder = order;

    updateStatus.value = order.orderStatus || "Pending";
    renderBillingSummary(order);

    orderDetails.innerHTML = `

        <div class="order-detail">

            <label>Order ID</label>

            <span>${escapeHtml(order.orderId || order.id)}</span>

        </div>

        <div class="order-detail">

            <label>Customer</label>

            <span>${escapeHtml(order.customer?.name || order.customerName || "-")}</span>

        </div>

        <div class="order-detail">

            <label>Phone</label>

            <span>${escapeHtml(order.customer?.phone || order.phone || "-")}</span>

        </div>

        <div class="order-detail">

            <label>Email</label>

            <span>${escapeHtml(order.customer?.email || order.email || "-")}</span>

        </div>

        <div class="order-detail">

    <label>Address</label>

    <span>

        ${escapeHtml(order.address?.line1 || "")}

        ${order.address?.line2 ? `<br>${escapeHtml(order.address.line2)}` : ""}

        <br>

        ${escapeHtml(order.address?.city || "")},

        ${escapeHtml(order.address?.state || "")}

        -

        ${escapeHtml(order.address?.pincode || "")}

        ${order.address?.instructions
            ? `<br><strong>Instructions:</strong> ${escapeHtml(order.address.instructions)}`
            : ""
        }

    </span>

</div>

        <div class="order-detail">

            <label>Product</label>

            <span>${escapeHtml(getOrderProducts(order).map(item => item.name || "Unnamed product").join(", ") || "-")}</span>

        </div>

        <div class="order-detail">

            <label>Order Notes</label>

            <span>${escapeHtml(order.notes || "-")}</span>

        </div>

        <div class="order-detail">

            <label>Price</label>

            <span>₹${getOrderProducts(order).reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 1), 0).toLocaleString("en-IN")}</span>

        </div>

        <div class="order-detail">

            <label>Delivery Date</label>

            <span>${escapeHtml(order.deliveryDate || "-")}</span>

        </div>

    `;

    modal.classList.remove(

        "hidden"

    );

}
/* =====================================================
                SAVE DELIVERY CHARGE & FINAL BILL
===================================================== */

saveBillButton.addEventListener("click", async () => {
    if (!selectedOrderId || !selectedOrder) return;

    const rawCharge = deliveryChargeInput.value.trim();
    const deliveryCharge = Number(rawCharge);

    if (rawCharge === "" || !Number.isFinite(deliveryCharge) || deliveryCharge < 0) {
        alert("Enter a valid delivery charge (zero is allowed).");
        return;
    }

    const subtotal = getProductSubtotal(selectedOrder);
    const discount = getDiscount(selectedOrder);
    const productTotal = Math.max(0, subtotal - discount);
    const finalTotal = productTotal + deliveryCharge;

    saveBillButton.disabled = true;
    saveBillButton.textContent = "Saving...";

    try {
        await updateDoc(doc(db, "orders", selectedOrderId), {
            "pricing.delivery": deliveryCharge,
            "pricing.total": finalTotal,
            deliveryChargeStatus: "Confirmed"
        });

        selectedOrder.pricing = {
            ...(selectedOrder.pricing || {}),
            subtotal,
            discount,
            delivery: deliveryCharge,
            total: finalTotal
        };
        selectedOrder.deliveryChargeStatus = "Confirmed";

        renderBillingSummary(selectedOrder);
        renderOrders(orders);
        billingMessage.textContent = "Final bill saved successfully.";
        alert("Delivery charge and final bill saved.");
    } catch (error) {
        console.error("Unable to save final bill:", error);
        alert("Could not save the final bill. Please try again.");
    } finally {
        saveBillButton.disabled = false;
        saveBillButton.textContent = "Save Updated Bill";
    }
});


/* =====================================================
                SEND FINAL BILL ON WHATSAPP
===================================================== */

sendBillWhatsAppButton.addEventListener("click", () => {
    if (!selectedOrder || !savedBillReady) {
        alert("Save the delivery charge before sending the final bill.");
        return;
    }

    const phone = String(
        selectedOrder.customer?.phone || selectedOrder.phone || ""
    ).replace(/\D/g, "");

    const whatsappPhone = phone.length === 10
        ? `91${phone}`
        : phone;

    if (!/^91[6-9]\d{9}$/.test(whatsappPhone)) {
        alert("This order does not have a valid Indian mobile number.");
        return;
    }

    const subtotal = getProductSubtotal(selectedOrder);
    const discount = getDiscount(selectedOrder);
    const delivery = Number(selectedOrder.pricing.delivery);
    const finalTotal = Number(selectedOrder.pricing.total);
    const customerName = selectedOrder.customer?.name || selectedOrder.customerName || "Customer";
    const productLines = getOrderProducts(selectedOrder).map(item =>
        `• ${item.name || "Product"} × ${Number(item.quantity || 1)} — ${formatCurrency(Number(item.price || 0) * Number(item.quantity || 1))}`
    );
    const productName = productLines.length ? productLines.join("\n") : (selectedOrder.product?.name || "Your order");
    const orderNumber = selectedOrder.orderId || selectedOrder.id;

    const message = [
        "*D's Decoart - Final Order Bill*",
        "",
        `Hello ${customerName},`,
        "Thank you for placing your order with D's Decoart!",
        "",
        `Order ID: ${orderNumber}`,
        `Products:\n${productName}`,
        "",
        "*BILL SUMMARY*",
        `Product subtotal: ${formatCurrency(subtotal)}`,
        `Discount: -${formatCurrency(discount)}`,
        `Delivery charges: ${formatCurrency(delivery)}`,
        `*Final payable amount: ${formatCurrency(finalTotal)}*`,
        "",
        "Please let us know if you have any questions about your order.",
        "Thank you for choosing D's Decoart. ❤️"
    ].join("\n");

    const whatsappUrl = `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, "_blank", "noopener");
});

/* =====================================================
                UPDATE ORDER STATUS
===================================================== */

updateOrderButton.addEventListener(

    "click",

    async () => {

        if (!selectedOrderId) {

            return;

        }

        const allowedStatuses = new Set(["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"]);
        if (!allowedStatuses.has(updateStatus.value)) {
            alert("Select a valid order status.");
            return;
        }

        try {

            await updateDoc(

                doc(

                    db,

                    "orders",

                    selectedOrderId

                ),

                {

                    orderStatus: updateStatus.value

                }

            );

            const order = orders.find(

                item => item.id === selectedOrderId

            );

            if (order) {

                order.orderStatus = updateStatus.value;

            }

            renderOrders(orders);

            modal.classList.add(

                "hidden"

            );

            alert(

                "Order updated successfully."

            );

        }

        catch (error) {

            console.error(error);

            alert(

                "Failed to update order."

            );

        }

    }

);

/* =====================================================
                DELETE ORDER
===================================================== */

deleteOrderButton.addEventListener(

    "click",

    async () => {

        if (!selectedOrderId) {

            return;

        }

        const confirmed = confirm(

            "Are you sure you want to permanently delete this order?\n\nThis action cannot be undone."

        );

        if (!confirmed) {

            return;

        }

        try {

            await deleteDoc(

                doc(

                    db,

                    "orders",

                    selectedOrderId

                )

            );

            orders = orders.filter(

                order => order.id !== selectedOrderId

            );

            renderOrders(orders);

            modal.classList.add(

                "hidden"

            );

            selectedOrderId = null;

            alert(

                "Order deleted successfully."

            );

        }

        catch (error) {

            console.error(error);

            alert(

                "Failed to delete order."

            );

        }

    }

);
/* =====================================================
                CLOSE MODAL
===================================================== */

closeModalButton.addEventListener(

    "click",

    () => {

        modal.classList.add("hidden");

    }

);


/* =====================================================
                VIEW DETAILS
===================================================== */

ordersTableBody.addEventListener(

    "click",

    (event) => {

        const button = event.target.closest(".manage-btn");

        if (!button) return;

        openOrderModal(button.dataset.id);

    }

);


/* =====================================================
                AUTH CHECK
===================================================== */

observeAdmin((user) => {

    if (!user) {

        window.location.href = "login.html";

        return;

    }

    loadOrders();

});