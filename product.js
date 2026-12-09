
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

    const price = Number(product.price || 0);
    const mrp = Number(product.mrp ?? product.price ?? 0);

    const discount = mrp > price && mrp > 0
        ? Math.round(((mrp - price) / mrp) * 100)
        : 0;

    // GET ALL PRODUCT IMAGES
    const productImages = Array.isArray(product.image_urls)
        ? product.image_urls.filter(
            image => typeof image === "string" && image.trim()
        )
        : [];

    // FALL BACK TO THE OLD SINGLE IMAGE FIELD
    if (productImages.length === 0 && product.image_url) {
        productImages.push(product.image_url);
    }

    const mainImage = productImages[0] || "";

    const priceHTML = `
        <div class="product-detail-pricing">
            <h2 class="product-detail-price">
                ${formatPrice(price)}
            </h2>

            ${
                mrp > price
                    ? `
                        <del class="product-mrp">
                            ${formatPrice(mrp)}
                        </del>

                        <span class="product-discount">
                            ${discount}% OFF
                        </span>
                    `
                    : ""
            }
        </div>
    `;

    productDetails.innerHTML = `
        <div class="product-detail-layout">

            <div class="product-detail-gallery">

                <div class="product-detail-image">
                    ${
                        mainImage
                            ? `<img
                                id="mainProductImage"
                                src="${escapeHTML(mainImage)}"
                                alt="${escapeHTML(product.name)}"
                            >`
                            : `<div class="no-product-image">
                                Image coming soon
                            </div>`
                    }
                </div>

                ${
                    productImages.length > 1
                        ? `
                            <div class="product-image-thumbnails">
                                ${productImages.map((image, index) => `
                                    <button
                                        type="button"
                                        class="product-thumbnail ${
                                            index === 0 ? "active" : ""
                                        }"
                                        data-gallery-image="${index}"
                                        aria-label="View product image ${index + 1}"
                                        aria-pressed="${index === 0}"
                                    >
                                        <img
                                            src="${escapeHTML(image)}"
                                            alt="${escapeHTML(product.name)} image ${index + 1}"
                                        >
                                    </button>
                                `).join("")}
                            </div>
                        `
                        : ""
                }

            </div>

            <div class="product-detail-info">

                <p class="product-category">
                    ${escapeHTML(product.subcategory || product.category)}
                </p>

                <h1>${escapeHTML(product.name)}</h1>

                ${priceHTML}

                <p class="product-stock ${
                    isAvailable ? "in-stock" : "out-of-stock"
                }">
                    ${
                        product.stock === 0
                            ? "Out of Stock"
                            : product.stock <= 3
                                ? `Only ${product.stock} left`
                                : "In Stock"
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

    // ======================================
// PRODUCT IMAGE GALLERY
// ======================================

const mainImageElement =
    document.getElementById("mainProductImage");

const thumbnailButtons = document.querySelectorAll(
    "[data-gallery-image]"
);

const galleryContainer = document.querySelector(
    ".product-detail-image"
);

let currentImageIndex = 0;

function showGalleryImage(index) {
    if (!productImages[index] || !mainImageElement) return;

    currentImageIndex = index;

    mainImageElement.src = productImages[index];

    thumbnailButtons.forEach((thumbnail, thumbnailIndex) => {
        const isSelected = thumbnailIndex === index;

        thumbnail.classList.toggle("active", isSelected);

        thumbnail.setAttribute(
            "aria-pressed",
            String(isSelected)
        );
    });
}

// THUMBNAIL CLICK

thumbnailButtons.forEach(button => {
    button.addEventListener("click", function () {
        const index = Number(button.dataset.galleryImage);
        showGalleryImage(index);
    });
});

// MOBILE SWIPE

if (galleryContainer && productImages.length > 1) {
    let touchStartX = 0;

    galleryContainer.addEventListener("touchstart", event => {
        touchStartX = event.changedTouches[0].screenX;
    }, { passive: true });

    galleryContainer.addEventListener("touchend", event => {
        const touchEndX = event.changedTouches[0].screenX;
        const difference = touchEndX - touchStartX;

        if (Math.abs(difference) < 40) return;

        if (difference < 0) {
            // Swipe left: next image
            const nextIndex =
                (currentImageIndex + 1) % productImages.length;

            showGalleryImage(nextIndex);
        } else {
            // Swipe right: previous image
            const previousIndex =
                (currentImageIndex - 1 + productImages.length)
                % productImages.length;

            showGalleryImage(previousIndex);
        }
    }, { passive: true });
}

    // QUANTITY CONTROLS
    selectedQuantity = 1;

    const quantityDisplay =
        document.getElementById("productQuantity");

    const decreaseButton =
        document.getElementById("decreaseQuantity");

    const increaseButton =
        document.getElementById("increaseQuantity");

    const addButton =
        document.getElementById("addToBagButton");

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


// ==========================================
// RELATED PRODUCTS
// ==========================================

async function loadRelatedProducts(product) {
    if (!relatedProducts) return;

    const { data, error } = await supabaseClient
        .from("products")
        .select("*")
        .eq("is_active", true);

    if (error || !data) {
        relatedProducts.innerHTML =
            "<p>Could not load related products.</p>";
        return;
    }

    function getProductThemes(item) {
        const text = [
            item.name,
            item.subcategory,
            item.description
        ].join(" ").toLowerCase();

        const themes = [
            "heart", "pearl", "butterfly", "flower",
            "floral", "bow", "star", "moon",
            "evil eye", "teddy"
        ];

        return themes.filter(theme => text.includes(theme));
    }

    const currentThemes = getProductThemes(product);

    const currentCategory =
        String(product.category || "").trim().toLowerCase();

    const currentSubcategory =
        String(product.subcategory || "").trim().toLowerCase();

    let suggestions = data
        .filter(item =>
            String(item.id) !== String(product.id) &&
            String(item.category || "").trim().toLowerCase() === currentCategory
        )
        .map(item => {
            const itemThemes = getProductThemes(item);

            const matchingThemes = itemThemes.filter(theme =>
                currentThemes.includes(theme)
            ).length;

            const sameSubcategory =
                currentSubcategory &&
                String(item.subcategory || "").trim().toLowerCase() ===
                currentSubcategory;

            return {
                ...item,
                recommendationScore:
                    matchingThemes * 100 + (sameSubcategory ? 40 : 0)
            };
        });

    suggestions.sort((a, b) =>
        b.recommendationScore - a.recommendationScore
    );

    suggestions = suggestions.slice(0, 6);

    if (suggestions.length === 0) {
        relatedProducts.innerHTML =
            "<p>More similar products coming soon!</p>";
        return;
    }

    relatedProducts.classList.add("related-products-grid");

    relatedProducts.innerHTML = suggestions.map(item => `
        <a
            href="product.html?id=${encodeURIComponent(item.id)}"
            class="related-product-card"
            aria-label="View ${escapeHTML(item.name)}"
        >
            <div class="related-product-image">
                ${
                    item.image_url
                        ? `<img
                            src="${escapeHTML(item.image_url)}"
                            alt="${escapeHTML(item.name)}"
                            loading="lazy"
                        >`
                        : `<div class="no-product-image">No image</div>`
                }
            </div>

            <div class="related-product-info">
                <h3>${escapeHTML(item.name)}</h3>
                <span class="related-product-price">
                    ${formatPrice(item.price)}
                </span>
            </div>
        </a>
    `).join("");
}


// ==========================================
// INITIALISE
// ==========================================

updateCartCount();
loadProduct();
