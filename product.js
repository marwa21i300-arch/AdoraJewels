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
        "material",
        "metal",
        "colour",
        "color",
        "size",
        "weight",
        "finish"
    ];

    return possibleFields
        .filter(key => product[key] !== undefined && product[key] !== null && product[key] !== "")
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
    if (!productDetails) return;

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

    const productImages = getProductImages(product);

    const colorVariants = Array.isArray(product.color_variants)
        ? product.color_variants.filter(
            variant => variant &&
                variant.name &&
                variant.image_url
        )
        : [];

    let selectedColor = colorVariants[0] || null;

    const mainImage = selectedColor
        ? selectedColor.image_url
        : (productImages[0] || "");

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

    const specifications = getSpecifications(product);

    const description = product.description ||
        "A lovely find from Adora Jewels.";

    const supplierInformation =
        product.supplier_information ||
        product.supplier_info ||
        "For product-related questions, please contact Adora Jewels.";

    const returnPolicy =
        product.return_policy ||
        "Please contact Adora Jewels if you have questions about this product or our store policies.";

    // ======================================
    // PRODUCT HTML
    // ======================================

    
productDetails.innerHTML = `
    <div class="product-detail-layout">

        <!-- LEFT: PRODUCT IMAGE GALLERY -->

        <div class="product-detail-gallery">
            <div class="product-image-grid">
                ${
                    productImages.length > 0
                        ? productImages.slice(0, 4).map((image, index) => `
                            <button
                                type="button"
                                class="product-gallery-tile ${
                                    index === 0 && !selectedColor ? "active" : ""
                                }"
                                data-gallery-image="${index}"
                                aria-label="View product image ${index + 1}"
                            >
                                <img
                                    src="${escapeHTML(
                                        index === 0 && selectedColor
                                            ? selectedColor.image_url
                                            : image
                                    )}"
                                    alt="${escapeHTML(product.name)} - Image ${index + 1}"
                                    loading="${index === 0 ? "eager" : "lazy"}"
                                >
                            </button>
                        `).join("")
                        : `
                            <div class="no-product-image">
                                Image coming soon
                            </div>
                        `
                }
            </div>
        </div>

        <!-- RIGHT: PRODUCT INFORMATION -->

        <div class="product-detail-info">

            <p class="product-category">
                ${escapeHTML(product.subcategory || product.category || "")}
            </p>

            <h1>${escapeHTML(product.name)}</h1>

            ${priceHTML}

            <!-- COLOUR OPTIONS -->

            ${
                colorVariants.length > 0
                    ? `
                        <div class="product-color-section">
                            <p>
                                Select Colour:
                                <strong id="selectedColorName">
                                    ${escapeHTML(selectedColor.name)}
                                </strong>
                            </p>

                            <div class="product-color-options">
                                ${colorVariants.map((variant, index) => {
                                    const safeHex = /^#[0-9a-fA-F]{3,8}$/.test(variant.hex || "")
                                        ? variant.hex
                                        : "#D8C7B5";

                                    return `
                                        <button
                                            type="button"
                                            class="product-color-option ${
                                                index === 0 ? "active" : ""
                                            }"
                                            data-color-index="${index}"
                                            style="--variant-color: ${safeHex}"
                                            aria-label="${escapeHTML(variant.name)}"
                                            aria-pressed="${index === 0}"
                                            title="${escapeHTML(variant.name)}"
                                        ></button>
                                    `;
                                }).join("")}
                            </div>
                        </div>
                    `
                    : ""
            }

            <!-- STOCK -->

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

            <!-- QUANTITY -->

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

            <!-- ADD TO BAG -->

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

    <!-- PRODUCT INFORMATION DROPDOWNS -->

    <section class="product-accordion">

        <details class="product-accordion-item" open>
            <summary>Description</summary>
            <div class="product-accordion-content">
                <p>${escapeHTML(description)}</p>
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
            <strong>Gold </strong>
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


    // ======================================
    // GALLERY IMAGE SELECTION
    // ======================================

    const galleryButtons = productDetails.querySelectorAll(
        "[data-gallery-image]"
    );

    galleryButtons.forEach(button => {
        button.addEventListener("click", function () {
            const index = Number(this.dataset.galleryImage);
            const image = productImages[index];

            if (!image) return;

            selectedColor = null;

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

            colorButtons.forEach(button => {
                button.classList.remove("active");
                button.setAttribute("aria-pressed", "false");
            });
        });
    });

    // ======================================
    // COLOUR SELECTION
    // ======================================

    const colorButtons = productDetails.querySelectorAll(
        "[data-color-index]"
    );

    colorButtons.forEach(button => {
        button.addEventListener("click", function () {
            const index = Number(this.dataset.colorIndex);
            const variant = colorVariants[index];

            if (!variant) return;

            selectedColor = variant;

            const colorName = document.getElementById("selectedColorName");

            if (colorName) {
                colorName.textContent = variant.name;
            }

            colorButtons.forEach(colorButton => {
                const active = colorButton === this;

                colorButton.classList.toggle("active", active);
                colorButton.setAttribute("aria-pressed", String(active));
            });

            // Show the selected variant image in the first gallery tile.

            const firstGalleryImage = productDetails.querySelector(
                ".product-gallery-tile img"
            );

            if (firstGalleryImage) {
                firstGalleryImage.src = variant.image_url;
            }

            galleryButtons.forEach(tile => {
                tile.classList.remove("active");
            });
        });
    });

    // ======================================
    // QUANTITY CONTROLS
    // ======================================

    selectedQuantity = 1;

    const quantityDisplay =
        document.getElementById("productQuantity");

    const decreaseButton =
        document.getElementById("decreaseQuantity");

    const increaseButton =
        document.getElementById("increaseQuantity");

    const addButton =
        document.getElementById("addToBagButton");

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

    if (addButton) {
        addButton.addEventListener("click", () => {
            addToCart(product, selectedQuantity, selectedColor);
        });
    }
}

// ==========================================
// ADD TO CART
// ==========================================

function addToCart(product, quantity, selectedColor = null) {
    const cart = getCart();

    const existingItem = cart.find(item =>
        String(item.id) === String(product.id) &&
        String(item.selected_color?.name || "") ===
        String(selectedColor?.name || "")
    );

    const alreadyInCart = existingItem
        ? Number(existingItem.quantity || 0)
        : 0;

    if (alreadyInCart + quantity > product.stock) {
        const cartMessage = document.getElementById("cartMessage");

        if (cartMessage) {
            cartMessage.textContent =
                `Only ${product.stock - alreadyInCart} more available.`;
        }

        return;
    }

    if (existingItem) {
        existingItem.quantity = alreadyInCart + quantity;
    } else {
        cart.push({
            ...product,

            selected_color: selectedColor
                ? {
                    name: selectedColor.name,
                    hex: selectedColor.hex,
                    image_url: selectedColor.image_url
                }
                : null,

            quantity
        });
    }

    localStorage.setItem("adoraCart", JSON.stringify(cart));

    updateCartCount();

    const cartMessage = document.getElementById("cartMessage");

    if (cartMessage) {
        cartMessage.textContent =
            `${quantity} item${quantity > 1 ? "s" : ""} added to your bag!`;
    }
}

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