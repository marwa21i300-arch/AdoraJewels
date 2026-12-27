
"use strict";

// ==========================================
// CATEGORY PAGE DATA
// ==========================================

let categoryProducts = [];

const params = new URLSearchParams(window.location.search);
const categoryPageSelectedCategory = params.get("category") || "";
const isSaleCollection = params.get("sale") === "1";

const categoryTitle = document.getElementById("categoryTitle");
const categoryBreadcrumb = document.getElementById("categoryBreadcrumb");
const categoryDescription = document.getElementById("categoryDescription");

const categoryProductGrid = document.getElementById("categoryProductGrid");
const categoryProductCount = document.getElementById("categoryProductCount");
const categoryEmptyState = document.getElementById("categoryEmptyState");

const minPrice = document.getElementById("minPrice");
const maxPrice = document.getElementById("maxPrice");
const inStockOnly = document.getElementById("inStockOnly");
const sortProducts = document.getElementById("sortProducts");
const clearFilters = document.getElementById("clearFilters");

// ==========================================
// CATEGORY BANNER IMAGES
// ==========================================

const categoryBanners = {
    "anti-tarnish chains": "images/modelchain.jpeg",
    "anti-tarnish earrings": "images/Earing.jpeg",
    "anti - tarnish bracelets": "images/modelchainbrace.jpeg",
    "anti-tarnish rings": "images/modelring.jpeg",
    "earrings": "images/modelearing.jpeg"
};

// ==========================================
// HELPERS
// ==========================================

function normalizeCategory(value) {
    return String(value || "")
        .trim()
        .toLowerCase()
        .replace(/\s*-\s*/g, " - ")
        .replace(/\s+/g, " ");
}

function escapeCategoryHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function categoryFormatPrice(price) {
    return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

// ==========================================
// CATEGORY BANNER
// ==========================================

function renderCategoryBanner() {
    const heading = document.querySelector(".category-heading");
    if (!heading) return;

    const categoryKey = normalizeCategory(categoryPageSelectedCategory);
    const bannerImage = categoryBanners[categoryKey];

    const oldBanner = document.getElementById("categoryBanner");
    if (oldBanner) oldBanner.remove();

    if (!bannerImage) return;

    const banner = document.createElement("div");
    banner.id = "categoryBanner";
    banner.className = "category-banner";

    const image = document.createElement("img");
    image.src = bannerImage;
    image.alt = `${categoryPageSelectedCategory} collection`;

    image.onerror = () => {
        banner.remove();
        console.error("Category banner image not found:", bannerImage);
    };

    const textContent = document.createElement("div");
    textContent.className = "category-banner-text";

    const eyebrow = document.createElement("p");
    eyebrow.textContent = "EXPLORE ADORA";

    const title = document.createElement("h2");
    title.textContent = categoryPageSelectedCategory;

    textContent.appendChild(eyebrow);
    textContent.appendChild(title);

    banner.appendChild(image);
    banner.appendChild(textContent);

    heading.insertAdjacentElement("afterend", banner);
    heading.style.display = "none";
}

// ==========================================
// CATEGORY MATCHING
// ==========================================

function matchescategoryPageSelectedCategory(product) {
    if (isSaleCollection) {
        return product.is_year_end_sale === true &&
            product.is_active !== false &&
            Number(product.stock || 0) > 0;
    }

    const selected = normalizeCategory(categoryPageSelectedCategory);

    // Show every active product when "All" is selected
    if (selected === "all") {
        return true;
    }

    return (
        normalizeCategory(product.category) === selected ||
        normalizeCategory(product.subcategory) === selected
    );
}

// ==========================================
// LOAD PRODUCTS
// ==========================================

async function loadCategoryProducts() {
    if (!categoryPageSelectedCategory && !isSaleCollection) {
        categoryTitle.textContent = "Collection";
        categoryProductCount.textContent = "0 products";
        categoryProductGrid.innerHTML = "";
        categoryEmptyState.hidden = false;
        categoryDescription.textContent = "Please select a collection.";
        return;
    }

    const isAllProducts =
        normalizeCategory(categoryPageSelectedCategory) === "all";

    categoryTitle.textContent = isSaleCollection
        ? "Year-End Sale"
        : (isAllProducts ? "All Products" : categoryPageSelectedCategory);

    categoryBreadcrumb.textContent = isSaleCollection
        ? "Year-End Sale"
        : (isAllProducts ? "All Products" : categoryPageSelectedCategory);

    categoryDescription.textContent = isSaleCollection
        ? "Enjoy special prices on selected jewellery and hair accessories."
        : (isAllProducts
            ? "Explore all the lovely finds at Adora Jewels."
            : `Explore our ${categoryPageSelectedCategory} collection.`);

    document.title = `${isSaleCollection ? "Year-End Sale" : categoryPageSelectedCategory} | Adora Jewels`;

    renderCategoryBanner();

    categoryProductGrid.innerHTML = "<p>Loading products...</p>";

    try {
        const { data, error } = await supabaseClient
            .from("products")
            .select("id, name, category, subcategory, description, price, mrp, image_url, stock, is_year_end_sale, sale_discount_percent, is_active")
            .eq("is_active", true)
            .order("created_at", { ascending: false });

        if (error) throw error;

        categoryProducts = (data || [])
            .map(product => ({
                ...product,
                id: String(product.id),
                price: Number(product.price || 0),
                stock: Number(product.stock || 0)
            }))
            .filter(matchescategoryPageSelectedCategory);

        // Make the category products available to the shared cart
        if (typeof products !== "undefined") {
            products = categoryProducts;
        }

        renderCategoryProducts();

    } catch (error) {
        console.error("Category products error:", error);

        categoryProductGrid.innerHTML =
            "<p>Unable to load products. Please refresh the page.</p>";

        categoryProductCount.textContent = "Products unavailable";
    }
}

// ==========================================
// FILTER AND SORT
// ==========================================

function getFilteredCategoryProducts() {
    let filtered = [...categoryProducts];

    const minimum = minPrice.value === ""
        ? null
        : Number(minPrice.value);

    const maximum = maxPrice.value === ""
        ? null
        : Number(maxPrice.value);

    if (minimum !== null) {
        filtered = filtered.filter(product => product.price >= minimum);
    }

    if (maximum !== null) {
        filtered = filtered.filter(product => product.price <= maximum);
    }

    if (inStockOnly.checked) {
        filtered = filtered.filter(product => product.stock > 0);
    }

    if (sortProducts.value === "low-high") {
        filtered.sort((a, b) => a.price - b.price);
    }

    if (sortProducts.value === "high-low") {
        filtered.sort((a, b) => b.price - a.price);
    }

    return filtered;
}

// ==========================================
// RENDER PRODUCTS
// ==========================================

function renderCategoryProducts() {
    const filtered = getFilteredCategoryProducts();

    categoryProductGrid.innerHTML = "";

    categoryProductCount.textContent =
        `${filtered.length} ${filtered.length === 1 ? "product" : "products"}`;

    categoryEmptyState.hidden = filtered.length !== 0;

    filtered.forEach(product => {
        const card = document.createElement("div");
        card.className = "product-card";

        const price = Number(product.price || 0);
        const mrp = Number(product.mrp ?? product.price ?? 0);

        const actualDiscount = mrp > price && mrp > 0
            ? ((mrp - price) / mrp) * 100
            : 0;
        const discountLabel = product.is_year_end_sale === true &&
            Number(product.sale_discount_percent) > 0
                ? String(Number(product.sale_discount_percent))
                : (actualDiscount > 0 ? String(Math.round(actualDiscount)) : "0");

        const imageHTML = product.image_url
            ? `<img src="${escapeCategoryHTML(product.image_url)}"
                   alt="${escapeCategoryHTML(product.name)}"
                   loading="lazy">`
            : `<div class="no-product-image">Image coming soon</div>`;

        card.innerHTML = `
            <div class="product-image-placeholder">
                ${product.is_year_end_sale === true ? '<span class="sale-product-badge">SALE</span>' : ""}
                <a href="product.html?id=${encodeURIComponent(product.id)}"
                   class="category-product-image-link">
                    ${imageHTML}
                </a>
            </div>

            <div class="product-details">
                <span class="product-category">
                    ${escapeCategoryHTML(product.category)}
                </span>

                <a href="product.html?id=${encodeURIComponent(product.id)}"
                   class="category-product-name">
                    <h3>${escapeCategoryHTML(product.name)}</h3>
                </a>

                <div class="product-pricing">
                    <span class="product-price">
                        ${categoryFormatPrice(price)}
                    </span>

                    ${mrp > price ? `
                        <span class="product-mrp">
                            ${categoryFormatPrice(mrp)}
                        </span>
                        <span class="product-discount">
                            ${discountLabel}% OFF
                        </span>
                    ` : ""}
                </div>

                <span class="product-stock-label">
                    ${product.stock > 0 ? "In Stock" : "Out of Stock"}
                </span>

                <button
                    type="button"
                    class="category-add-button"
                    data-add-product="${escapeCategoryHTML(product.id)}"
                    ${product.stock <= 0 ? "disabled" : ""}
                >
                    ${product.stock > 0 ? "ADD TO BAG" : "OUT OF STOCK"}
                </button>

                <a href="product.html?id=${encodeURIComponent(product.id)}"
                   class="category-view-button">
                    VIEW PRODUCT
                </a>

                <p class="category-cart-message"
                   data-message-for="${escapeCategoryHTML(product.id)}"
                   aria-live="polite"></p>
            </div>
        `;

        categoryProductGrid.appendChild(card);
    });
}

// ==========================================
// SHARED CART - ADD PRODUCT
// ==========================================

function addCategoryProductToCart(product, messageElement) {
    if (!product || Number(product.stock) <= 0) {
        if (messageElement) {
            messageElement.textContent = "This product is out of stock.";
        }
        return;
    }

    // Use the shared cart loaded by script.js
    const existingItem = cart.find(item =>
        String(item.id) === String(product.id) &&
        !item.selected_color
    );

    if (existingItem) {
        if (Number(existingItem.quantity) >= Number(product.stock)) {
            if (messageElement) {
                messageElement.textContent = "Maximum available stock reached.";
            }
            return;
        }

        existingItem.quantity++;
    } else {
        cart.push({
            ...product,
            quantity: 1,
            selected_color: null
        });
    }

    // Save and refresh the shared cart popup and count
    saveCart();
    renderCart();

    if (messageElement) {
        messageElement.textContent = "Added to your shopping bag!";
    }

    if (typeof openCart === "function") {
        openCart();
    }
}

// ==========================================
// PRODUCT CARD EVENTS
// ==========================================

categoryProductGrid.addEventListener("click", event => {
    const addButton = event.target.closest("[data-add-product]");

    if (!addButton) return;

    event.preventDefault();
    event.stopPropagation();

    const productId = addButton.dataset.addProduct;

    const product = categoryProducts.find(
        item => String(item.id) === String(productId)
    );

    const messageElement = categoryProductGrid.querySelector(
        `[data-message-for="${CSS.escape(productId)}"]`
    );

    addCategoryProductToCart(product, messageElement);
});

// ==========================================
// FILTER EVENTS
// ==========================================

[minPrice, maxPrice].forEach(input => {
    input.addEventListener("input", renderCategoryProducts);
});

inStockOnly.addEventListener("change", renderCategoryProducts);
sortProducts.addEventListener("change", renderCategoryProducts);

clearFilters.addEventListener("click", () => {
    minPrice.value = "";
    maxPrice.value = "";
    inStockOnly.checked = false;
    sortProducts.value = "featured";

    renderCategoryProducts();
});

// ==========================================
// INITIALISE
// ==========================================

loadCategoryProducts();

