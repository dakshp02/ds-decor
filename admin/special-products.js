import { db } from "../js/firebase.js";
import { supabase } from "./supabase.js";
import {
    collection, getDocs, addDoc, updateDoc, deleteDoc, doc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { observeAdmin, adminLogout } from "./auth.js";

/* =====================================================
   ELEMENTS AND STATE
===================================================== */
const tableBody = document.getElementById("productsTableBody");
const emptyState = document.getElementById("emptyState");
const searchInput = document.getElementById("searchInput");
const addButton = document.getElementById("addProductBtn");
const modal = document.getElementById("productModal");
const form = document.getElementById("productForm");
const modalTitle = document.getElementById("modalTitle");
const nameInput = document.getElementById("productName");
const descriptionInput = document.getElementById("productDescription");
const imageInput = document.getElementById("productImage");
const activeInput = document.getElementById("activeProduct");
const imagePreview = document.getElementById("imagePreview");
const saveButton = document.getElementById("saveProductBtn");
const logoutButton = document.getElementById("logoutBtn");

let specialProducts = [];
let selectedImage = null;
let editingId = null;

/* =====================================================
   HELPERS
===================================================== */
function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, character => ({
        "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    })[character]);
}

function safeImageUrl(value) {
    try {
        const url = new URL(String(value || ""), window.location.href);
        return ["https:", "http:"].includes(url.protocol)
            ? url.href
            : "../assets/placeholder.png";
    } catch {
        return "../assets/placeholder.png";
    }
}

function storagePathFromUrl(url = "") {
    const marker = "/storage/v1/object/public/products/";
    const position = url.indexOf(marker);
    if (position === -1) return null;
    const path = decodeURIComponent(url.slice(position + marker.length));
    return path.startsWith("special-products/") ? path : null;
}

function resetForm() {
    form.reset();
    selectedImage = null;
    editingId = null;
    imagePreview.src = "../assets/placeholder.png";
    modalTitle.textContent = "Add Special Product";
    saveButton.textContent = "Save Special Product";
}

function closeModal() {
    modal.classList.add("hidden");
    resetForm();
}

/* =====================================================
   AUTHENTICATION
===================================================== */
observeAdmin(user => {
    if (!user) {
        window.location.href = "login.html";
        return;
    }
    loadSpecialProducts();
});

logoutButton.addEventListener("click", async () => {
    await adminLogout();
    window.location.href = "login.html";
});

/* =====================================================
   LOAD AND DISPLAY
===================================================== */
async function loadSpecialProducts() {
    tableBody.innerHTML = '<tr><td colspan="5" class="loading-cell">Loading special products...</td></tr>';
    try {
        const snapshot = await getDocs(collection(db, "specialProducts"));
        specialProducts = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
        renderProducts();
    } catch (error) {
        console.error("Unable to load special products:", error);
        tableBody.innerHTML = '<tr><td colspan="5" class="loading-cell">Could not load products. Check the connection and Firestore rules.</td></tr>';
    }
}

function renderProducts() {
    const term = searchInput.value.trim().toLowerCase();
    const filtered = specialProducts.filter(item =>
        (item.name || "").toLowerCase().includes(term)
    );

    tableBody.innerHTML = "";
    emptyState.classList.toggle("hidden", filtered.length !== 0);

    filtered.forEach(product => {
        const row = document.createElement("tr");
        const visible = product.active === true;
        row.innerHTML = `
            <td><img class="product-image" src="${escapeHtml(safeImageUrl(product.image))}" alt="${escapeHtml(product.name || "Special product")}"></td>
            <td><strong>${escapeHtml(product.name || "")}</strong></td>
            <td class="description-cell">${escapeHtml(product.description || "—")}</td>
            <td><span class="status-badge ${visible ? "" : "hidden-status"}">${visible ? "Visible" : "Hidden"}</span></td>
            <td><div class="actions">
                <button type="button" class="edit-btn" data-id="${escapeHtml(product.id)}">Edit</button>
                <button type="button" class="delete-btn" data-id="${escapeHtml(product.id)}">Delete</button>
            </div></td>`;
        tableBody.appendChild(row);
    });
}

searchInput.addEventListener("input", renderProducts);

/* =====================================================
   OPEN AND EDIT FORM
===================================================== */
addButton.addEventListener("click", () => {
    resetForm();
    modal.classList.remove("hidden");
});

tableBody.addEventListener("click", event => {
    const editButton = event.target.closest(".edit-btn");
    if (!editButton) return;

    const product = specialProducts.find(item => item.id === editButton.dataset.id);
    if (!product) return;

    resetForm();
    editingId = product.id;
    modalTitle.textContent = "Edit Special Product";
    saveButton.textContent = "Update Special Product";
    nameInput.value = product.name || "";
    descriptionInput.value = product.description || "";
    activeInput.value = product.active === true ? "true" : "false";
    imagePreview.src = safeImageUrl(product.image);
    modal.classList.remove("hidden");
});

document.getElementById("closeModal").addEventListener("click", closeModal);
document.getElementById("cancelBtn").addEventListener("click", closeModal);
modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
});

imageInput.addEventListener("change", event => {
    const file = event.target.files[0];
    selectedImage = file || null;
    if (!file) return;

    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
        alert("Choose an image file smaller than 5 MB.");
        imageInput.value = "";
        selectedImage = null;
        return;
    }

    const reader = new FileReader();
    reader.onload = loadEvent => { imagePreview.src = loadEvent.target.result; };
    reader.readAsDataURL(file);
});

/* =====================================================
   SAVE SPECIAL PRODUCT
===================================================== */
form.addEventListener("submit", async event => {
    event.preventDefault();

    const name = nameInput.value.trim();
    const description = descriptionInput.value.trim();
    if (!name) {
        alert("Please enter a product name.");
        return;
    }
    if (!editingId && !selectedImage) {
        alert("Please select an image for this special product.");
        return;
    }

    saveButton.disabled = true;
    saveButton.textContent = editingId ? "Updating..." : "Saving...";

    let uploadedImagePath = null;
    try {
        const existing = editingId
            ? specialProducts.find(item => item.id === editingId)
            : null;
        if (editingId && !existing) throw new Error("Special product not found.");

        let imageUrl = existing?.image || "";

        if (selectedImage) {
            const extension = selectedImage.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
            const filePath = `special-products/${crypto.randomUUID()}.${extension}`;

            const { error: uploadError } = await supabase.storage
                .from("products")
                .upload(filePath, selectedImage, {
                    cacheControl: "3600",
                    upsert: false,
                    contentType: selectedImage.type
                });
            if (uploadError) throw uploadError;
            uploadedImagePath = filePath;

            imageUrl = supabase.storage.from("products").getPublicUrl(filePath).data.publicUrl;
        }

        const productData = {
            name,
            description,
            image: imageUrl,
            active: activeInput.value === "true",
            updatedAt: serverTimestamp()
        };

        if (editingId) {
            await updateDoc(doc(db, "specialProducts", editingId), productData);
        } else {
            productData.createdAt = serverTimestamp();
            await addDoc(collection(db, "specialProducts"), productData);
        }

        uploadedImagePath = null;

        if (selectedImage && existing?.image) {
            const oldPath = storagePathFromUrl(existing.image);
            if (oldPath) {
                const { error } = await supabase.storage.from("products").remove([oldPath]);
                if (error) console.warn("Old special product image was not removed:", error);
            }
        }

        alert(editingId ? "Special product updated." : "Special product added.");
        closeModal();
        await loadSpecialProducts();
    } catch (error) {
        if (uploadedImagePath) {
            const { error: cleanupError } = await supabase.storage
                .from("products")
                .remove([uploadedImagePath]);
            if (cleanupError) {
                console.warn("Failed to clean up unused special product image:", cleanupError);
            }
        }
        console.error("Error saving special product:", error);
        alert("Unable to save the special product. Please check the connection and try again.");
    } finally {
        saveButton.disabled = false;
        saveButton.textContent = editingId ? "Update Special Product" : "Save Special Product";
    }
});

/* =====================================================
   DELETE SPECIAL PRODUCT
===================================================== */
tableBody.addEventListener("click", async event => {
    const deleteButton = event.target.closest(".delete-btn");
    if (!deleteButton) return;

    const product = specialProducts.find(item => item.id === deleteButton.dataset.id);
    if (!product) return;
    if (!confirm(`Delete "${product.name || "this special product"}"?`)) return;

    deleteButton.disabled = true;
    try {
        await deleteDoc(doc(db, "specialProducts", product.id));
        if (product.image) {
            const imagePath = storagePathFromUrl(product.image);
            if (imagePath) {
                const { error } = await supabase.storage.from("products").remove([imagePath]);
                if (error) console.warn("Special product image could not be removed:", error);
            }
        }
        await loadSpecialProducts();
        alert("Special product deleted.");
    } catch (error) {
        console.error("Error deleting special product:", error);
        alert("Unable to delete this special product. Please try again.");
        deleteButton.disabled = false;
    }
});
