
"use strict";

const productDetails = document.getElementById("productDetails");
const relatedProducts = document.getElementById("relatedProducts");
const cartCount = document.getElementById("cartCount");

let currentProduct = null;
let selectedQuantity = 1;
let currentSelectedColor = null;
let currentColorVariants = [];
let currentProductImages = [];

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
        const storedCart = JSON.parse(
            localStorage.getItem("adoraCart") || "[]"
        );

        return Array.isArray(storedCart) ? storedCart : [];
    } catch {
        return [];
    }
}

function saveProductPageCart(updatedCart) {
    if (typeof cart !== "undefined") {
        cart = updatedCart;
    }

    localStorage.setItem("adoraCart", JSON.stringify(updatedCart));

    if (typeof saveCart === "function") {
        saveCart();
    }

    if (typeof renderCart === "function") {
        renderCart();
    }

    updateCartCount();
    updateAddButton();
}

function getProductImages(product) {
    const images = Array.isArray(product.image_urls)
        ? product.image_urls.filter(
            image => typeof image === "string" && image.trim()
        )
        : [];

    if (images.length === 0 && product.image_url) {
        images.push(product.image_url);
    }

    return [...new Set(images)];
}

// Normalize both new and older colour variant data.
function normalizeColorVariants(product) {
    if (!Array.isArray(product.color_variants)) {
        return [];
    }

    return product.color_variants
        .filter(variant =>
            variant &&
            typeof variant.name === "string" &&
            variant.name.trim()
        )
        .map(variant => {
            const savedColor = variant.color || variant.hex || "#C6A46A";

            const validColor = /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(
                savedColor
            );

            return {
                name: variant.name.trim(),
                color: validColor ? savedColor : "#C6A46A",
                hex: validColor ? savedColor : "#C6A46A",
                image_url: typeof variant.image_url === "string"
                    ? variant.image_url
                    : null
            };
        });
}

function getSpecifications(product) {
    const specifications = product.specifications;

    if (typeof specifications === "string" && specifications.trim()) {
        return specifications;
    }

    if (
        specifications &&
        typeof specifications === "object" &&
        !Array.isArray(specifications)
    ) {
        return Object.entries(specifications)
            .map(([key, value]) => `
                <div class="specification-row">
                    <span>${escapeHTML(key)}</span>
                    <strong>${escapeHTML(value)}</strong>
                </div>
            `)
            .join("");
    }

    const possibleFields = [
        "material", "metal", "colour", "color",
        "size", "weight", "finish"
    ];

    return possibleFields
        .filter(key =>
            product[key] !== undefined &&
            product[key] !== null &&
            product[key] !== ""
        )
        .map(key => `
            <div class="specification-row">
                <span>${escapeHTML(key)}</span>
                <strong>${escapeHTML(product[key])}</strong>
            </div>
        `)
        .join("");
}

// ==========================================
// CART COUNT
// ==========================================

function updateCartCount() {
    const storedCart = getCart();

    if (cartCount) {
        cartCount.textContent = storedCart.reduce(
            (total, item) => total + Number(item.quantity || 0),
            0
        );
    }
}

// ==========================================
// CHECK CART STATUS
// ==========================================

function isCurrentSelectionInCart() {
    if (!currentProduct) return false;

    return getCart().some(item =>
        String(item.id) === String(currentProduct.id) &&
        String(item.selected_color?.name || "") ===
        String(currentSelectedColor?.name || "")
    );
}

function updateAddButton() {
    const addButton = document.getElementById("addToBagButton");

    if (!addButton || !currentProduct) return;

    if (currentProduct.stock <= 0) {
        addButton.textContent = "OUT OF STOCK";
        addButton.disabled = true;
        addButton.dataset.action = "unavailable";
        return;
    }

    if (isCurrentSelectionInCart()) {
        addButton.textContent = "VIEW CART";
        addButton.disabled = false;
        addButton.dataset.action = "view-cart";
    } else {
        addButton.textContent = "ADD TO BAG";
        addButton.disabled = false;
        addButton.dataset.action = "add";
    }
}

// ==========================================
// WATCH FOR CART CHANGES
// ==========================================

window.addEventListener("storage", event => {
    if (event.key === "adoraCart") {
        updateCartCount();
        updateAddButton();
    }
});

document.addEventListener("click", () => {
    setTimeout(() => {
        updateCartCount();
        updateAddButton();
    }, 100);
});

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        updateCartCount();
        updateAddButton();
    }
});

// ==========================================
// OPEN SHARED SHOPPING BAG
// ==========================================

function openShoppingBag() {
    const cartButton = document.getElementById("cartButton");

    if (cartButton) {
        cartButton.click();
        return;
    }

    window.location.href = "index.html";
}

// ==========================================
// LOAD PRODUCT
// ==========================================

async function loadProduct() {
    if (!productDetails) return;

    if (!productId) {
        productDetails.innerHTML = "<p>Product not found.</p>";
        return;
    }

    try {
        const { data, error } = await supabaseClient
            .from("products")
            .select("id, name, category, subcategory, description, price, mrp, stock, image_url, image_urls, color_variants, is_active, created_at")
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
// UPDATE MAIN GALLERY IMAGE
// ==========================================

function updateMainGalleryImage(imageURL) {
    const firstGalleryTile = productDetails?.querySelector(
        ".product-gallery-tile"
    );

    const firstGalleryImage = firstGalleryTile?.querySelector("img");

    if (!firstGalleryImage) return;

    // Always fall back to the first normal product image.
    firstGalleryImage.src =
        imageURL || currentProductImages[0] || "";

    if (currentProductImages[0]) {
        firstGalleryTile.classList.add("active");
    }
}

// ==========================================
// DISPLAY PRODUCT
// ==========================================

function displayProduct(product) {
    const isAvailable = product.stock > 0;
    const price = Number(product.price || 0);
    const mrp = Number(product.mrp ?? product.price ?? 0);

    const actualDiscount = mrp > price && mrp > 0
        ? ((mrp - price) / mrp) * 100
        : 0;
    const discount = product.is_year_end_sale === true &&
        Number(product.sale_discount_percent) > 0
            ? Number(product.sale_discount_percent)
            : (actualDiscount > 0 ? Math.round(actualDiscount) : 0);

    currentProductImages = getProductImages(product);
    currentColorVariants = normalizeColorVariants(product);

    // Select the first colour by default, if variants exist.
    currentSelectedColor = currentColorVariants[0] || null;

    const priceHTML = `
        <div class="product-detail-pricing">
            <h2 class="product-detail-price">${formatPrice(price)}</h2>
            ${
                mrp > price
                    ? `
                        <del class="product-mrp">${formatPrice(mrp)}</del>
                        <span class="product-discount">${discount}% OFF</span>
                    `
                    : ""
            }
        </div>
    `;

    const description = product.description ||
        "A lovely find from Adora Jewels.";

    const supplierInformation =
        product.supplier_information ||
        product.supplier_info ||
        "For product-related questions, please contact Adora Jewels.";

    const returnPolicy =
        product.return_policy ||
        "Please contact Adora Jewels if you have questions about this product or our store policies.";

    // If the first colour has an image, use it as the main image.
    // Otherwise, show the normal product image.
    const initialMainImage =
        currentSelectedColor?.image_url ||
        currentProductImages[0] ||
        "";

    productDetails.innerHTML = `
        <div class="product-detail-layout">
            <div class="product-detail-gallery">
                <div class="product-image-grid">
                    ${
                        currentProductImages.length > 0
                            ? currentProductImages.slice(0, 4).map((image, index) => `
                                <button
                                    type="button"
                                    class="product-gallery-tile ${
                                        index === 0 ? "active" : ""
                                    }"
                                    data-gallery-image="${index}"
                                    aria-label="View product image ${index + 1}"
                                >
                                    <img
                                        src="${escapeHTML(
                                            index === 0
                                                ? initialMainImage
                                                : image
                                        )}"
                                        alt="${escapeHTML(product.name)} - Image ${index + 1}"
                                        loading="${index === 0 ? "eager" : "lazy"}"
                                    >
                                </button>
                            `).join("")
                            : `<div class="no-product-image">Image coming soon</div>`
                    }
                </div>
            </div>

            <div class="product-detail-info">
                <p class="product-category">
                    ${escapeHTML(product.subcategory || product.category || "")}
                </p>

                <h1>${escapeHTML(product.name)}</h1>

                ${priceHTML}

                ${
                    currentColorVariants.length > 0
                        ? `
                            <div class="product-color-section">
                                <p>
                                    Select Colour:
                                    <strong id="selectedColorName">
                                        ${escapeHTML(currentSelectedColor.name)}
                                    </strong>
                                </p>

                                <div class="product-color-options">
                                    ${currentColorVariants.map((variant, index) => `
                                        <button
                                            type="button"
                                            class="product-color-option ${
                                                index === 0 ? "active" : ""
                                            }"
                                            data-color-index="${index}"
                                            style="--variant-color: ${variant.color}"
                                            aria-label="${escapeHTML(variant.name)}"
                                            aria-pressed="${index === 0}"
                                            title="${escapeHTML(variant.name)}"
                                        ></button>
                                    `).join("")}
                                </div>
                            </div>
                        `
                        : ""
                }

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

        <section class="product-accordion">
            <details class="product-accordion-item" open>
                <summary>Description</summary>
                <div class="product-accordion-content product-description">
                    ${escapeHTML(description)}
                    ${
                        product.sku
                            ? `<p class="product-sku">SKU: ${escapeHTML(product.sku)}</p>`
                            : ""
                    }
                </div>
            </details>

            <details class="product-accordion-item">
                <summary>Specifications</summary>
                <div class="product-accordion-content">
                    <div class="specification-row">
                        <span>Base Material</span>
                        <strong>Stainless Steel</strong>
                    </div>
                    <div class="specification-row">
                        <span>Finish</span>
                        <strong>Gold</strong>
                    </div>
                    <div class="specification-row">
                        <span>Feature</span>
                        <strong>Anti-Tarnish</strong>
                    </div>
                    <div class="specification-row">
                        <span>Care Instructions</span>
                        <strong>Avoid perfumes, chemicals and moisture</strong>
                    </div>
                    <div class="specification-row">
                        <span>Storage</span>
                        <strong>Store in a cool, dry place</strong>
                    </div>
                </div>
            </details>

            <details class="product-accordion-item">
                <summary>Supplier Information</summary>
                <div class="product-accordion-content">
                    <p>${escapeHTML(supplierInformation)}</p>
                </div>
            </details>

            <details class="product-accordion-item">
                <summary>Return Policy</summary>
                <div class="product-accordion-content">
                    <p>${escapeHTML(returnPolicy)}</p>
                </div>
            </details>
        </section>
    `;

    // ==========================================
    // PRODUCT GALLERY
    // ==========================================

    const galleryButtons = productDetails.querySelectorAll(
        "[data-gallery-image]"
    );

    const colorButtons = productDetails.querySelectorAll(
        "[data-color-index]"
    );

    galleryButtons.forEach(button => {
        button.addEventListener("click", function () {
            const index = Number(this.dataset.galleryImage);
            const image = currentProductImages[index];

            if (!image) return;

            // Clicking a normal gallery image clears colour selection.
            currentSelectedColor = null;

            galleryButtons.forEach(tile => {
                tile.classList.remove("active");
            });

            this.classList.add("active");

            const imageElement = this.querySelector("img");

            if (imageElement) {
                imageElement.src = image;
            }

            const colorName = document.getElementById("selectedColorName");

            if (colorName) {
                colorName.textContent = "Not selected";
            }

            colorButtons.forEach(colorButton => {
                colorButton.classList.remove("active");
                colorButton.setAttribute("aria-pressed", "false");
            });

            updateAddButton();
        });
    });

    // ==========================================
    // COLOUR SELECTION
    // ==========================================

    colorButtons.forEach(button => {
        button.addEventListener("click", function () {
            const index = Number(this.dataset.colorIndex);
            const variant = currentColorVariants[index];

            if (!variant) return;

            currentSelectedColor = variant;

            const colorName = document.getElementById("selectedColorName");

            if (colorName) {
                colorName.textContent = variant.name;
            }

            colorButtons.forEach(colorButton => {
                const active = colorButton === this;

                colorButton.classList.toggle("active", active);
                colorButton.setAttribute("aria-pressed", String(active));
            });

            // Show the selected colour's image.
            // If it has no image, use the normal product image.
            updateMainGalleryImage(
                variant.image_url || currentProductImages[0] || ""
            );

            galleryButtons.forEach(tile => {
                tile.classList.remove("active");
            });

            const firstTile = productDetails.querySelector(
                ".product-gallery-tile"
            );

            if (firstTile && currentProductImages.length > 0) {
                firstTile.classList.add("active");
            }

            updateAddButton();
        });
    });

    // ==========================================
    // QUANTITY
    // ==========================================

    selectedQuantity = 1;

    const quantityDisplay = document.getElementById("productQuantity");
    const decreaseButton = document.getElementById("decreaseQuantity");
    const increaseButton = document.getElementById("increaseQuantity");
    const addButton = document.getElementById("addToBagButton");

    if (decreaseButton && quantityDisplay) {
        decreaseButton.addEventListener("click", () => {
            if (selectedQuantity > 1) {
                selectedQuantity--;
                quantityDisplay.textContent = selectedQuantity;
            }
        });
    }

    if (increaseButton && quantityDisplay) {
        increaseButton.addEventListener("click", () => {
            if (selectedQuantity < product.stock) {
                selectedQuantity++;
                quantityDisplay.textContent = selectedQuantity;
            }
        });
    }

    // ==========================================
    // ADD TO BAG / VIEW CART
    // ==========================================

    if (addButton) {
        addButton.addEventListener("click", () => {
            if (addButton.dataset.action === "view-cart") {
                openShoppingBag();
                return;
            }

            addToCart(product, selectedQuantity, currentSelectedColor);
        });
    }

    updateAddButton();
}

// ==========================================
// ADD TO CART
// ==========================================

function addToCart(product, quantity, selectedColor = null) {
    const updatedCart = getCart();

    const requestedQuantity = Math.max(1, Number(quantity) || 1);
    const availableStock = Math.max(0, Number(product.stock) || 0);

    const existingItem = updatedCart.find(item =>
        String(item.id) === String(product.id) &&
        String(item.selected_color?.name || "") ===
        String(selectedColor?.name || "")
    );

    const alreadyInCart = existingItem
        ? Math.max(0, Number(existingItem.quantity) || 0)
        : 0;

    if (availableStock === 0) {
        showCartMessage("Sorry, this product is out of stock.");
        return;
    }

    if (alreadyInCart + requestedQuantity > availableStock) {
        const remainingStock = Math.max(0, availableStock - alreadyInCart);

        showCartMessage(
            remainingStock === 0
                ? "You've reached the maximum available stock."
                : `Only ${remainingStock} more available.`
        );

        return;
    }

    if (existingItem) {
        existingItem.quantity = alreadyInCart + requestedQuantity;
    } else {
        updatedCart.push({
            ...product,
            selected_color: selectedColor
                ? {
                    name: selectedColor.name,
                    color: selectedColor.color,
                    hex: selectedColor.color,
                    image_url: selectedColor.image_url
                }
                : null,
            quantity: requestedQuantity
        });
    }

    saveProductPageCart(updatedCart);
    showCartMessage("Added to your shopping bag!");
    updateAddButton();
}

function showCartMessage(message) {
    const cartMessage = document.getElementById("cartMessage");

    if (cartMessage) {
        cartMessage.textContent = message;
    }
}

// ==========================================
// RELATED PRODUCTS
// ==========================================

async function loadRelatedProducts(product) {
    if (!relatedProducts) return;

    const { data, error } = await supabaseClient
        .from("products")
        .select("id, name, category, subcategory, description, price, mrp, stock, image_url, image_urls, color_variants, is_active, created_at")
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
                        ? `
                            <img
                                src="${escapeHTML(item.image_url)}"
                                alt="${escapeHTML(item.name)}"
                                loading="lazy"
                            >
                        `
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
