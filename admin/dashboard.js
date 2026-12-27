"use strict";

document.addEventListener("DOMContentLoaded", async () => {
    // ==========================================
    // ADORA JEWELS - ADMIN DASHBOARD
    // ==========================================

    const client = window.supabaseClient;

    if (!client) {
        alert("Supabase connection not found. Please check supabase.js.");
        return;
    }

    const $ = (id) => document.getElementById(id);

    const state = {
        categories: [],
        products: [],
        orders: [],
        coupons: [],
        reviews: [],
        productCosts: {},
        existingProductImages: [],
        selectedProductImages: [],
        previewObjectURLs: [],
        colorVariants: [],

        // Category image management
        currentCategoryImage: null,
        selectedCategoryImage: null,
        categoryImageMarkedForRemoval: false,
        categoryImagePreviewURL: null
    };

    const LOW_STOCK_LIMIT = 5;
    const MAX_PRODUCT_IMAGES = 5;
    const YEAR_END_SALE_DISCOUNTS = [30, 40, 50, 70];

    function calculateSalePrice(mrp, discount) {
        return Math.round(mrp * (1 - discount / 100) * 100) / 100;
    }

    function updateSalePriceFromSelection() {
        const saleToggle = $("productYearEndSale");
        const discountInput = $("productSaleDiscount");
        const mrpInput = $("productMRP");
        const priceInput = $("productPrice");

        if (!saleToggle || !discountInput || !mrpInput || !priceInput) return;

        discountInput.disabled = !saleToggle.checked;
        if (!saleToggle.checked) return;

        const mrp = Number(mrpInput.value);
        const discount = Number(discountInput.value);
        if (Number.isFinite(mrp) && mrp > 0 && YEAR_END_SALE_DISCOUNTS.includes(discount)) {
            priceInput.value = calculateSalePrice(mrp, discount).toFixed(2);
        }
    }

    $("productYearEndSale")?.addEventListener("change", updateSalePriceFromSelection);
    $("productSaleDiscount")?.addEventListener("change", updateSalePriceFromSelection);
    $("productMRP")?.addEventListener("change", updateSalePriceFromSelection);

    const MAX_CATEGORY_IMAGE_SIZE = 5 * 1024 * 1024;

    // ==========================================
    // STORE SETTINGS
    // ==========================================

    async function loadStoreSettings() {
        const { data, error } = await client
            .from("store_settings")
            .select("*")
            .eq("id", 1)
            .single();

        if (error) {
            if ($("storeSettingsMessage")) {
                $("storeSettingsMessage").textContent =
                    "Could not load store settings.";
            }

            console.error(error);
            return;
        }

        if ($("storeContactNumber")) {
            $("storeContactNumber").value = data.contact_number || "";
        }
    }

    async function saveStoreSettings(event) {
        event.preventDefault();

        const contactNumber = $("storeContactNumber").value.trim();
        const message = $("storeSettingsMessage");
        const button = $("saveStoreSettingsButton");

        if (!/^[0-9]{10}$/.test(contactNumber)) {
            message.textContent = "Enter a valid 10-digit mobile number.";
            return;
        }

        button.disabled = true;
        message.textContent = "Saving...";

        try {
            const { data, error } = await client
                .from("store_settings")
                .upsert({
                    id: 1,
                    contact_number: contactNumber,
                    updated_at: new Date().toISOString()
                })
                .select()
                .single();

            if (error) throw error;

            $("storeContactNumber").value = data.contact_number;
            message.textContent = "Contact number saved successfully!";

        } catch (error) {
            message.textContent =
                "Could not save settings: " + getErrorMessage(error);

            console.error("Store settings error:", error);

        } finally {
            button.disabled = false;
        }
    }

    // ==========================================
    // SHARED HELPERS
    // ==========================================

    function showMessage(element, message, type = "error") {
        if (!element) return;

        element.textContent = message;
        element.className = `admin-message ${type}`;
    }

    function clearMessage(element) {
        if (!element) return;

        element.textContent = "";
        element.className = "admin-message";
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, (character) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function formatCurrency(value) {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        }).format(Number(value) || 0);
    }

    function formatDate(value) {
        if (!value) return "—";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return "—";

        return date.toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short"
        });
    }

    function setButtonLoading(button, loading, loadingText = "Saving...") {
        if (!button) return;

        if (loading) {
            button.dataset.originalText = button.textContent;
            button.textContent = loadingText;
            button.disabled = true;
        } else {
            button.textContent =
                button.dataset.originalText || button.textContent;

            button.disabled = false;
        }
    }

    function getErrorMessage(error) {
        return error?.message || "Something went wrong. Please try again.";
    }

    // ==========================================
    // ADMIN AUTHENTICATION
    // ==========================================

    async function verifyAdmin() {
        const { data, error } = await client.auth.getSession();

        if (error || !data?.session) {
            window.location.href = "login.html";
            return false;
        }

        const userId = data.session.user.id;

        const { data: admin, error: adminError } = await client
            .from("admin_users")
            .select("user_id")
            .eq("user_id", userId)
            .maybeSingle();

        if (adminError || !admin) {
            await client.auth.signOut();
            window.location.href = "login.html";
            return false;
        }

        return true;
    }

    // ==========================================
    // NAVIGATION
    // ==========================================

    const navButtons = document.querySelectorAll("[data-section]");
    const sections = document.querySelectorAll(".admin-section");

    async function openSection(sectionName) {
        sections.forEach((section) => {
            section.hidden = section.id !== sectionName;
        });

        navButtons.forEach((button) => {
            button.classList.toggle(
                "active",
                button.dataset.section === sectionName
            );
        });

        switch (sectionName) {
            case "overview":
                await updateOverview();
                break;

            case "products":
                await loadProducts();
                break;

            case "categories":
                await loadCategories();
                break;

            case "orders":
                await loadOrders();
                break;

            case "coupons":
                await loadCoupons();
                break;

            case "reviews":
                await loadReviews();
                break;
        }
    }

    navButtons.forEach((button) => {
        button.addEventListener("click", async () => {
            await openSection(button.dataset.section);
        });
    });

    $("logoutButton")?.addEventListener("click", async () => {
        await client.auth.signOut();
        window.location.href = "login.html";
    });

    // ==========================================
    // CATEGORIES - IMAGE MANAGEMENT
    // ==========================================

    const categoryForm = $("categoryForm");
    const categoryIdInput = $("categoryId");
    const categoryNameInput = $("categoryName");
    const categoryMessage = $("categoryMessage");
    const categoryList = $("categoryList");

    const subcategoryForm = $("subcategoryForm");
    const subcategoryIdInput = $("subcategoryId");
    const subcategoryCategoryInput = $("subcategoryCategory");
    const subcategoryNameInput = $("subcategoryName");
    const subcategoryMessage = $("subcategoryMessage");
    const subcategoryList = $("subcategoryList");

    // Create category image controls inside the existing form.
    // No manual HTML changes are required.

    function createCategoryImageControls() {
        if (!categoryForm || $("categoryImageUploadArea")) return;

        const wrapper = document.createElement("div");

        wrapper.id = "categoryImageUploadArea";

        wrapper.style.cssText = `
            margin: 16px 0;
            padding: 14px;
            border: 1px solid #d8c9b8;
            border-radius: 10px;
        `;

        wrapper.innerHTML = `
            <label
                for="categoryImageInput"
                style="display:block;font-weight:600;margin-bottom:8px;"
            >
                Category Image
            </label>

            <input
                type="file"
                id="categoryImageInput"
                accept="image/jpeg,image/png,image/webp"
            >

            <p style="font-size:12px;margin:8px 0;color:#777;">
                JPG, PNG or WEBP. Maximum size: 5 MB.
            </p>

            <div
                id="categoryImagePreviewContainer"
                style="display:none;margin-top:12px;"
            >
                <img
                    id="categoryImagePreview"
                    src=""
                    alt="Category image preview"
                    style="
                        width:140px;
                        height:140px;
                        object-fit:cover;
                        border-radius:8px;
                        border:1px solid #ddd;
                        display:block;
                    "
                >

                <button
                    type="button"
                    id="removeCategoryImageButton"
                    style="margin-top:8px;"
                >
                    Remove Image
                </button>
            </div>
        `;

        const saveButton = $("saveCategoryButton");

        if (saveButton && saveButton.parentElement) {
            saveButton.parentElement.insertBefore(wrapper, saveButton);
        } else {
            categoryForm.appendChild(wrapper);
        }

        $("categoryImageInput")?.addEventListener("change", handleCategoryImageSelection);

        $("removeCategoryImageButton")?.addEventListener(
            "click",
            removeCategoryImage
        );
    }

    function renderCategoryImagePreview(url) {
        const container = $("categoryImagePreviewContainer");
        const preview = $("categoryImagePreview");

        if (!container || !preview) return;

        if (!url) {
            preview.removeAttribute("src");
            container.style.display = "none";
            return;
        }

        preview.src = url;
        container.style.display = "block";
    }

    function clearCategoryImagePreviewURL() {
        if (state.categoryImagePreviewURL) {
            URL.revokeObjectURL(state.categoryImagePreviewURL);
            state.categoryImagePreviewURL = null;
        }
    }

    function handleCategoryImageSelection(event) {
        const file = event.target.files?.[0];

        if (!file) return;

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            showMessage(
                categoryMessage,
                "Please choose a JPG, PNG or WEBP image."
            );

            event.target.value = "";
            return;
        }

        if (file.size > MAX_CATEGORY_IMAGE_SIZE) {
            showMessage(
                categoryMessage,
                "Category image must be smaller than 5 MB."
            );

            event.target.value = "";
            return;
        }

        clearCategoryImagePreviewURL();

        state.selectedCategoryImage = file;
        state.categoryImageMarkedForRemoval = false;

        state.categoryImagePreviewURL = URL.createObjectURL(file);

        renderCategoryImagePreview(state.categoryImagePreviewURL);
        clearMessage(categoryMessage);
    }

    function removeCategoryImage() {
        state.selectedCategoryImage = null;
        state.categoryImageMarkedForRemoval = true;

        clearCategoryImagePreviewURL();
        renderCategoryImagePreview(null);

        const input = $("categoryImageInput");

        if (input) input.value = "";

        showMessage(
            categoryMessage,
            "Image will be removed when you save the category.",
            "success"
        );
    }

    function resetCategoryImageControls() {
        state.currentCategoryImage = null;
        state.selectedCategoryImage = null;
        state.categoryImageMarkedForRemoval = false;

        clearCategoryImagePreviewURL();

        const input = $("categoryImageInput");

        if (input) input.value = "";

        renderCategoryImagePreview(null);
    }

    function setCategoryImageForEditing(category) {
        resetCategoryImageControls();

        state.currentCategoryImage = category.image_url || null;

        if (category.image_url) {
            renderCategoryImagePreview(category.image_url);
        }
    }

    async function uploadCategoryImage(categoryId) {
        const file = state.selectedCategoryImage;

        if (!file) return null;

        const extension = file.name.split(".").pop().toLowerCase();

        const safeId = String(categoryId).replace(/[^a-zA-Z0-9_-]/g, "");

        const filePath =
            `categories/${safeId}-${Date.now()}.${extension}`;

        const { error } = await client.storage
            .from("product-images")
            .upload(filePath, file, {
                cacheControl: "3600",
                upsert: false
            });

        if (error) throw error;

        const { data } = client.storage
            .from("product-images")
            .getPublicUrl(filePath);

        if (!data?.publicUrl) {
            throw new Error("Could not generate the category image URL.");
        }

        return data.publicUrl;
    }

    async function saveCategoryImage(categoryId) {
        let imageURL = state.currentCategoryImage;

        if (state.categoryImageMarkedForRemoval) {
            imageURL = null;
        }

        if (state.selectedCategoryImage) {
            imageURL = await uploadCategoryImage(categoryId);
        }

        const { error } = await client
            .from("categories")
            .update({ image_url: imageURL })
            .eq("id", categoryId);

        if (error) throw error;
    }

    // ==========================================
    // CATEGORIES - LOAD
    // ==========================================

    async function loadCategories() {
        try {
            const { data, error } = await client
                .from("categories")
                .select("id, name, parent_id, is_active, image_url")
                .eq("is_active", true)
                .order("name");

            if (error) throw error;

            state.categories = data || [];

            renderCategoryDropdowns();
            renderCategories();

        } catch (error) {
            console.error("Category loading error:", error);
            showMessage(categoryMessage, getErrorMessage(error));
        }
    }

    function renderCategoryDropdowns() {
        const mainCategories = state.categories.filter(
            (category) => !category.parent_id
        );

        if ($("productCategory")) {
            $("productCategory").innerHTML =
                `<option value="">Select category</option>` +
                mainCategories.map((category) => `
                    <option value="${escapeHTML(category.name)}">
                        ${escapeHTML(category.name)}
                    </option>
                `).join("");
        }

        if (subcategoryCategoryInput) {
            subcategoryCategoryInput.innerHTML =
                `<option value="">Select parent category</option>` +
                mainCategories.map((category) => `
                    <option value="${escapeHTML(category.id)}">
                        ${escapeHTML(category.name)}
                    </option>
                `).join("");
        }

        updateProductSubcategoryDropdown();
    }

    function updateProductSubcategoryDropdown(selectedValue = "") {
        const productCategory = $("productCategory");
        const productSubcategory = $("productSubcategory");

        if (!productCategory || !productSubcategory) return;

        const selectedCategory = productCategory.value;

        const parent = state.categories.find((category) => {
            return !category.parent_id &&
                category.name === selectedCategory;
        });

        const children = parent
            ? state.categories.filter(
                (category) => category.parent_id === parent.id
            )
            : [];

        productSubcategory.innerHTML =
            `<option value="">No subcategory</option>` +
            children.map((category) => `
                <option value="${escapeHTML(category.name)}">
                    ${escapeHTML(category.name)}
                </option>
            `).join("");

        productSubcategory.value = selectedValue;
    }

    $("productCategory")?.addEventListener("change", () => {
        updateProductSubcategoryDropdown();
    });

    function renderCategories() {
        if (categoryList) {
            const mainCategories = state.categories.filter(
                (category) => !category.parent_id
            );

            if (!mainCategories.length) {
                categoryList.innerHTML = "<p>No categories added yet.</p>";
            } else {
                categoryList.innerHTML = mainCategories.map((category) => {
                    const children = state.categories.filter(
                        (item) => item.parent_id === category.id
                    );

                    return `
                        <div class="category-card">
                            <div class="category-card-header">

                                <div style="display:flex;align-items:center;gap:12px;">

                                    ${
                                        category.image_url
                                            ? `
                                                <img
                                                    src="${escapeHTML(category.image_url)}"
                                                    alt="${escapeHTML(category.name)}"
                                                    style="
                                                        width:65px;
                                                        height:65px;
                                                        object-fit:cover;
                                                        border-radius:8px;
                                                    "
                                                >
                                            `
                                            : `
                                                <div style="
                                                    width:65px;
                                                    height:65px;
                                                    border-radius:8px;
                                                    background:#eee5dc;
                                                    display:flex;
                                                    align-items:center;
                                                    justify-content:center;
                                                    font-size:11px;
                                                    color:#777;
                                                ">
                                                    No image
                                                </div>
                                            `
                                    }

                                    <strong>${escapeHTML(category.name)}</strong>
                                </div>

                                <div class="category-actions">
                                    <button
                                        type="button"
                                        data-edit-category="${escapeHTML(category.id)}"
                                    >Edit</button>

                                    <button
                                        type="button"
                                        data-delete-category="${escapeHTML(category.id)}"
                                    >Delete</button>
                                </div>
                            </div>

                            <div class="category-children">
                                ${
                                    children.length
                                        ? children.map((child) => `
                                            <div class="subcategory-item">
                                                <span>${escapeHTML(child.name)}</span>

                                                <div>
                                                    <button
                                                        type="button"
                                                        data-edit-subcategory="${escapeHTML(child.id)}"
                                                    >Edit</button>

                                                    <button
                                                        type="button"
                                                        data-delete-subcategory="${escapeHTML(child.id)}"
                                                    >Delete</button>
                                                </div>
                                            </div>
                                        `).join("")
                                        : "<p>No subcategories.</p>"
                                }
                            </div>
                        </div>
                    `;
                }).join("");
            }
        }

        if (subcategoryList) {
            const subcategories = state.categories.filter(
                (category) => category.parent_id
            );

            subcategoryList.innerHTML = subcategories.length
                ? subcategories.map((category) => {
                    const parent = state.categories.find(
                        (item) => item.id === category.parent_id
                    );

                    return `
                        <div class="subcategory-item">
                            <span>
                                ${escapeHTML(parent?.name || "Category")}
                                / ${escapeHTML(category.name)}
                            </span>
                        </div>
                    `;
                }).join("")
                : "<p>No subcategories added yet.</p>";
        }
    }

    async function deleteCategory(id) {
        const category = state.categories.find(
            (item) => String(item.id) === String(id)
        );

        if (!category) {
            alert("Category not found. Please refresh and try again.");
            return;
        }

        const isMainCategory = !category.parent_id;

        const children = state.categories.filter(
            (item) => String(item.parent_id) === String(category.id)
        );

        if (isMainCategory && children.length > 0) {
            alert("Delete its subcategories first before deleting this category.");
            return;
        }

        const message = isMainCategory
            ? `Delete category "${category.name}"?`
            : `Delete subcategory "${category.name}"?`;

        if (!confirm(message)) return;

        try {
            const { data: products, error: productError } = await client
                .from("products")
                .select("id")
                .eq(
                    isMainCategory ? "category" : "subcategory",
                    category.name
                )
                .limit(1);

            if (productError) throw productError;

            if (products && products.length > 0) {
                alert(
                    "This category is assigned to a product. Reassign or remove that product first."
                );
                return;
            }

            const { error } = await client
                .from("categories")
                .delete()
                .eq("id", category.id);

            if (error) throw error;

            alert("Deleted successfully!");

            resetCategoryForm();
            resetSubcategoryForm();

            await loadCategories();
            await loadProducts();

        } catch (error) {
            console.error("Category delete error:", error);
            alert(getErrorMessage(error));
        }
    }

    function resetCategoryForm() {
        categoryForm?.reset();

        if (categoryIdInput) categoryIdInput.value = "";

        resetCategoryImageControls();

        const button = $("saveCategoryButton");

        if (button) button.textContent = "Save Category";

        clearMessage(categoryMessage);
    }

    function resetSubcategoryForm() {
        subcategoryForm?.reset();

        if (subcategoryIdInput) subcategoryIdInput.value = "";

        const button = $("saveSubcategoryButton");

        if (button) button.textContent = "Save Subcategory";

        clearMessage(subcategoryMessage);
    }

    // ==========================================
    // CATEGORIES - SAVE
    // ==========================================

    categoryForm?.addEventListener("submit", async (event) => {
        event.preventDefault();

        const name = categoryNameInput?.value.trim();
        const id = categoryIdInput?.value;

        if (!name) {
            showMessage(categoryMessage, "Please enter a category name.");
            return;
        }

        const button = $("saveCategoryButton");
        setButtonLoading(button, true, "Saving category...");

        try {
            let categoryId = id;

            if (id) {
                const { error } = await client
                    .from("categories")
                    .update({ name })
                    .eq("id", id);

                if (error) throw error;

            } else {
                const { data, error } = await client
                    .from("categories")
                    .insert({
                        name,
                        parent_id: null,
                        is_active: true
                    })
                    .select("id")
                    .single();

                if (error) throw error;

                categoryId = data.id;
            }

            // Save, replace or remove the category image.
            if (
                state.selectedCategoryImage ||
                state.categoryImageMarkedForRemoval
            ) {
                await saveCategoryImage(categoryId);
            }

            resetCategoryForm();

            showMessage(
                categoryMessage,
                "Category saved successfully.",
                "success"
            );

            await loadCategories();
            await loadProducts();

        } catch (error) {
            console.error("Category save error:", error);

            showMessage(
                categoryMessage,
                "Category save error: " + getErrorMessage(error)
            );

        } finally {
            setButtonLoading(button, false);
        }
    });

    // ==========================================
    // SUBCATEGORIES
    // ==========================================

    subcategoryForm?.addEventListener("submit", async (event) => {
        event.preventDefault();

        const parentId = subcategoryCategoryInput?.value;
        const name = subcategoryNameInput?.value.trim();
        const id = subcategoryIdInput?.value;

        if (!parentId || !name) {
            showMessage(
                subcategoryMessage,
                "Select a parent category and enter a subcategory name."
            );
            return;
        }

        const button = $("saveSubcategoryButton");
        setButtonLoading(button, true);

        try {
            let result;

            if (id) {
                result = await client
                    .from("categories")
                    .update({ name, parent_id: parentId })
                    .eq("id", id);
            } else {
                result = await client
                    .from("categories")
                    .insert({
                        name,
                        parent_id: parentId,
                        is_active: true
                    });
            }

            if (result.error) throw result.error;

            resetSubcategoryForm();

            showMessage(
                subcategoryMessage,
                "Subcategory saved successfully.",
                "success"
            );

            await loadCategories();
            await loadProducts();

        } catch (error) {
            console.error("Subcategory save error:", error);
            showMessage(subcategoryMessage, getErrorMessage(error));

        } finally {
            setButtonLoading(button, false);
        }
    });

    $("cancelCategoryEdit")?.addEventListener("click", resetCategoryForm);
    $("cancelSubcategoryEdit")?.addEventListener("click", resetSubcategoryForm);

    categoryList?.addEventListener("click", async (event) => {
        const target = event.target instanceof Element
            ? event.target
            : event.target.parentElement;

        if (!target) return;

        const editButton = target.closest("[data-edit-category]");
        const deleteButton = target.closest("[data-delete-category]");
        const editSubButton = target.closest("[data-edit-subcategory]");
        const deleteSubButton = target.closest("[data-delete-subcategory]");

        if (editButton) {
            const category = state.categories.find(
                (item) => String(item.id) === editButton.dataset.editCategory
            );

            if (!category) return;

            categoryIdInput.value = category.id;
            categoryNameInput.value = category.name;

            setCategoryImageForEditing(category);

            $("saveCategoryButton").textContent = "Update Category";
            categoryForm?.scrollIntoView({ behavior: "smooth" });
            return;
        }

        if (editSubButton) {
            const category = state.categories.find(
                (item) => String(item.id) === editSubButton.dataset.editSubcategory
            );

            if (!category) return;

            subcategoryIdInput.value = category.id;
            subcategoryCategoryInput.value = String(category.parent_id);
            subcategoryNameInput.value = category.name;

            $("saveSubcategoryButton").textContent = "Update Subcategory";
            subcategoryForm?.scrollIntoView({ behavior: "smooth" });
            return;
        }

        if (deleteButton) {
            await deleteCategory(deleteButton.dataset.deleteCategory);
            return;
        }

        if (deleteSubButton) {
            await deleteCategory(deleteSubButton.dataset.deleteSubcategory);
        }
    });

    // ==========================================
    // PRODUCTS - IMAGE MANAGEMENT
    // ==========================================

    const productForm = $("productForm");
    const productMessage = $("productMessage");
    const productList = $("productList");
    const productImageInput = $("productImage");

    function revokePreviewURLs() {
        state.previewObjectURLs.forEach((url) => URL.revokeObjectURL(url));
        state.previewObjectURLs = [];
    }

    function getProductImages(product) {
        const images = Array.isArray(product.image_urls)
            ? product.image_urls.filter(Boolean)
            : [];

        if (!images.length && product.image_url) {
            images.push(product.image_url);
        }

        return [...new Set(images)].slice(0, MAX_PRODUCT_IMAGES);
    }

    function renderImagePreviews() {
        const container = $("imagePreviewContainer");
        const preview = $("imagePreview");

        if (!container || !preview) return;

        revokePreviewURLs();

        const existing = state.existingProductImages.map((url) => ({
            url,
            existing: true
        }));

        const selected = state.selectedProductImages.map((file) => {
            const url = URL.createObjectURL(file);
            state.previewObjectURLs.push(url);

            return {
                url,
                existing: false,
                fileName: file.name
            };
        });

        const images = [...existing, ...selected];

        preview.innerHTML = images.map((image, index) => `
            <div class="admin-image-preview">
                <img
                    src="${escapeHTML(image.url)}"
                    alt="Product image ${index + 1}"
                >

                <button
                    type="button"
                    data-remove-image="${index}"
                    aria-label="Remove image"
                >×</button>
            </div>
        `).join("");

        container.hidden = images.length === 0;

        const help = $("imageHelp");

        if (help) {
            help.textContent =
                `${images.length}/${MAX_PRODUCT_IMAGES} images selected.`;
        }
    }

    productImageInput?.addEventListener("change", () => {
        const files = Array.from(productImageInput.files || []);

        for (const file of files) {
            if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                showMessage(
                    productMessage,
                    "Use JPG, PNG or WEBP images only."
                );
                continue;
            }

            const count =
                state.existingProductImages.length +
                state.selectedProductImages.length;

            if (count >= MAX_PRODUCT_IMAGES) {
                showMessage(
                    productMessage,
                    "You can add up to 5 product images."
                );
                break;
            }

            state.selectedProductImages.push(file);
        }

        productImageInput.value = "";
        renderImagePreviews();
    });

    $("imagePreview")?.addEventListener("click", (event) => {
        const button = event.target.closest("[data-remove-image]");
        if (!button) return;

        const index = Number(button.dataset.removeImage);

        if (index < state.existingProductImages.length) {
            state.existingProductImages.splice(index, 1);
        } else {
            const selectedIndex =
                index - state.existingProductImages.length;

            state.selectedProductImages.splice(selectedIndex, 1);
        }

        renderImagePreviews();
    });

    async function uploadProductImages() {
        const uploadedURLs = [];

        for (const file of state.selectedProductImages) {
            const extension = file.name.split(".").pop().toLowerCase();

            const fileName = `products/${Date.now()}-${Math.random()
                .toString(36).slice(2)}.${extension}`;

            const { error } = await client.storage
                .from("product-images")
                .upload(fileName, file, {
                    cacheControl: "3600",
                    upsert: false
                });

            if (error) throw error;

            const { data } = client.storage
                .from("product-images")
                .getPublicUrl(fileName);

            if (data?.publicUrl) {
                uploadedURLs.push(data.publicUrl);
            }
        }

        return uploadedURLs;
    }

    // ==========================================
    // PRODUCTS - COLOUR VARIANTS
    // ==========================================

    function renderColorVariants() {
        const list = $("colorVariantsList");
        if (!list) return;

        list.innerHTML = state.colorVariants.map((variant, index) => `
            <div class="color-variant-row">
                <input
                    type="text"
                    value="${escapeHTML(variant.name || "")}"
                    placeholder="Variant name"
                    data-variant-name="${index}"
                >

                <input
                    type="color"
                    value="${escapeHTML(variant.color || "#C6A46A")}"
                    data-variant-color="${index}"
                    aria-label="Variant colour"
                >

                <button
                    type="button"
                    data-remove-variant="${index}"
                >Remove</button>
            </div>
        `).join("");
    }

    $("enableColorVariants")?.addEventListener("change", (event) => {
        const editor = $("colorVariantsEditor");

        if (editor) {
            editor.hidden = !event.target.checked;
        }
    });

    $("addColorVariantButton")?.addEventListener("click", () => {
        state.colorVariants.push({
            name: "",
            color: "#C6A46A"
        });

        renderColorVariants();
    });

    $("colorVariantsList")?.addEventListener("input", (event) => {
        const nameIndex = event.target.dataset.variantName;
        const colorIndex = event.target.dataset.variantColor;

        if (nameIndex !== undefined) {
            state.colorVariants[Number(nameIndex)].name = event.target.value;
        }

        if (colorIndex !== undefined) {
            state.colorVariants[Number(colorIndex)].color = event.target.value;
        }
    });

    $("colorVariantsList")?.addEventListener("click", (event) => {
        const button = event.target.closest("[data-remove-variant]");
        if (!button) return;

        state.colorVariants.splice(
            Number(button.dataset.removeVariant),
            1
        );

        renderColorVariants();
    });

    // ==========================================
    // PRODUCTS - LOAD AND RENDER
    // ==========================================

    async function loadProducts() {
        try {
            const { data, error } = await client
                .from("products")
                .select("*")
                .order("created_at", { ascending: false });

            if (error) throw error;

            state.products = data || [];

            const productIds = state.products.map(
                (product) => String(product.id)
            );

            state.productCosts = {};

            if (productIds.length) {
                const { data: costs, error: costError } = await client
                    .from("product_costs")
                    .select("product_id, cost_price")
                    .in("product_id", productIds);

                if (costError) throw costError;

                (costs || []).forEach((item) => {
                    state.productCosts[String(item.product_id)] =
                        Number(item.cost_price);
                });
            }

            renderProducts();
            await updateOverview();

        } catch (error) {
            console.error("Product loading error:", error);
            showMessage(productMessage, getErrorMessage(error));
        }
    }

    function renderProducts() {
        if (!productList) return;

        if (!state.products.length) {
            productList.innerHTML = "<p>No products added yet.</p>";
            return;
        }

        productList.innerHTML = state.products.map((product) => {
            const images = getProductImages(product);
            const image = images[0] || "";

            const cost = state.productCosts[String(product.id)];
            const sellingPrice = Number(product.price) || 0;

            const hasCost = Number.isFinite(cost);
            const profit = hasCost ? sellingPrice - cost : null;

            const margin = hasCost && sellingPrice > 0
                ? (profit / sellingPrice) * 100
                : null;

            return `
                <div class="product-card">
                    ${
                        image
                            ? `<img src="${escapeHTML(image)}" alt="${escapeHTML(product.name)}">`
                            : `<div class="product-image-placeholder">No image</div>`
                    }

                    <div class="product-card-content">
                        <h3>${escapeHTML(product.name)}</h3>

                        <p>
                            ${escapeHTML(product.category || "")}
                            ${product.subcategory ? `/ ${escapeHTML(product.subcategory)}` : ""}
                        </p>

                        <p>Selling Price: ${formatCurrency(sellingPrice)}</p>
                        <p>Cost Price: ${hasCost ? formatCurrency(cost) : "Not entered"}</p>
                        <p>Gross Profit: ${hasCost ? formatCurrency(profit) : "—"}</p>
                        <p>Profit Margin: ${margin !== null ? margin.toFixed(1) + "%" : "—"}</p>

                        <p>Stock: ${Number(product.stock) || 0}</p>

                        <p>
                            Status:
                            ${product.is_active ? "Active" : "Inactive"}
                        </p>

                        <p>
                            Year-End Sale:
                            ${product.is_year_end_sale
                                ? `${Number(product.sale_discount_percent).toFixed(1).replace(/\.0$/, "")}% OFF · ${formatCurrency(product.price)}`
                                : "Not included"}
                        </p>

                        <div class="product-card-actions">
                            <button
                                type="button"
                                data-edit-product="${escapeHTML(product.id)}"
                            >Edit</button>

                            <button
                                type="button"
                                data-delete-product="${escapeHTML(product.id)}"
                            >Delete</button>
                        </div>
                    </div>
                </div>
            `;
        }).join("");
    }

    function resetProductForm() {
        productForm?.reset();

        if ($("productCostPrice")) {
            $("productCostPrice").value = "";
        }

        if ($("productId")) {
            $("productId").value = "";
        }

        state.existingProductImages = [];
        state.selectedProductImages = [];
        state.colorVariants = [];

        revokePreviewURLs();
        renderImagePreviews();
        renderColorVariants();

        if ($("colorVariantsEditor")) {
            $("colorVariantsEditor").hidden = true;
        }

        if ($("saveProductButton")) {
            $("saveProductButton").textContent = "Save Product";
        }

        if ($("productActive")) {
            $("productActive").checked = true;
        }

        if ($("productYearEndSale")) {
            $("productYearEndSale").checked = false;
        }

        if ($("productSaleDiscount")) {
            $("productSaleDiscount").value = "30";
            $("productSaleDiscount").disabled = true;
        }

        clearMessage(productMessage);
        updateProductSubcategoryDropdown();
    }

    $("cancelEditButton")?.addEventListener("click", resetProductForm);

    productList?.addEventListener("click", async (event) => {
        const editButton = event.target.closest("[data-edit-product]");
        const deleteButton = event.target.closest("[data-delete-product]");

        if (editButton) {
            const product = state.products.find(
                (item) => String(item.id) === editButton.dataset.editProduct
            );

            if (product) {
                editProduct(product);
            }
        }

        if (deleteButton) {
            await deleteProduct(deleteButton.dataset.deleteProduct);
        }
    });

    function editProduct(product) {
        $("productId").value = product.id;
        $("productName").value = product.name || "";

        $("productCategory").value = product.category || "";

        updateProductSubcategoryDropdown(product.subcategory || "");

        $("productMRP").value = product.mrp ?? "";
        $("productPrice").value = product.price ?? "";

        $("productCostPrice").value =
            state.productCosts[String(product.id)] ?? "";

        $("productStock").value = product.stock ?? 0;
        $("productDescription").value = product.description || "";
        $("productActive").checked = product.is_active !== false;
        $("productYearEndSale").checked = product.is_year_end_sale === true;

        const savedSaleDiscount = Number(product.sale_discount_percent);
        $("productSaleDiscount").value = YEAR_END_SALE_DISCOUNTS.includes(savedSaleDiscount)
            ? String(savedSaleDiscount)
            : "30";
        $("productSaleDiscount").disabled = !product.is_year_end_sale;

        state.existingProductImages = getProductImages(product);
        state.selectedProductImages = [];

        state.colorVariants = Array.isArray(product.color_variants)
            ? product.color_variants.map((variant) => ({ ...variant }))
            : [];

        $("enableColorVariants").checked =
            state.colorVariants.length > 0;

        $("colorVariantsEditor").hidden =
            state.colorVariants.length === 0;

        renderImagePreviews();
        renderColorVariants();

        $("saveProductButton").textContent = "Update Product";

        productForm?.scrollIntoView({ behavior: "smooth" });
        clearMessage(productMessage);
    }

    async function deleteProduct(id) {
        if (!confirm("Are you sure you want to delete this product?")) {
            return;
        }

        try {
            const { error } = await client
                .from("products")
                .delete()
                .eq("id", id);

            if (error) throw error;

            await loadProducts();

        } catch (error) {
            console.error("Product delete error:", error);
            alert(getErrorMessage(error));
        }
    }

    // ==========================================
    // PRODUCTS - SAVE
    // ==========================================

    productForm?.addEventListener("submit", async (event) => {
        event.preventDefault();

        const id = $("productId").value;
        const name = $("productName").value.trim();
        const category = $("productCategory").value;
        const subcategory = $("productSubcategory").value || null;

        let price = Number($("productPrice").value);
        const costPrice = Number($("productCostPrice").value);

        const enteredMRP = $("productMRP").value.trim();
        const mrp = enteredMRP === "" ? price : Number(enteredMRP);

        const stock = Number($("productStock").value);
        const description = $("productDescription").value.trim();
        const isYearEndSale = $("productYearEndSale").checked;
        const selectedSaleDiscount = Number($("productSaleDiscount").value);

        if (isYearEndSale && YEAR_END_SALE_DISCOUNTS.includes(selectedSaleDiscount) &&
            Number.isFinite(mrp) && mrp > 0) {
            price = calculateSalePrice(mrp, selectedSaleDiscount);
            $("productPrice").value = price.toFixed(2);
        } else if (!isYearEndSale && id) {
            const existingProduct = state.products.find(
                (product) => String(product.id) === String(id)
            );
            if (existingProduct?.is_year_end_sale === true && Number.isFinite(mrp) && mrp > 0) {
                price = mrp;
                $("productPrice").value = price.toFixed(2);
            }
        }

        if (!name || !category) {
            showMessage(
                productMessage,
                "Enter a product name and select a category."
            );
            return;
        }

        if (!Number.isFinite(price) || price <= 0) {
            showMessage(productMessage, "Enter a valid selling price.");
            return;
        }

        if (!Number.isFinite(costPrice) || costPrice < 0) {
            showMessage(productMessage, "Enter a valid cost price.");
            return;
        }

        if (!Number.isFinite(mrp) || mrp < price) {
            showMessage(
                productMessage,
                "MRP must be equal to or higher than the selling price."
            );
            return;
        }

        if (!Number.isInteger(stock) || stock < 0) {
            showMessage(
                productMessage,
                "Stock must be a whole number and cannot be negative."
            );
            return;
        }

        if (
            state.existingProductImages.length +
            state.selectedProductImages.length > MAX_PRODUCT_IMAGES
        ) {
            showMessage(
                productMessage,
                "A maximum of 5 product images is allowed."
            );
            return;
        }

        const button = $("saveProductButton");
        setButtonLoading(button, true, "Saving product...");

        try {
            const uploadedURLs = await uploadProductImages();

            const imageURLs = [
                ...state.existingProductImages,
                ...uploadedURLs
            ].slice(0, MAX_PRODUCT_IMAGES);

            const variants = $("enableColorVariants").checked
                ? state.colorVariants
                    .filter((variant) => variant.name?.trim())
                    .map((variant) => ({
                        name: variant.name.trim(),
                        color: variant.color || "#C6A46A",
                        image_url: variant.image_url || null
                    }))
                : [];

            const productData = {
                name,
                category,
                subcategory,
                description,
                mrp,
                price,
                stock,
                image_url: imageURLs[0] || null,
                image_urls: imageURLs,
                color_variants: variants,
                is_active: $("productActive").checked,
                is_year_end_sale: isYearEndSale,
                sale_discount_percent: isYearEndSale
                    ? selectedSaleDiscount
                    : null
            };

            if (productData.is_year_end_sale) {
                if (!Number.isFinite(mrp) || mrp <= 0) {
                    throw new Error("Enter a valid MRP before adding this product to the sale.");
                }
                if (!YEAR_END_SALE_DISCOUNTS.includes(selectedSaleDiscount)) {
                    throw new Error("Choose a valid Year-End Sale discount.");
                }
                if (price <= 0) {
                    throw new Error("The discounted selling price must be greater than zero.");
                }
            }

            let savedProductId = id;

            if (id) {
                const { error } = await client
                    .from("products")
                    .update(productData)
                    .eq("id", id);

                if (error) throw error;

            } else {
                const { data: newProduct, error } = await client
                    .from("products")
                    .insert(productData)
                    .select("id")
                    .single();

                if (error) throw error;

                savedProductId = newProduct.id;
            }

            const { error: costError } = await client
                .from("product_costs")
                .upsert({
                    product_id: String(savedProductId),
                    cost_price: costPrice,
                    updated_at: new Date().toISOString()
                }, {
                    onConflict: "product_id"
                });

            if (costError) {
                throw new Error(
                    "Product saved, but cost price could not be saved: " +
                    costError.message
                );
            }

            resetProductForm();

            showMessage(
                productMessage,
                id
                    ? "Product updated successfully."
                    : "Product added successfully.",
                "success"
            );

            await loadProducts();

        } catch (error) {
            console.error("Product save error:", error);
            showMessage(productMessage, getErrorMessage(error));

        } finally {
            setButtonLoading(button, false);
        }
    });

    // ==========================================
    // ORDERS
    // ==========================================

    const ordersList = $("ordersList");
    const ordersMessage = $("ordersMessage");

    const ORDER_STATUSES = [
        "Pending",
        "Confirmed",
        "Processing",
        "Shipped",
        "Delivered",
        "Cancelled"
    ];

    function formatOrderItems(items) {
        if (!Array.isArray(items)) {
            return "Order items unavailable.";
        }

        return items.map((item) => {
            const name = escapeHTML(
                item.name || item.product_name || "Product"
            );

            const quantity = Number(item.quantity) || 1;
            const price = Number(item.price) || 0;

            return `
                <div class="order-item">
                    <span>${name} × ${quantity}</span>
                    <span>${formatCurrency(price * quantity)}</span>
                </div>
            `;
        }).join("");
    }

    async function loadOrders() {
        try {
            const { data, error } = await client
                .from("orders")
                .select("*")
                .order("created_at", { ascending: false });

            if (error) throw error;

            state.orders = data || [];

            renderOrders();
            updateOrderSummary();
            await updateOverview();

        } catch (error) {
            console.error("Order loading error:", error);
            showMessage(ordersMessage, getErrorMessage(error));
        }
    }

    function updateOrderSummary() {
        const total = state.orders.length;

        const pending = state.orders.filter(
            (order) => String(order.status).toLowerCase() === "pending"
        ).length;

        const delivered = state.orders.filter(
            (order) => String(order.status).toLowerCase() === "delivered"
        ).length;

        if ($("totalOrders")) {
            $("totalOrders").textContent = total;
        }

        if ($("pendingOrders")) {
            $("pendingOrders").textContent = pending;
        }

        if ($("deliveredOrders")) {
            $("deliveredOrders").textContent = delivered;
        }
    }

    function renderOrders() {
        if (!ordersList) return;

        if (!state.orders.length) {
            ordersList.innerHTML = "<p>No orders yet.</p>";
            return;
        }

        ordersList.innerHTML = state.orders.map((order) => {
            const status = String(order.status || "Pending");

            const safeStatus = ORDER_STATUSES.includes(status)
                ? status
                : "Pending";

            return `
                <div class="order-card">
                    <div class="order-card-header">
                        <div>
                            <h3>Order #${escapeHTML(order.id)}</h3>
                            <p>${formatDate(order.created_at)}</p>
                        </div>

                        <span class="order-status">
                            ${escapeHTML(status)}
                        </span>
                    </div>

                    <div class="order-customer-details">
                        <p><strong>Customer:</strong> ${escapeHTML(order.customer_name)}</p>
                        <p><strong>Phone:</strong> ${escapeHTML(order.customer_phone)}</p>
                        <p><strong>Address:</strong> ${escapeHTML(order.customer_address)}</p>
                        <p><strong>City:</strong> ${escapeHTML(order.customer_city)}</p>
                        <p><strong>PIN Code:</strong> ${escapeHTML(order.customer_pincode)}</p>
                    </div>

                    <div class="order-items">
                        <strong>Items</strong>
                        ${formatOrderItems(order.items)}
                    </div>

                    <div class="order-total-details">
                        <p>
                            <span>Subtotal</span>
                            <strong>${formatCurrency(order.subtotal)}</strong>
                        </p>

                        ${
                            order.coupon_code
                                ? `<p>
                                    <span>Coupon (${escapeHTML(order.coupon_code)})</span>
                                    <strong>−${formatCurrency(order.discount_amount)}</strong>
                                </p>`
                                : ""
                        }

                        <p class="order-grand-total">
                            <span>Order Total</span>
                            <strong>${formatCurrency(order.total)}</strong>
                        </p>
                    </div>

                    <div class="order-status-control">
                        <label for="order-status-${escapeHTML(order.id)}">
                            Update status
                        </label>

                        <select
                            id="order-status-${escapeHTML(order.id)}"
                            data-order-status="${escapeHTML(order.id)}"
                        >
                            ${ORDER_STATUSES.map((item) => `
                                <option
                                    value="${item}"
                                    ${item.toLowerCase() === safeStatus.toLowerCase() ? "selected" : ""}
                                >${item}</option>
                            `).join("")}
                        </select>
                    </div>
                </div>
            `;
        }).join("");
    }

    ordersList?.addEventListener("change", async (event) => {
        const select = event.target.closest("[data-order-status]");
        if (!select) return;

        const orderId = select.dataset.orderStatus;
        const newStatus = select.value;

        select.disabled = true;

        try {
            const { error } = await client
                .from("orders")
                .update({ status: newStatus })
                .eq("id", orderId);

            if (error) throw error;

            await loadOrders();

        } catch (error) {
            console.error("Order status update error:", error);
            alert(getErrorMessage(error));
            await loadOrders();

        } finally {
            select.disabled = false;
        }
    });

    $("refreshOrdersButton")?.addEventListener("click", async (event) => {
        event.preventDefault();

        const button = $("refreshOrdersButton");

        setButtonLoading(button, true, "Refreshing orders...");
        clearMessage(ordersMessage);

        try {
            await loadOrders();

            showMessage(
                ordersMessage,
                "Orders refreshed successfully.",
                "success"
            );

        } catch (error) {
            console.error("Refresh orders error:", error);
            showMessage(ordersMessage, getErrorMessage(error));

        } finally {
            setButtonLoading(button, false);
        }
    });

    // ==========================================
    // COUPONS
    // ==========================================

    const couponForm = $("couponForm");
    const couponMessage = $("couponMessage");
    const couponList = $("couponList");

    async function loadCoupons() {
        try {
            const { data, error } = await client
                .from("coupons")
                .select("*")
                .order("code");

            if (error) throw error;

            state.coupons = data || [];
            renderCoupons();

        } catch (error) {
            console.error("Coupon loading error:", error);
            showMessage(couponMessage, getErrorMessage(error));
        }
    }

    function renderCoupons() {
        if (!couponList) return;

        if (!state.coupons.length) {
            couponList.innerHTML = "<p>No coupons created yet.</p>";
            return;
        }

        couponList.innerHTML = state.coupons.map((coupon) => `
            <div class="coupon-card">
                <div>
                    <h3>${escapeHTML(coupon.code)}</h3>

                    <p>
                        ${
                            coupon.discount_type === "percentage"
                                ? `${Number(coupon.discount_value)}% discount`
                                : `${formatCurrency(coupon.discount_value)} discount`
                        }
                    </p>

                    <p>Minimum order: ${formatCurrency(coupon.minimum_order)}</p>
                    <p>Expiry: ${coupon.expiry_date ? escapeHTML(coupon.expiry_date) : "No expiry"}</p>
                    <p>Status: ${coupon.is_active ? "Active" : "Inactive"}</p>
                </div>

                <div class="coupon-actions">
                    <button
                        type="button"
                        data-edit-coupon="${escapeHTML(coupon.id)}"
                    >Edit</button>

                    <button
                        type="button"
                        data-toggle-coupon="${escapeHTML(coupon.id)}"
                    >${coupon.is_active ? "Deactivate" : "Activate"}</button>

                    <button
                        type="button"
                        data-delete-coupon="${escapeHTML(coupon.id)}"
                    >Delete</button>
                </div>
            </div>
        `).join("");
    }

    function resetCouponForm() {
        couponForm?.reset();

        if ($("couponId")) {
            $("couponId").value = "";
        }

        if ($("couponActive")) {
            $("couponActive").checked = true;
        }

        if ($("saveCouponButton")) {
            $("saveCouponButton").textContent = "Save Coupon";
        }

        clearMessage(couponMessage);
    }

    $("cancelCouponEdit")?.addEventListener("click", resetCouponForm);

    couponForm?.addEventListener("submit", async (event) => {
        event.preventDefault();

        const id = $("couponId").value;
        const code = $("couponCode").value.trim().toUpperCase();
        const discountType = $("couponType").value;
        const discountValue = Number($("couponValue").value);
        const minimumOrder = Number($("couponMinOrder").value) || 0;
        const expiryDate = $("couponExpiry").value || null;
        const isActive = $("couponActive").checked;

        if (!code) {
            showMessage(couponMessage, "Enter a coupon code.");
            return;
        }

        if (!["percentage", "fixed"].includes(discountType)) {
            showMessage(couponMessage, "Select a valid discount type.");
            return;
        }

        if (!Number.isFinite(discountValue) || discountValue <= 0) {
            showMessage(couponMessage, "Enter a valid discount value.");
            return;
        }

        if (discountType === "percentage" && discountValue > 100) {
            showMessage(
                couponMessage,
                "Percentage discount cannot exceed 100%."
            );
            return;
        }

        if (minimumOrder < 0) {
            showMessage(couponMessage, "Minimum order cannot be negative.");
            return;
        }

        const button = $("saveCouponButton");
        setButtonLoading(button, true);

        try {
            const couponData = {
                code,
                discount_type: discountType,
                discount_value: discountValue,
                minimum_order: minimumOrder,
                expiry_date: expiryDate,
                is_active: isActive
            };

            let result;

            if (id) {
                result = await client
                    .from("coupons")
                    .update(couponData)
                    .eq("id", id);
            } else {
                result = await client
                    .from("coupons")
                    .insert(couponData);
            }

            if (result.error) throw result.error;

            resetCouponForm();

            showMessage(
                couponMessage,
                "Coupon saved successfully.",
                "success"
            );

            await loadCoupons();

        } catch (error) {
            console.error("Coupon save error:", error);
            showMessage(couponMessage, getErrorMessage(error));

        } finally {
            setButtonLoading(button, false);
        }
    });

    couponList?.addEventListener("click", async (event) => {
        const editButton = event.target.closest("[data-edit-coupon]");
        const toggleButton = event.target.closest("[data-toggle-coupon]");
        const deleteButton = event.target.closest("[data-delete-coupon]");

        if (editButton) {
            const coupon = state.coupons.find(
                (item) => String(item.id) === editButton.dataset.editCoupon
            );

            if (!coupon) return;

            $("couponId").value = coupon.id;
            $("couponCode").value = coupon.code || "";
            $("couponType").value = coupon.discount_type || "percentage";
            $("couponValue").value = coupon.discount_value ?? "";
            $("couponMinOrder").value = coupon.minimum_order ?? 0;
            $("couponExpiry").value = coupon.expiry_date || "";
            $("couponActive").checked = coupon.is_active !== false;

            $("saveCouponButton").textContent = "Update Coupon";

            couponForm?.scrollIntoView({ behavior: "smooth" });
            clearMessage(couponMessage);
            return;
        }

        if (toggleButton) {
            const coupon = state.coupons.find(
                (item) => String(item.id) === toggleButton.dataset.toggleCoupon
            );

            if (!coupon) return;

            try {
                const { error } = await client
                    .from("coupons")
                    .update({ is_active: !coupon.is_active })
                    .eq("id", coupon.id);

                if (error) throw error;

                await loadCoupons();

            } catch (error) {
                alert(getErrorMessage(error));
            }

            return;
        }

        if (deleteButton) {
            const coupon = state.coupons.find(
                (item) => String(item.id) === deleteButton.dataset.deleteCoupon
            );

            if (!coupon || !confirm(`Delete coupon "${coupon.code}"?`)) {
                return;
            }

            try {
                const { error } = await client
                    .from("coupons")
                    .delete()
                    .eq("id", coupon.id);

                if (error) throw error;

                await loadCoupons();

            } catch (error) {
                alert(getErrorMessage(error));
            }
        }
    });

    // ==========================================
    // CUSTOMER REVIEWS
    // ==========================================

    const reviewForm = $("reviewForm");
    const reviewMessage = $("reviewMessage");
    const reviewsList = $("reviewsList");

    async function loadReviews() {
        try {
            const { data, error } = await client
                .from("customer_reviews")
                .select("*")
                .order("created_at", { ascending: false });

            if (error) throw error;

            state.reviews = data || [];
            renderReviews();

        } catch (error) {
            console.error("Review loading error:", error);
            showMessage(reviewMessage, getErrorMessage(error));
        }
    }

    function renderReviews() {
        if (!reviewsList) return;

        if (!state.reviews.length) {
            reviewsList.innerHTML = "<p>No customer reviews added yet.</p>";
            return;
        }

        reviewsList.innerHTML = state.reviews.map((review) => `
            <div class="review-admin-card">
                <div>
                    <h3>${escapeHTML(review.customer_name)}</h3>

                    <p class="review-rating">
                        ${"★".repeat(Math.max(0, Math.min(5, Number(review.rating) || 0)))}
                    </p>

                    <p>${escapeHTML(review.review_text)}</p>

                    <p>${formatDate(review.created_at)}</p>

                    <p>
                        Status:
                        ${review.is_published ? "Published" : "Hidden"}
                    </p>
                </div>

                <div class="review-actions">
                    <button
                        type="button"
                        data-edit-review="${escapeHTML(review.id)}"
                    >Edit</button>

                    <button
                        type="button"
                        data-toggle-review="${escapeHTML(review.id)}"
                    >${review.is_published ? "Unpublish" : "Publish"}</button>

                    <button
                        type="button"
                        data-delete-review="${escapeHTML(review.id)}"
                    >Delete</button>
                </div>
            </div>
        `).join("");
    }

    function resetReviewForm() {
        reviewForm?.reset();

        if ($("reviewId")) {
            $("reviewId").value = "";
        }

        if ($("reviewPublished")) {
            $("reviewPublished").checked = false;
        }

        if ($("saveReviewButton")) {
            $("saveReviewButton").textContent = "Save Review";
        }

        if ($("reviewFormTitle")) {
            $("reviewFormTitle").textContent = "Add Customer Review";
        }

        clearMessage(reviewMessage);
    }

    $("cancelReviewEdit")?.addEventListener("click", resetReviewForm);
    $("refreshReviewsButton")?.addEventListener("click", loadReviews);

    reviewForm?.addEventListener("submit", async (event) => {
        event.preventDefault();

        const id = $("reviewId").value;
        const customerName = $("reviewCustomerName").value.trim();
        const rating = Number($("reviewRating").value);
        const reviewText = $("reviewText").value.trim();
        const isPublished = $("reviewPublished").checked;

        if (!customerName || !reviewText) {
            showMessage(
                reviewMessage,
                "Enter the customer's name and review."
            );
            return;
        }

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            showMessage(reviewMessage, "Rating must be between 1 and 5.");
            return;
        }

        const button = $("saveReviewButton");
        setButtonLoading(button, true);

        try {
            const reviewData = {
                customer_name: customerName,
                rating,
                review_text: reviewText,
                is_published: isPublished
            };

            let result;

            if (id) {
                result = await client
                    .from("customer_reviews")
                    .update(reviewData)
                    .eq("id", id);
            } else {
                result = await client
                    .from("customer_reviews")
                    .insert(reviewData);
            }

            if (result.error) throw result.error;

            resetReviewForm();

            showMessage(
                reviewMessage,
                "Review saved successfully.",
                "success"
            );

            await loadReviews();

        } catch (error) {
            console.error("Review save error:", error);
            showMessage(reviewMessage, getErrorMessage(error));

        } finally {
            setButtonLoading(button, false);
        }
    });

    reviewsList?.addEventListener("click", async (event) => {
        const editButton = event.target.closest("[data-edit-review]");
        const toggleButton = event.target.closest("[data-toggle-review]");
        const deleteButton = event.target.closest("[data-delete-review]");

        if (editButton) {
            const review = state.reviews.find(
                (item) => String(item.id) === editButton.dataset.editReview
            );

            if (!review) return;

            $("reviewId").value = review.id;
            $("reviewCustomerName").value = review.customer_name || "";
            $("reviewRating").value = review.rating || 5;
            $("reviewText").value = review.review_text || "";
            $("reviewPublished").checked = Boolean(review.is_published);

            $("saveReviewButton").textContent = "Update Review";

            if ($("reviewFormTitle")) {
                $("reviewFormTitle").textContent = "Edit Customer Review";
            }

            reviewForm?.scrollIntoView({ behavior: "smooth" });
            clearMessage(reviewMessage);
            return;
        }

        if (toggleButton) {
            const review = state.reviews.find(
                (item) => String(item.id) === toggleButton.dataset.toggleReview
            );

            if (!review) return;

            try {
                const { error } = await client
                    .from("customer_reviews")
                    .update({ is_published: !review.is_published })
                    .eq("id", review.id);

                if (error) throw error;

                await loadReviews();

            } catch (error) {
                alert(getErrorMessage(error));
            }

            return;
        }

        if (deleteButton) {
            const review = state.reviews.find(
                (item) => String(item.id) === deleteButton.dataset.deleteReview
            );

            if (!review || !confirm("Delete this customer review?")) {
                return;
            }

            try {
                const { error } = await client
                    .from("customer_reviews")
                    .delete()
                    .eq("id", review.id);

                if (error) throw error;

                await loadReviews();

            } catch (error) {
                alert(getErrorMessage(error));
            }
        }
    });

    // ==========================================
    // OVERVIEW
    // ==========================================

    async function updateOverview() {
        const nonCancelledOrders = state.orders.filter(
            (order) => String(order.status).toLowerCase() !== "cancelled"
        );

        const pendingOrders = state.orders.filter(
            (order) => String(order.status).toLowerCase() === "pending"
        );

        const deliveredOrders = state.orders.filter(
            (order) => String(order.status).toLowerCase() === "delivered"
        );

        const activeProducts = state.products.filter(
            (product) => product.is_active !== false
        );

        const lowStockProducts = activeProducts.filter(
            (product) => Number(product.stock) <= LOW_STOCK_LIMIT
        );

        const orderValue = nonCancelledOrders.reduce(
            (total, order) => total + (Number(order.total) || 0),
            0
        );

        if ($("overviewTotalOrders")) {
            $("overviewTotalOrders").textContent = state.orders.length;
        }

        if ($("overviewPendingOrders")) {
            $("overviewPendingOrders").textContent = pendingOrders.length;
        }

        if ($("overviewDeliveredOrders")) {
            $("overviewDeliveredOrders").textContent = deliveredOrders.length;
        }

        if ($("overviewTotalProducts")) {
            $("overviewTotalProducts").textContent = activeProducts.length;
        }

        if ($("overviewOrderValue")) {
            $("overviewOrderValue").textContent = formatCurrency(orderValue);
        }

        if ($("overviewLowStock")) {
            $("overviewLowStock").textContent = lowStockProducts.length;
        }

        const recentOrdersElement = $("overviewRecentOrders");

        if (recentOrdersElement) {
            const recentOrders = [...state.orders]
                .sort(
                    (a, b) =>
                        new Date(b.created_at) - new Date(a.created_at)
                )
                .slice(0, 5);

            recentOrdersElement.innerHTML = recentOrders.length
                ? recentOrders.map((order) => `
                    <div class="overview-list-item">
                        <div>
                            <strong>Order #${escapeHTML(order.id)}</strong>
                            <p>${escapeHTML(order.customer_name || "Customer")}</p>
                        </div>

                        <div>
                            <strong>${formatCurrency(order.total)}</strong>
                            <p>${escapeHTML(order.status || "Pending")}</p>
                        </div>
                    </div>
                `).join("")
                : "<p>No orders yet.</p>";
        }

        const lowStockElement = $("overviewLowStockList");

        if (lowStockElement) {
            lowStockElement.innerHTML = lowStockProducts.length
                ? lowStockProducts.map((product) => `
                    <div class="overview-list-item">
                        <strong>${escapeHTML(product.name)}</strong>
                        <span>${Number(product.stock) || 0} left</span>
                    </div>
                `).join("")
                : "<p>No low-stock products.</p>";
        }
    }

    $("refreshOverviewButton")?.addEventListener("click", async () => {
        const button = $("refreshOverviewButton");

        setButtonLoading(button, true, "Refreshing...");

        try {
            await Promise.all([
                loadOrders(),
                loadProducts()
            ]);

            await updateOverview();

        } finally {
            setButtonLoading(button, false);
        }
    });

    // ==========================================
    // INITIAL LOAD
    // ==========================================

    $("storeSettingsForm")?.addEventListener(
        "submit",
        saveStoreSettings
    );

    createCategoryImageControls();

    const isAdmin = await verifyAdmin();

    if (!isAdmin) return;

    await Promise.all([
        loadCategories(),
        loadProducts(),
        loadOrders(),
        loadCoupons(),
        loadReviews(),
        loadStoreSettings()
    ]);

    await updateOverview();
    await openSection("overview");
});