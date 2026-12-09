
"use strict";

const productDetails = document.getElementById("productDetails");
const relatedProducts = document.getElementById("relatedProducts");
const cartCount = document.getElementById("cartCount");

let currentProduct = null;
let selectedQuantity = 1;

const params = new URLSearchParams(window.location.search);
const productId = params.get("id");

// ==========================================
// HELPERS
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function formatPrice(price) {
    return "₹" + Number(price || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function getCart() {
    try {
        const cart = JSON.parse(localStorage.getItem("adoraCart") || "[]");
        return Array.isArray(cart) ? cart : [];
    } catch {
        return [];
    }
}

// ==========================================
// CART COUNT
// ==========================================

function updateCartCount() {
    const cart = getCart();

    if (cartCount) {
        cartCount.textContent = cart.reduce(
            (total, item) => total + Number(item.quantity || 0),
            0
        );
    }
}

// ==========================================
// LOAD PRODUCT
// ==========================================

async function loadProduct() {
    if (!productId) {
        productDetails.innerHTML = "<p>Product not found.</p>";
        return;
    }

    try {
        const { data, error } = await supabaseClient
            .from("products")
            .select("*")
            .eq("id", productId)
            .eq("is_active", true)
            .single();

        if (error || !data) {
            productDetails.innerHTML =
                "<p>Sorry, this product could not be found.</p>";
            return;
        }

        currentProduct = {
            ...data,
            stock: Math.max(0, Number(data.stock || 0)),
            price: Number(data.price || 0)
        };

        document.title = `${data.name} | Adora Jewels`;

        displayProduct(currentProduct);
        loadRelatedProducts(currentProduct);

    } catch (error) {
        console.error("Product loading error:", error);
        productDetails.innerHTML =
            "<p>Unable to load this product. Please try again.</p>";
    }
}

// ==========================================
// DISPLAY PRODUCT
// ==========================================

function displayProduct(product) {
    const isAvailable = product.stock > 0;

    productDetails.innerHTML = `
        <div class="product-detail-layout">

            <div class="product-detail-image">
                ${
                    product.image_url
                        ? `<img
                            src="${escapeHTML(product.image_url)}"
                            alt="${escapeHTML(product.name)}"
                        >`
                        : `<div class="no-product-image">
                            Image coming soon
                        </div>`
                }
            </div>

            <div class="product-detail-info">

                <p class="product-category">
                    ${escapeHTML(product.subcategory || product.category)}
                </p>

                <h1>${escapeHTML(product.name)}</h1>

                <h2 class="product-detail-price">
                    ${formatPrice(product.price)}
                </h2>

                <p class="product-stock ${
                    isAvailable ? "in-stock" : "out-of-stock"
                }">
                    ${
                        isAvailable
                            ? `In Stock (${product.stock} available)`
                            : "Currently Out of Stock"
                    }
                </p>

                <p class="product-description">
                    ${escapeHTML(
                        product.description ||
                        "A lovely find from Adora Jewels."
                    )}
                </p>

                <div class="product-quantity-section">
                    <p>Quantity</p>

                    <div class="quantity-control">
                        <button
                            type="button"
                            id="decreaseQuantity"
                            aria-label="Decrease quantity"
                            ${!isAvailable ? "disabled" : ""}
                        >−</button>

                        <span id="productQuantity">1</span>

                        <button
                            type="button"
                            id="increaseQuantity"
                            aria-label="Increase quantity"
                            ${!isAvailable ? "disabled" : ""}
                        >+</button>
                    </div>
                </div>

                <button
                    type="button"
                    id="addToBagButton"
                    ${!isAvailable ? "disabled" : ""}
                >
                    ${isAvailable ? "ADD TO BAG" : "OUT OF STOCK"}
                </button>

                <p id="cartMessage" aria-live="polite"></p>

            </div>

        </div>
    `;

    selectedQuantity = 1;

    const quantityDisplay = document.getElementById("productQuantity");
    const decreaseButton = document.getElementById("decreaseQuantity");
    const increaseButton = document.getElementById("increaseQuantity");
    const addButton = document.getElementById("addToBagButton");

    decreaseButton.addEventListener("click", () => {
        if (selectedQuantity > 1) {
            selectedQuantity--;
            quantityDisplay.textContent = selectedQuantity;
        }
    });

    increaseButton.addEventListener("click", () => {
        if (selectedQuantity < product.stock) {
            selectedQuantity++;
            quantityDisplay.textContent = selectedQuantity;
        }
    });

    addButton.addEventListener("click", () => {
        addToCart(product, selectedQuantity);
    });
}

// ==========================================
// ADD TO CART
// ==========================================

function addToCart(product, quantity) {
    const cart = getCart();

    const existingItem = cart.find(
        item => String(item.id) === String(product.id)
    );

    const alreadyInCart = existingItem
        ? Number(existingItem.quantity || 0)
        : 0;

    if (alreadyInCart + quantity > product.stock) {
        document.getElementById("cartMessage").textContent =
            `Only ${product.stock - alreadyInCart} more available.`;
        return;
    }

    if (existingItem) {
        existingItem.quantity = alreadyInCart + quantity;
    } else {
        cart.push({
            ...product,
            quantity: quantity
        });
    }

    localStorage.setItem("adoraCart", JSON.stringify(cart));

    updateCartCount();

    document.getElementById("cartMessage").textContent =
        `${quantity} item${quantity > 1 ? "s" : ""} added to your bag!`;
}

// ==========================================
// RELATED PRODUCTS
// ==========================================

async function loadRelatedProducts(product) {
    const { data, error } = await supabaseClient
        .from("products")
        .select("*")
        .eq("is_active", true);

    if (error || !data) {
        relatedProducts.innerHTML =
            "<p>Could not load related products.</p>";
        return;
    }

    let suggestions = data.filter(item =>
        String(item.id) !== String(product.id) &&
        item.category === product.category
    );

    if (suggestions.length < 4) {
        const otherProducts = data.filter(item =>
            String(item.id) !== String(product.id) &&
            !suggestions.some(suggestion =>
                String(suggestion.id) === String(item.id)
            )
        );

        suggestions = [...suggestions, ...otherProducts];
    }

    suggestions = suggestions.slice(0, 4);

    if (suggestions.length === 0) {
        relatedProducts.innerHTML =
            "<p>More products coming soon!</p>";
        return;
    }

    relatedProducts.innerHTML = suggestions.map(item => `
        <div class="product-card"
             onclick="window.location.href='product.html?id=${encodeURIComponent(item.id)}'">

            <div class="product-image-placeholder">
                ${
                    item.image_url
                        ? `<img
                            src="${escapeHTML(item.image_url)}"
                            alt="${escapeHTML(item.name)}"
                        >`
                        : "Image coming soon"
                }
            </div>

            <div class="product-details">
                <h3>${escapeHTML(item.name)}</h3>
                <p class="product-price">${formatPrice(item.price)}</p>
            </div>

        </div>
    `).join("");
}

// ==========================================
// INITIALISE
// ==========================================

updateCartCount();
loadProduct();
