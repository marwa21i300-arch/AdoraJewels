
"use strict";

// ==========================================
// ADORA JEWELS - ADMIN DASHBOARD
// ==========================================

document.addEventListener("DOMContentLoaded", async function () {

    // ======================================
    // ELEMENTS
    // ======================================

    const productForm = document.getElementById("productForm");
    const productId = document.getElementById("productId");
    const productName = document.getElementById("productName");
    const productCategory = document.getElementById("productCategory");
    const productSubcategory = document.getElementById("productSubcategory");
    const productDescription = document.getElementById("productDescription");
    const productPrice = document.getElementById("productPrice");
    const productMRP = document.getElementById("productMRP");
    const productStock = document.getElementById("productStock");
    const productImage = document.getElementById("productImage");
    const productActive = document.getElementById("productActive");
    const productMessage = document.getElementById("productMessage");
    const productList = document.getElementById("productList");
    const imagePreviewContainer = document.getElementById("imagePreviewContainer");
    const imageHelp = document.getElementById("imageHelp");
    const saveProductButton = document.getElementById("saveProductButton");
    const cancelEditButton = document.getElementById("cancelEditButton");
    // COLOUR VARIANT ELEMENTS
    const enableColorVariants = document.getElementById("enableColorVariants");
    const colorVariantsEditor = document.getElementById("colorVariantsEditor");
    const colorVariantsList = document.getElementById("colorVariantsList");
    const addColorVariantButton = document.getElementById("addColorVariantButton");

    let colorVariants = [];

    const mainCategoryForm = document.getElementById("mainCategoryForm");
    const mainCategoryName = document.getElementById("mainCategoryName");
    const mainCategoryMessage = document.getElementById("mainCategoryMessage");

    const subcategoryForm = document.getElementById("subcategoryForm");
    const subcategoryParent = document.getElementById("subcategoryParent");
    const subcategoryName = document.getElementById("subcategoryName");
    const subcategoryMessage = document.getElementById("subcategoryMessage");

    const categoryList = document.getElementById("categoryList");

    // ======================================
    // SECURITY: CHECK LOGIN
    // ======================================

    const { data: sessionData, error: sessionError } =
        await supabaseClient.auth.getSession();

    if (sessionError || !sessionData.session) {
        window.location.href = "login.html";
        return;
    }

    const user = sessionData.session.user;

    const { data: admin, error: adminError } = await supabaseClient
        .from("admin_users")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

    if (adminError || !admin) {
        await supabaseClient.auth.signOut();
        window.location.href = "login.html";
        return;
    }

    // ======================================
    // DASHBOARD NAVIGATION
    // ======================================

    const navigationButtons = document.querySelectorAll(
        ".admin-sidebar nav button"
    );

    const sections = document.querySelectorAll(".admin-section");

    navigationButtons.forEach(function (button) {
        button.addEventListener("click", function () {

            const sectionId = button.dataset.section;

            sections.forEach(function (section) {
                section.hidden = section.id !== sectionId;
            });

        });
    });

    // ======================================
    // LOGOUT
    // ======================================

    document.getElementById("logoutButton")
        .addEventListener("click", async function () {

            const { error } = await supabaseClient.auth.signOut();

            if (error) {
                alert("Unable to log out. Please try again.");
                return;
            }

            window.location.href = "login.html";
        });


    // ======================================
    // SHARED HELPERS
    // ======================================

    let categories = [];
    let products = [];
    let editingProduct = null;

    let existingProductImages = [];
    let selectedProductImages = [];
    let previewObjectURLs = [];

    function showMessage(element, message, isError = false) {
        if (!element) return;

        element.textContent = message;
        element.style.color = isError ? "#b42318" : "#247a45";
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (character) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            }[character];
        });
    }

    function getMainCategories() {
        return categories.filter(category =>
            category.parent_id === null
        );
    }

    function getSubcategories(parentId) {
        return categories.filter(category =>
            category.parent_id !== null &&
            String(category.parent_id) === String(parentId)
        );
    }


    // ======================================
    // LOAD CATEGORIES
    // ======================================

    async function loadCategories() {

        const { data, error } = await supabaseClient
            .from("categories")
            .select("id, name, parent_id, is_active")
            .eq("is_active", true)
            .order("name");

        if (error) {
            console.error("Category loading error:", error);
            showMessage(
                mainCategoryMessage,
                "Unable to load categories: " + error.message,
                true
            );
            return;
        }

        categories = data || [];

        renderCategoryDropdowns();
        renderCategoryList();
    }


    // ======================================
    // CATEGORY DROPDOWNS
    // ======================================

    function renderCategoryDropdowns() {

        const mainCategories = getMainCategories();

        productCategory.innerHTML =
            '<option value="">Select category</option>';

        subcategoryParent.innerHTML =
            '<option value="">Select a category</option>';

        mainCategories.forEach(function (category) {

            const option1 = document.createElement("option");
            option1.value = category.name;
            option1.textContent = category.name;
            productCategory.appendChild(option1);

            const option2 = document.createElement("option");
            option2.value = category.id;
            option2.textContent = category.name;
            subcategoryParent.appendChild(option2);

        });

        productSubcategory.innerHTML =
            '<option value="">Select subcategory</option>';

    }


    function updateProductSubcategories(selectedName = "") {

        const selectedCategory = categories.find(category =>
            category.parent_id === null &&
            category.name === productCategory.value
        );

        productSubcategory.innerHTML =
            '<option value="">Select subcategory</option>';

        if (!selectedCategory) return;

        const children = getSubcategories(selectedCategory.id);

        children.forEach(function (subcategory) {

            const option = document.createElement("option");
            option.value = subcategory.name;
            option.textContent = subcategory.name;

            if (subcategory.name === selectedName) {
                option.selected = true;
            }

            productSubcategory.appendChild(option);

        });
    }


    productCategory.addEventListener("change", function () {
        updateProductSubcategories();
    });


    // ======================================
    // ADD MAIN CATEGORY
    // ======================================

    mainCategoryForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const name = mainCategoryName.value.trim();

        if (!name) return;

        const duplicate = categories.some(category =>
            category.name.toLowerCase() === name.toLowerCase()
        );

        if (duplicate) {
            showMessage(
                mainCategoryMessage,
                "This category or subcategory already exists.",
                true
            );
            return;
        }

        const { error } = await supabaseClient
            .from("categories")
            .insert({
                name: name,
                parent_id: null,
                is_active: true
            });

        if (error) {
            showMessage(
                mainCategoryMessage,
                "Unable to add category: " + error.message,
                true
            );
            return;
        }

        mainCategoryForm.reset();

        showMessage(mainCategoryMessage, "Category added successfully!");

        await loadCategories();

    });


    // ======================================
    // ADD SUBCATEGORY
    // ======================================

    subcategoryForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const parentId = subcategoryParent.value;
        const name = subcategoryName.value.trim();

        if (!parentId || !name) return;

        const duplicate = categories.some(category =>
            category.name.toLowerCase() === name.toLowerCase()
        );

        if (duplicate) {
            showMessage(
                subcategoryMessage,
                "This category or subcategory already exists.",
                true
            );
            return;
        }

        const { error } = await supabaseClient
            .from("categories")
            .insert({
                name: name,
                parent_id: parentId,
                is_active: true
            });

        if (error) {
            showMessage(
                subcategoryMessage,
                "Unable to add subcategory: " + error.message,
                true
            );
            return;
        }

        subcategoryForm.reset();

        showMessage(subcategoryMessage, "Subcategory added successfully!");

        await loadCategories();

    });


    // ======================================
    // DISPLAY CATEGORY LIST
    // ======================================

    function renderCategoryList() {

        const mainCategories = getMainCategories();

        if (mainCategories.length === 0) {
            categoryList.innerHTML = "<p>No categories found.</p>";
            return;
        }

        categoryList.innerHTML = mainCategories.map(function (category) {

            const children = getSubcategories(category.id);

            return `
                <div class="category-management-box"
                     style="border:1px solid #ddd; padding:15px; margin:12px 0; border-radius:10px;">

                    <h3>${escapeHTML(category.name)}</h3>

                    <button type="button"
                        data-edit-category="${escapeHTML(category.id)}">
                        Edit Category
                    </button>

                    <button type="button"
                        data-delete-category="${escapeHTML(category.id)}">
                        Delete Category
                    </button>

                    <div style="margin:12px 0 0 15px;">

                        ${
                            children.length
                                ? children.map(child => `
                                    <div style="margin:10px 0;">
                                        <span>${escapeHTML(child.name)}</span>

                                        <button type="button"
                                            data-edit-category="${escapeHTML(child.id)}">
                                            Edit
                                        </button>

                                        <button type="button"
                                            data-delete-category="${escapeHTML(child.id)}">
                                            Delete
                                        </button>
                                    </div>
                                `).join("")
                                : "<p>No subcategories yet.</p>"
                        }

                    </div>
                </div>
            `;

        }).join("");

    }


    // ======================================
    // EDIT CATEGORY / SUBCATEGORY
    // ======================================

    categoryList.addEventListener("click", async function (event) {

        const editButton = event.target.closest("[data-edit-category]");
        const deleteButton = event.target.closest("[data-delete-category]");

        if (editButton) {

            const id = editButton.dataset.editCategory;

            const category = categories.find(item =>
                String(item.id) === String(id)
            );

            if (!category) return;

            const newName = prompt(
                "Enter the new name:",
                category.name
            );

            if (newName === null) return;

            const cleanName = newName.trim();

            if (!cleanName) {
                alert("Category name cannot be empty.");
                return;
            }

            const duplicate = categories.some(item =>
                String(item.id) !== String(id) &&
                item.name.toLowerCase() === cleanName.toLowerCase()
            );

            if (duplicate) {
                alert("Another category already uses that name.");
                return;
            }

            const { error } = await supabaseClient
                .from("categories")
                .update({ name: cleanName })
                .eq("id", id);

            if (error) {
                alert("Unable to update category: " + error.message);
                return;
            }

            // Update existing product text values too.
            if (category.parent_id === null) {

                const { error: productError } = await supabaseClient
                    .from("products")
                    .update({ category: cleanName })
                    .eq("category", category.name);

                if (productError) {
                    alert(
                        "Category renamed, but product category values could not be updated: " +
                        productError.message
                    );
                }

            } else {

                const { error: productError } = await supabaseClient
                    .from("products")
                    .update({ subcategory: cleanName })
                    .eq("subcategory", category.name);

                if (productError) {
                    alert(
                        "Subcategory renamed, but product values could not be updated: " +
                        productError.message
                    );
                }

            }

            await loadCategories();
            await loadProducts();

            return;
        }


        // ==================================
        // DELETE CATEGORY / SUBCATEGORY
        // ==================================

        if (deleteButton) {

            const id = deleteButton.dataset.deleteCategory;

            const category = categories.find(item =>
                String(item.id) === String(id)
            );

            if (!category) return;

            const children = getSubcategories(category.id);

            if (children.length > 0) {
                alert(
                    "This category still has subcategories. Delete those first."
                );
                return;
            }

            const column = category.parent_id === null
                ? "category"
                : "subcategory";

            const { count, error: countError } = await supabaseClient
                .from("products")
                .select("id", { count: "exact", head: true })
                .eq(column, category.name);

            if (countError) {
                alert("Unable to check products: " + countError.message);
                return;
            }

            if (count > 0) {
                alert(
                    "This category is assigned to " + count +
                    " product(s). Reassign or remove those products first."
                );
                return;
            }

            if (!confirm(
                "Are you sure you want to delete " + category.name + "?"
            )) {
                return;
            }

            const { error } = await supabaseClient
                .from("categories")
                .delete()
                .eq("id", id);

            if (error) {
                alert("Unable to delete category: " + error.message);
                return;
            }

            await loadCategories();

        }

    });


    // ======================================
    // PRODUCT IMAGE PREVIEW
    // ======================================

    function clearImagePreviews() {
        previewObjectURLs.forEach(url => URL.revokeObjectURL(url));
        previewObjectURLs = [];
    }

    function renderImagePreviews() {
        clearImagePreviews();

        const images = [
            ...existingProductImages,
            ...selectedProductImages
        ];

        imagePreviewContainer.innerHTML = "";

        images.forEach((image, index) => {
            const imageURL = typeof image === "string"
                ? image
                : URL.createObjectURL(image);

            if (typeof image !== "string") {
                previewObjectURLs.push(imageURL);
            }

            const preview = document.createElement("div");
            preview.className = "admin-image-preview";

            preview.innerHTML = `
                <img src="${escapeHTML(imageURL)}"
                     alt="Product image ${index + 1}">
                <span>${index === 0 ? "Main Image" : `Image ${index + 1}`}</span>
                <button type="button" data-remove-image="${index}">
                    Remove
                </button>
            `;

            imagePreviewContainer.appendChild(preview);
        });
    }

    productImage.addEventListener("change", function () {
        const files = Array.from(productImage.files || []);

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (files.some(file => !allowedTypes.includes(file.type))) {
            showMessage(
                productMessage,
                "Please choose only JPG, PNG or WEBP images.",
                true
            );

            productImage.value = "";
            return;
        }

        if (existingProductImages.length + selectedProductImages.length + files.length > 5) {
            showMessage(
                productMessage,
                "You can add a maximum of 5 images per product.",
                true
            );

            productImage.value = "";
            return;
        }

        selectedProductImages.push(...files);

        productImage.value = "";

        renderImagePreviews();

        showMessage(productMessage, "Images selected successfully.");
    });

    imagePreviewContainer.addEventListener("click", function (event) {
        const removeButton = event.target.closest("[data-remove-image]");

        if (!removeButton) return;

        const index = Number(removeButton.dataset.removeImage);

        if (index < existingProductImages.length) {
            existingProductImages.splice(index, 1);
        } else {
            selectedProductImages.splice(
                index - existingProductImages.length,
                1
            );
        }

        renderImagePreviews();
    });

    // ======================================
    // UPLOAD PRODUCT IMAGE
    // ======================================

    async function uploadProductImage(file) {

        const extension = file.name.split(".").pop().toLowerCase();

        const filePath =
            "products/" + Date.now() + "-" +
            Math.random().toString(36).slice(2) +
            "." + extension;

        const { error } = await supabaseClient.storage
            .from("product-images")
            .upload(filePath, file);

        if (error) {
            throw new Error("Image upload failed: " + error.message);
        }

        const { data } = supabaseClient.storage
            .from("product-images")
            .getPublicUrl(filePath);

        return data.publicUrl;

    }

        // ======================================
    // COLOUR VARIANT EDITOR
    // ======================================

    function renderColorVariants() {

        colorVariantsList.innerHTML = "";

        colorVariants.forEach(function (variant, index) {

            const row = document.createElement("div");
            row.className = "color-variant-row";

            row.innerHTML = `
                <div>
                    <label>Colour Name</label>
                    <input
                        type="text"
                        class="variant-name"
                        value="${variant.name || ""}"
                        placeholder="Example: Black"
                    >
                </div>

                <div>
                    <label>Choose Colour</label>
                    <input
                        type="color"
                        class="variant-hex"
                        value="${variant.hex || "#000000"}"
                    >
                </div>

                <div>
                    <label>Variant Image</label>
                    <input
                        type="file"
                        class="variant-image"
                        accept="image/jpeg,image/png,image/webp"
                    >
                    <p class="variant-image-status">
                        ${variant.image_url ? "Existing image available" : "No image selected"}
                    </p>
                </div>

                <button type="button" class="remove-variant">
                    Remove
                </button>
            `;

            row.querySelector(".variant-name").addEventListener("input", function () {
                colorVariants[index].name = this.value;
            });

            row.querySelector(".variant-hex").addEventListener("input", function () {
                colorVariants[index].hex = this.value;
            });

            row.querySelector(".variant-image").addEventListener("change", function () {
                colorVariants[index].file = this.files[0] || null;

                row.querySelector(".variant-image-status").textContent =
                    this.files[0]
                        ? this.files[0].name
                        : "No new image selected";
            });

            row.querySelector(".remove-variant").addEventListener("click", function () {
                colorVariants.splice(index, 1);
                renderColorVariants();
            });

            colorVariantsList.appendChild(row);

        });

    }

    // Add colour option

    addColorVariantButton.addEventListener("click", function () {

        colorVariants.push({
            name: "",
            hex: "#000000",
            image_url: "",
            file: null
        });

        renderColorVariants();

    });

    // Show or hide colour editor

    enableColorVariants.addEventListener("change", function () {

        colorVariantsEditor.hidden = !this.checked;

        if (!this.checked) {
            colorVariants = [];
            renderColorVariants();
        }

    });


    // ======================================
    // ADD / UPDATE PRODUCT
    // ======================================

    
productForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    saveProductButton.disabled = true;
    showMessage(productMessage, "Saving product...");

    try {

        const selectedCategory = productCategory.value;
        const selectedSubcategory = productSubcategory.value;

        if (!selectedCategory) {
            throw new Error("Please select a category.");
        }

        const mrp = Number(productMRP.value);
        const sellingPrice = Number(productPrice.value);

        if (mrp <= 0 || sellingPrice <= 0 || sellingPrice > mrp) {
            throw new Error(
                "MRP must be greater than or equal to the selling price."
            );
        }

        // Prepare colour variants
        let finalColorVariants = [];

        if (enableColorVariants.checked) {

            if (colorVariants.length === 0) {
                throw new Error("Please add at least one colour option.");
            }

            for (const variant of colorVariants) {

                if (!variant.name.trim()) {
                    throw new Error("Please enter a name for every colour.");
                }

                if (!variant.file && !variant.image_url) {
                    throw new Error(
                        "Please upload an image for " + variant.name + "."
                    );
                }
            }

            finalColorVariants = await Promise.all(
                colorVariants.map(async function (variant) {

                    let imageURL = variant.image_url || "";

                    if (variant.file) {
                        imageURL = await uploadProductImage(variant.file);
                    }

                    return {
                        name: variant.name.trim(),
                        hex: variant.hex || "#000000",
                        image_url: imageURL
                    };

                })
            );
        }

        // Upload main product images
        const uploadedImageURLs = await Promise.all(
            selectedProductImages.map(file => uploadProductImage(file))
        );

        const finalImageURLs = [
            ...existingProductImages,
            ...uploadedImageURLs
        ];

        const imageURL = finalImageURLs[0] || null;

        const productData = {
            name: productName.value.trim(),
            category: selectedCategory,
            subcategory: selectedSubcategory || null,
            description: productDescription.value.trim(),
            mrp: mrp,
            price: sellingPrice,
            stock: Number(productStock.value),
            image_url: imageURL,
            image_urls: finalImageURLs,
            color_variants: finalColorVariants,
            is_active: productActive.checked
        };

        if (!productData.name) {
            throw new Error("Please enter a product name.");
        }

        if (!Number.isFinite(productData.price) || productData.price < 0) {
            throw new Error("Please enter a valid price.");
        }

        if (!Number.isInteger(productData.stock) || productData.stock < 0) {
            throw new Error("Please enter a valid stock quantity.");
        }

        let error;

        if (productId.value) {

            const result = await supabaseClient
                .from("products")
                .update(productData)
                .eq("id", productId.value);

            error = result.error;

        } else {

            const result = await supabaseClient
                .from("products")
                .insert(productData);

            error = result.error;

        }

        if (error) {
            throw new Error(error.message);
        }

        showMessage(
            productMessage,
            productId.value
                ? "Product updated successfully!"
                : "Product added successfully!"
        );

        resetProductForm();

        await loadProducts();

    } catch (error) {

        console.error("Product save error:", error);
        showMessage(productMessage, error.message, true);

    } finally {

        saveProductButton.disabled = false;

    }

});


    // ======================================
    // RESET PRODUCT FORM
    // ======================================

    
function resetProductForm() {
    productForm.reset();

    productId.value = "";
    editingProduct = null;

    existingProductImages = [];
    selectedProductImages = [];

    clearImagePreviews();
    imagePreviewContainer.innerHTML = "";

    productSubcategory.innerHTML =
        '<option value="">Select subcategory</option>';

    productActive.checked = true;

    // Reset colour variants
    document.getElementById("enableColorVariants").checked = false;
    document.getElementById("colorVariantsEditor").hidden = true;
    document.getElementById("colorVariantsList").innerHTML = "";

    saveProductButton.textContent = "Add Product";
    cancelEditButton.hidden = true;
}
    // ======================================
    // LOAD PRODUCTS
    // ======================================

    async function loadProducts() {

        productList.textContent = "Loading products...";

        const { data, error } = await supabaseClient
            .from("products")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            productList.textContent =
                "Unable to load products: " + error.message;
            return;
        }

        products = data || [];

        renderProductList();

    }


    // ======================================
    // DISPLAY PRODUCTS
    // ======================================

    


function renderProductList() {

    if (products.length === 0) {
        productList.innerHTML = "<p>No products added yet.</p>";
        return;
    }

    productList.innerHTML = products.map(function (product) {

        const price = Number(product.price || 0);
        const mrp = Number(product.mrp ?? product.price ?? 0);
        const stock = Number(product.stock || 0);

        const discount = mrp > price && mrp > 0
            ? Math.round(((mrp - price) / mrp) * 100)
            : 0;

        return `
            <div class="product-admin-card">

                <div class="product-admin-image">
                    ${
                        product.image_url
                            ? `<img
                                src="${escapeHTML(product.image_url)}"
                                alt="${escapeHTML(product.name)}"
                                loading="lazy"
                            >`
                            : `<div class="no-product-image">No Image</div>`
                    }
                </div>

                <div class="product-admin-info">

                    <h3>${escapeHTML(product.name)}</h3>

                    <p class="admin-product-price">
                        ₹${price.toFixed(2)}
                    </p>

                    ${
                        mrp > price
                            ? `<p>
                                MRP: <del>₹${mrp.toFixed(2)}</del>
                                <strong>(${discount}% OFF)</strong>
                               </p>`
                            : `<p>MRP: ₹${mrp.toFixed(2)}</p>`
                    }

                    <p>
                        ${escapeHTML(product.category)}
                        ${product.subcategory
                            ? " / " + escapeHTML(product.subcategory)
                            : ""}
                    </p>

                    <p>
                        Stock:
                        <strong>${stock}</strong>
                    </p>

                    <span class="product-admin-status ${
                        product.is_active ? "visible" : "hidden"
                    }">
                        ${product.is_active ? "Visible" : "Hidden"}
                    </span>

                </div>

                <div class="product-admin-actions">

                    <button type="button"
                        data-edit-product="${escapeHTML(product.id)}">
                        Edit
                    </button>

                    <button type="button"
                        class="delete-product-button"
                        data-delete-product="${escapeHTML(product.id)}">
                        Delete
                    </button>

                </div>


            </div>
        `;

    }).join("");

}


    // ======================================
    // EDIT / DELETE PRODUCTS
    // ======================================

    productList.addEventListener("click", async function (event) {
console.log("PRODUCT LIST CLICKED", event.target);
        const editButton = event.target.closest("[data-edit-product]");
        const deleteButton = event.target.closest("[data-delete-product]");

        if (editButton) {

            const id = editButton.dataset.editProduct;

            const product = products.find(item =>
                String(item.id) === String(id)
            );

            if (!product) return;

            editingProduct = product;

            productId.value = product.id;
            productName.value = product.name || "";
            productCategory.value = product.category || "";

            updateProductSubcategories(product.subcategory || "");

            productDescription.value = product.description || "";
            productPrice.value = product.price ?? "";
            productMRP.value = product.mrp ?? product.price ?? "";
            productStock.value = product.stock ?? "";
            productActive.checked = product.is_active !== false;
            // Restore saved colour variants
colorVariants = Array.isArray(product.color_variants)
    ? product.color_variants.map(function (variant) {
        return {
            name: variant.name || "",
            hex: variant.hex || "#000000",
            image_url: variant.image_url || "",
            file: null
        };
    })
    : [];

enableColorVariants.checked = colorVariants.length > 0;

colorVariantsEditor.hidden = !enableColorVariants.checked;

renderColorVariants();

            
            productImage.value = "";

            existingProductImages = Array.isArray(product.image_urls)
                ? [...product.image_urls]
                : (product.image_url ? [product.image_url] : []);

            selectedProductImages = [];

            renderImagePreviews();


            saveProductButton.textContent = "Update Product";
            cancelEditButton.hidden = false;

            showMessage(productMessage, "Editing " + product.name);

            document.querySelector('[data-section="products"]').click();

            window.scrollTo({ top: 0, behavior: "smooth" });

            return;
        }


        if (deleteButton) {

            const id = deleteButton.dataset.deleteProduct;

            const product = products.find(item =>
                String(item.id) === String(id)
            );

            if (!product) return;

            if (!confirm("Delete " + product.name + "?")) {
                return;
            }

            const { error } = await supabaseClient
                .from("products")
                .delete()
                .eq("id", id);

            if (error) {
                alert("Unable to delete product: " + error.message);
                return;
            }

            if (editingProduct && String(editingProduct.id) === String(id)) {
                resetProductForm();
            }

            await loadProducts();

            showMessage(productMessage, "Product deleted successfully.");

        }

    });


    // ======================================
    // ORDERS MANAGEMENT
    // ======================================

    const ordersList = document.getElementById("ordersList");
    const ordersMessage = document.getElementById("ordersMessage");
    const refreshOrdersButton = document.getElementById("refreshOrdersButton");

    const orderStatuses = [
        "Pending",
        "Confirmed",
        "Processing",
        "Shipped",
        "Delivered",
        "Cancelled"
    ];

    let orders = [];

    function formatOrderItems(items) {
    if (typeof items === "string") {
        try {
            items = JSON.parse(items);
        } catch {
            return "Unable to read product details.";
        }
    }

    if (!Array.isArray(items) || items.length === 0) {
        return "No item details available.";
    }

    return items.map(item => {
        const name = escapeHTML(item.name || "Product");
        const quantity = Number(item.quantity || 0);
        const price = Number(item.price || 0);
        const subtotal = quantity * price;

        return `${name} × ${quantity} — ₹${subtotal.toFixed(2)}`;
    }).join("\n");
}

    function renderOrders() {
        document.getElementById("totalOrders").textContent = orders.length;

        document.getElementById("pendingOrders").textContent =
            orders.filter(order => order.status === "Pending").length;

        document.getElementById("deliveredOrders").textContent =
            orders.filter(order => order.status === "Delivered").length;

        if (orders.length === 0) {
            ordersList.innerHTML = "<p>No orders received yet.</p>";
            return;
        }

        ordersList.innerHTML = orders.map(order => {
            const currentStatus = order.status || "Pending";

            const statusOptions = [...new Set([
                ...orderStatuses,
                currentStatus
            ])];

            return `
                <div class="order-card">
                    <h3>Order #${escapeHTML(order.id)}</h3>

                    <p><strong>Customer:</strong> ${escapeHTML(order.name)}</p>
                    <p><strong>Phone:</strong> ${escapeHTML(order.phone)}</p>

                    <p><strong>Address:</strong>
                        ${escapeHTML(order.address)},
                        ${escapeHTML(order.customer_city)},
                        ${escapeHTML(order.customer_pin_code)}
                    </p>

                    <h4>Ordered Products</h4>
                    <div class="ordered-products">
                        ${formatOrderItems(order.items).split("\n").map(item => `
                            <p>${item}</p>
                        `).join("")}
                    </div>

                    <p>Subtotal: ₹${Number(order.subtotal || 0).toFixed(2)}</p>
                    <p>Coupon: ${escapeHTML(order.coupon_code || "None")}</p>
                    <p>Discount: ₹${Number(order.discount_amount || 0).toFixed(2)}</p>
                    <p>Delivery: ₹${Number(order.delivery_fee || 0).toFixed(2)}</p>

                    <h3>Total: ₹${Number(order.total || 0).toFixed(2)}</h3>

                    <p><strong>Order Date:</strong>
                        ${order.created_at
                            ? escapeHTML(new Date(order.created_at).toLocaleString())
                            : "Not available"}
                    </p>

                    <label>Order Status</label>

                    <select data-order-status="${escapeHTML(order.id)}">
                        ${statusOptions.map(status => `
                            <option value="${escapeHTML(status)}"
                                ${status === currentStatus ? "selected" : ""}>
                                ${escapeHTML(status)}
                            </option>
                        `).join("")}
                    </select>
                </div>
            `;
        }).join("");
    }

    async function loadOrders() {
        ordersList.textContent = "Loading orders...";

        const { data, error } = await supabaseClient
            .from("orders")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            ordersList.textContent =
                "Unable to load orders: " + error.message;
            return;
        }

        orders = data || [];
        renderOrders();
    }

    refreshOrdersButton.addEventListener("click", loadOrders);

    const ordersNavButton = document.querySelector(
        '[data-section="orders"]'
    );

    ordersNavButton.addEventListener("click", loadOrders);

    ordersList.addEventListener("change", async function (event) {
        const statusSelect = event.target.closest("[data-order-status]");

        if (!statusSelect) return;

        const orderId = statusSelect.dataset.orderStatus;
        const newStatus = statusSelect.value;

        statusSelect.disabled = true;

        const { error } = await supabaseClient
            .from("orders")
            .update({ status: newStatus })
            .eq("id", orderId);

        statusSelect.disabled = false;

        if (error) {
            alert("Unable to update order status: " + error.message);
            await loadOrders();
            return;
        }

        const order = orders.find(item =>
            String(item.id) === String(orderId)
        );

        if (order) {
            order.status = newStatus;
        }

        renderOrders();

        showMessage(ordersMessage, "Order status updated successfully!");
    });

    // ======================================
    // COUPON MANAGEMENT
    // ======================================

    const couponForm = document.getElementById("couponForm");
    const couponId = document.getElementById("couponId");
    const couponCode = document.getElementById("couponCode");
    const couponDiscountType = document.getElementById("couponDiscountType");
    const couponDiscountValue = document.getElementById("couponDiscountValue");
    const couponMinimumOrder = document.getElementById("couponMinimumOrder");
    const couponExpiryDate = document.getElementById("couponExpiryDate");
    const couponActive = document.getElementById("couponActive");
    const couponMessage = document.getElementById("couponMessage");
    const couponList = document.getElementById("couponList");
    const couponFormHeading = document.getElementById("couponFormHeading");
    const saveCouponButton = document.getElementById("saveCouponButton");
    const cancelCouponEditButton = document.getElementById("cancelCouponEditButton");
    const refreshCouponsButton = document.getElementById("refreshCouponsButton");

    let coupons = [];

    // LOAD COUPONS

    async function loadCoupons() {

        couponList.textContent = "Loading coupons...";

        const { data, error } = await supabaseClient
            .from("coupons")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            couponList.textContent =
                "Unable to load coupons: " + error.message;
            return;
        }

        coupons = data || [];
        renderCoupons();
    }


    // DISPLAY COUPONS

    function renderCoupons() {

        if (coupons.length === 0) {
            couponList.innerHTML = "<p>No coupons created yet.</p>";
            return;
        }

        couponList.innerHTML = coupons.map(function (coupon) {

            const discount = coupon.discount_type === "percentage"
                ? Number(coupon.discount_value) + "% OFF"
                : "₹" + Number(coupon.discount_value).toFixed(2) + " OFF";

            const expiry = coupon.expiry_date
                ? new Date(coupon.expiry_date).toLocaleDateString()
                : "No expiry date";

            return `
                <div class="coupon-management-box">

                    <h3>${escapeHTML(coupon.code)}</h3>

                    <p><strong>Discount:</strong>
                        ${escapeHTML(discount)}
                    </p>

                    <p><strong>Minimum Order:</strong>
                        ₹${Number(coupon.minimum_order || 0).toFixed(2)}
                    </p>

                    <p><strong>Expiry:</strong>
                        ${escapeHTML(expiry)}
                    </p>

                    <p>
                        <strong>Status:</strong>
                        ${coupon.is_active ? "Active" : "Inactive"}
                    </p>

                    <button type="button"
                        data-edit-coupon="${escapeHTML(coupon.id)}">
                        Edit
                    </button>

                    <button type="button"
                        data-toggle-coupon="${escapeHTML(coupon.id)}">
                        ${coupon.is_active ? "Deactivate" : "Activate"}
                    </button>

                    <button type="button"
                        data-delete-coupon="${escapeHTML(coupon.id)}">
                        Delete
                    </button>

                </div>
            `;

        }).join("");
    }


    // CREATE / UPDATE COUPON

    couponForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        saveCouponButton.disabled = true;

        showMessage(couponMessage, "Saving coupon...");

        try {

            const code = couponCode.value.trim().toUpperCase();
            const discountType = couponDiscountType.value;
            const discountValue = Number(couponDiscountValue.value);
            const minimumOrder = Number(couponMinimumOrder.value);

            if (!code) {
                throw new Error("Please enter a coupon code.");
            }

            if (!/^[A-Z0-9_-]+$/.test(code)) {
                throw new Error(
                    "Use only letters, numbers, hyphens and underscores in the coupon code."
                );
            }

            if (
                !Number.isFinite(discountValue) ||
                discountValue <= 0
            ) {
                throw new Error("Discount value must be greater than zero.");
            }

            if (
                discountType === "percentage" &&
                discountValue > 100
            ) {
                throw new Error("Percentage discount cannot exceed 100%.");
            }

            if (
                !Number.isFinite(minimumOrder) ||
                minimumOrder < 0
            ) {
                throw new Error("Enter a valid minimum order value.");
            }

            const couponData = {
                code: code,
                discount_type: discountType,
                discount_value: discountValue,
                minimum_order: minimumOrder,
                expiry_date: couponExpiryDate.value || null,
                is_active: couponActive.checked
            };

            let error;

            if (couponId.value) {

                const result = await supabaseClient
                    .from("coupons")
                    .update(couponData)
                    .eq("id", couponId.value);

                error = result.error;

            } else {

                const result = await supabaseClient
                    .from("coupons")
                    .insert(couponData);

                error = result.error;
            }

            if (error) {
                throw new Error(error.message);
            }

            showMessage(
                couponMessage,
                couponId.value
                    ? "Coupon updated successfully!"
                    : "Coupon created successfully!"
            );

            resetCouponForm();

            await loadCoupons();

        } catch (error) {

            console.error("Coupon save error:", error);
            showMessage(couponMessage, error.message, true);

        } finally {

            saveCouponButton.disabled = false;

        }

    });


    // RESET COUPON FORM

    function resetCouponForm() {

        couponForm.reset();

        couponId.value = "";
        couponActive.checked = true;

        couponFormHeading.textContent = "Create New Coupon";
        saveCouponButton.textContent = "Create Coupon";

        cancelCouponEditButton.hidden = true;
    }


    // CANCEL EDIT

    cancelCouponEditButton.addEventListener("click", function () {

        resetCouponForm();
        showMessage(couponMessage, "");

    });


    // REFRESH COUPONS

    refreshCouponsButton.addEventListener("click", loadCoupons);


    // EDIT / ACTIVATE / DEACTIVATE / DELETE

    couponList.addEventListener("click", async function (event) {

        const editButton = event.target.closest("[data-edit-coupon]");
        const toggleButton = event.target.closest("[data-toggle-coupon]");
        const deleteButton = event.target.closest("[data-delete-coupon]");

        // EDIT COUPON

        if (editButton) {

            const id = editButton.dataset.editCoupon;

            const coupon = coupons.find(item =>
                String(item.id) === String(id)
            );

            if (!coupon) return;

            couponId.value = coupon.id;
            couponCode.value = coupon.code;
            couponDiscountType.value = coupon.discount_type;
            couponDiscountValue.value = coupon.discount_value;
            couponMinimumOrder.value = coupon.minimum_order;
            couponExpiryDate.value = coupon.expiry_date
                ? String(coupon.expiry_date).slice(0, 10)
                : "";

            couponActive.checked = coupon.is_active;

            couponFormHeading.textContent = "Edit Coupon";
            saveCouponButton.textContent = "Update Coupon";
            cancelCouponEditButton.hidden = false;

            document.querySelector('[data-section="coupons"]').click();

            window.scrollTo({ top: 0, behavior: "smooth" });

            return;
        }


        // ACTIVATE / DEACTIVATE

        if (toggleButton) {

            const id = toggleButton.dataset.toggleCoupon;

            const coupon = coupons.find(item =>
                String(item.id) === String(id)
            );

            if (!coupon) return;

            const { error } = await supabaseClient
                .from("coupons")
                .update({ is_active: !coupon.is_active })
                .eq("id", id);

            if (error) {
                alert("Unable to update coupon: " + error.message);
                return;
            }

            await loadCoupons();

            showMessage(couponMessage, "Coupon status updated.");

            return;
        }


        // DELETE COUPON

        if (deleteButton) {

            const id = deleteButton.dataset.deleteCoupon;

            const coupon = coupons.find(item =>
                String(item.id) === String(id)
            );

            if (!coupon) return;

            if (!confirm("Are you sure you want to delete coupon " + coupon.code + "?")) {
                return;
            }

            const { error } = await supabaseClient
                .from("coupons")
                .delete()
                .eq("id", id);

            if (error) {
                alert("Unable to delete coupon: " + error.message);
                return;
            }

            await loadCoupons();

            showMessage(couponMessage, "Coupon deleted successfully.");

        }

    });


    // LOAD COUPONS WHEN OPENING THE SECTION

    const couponsNavButton = document.querySelector(
        '[data-section="coupons"]'
    );

    couponsNavButton.addEventListener("click", loadCoupons);


    // ======================================
    // INITIAL LOAD
    // ======================================

    await loadCategories();
    await loadProducts();
    await loadOrders();
    await loadCoupons();
});
