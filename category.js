
"use strict";

// ==========================================
// CATEGORY PAGE DATA
// ==========================================

let categoryProducts = [];
let categoryCart = [];

const params = new URLSearchParams(window.location.search);
const selectedCategory = params.get("category") || "";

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

const categoryCartCount = document.getElementById("categoryCartCount");

// ==========================================
// CATEGORY BANNER IMAGES
// ==========================================


const categoryBanners = {
    "anti-tarnish chains": "images/modelchain.jpeg",
    "anti-tarnish earrings": "images/Earing.jpeg",
   "anti - tarnish bracelets": "images/modelchainbrace.jpeg",
    "anti-tarnish rings": "images/modelring.jpeg",
    "earrings": "images/modelearing.jpeg",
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
// LOAD CART
// ==========================================

try {
    categoryCart = JSON.parse(localStorage.getItem("adoraCart")) || [];

    if (!Array.isArray(categoryCart)) {
        categoryCart = [];
    }
} catch {
    categoryCart = [];
}

function updateCategoryCartCount() {
    const quantity = categoryCart.reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
    );

    if (categoryCartCount) {
        categoryCartCount.textContent = quantity;
    }
}

// ==========================================
// CATEGORY BANNER
// ==========================================


function renderCategoryBanner() {
    const heading = document.querySelector(".category-heading");
    if (!heading) return;

    const categoryKey = normalizeCategory(selectedCategory);
    const bannerImage = categoryBanners[categoryKey];

    const oldBanner = document.getElementById("categoryBanner");
    if (oldBanner) oldBanner.remove();

    if (!bannerImage) return;

    const banner = document.createElement("div");
    banner.id = "categoryBanner";
    banner.className = "category-banner";

    const image = document.createElement("img");
    image.src = bannerImage;
    image.alt = `${selectedCategory} collection`;

    image.onerror = () => {
        banner.remove();
        console.error("Category banner image not found:", bannerImage);
    };

    const textContent = document.createElement("div");
    textContent.className = "category-banner-text";

    const eyebrow = document.createElement("p");
    eyebrow.textContent = "EXPLORE ADORA";

    const title = document.createElement("h2");
    title.textContent = selectedCategory;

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

function matchesSelectedCategory(product) {
    const selected = normalizeCategory(selectedCategory);

    const mainCategory = normalizeCategory(product.category);
    const subCategory = normalizeCategory(product.subcategory);

    return (
        mainCategory === selected ||
        subCategory === selected
    );
}

// ==========================================
// LOAD PRODUCTS
// ==========================================

async function loadCategoryProducts() {
    if (!selectedCategory) {
        categoryTitle.textContent = "Collection";
        categoryProductCount.textContent = "0 products";
        categoryProductGrid.innerHTML = "";
        categoryEmptyState.hidden = false;
        categoryDescription.textContent = "Please select a collection.";
        return;
    }

    categoryTitle.textContent = selectedCategory;
    categoryBreadcrumb.textContent = selectedCategory;
    categoryDescription.textContent =
        `Explore our ${selectedCategory} collection.`;

    document.title = `${selectedCategory} | Adora Jewels`;

    renderCategoryBanner();

    categoryProductGrid.innerHTML = "<p>Loading products...</p>";

    try {
        const { data, error } = await supabaseClient
            .from("products")
            .select("id, name, category, subcategory, description, price, mrp, image_url, stock")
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
            .filter(matchesSelectedCategory);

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
        card.dataset.productId = product.id;
        card.setAttribute("role", "link");
        card.setAttribute("tabindex", "0");
        card.setAttribute("aria-label", `View ${product.name}`);

        const price = Number(product.price || 0);
        const mrp = Number(product.mrp ?? product.price ?? 0);

        const discount = mrp > price && mrp > 0
            ? Math.round(((mrp - price) / mrp) * 100)
            : 0;

        const imageHTML = product.image_url
            ? `<img src="${escapeCategoryHTML(product.image_url)}"
                   alt="${escapeCategoryHTML(product.name)}"
                   loading="lazy">`
            : `<div class="no-product-image">Image coming soon</div>`;

        const pricingHTML = `
            <div class="product-pricing">
                <span class="product-price">
                    ${categoryFormatPrice(price)}
                </span>

                ${mrp > price ? `
                    <span class="product-mrp">
                        ${categoryFormatPrice(mrp)}
                    </span>
                    <span class="product-discount">
                        ${discount}% OFF
                    </span>
                ` : ""}
            </div>
        `;

        card.innerHTML = `
            <div class="product-image-placeholder">
                ${imageHTML}
            </div>

            <div class="product-details">
                <span class="product-category">
                    ${escapeCategoryHTML(product.category)}
                </span>

                <h3>${escapeCategoryHTML(product.name)}</h3>

                <p>${escapeCategoryHTML(product.description)}</p>

                ${pricingHTML}

                <span class="product-stock-label">
                    ${product.stock > 0 ? "In Stock" : "Out of Stock"}
                </span>

                <span class="view-product-link">
                    View Product →
                </span>
            </div>
        `;

        categoryProductGrid.appendChild(card);
    });
}


// ==========================================
// OPEN PRODUCT PAGE
// ==========================================

categoryProductGrid.addEventListener("click", event => {
    const card = event.target.closest(".product-card");

    if (!card) return;

    window.location.href =
        `product.html?id=${encodeURIComponent(card.dataset.productId)}`;
});

categoryProductGrid.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") return;

    const card = event.target.closest(".product-card");

    if (!card) return;

    event.preventDefault();

    window.location.href =
        `product.html?id=${encodeURIComponent(card.dataset.productId)}`;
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
// CART BUTTON
// ==========================================

const categoryCartButton =
    document.getElementById("categoryCartButton");

if (categoryCartButton) {
    categoryCartButton.addEventListener("click", () => {
        window.location.href = "index.html#shop";
    });
}

// ==========================================
// INITIALISE
// ==========================================

updateCategoryCartCount();
loadCategoryProducts();
