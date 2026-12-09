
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
    const productStock = document.getElementById("productStock");
    const productImage = document.getElementById("productImage");
    const productActive = document.getElementById("productActive");
    const productMessage = document.getElementById("productMessage");
    const productList = document.getElementById("productList");
    const imagePreview = document.getElementById("imagePreview");
    const imageHelp = document.getElementById("imageHelp");
    const saveProductButton = document.getElementById("saveProductButton");
    const cancelEditButton = document.getElementById("cancelEditButton");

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

    productImage.addEventListener("change", function () {

        const file = productImage.files[0];

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            showMessage(
                productMessage,
                "Please choose a JPG, PNG or WEBP image.",
                true
            );
            productImage.value = "";
            return;
        }

        const imageURL = URL.createObjectURL(file);

        imagePreview.src = imageURL;
        imagePreview.hidden = false;

        imageHelp.textContent = file.name;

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

            let imageURL = editingProduct?.image_url || null;

            const selectedFile = productImage.files[0];

            if (selectedFile) {
                imageURL = await uploadProductImage(selectedFile);
            }

            const productData = {
                name: productName.value.trim(),
                category: selectedCategory,
                subcategory: selectedSubcategory || null,
                description: productDescription.value.trim(),
                price: Number(productPrice.value),
                stock: Number(productStock.value),
                image_url: imageURL,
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

        productSubcategory.innerHTML =
            '<option value="">Select subcategory</option>';

        productActive.checked = true;

        imagePreview.src = "";
        imagePreview.hidden = true;

        imageHelp.textContent =
            "Choose a photo from your computer.";

        saveProductButton.textContent = "Add Product";
        cancelEditButton.hidden = true;

    }


    cancelEditButton.addEventListener("click", function () {

        resetProductForm();
        showMessage(productMessage, "Edit cancelled.");

    });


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

            return `
                <div style="border:1px solid #ddd; padding:15px; margin:12px 0; border-radius:10px;">

                    ${
                        product.image_url
                            ? `<img src="${escapeHTML(product.image_url)}"
                                alt="${escapeHTML(product.name)}"
                                style="width:100px;height:100px;object-fit:cover;border-radius:8px;">`
                            : ""
                    }

                    <h3>${escapeHTML(product.name)}</h3>

                    <p>Category: ${escapeHTML(product.category)}</p>

                    <p>Subcategory: ${escapeHTML(product.subcategory || "None")}</p>

                    <p>Price: ₹${Number(product.price).toFixed(2)}</p>

                    <p>Stock: ${escapeHTML(product.stock)}</p>

                    <p>Status: ${product.is_active ? "Visible" : "Hidden"}</p>

                    <button type="button" data-edit-product="${escapeHTML(product.id)}">
                        Edit
                    </button>

                    <button type="button" data-delete-product="${escapeHTML(product.id)}">
                        Delete
                    </button>

                </div>
            `;

        }).join("");

    }


    // ======================================
    // EDIT / DELETE PRODUCTS
    // ======================================

    productList.addEventListener("click", async function (event) {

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
            productStock.value = product.stock ?? "";
            productActive.checked = product.is_active !== false;

            productImage.value = "";

            if (product.image_url) {
                imagePreview.src = product.image_url;
                imagePreview.hidden = false;
                imageHelp.textContent = "Choose a new photo to replace the current one.";
            } else {
                imagePreview.hidden = true;
                imageHelp.textContent = "Choose a photo from your computer.";
            }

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
    // INITIAL LOAD
    // ======================================

    await loadCategories();
    await loadProducts();

});
