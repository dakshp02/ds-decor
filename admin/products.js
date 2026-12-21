import { observeAdmin, adminLogout } from "./auth.js";
import { adminApi, uploadAdminImage, deleteAdminImage } from "./api.js";

const $ = id => document.getElementById(id);
const searchInput=$("searchInput"), addButton=$("addProductBtn"), logoutButton=$("logoutBtn");
const modal=$("productModal"), closeButton=$("closeModal"), cancelButton=$("cancelBtn"), form=$("productForm");
const modalTitle=$("modalTitle"), saveButton=$("saveProductBtn"), table=$("productsTableBody"), empty=$("emptyState");
const imagePreview=$("imagePreview"), imageInput=$("productImage"), nameInput=$("productName"), categoryInput=$("productCategory"), priceInput=$("productPrice"), featuredInput=$("featuredProduct"), descriptionInput=$("productDescription");
let products=[], editingId=null, selectedImage=null;

function storagePath(url=""){const marker="/storage/v1/object/public/products/";const i=url.indexOf(marker);return i<0?null:decodeURIComponent(url.slice(i+marker.length))}
function escapeHtml(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function loadProducts(){table.innerHTML='<tr><td colspan="6" class="loading-cell">Loading products...</td></tr>';try{const r=await adminApi("/.netlify/functions/admin-products");products=r.products||[];render()}catch(e){console.error(e);table.innerHTML='<tr><td colspan="6" class="loading-cell">Unable to load products. Check admin configuration.</td></tr>';}}
function render(){const term=searchInput.value.trim().toLowerCase();const list=products.filter(p=>[p.name,p.category].some(v=>String(v||"").toLowerCase().includes(term)));table.innerHTML="";empty.classList.toggle("hidden",list.length>0);for(const p of list){const tr=document.createElement("tr");tr.innerHTML=`<td><img class="product-image" src="${escapeHtml(p.image||"../assets/placeholder.png")}" alt="${escapeHtml(p.name)}"></td><td>${escapeHtml(p.name)}</td><td>${escapeHtml(p.category)}</td><td>₹${Number(p.price||0).toLocaleString("en-IN")}</td><td>${p.featured?"Yes":"No"}</td><td><div class="actions"><button class="edit-btn" data-id="${escapeHtml(p.id)}" type="button">Edit</button><button class="delete-btn" data-id="${escapeHtml(p.id)}" type="button">Delete</button></div></td>`;table.appendChild(tr)}}
function reset(){form.reset();editingId=null;selectedImage=null;imagePreview.src="../assets/placeholder.png";modalTitle.textContent="Add Product";saveButton.textContent="Save Product"}
function close(){modal.classList.add("hidden");}
observeAdmin(user=>{if(!user)location.href="login.html";else loadProducts()});
logoutButton?.addEventListener("click",async()=>{await adminLogout();location.href="login.html"});
searchInput?.addEventListener("input",render);
addButton?.addEventListener("click",()=>{reset();modal.classList.remove("hidden")});
closeButton?.addEventListener("click",close);cancelButton?.addEventListener("click",close);
modal?.addEventListener("click",e=>{if(e.target===modal)close()});
imageInput?.addEventListener("change",e=>{selectedImage=e.target.files?.[0]||null;if(!selectedImage)return;if(!selectedImage.type.startsWith("image/")||selectedImage.size>5*1024*1024){alert("Choose an image smaller than 5 MB.");imageInput.value="";selectedImage=null;return}const reader=new FileReader();reader.onload=ev=>imagePreview.src=ev.target.result;reader.readAsDataURL(selectedImage)});
table?.addEventListener("click",async e=>{
 const edit=e.target.closest(".edit-btn"),del=e.target.closest(".delete-btn");
 if(edit){const p=products.find(x=>x.id===edit.dataset.id);if(!p)return;reset();editingId=p.id;modalTitle.textContent="Edit Product";saveButton.textContent="Update Product";nameInput.value=p.name||"";categoryInput.value=p.category||"";priceInput.value=p.price??"";featuredInput.value=p.featured?"true":"false";descriptionInput.value=p.description||"";imagePreview.src=p.image||"../assets/placeholder.png";modal.classList.remove("hidden");return}
 if(del){const p=products.find(x=>x.id===del.dataset.id);if(!p||!confirm(`Delete "${p.name}"?`))return;del.disabled=true;try{await adminApi("/.netlify/functions/admin-products?id="+encodeURIComponent(p.id),{method:"DELETE"});const path=storagePath(p.image);if(path)try{await deleteAdminImage(path)}catch(err){console.warn("Image cleanup failed",err)}await loadProducts();alert("Product deleted.")}catch(err){alert(err.message||"Unable to delete product.")}finally{del.disabled=false}}
});
form?.addEventListener("submit",async e=>{
 e.preventDefault();const name=nameInput.value.trim(),category=categoryInput.value.trim(),price=Number(priceInput.value);
 if(!name||!category||!Number.isFinite(price)||price<0){alert("Enter a valid name, category and price.");return}
 const wasEditing=Boolean(editingId);const old=products.find(p=>p.id===editingId);saveButton.disabled=true;saveButton.textContent=editingId?"Updating...":"Saving...";
 try{let image=old?.image||"";let uploadedPath=null;if(selectedImage){const uploaded=await uploadAdminImage(selectedImage,"products");image=uploaded.url;uploadedPath=uploaded.path}
 const data={name,category,price,featured:featuredInput.value==="true",description:descriptionInput.value.trim(),image};
 await adminApi("/.netlify/functions/admin-products"+(editingId?"?id="+encodeURIComponent(editingId):""),{method:editingId?"PUT":"POST",body:data});
 if(uploadedPath&&old?.image){const oldPath=storagePath(old.image);if(oldPath)try{await deleteAdminImage(oldPath)}catch(err){console.warn("Old image cleanup failed",err)}}
 close();reset();await loadProducts();alert(wasEditing?"Product updated.":"Product added.");
 }catch(err){console.error(err);alert(err.message||"Unable to save product.")}finally{saveButton.disabled=false;saveButton.textContent=editingId?"Update Product":"Save Product"}
});
console.log("D's Decoart secure product admin loaded.");
