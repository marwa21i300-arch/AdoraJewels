
"use strict";

// STORE CONTACT NUMBER
async function loadStoreContactNumber() {
    const { data, error } = await window.supabaseClient
        .from("store_settings")
        .select("contact_number")
        .eq("id", 1)
        .single();

    if (error) {
        console.error("Could not load store contact number:", error);
        return;
    }

    const whatsappLink = document.getElementById("footerWhatsAppLink");

    if (whatsappLink && data.contact_number) {
const message = "Hi Adora Jewels! I'd like to know more about your products.";

whatsappLink.href =
    `https://wa.me/91${data.contact_number}?text=${encodeURIComponent(message)}`;
    }
}

// ==========================================
// GLOBAL DATA
// ==========================================

let categories = [];
let products = [];
let cart = [];
let favorites = [];

let selectedCategory = "All";
let searchQuery = "";

try {
    cart = JSON.parse(localStorage.getItem("adoraCart")) || [];
    if (!Array.isArray(cart)) cart = [];
} catch {
    cart = [];
}

try {
    favorites = JSON.parse(localStorage.getItem("adoraFavorites")) || [];
    if (!Array.isArray(favorites)) favorites = [];
    favorites = favorites.map(id => String(id));
} catch {
    favorites = [];
}

// ==========================================
// HTML HELPERS
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function normalizeName(value) {
    return String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");
}

function formatPrice(price) {
    return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

function saveCart() {
    localStorage.setItem("adoraCart", JSON.stringify(cart));
}

function getSubtotal() {
    return cart.reduce(
        (total, item) =>
            total + Number(item.price || 0) * Number(item.quantity || 0),
        0
    );
}

// ==========================================
// FAVORITES SYSTEM
// ==========================================

function saveFavorites() {
    localStorage.setItem("adoraFavorites", JSON.stringify(favorites));
}

function isFavorite(productId) {
    return favorites.includes(String(productId));
}

function updateFavoritesCount() {
    const favoritesCount = document.getElementById("favoritesCount");

    if (favoritesCount) {
        favoritesCount.textContent = favorites.length;
    }
}

function toggleFavorite(productId) {
    const id = String(productId);

    if (isFavorite(id)) {
        favorites = favorites.filter(item => item !== id);
    } else {
        favorites.push(id);
    }

    saveFavorites();
    updateFavoritesCount();
    renderProducts();

    if (document.getElementById("favoritesContainer")) {
        renderFavoritesPage();
    }
}

function renderFavoritesPage() {
    const container = document.getElementById("favoritesContainer");

    if (!container) return;

    const favoriteProducts = products.filter(product =>
        favorites.includes(String(product.id))
    );

    container.innerHTML = "";

    if (favoriteProducts.length === 0) {
        container.innerHTML = `
            <div class="empty-favorites">
                <h3>No favorites yet</h3>
                <p>Products you save will appear here.</p>
                <a href="index.html#shop">Explore Collections</a>
            </div>
        `;
        return;
    }

    const grid = document.createElement("div");
    grid.className = "favorites-grid";

    favoriteProducts.forEach(product => {
        const card = document.createElement("div");
        card.className = "product-card";

        card.innerHTML = `
            <div class="product-image-placeholder">
                <img
                    src="${escapeHTML(product.image_url || "")}"
                    alt="${escapeHTML(product.name)}"
                    loading="lazy"
                >

                <button
                    class="favorite-toggle is-favorite"
                    type="button"
                    data-product-id="${escapeHTML(product.id)}"
                    aria-label="Remove from favorites">
                    ♥
                </button>
            </div>

            <div class="product-details">
                <span class="product-category">
                    ${escapeHTML(product.subcategory || product.category)}
                </span>

                <h3>${escapeHTML(product.name)}</h3>

                <span class="product-price">
                    ${formatPrice(product.price)}
                </span>

                <button
                    class="view-favorite-product"
                    type="button"
                    data-product-id="${escapeHTML(product.id)}">
                    View Product →
                </button>
            </div>
        `;

        grid.appendChild(card);
    });

    container.appendChild(grid);
}

// FAVORITES PAGE BUTTON EVENTS

const favoritesContainer = document.getElementById("favoritesContainer");

if (favoritesContainer) {
    favoritesContainer.addEventListener("click", event => {
        const favoriteButton = event.target.closest(".favorite-toggle");

        if (favoriteButton) {
            toggleFavorite(favoriteButton.dataset.productId);
            return;
        }

        const viewButton = event.target.closest(".view-favorite-product");

        if (viewButton) {
            window.location.href =
                `product.html?id=${encodeURIComponent(viewButton.dataset.productId)}`;
        }
    });
}

// ==========================================
// PAGE ELEMENTS
// ==========================================

const menuButton = document.getElementById("menuButton");
const closeMenu = document.getElementById("closeMenu");
const menuOverlay = document.getElementById("menuOverlay");
const categoryMenu = document.getElementById("categoryMenu");

const collectionGrid = document.getElementById("collectionGrid");
const productGrid = document.getElementById("productGrid");
const homeProductsPrev = document.getElementById("homeProductsPrev");
const homeProductsNext = document.getElementById("homeProductsNext");

function scrollHomeProducts(direction) {
    if (!productGrid) return;

    const firstCard = productGrid.querySelector(".product-card");

    if (!firstCard) return;

    const cardWidth = firstCard.getBoundingClientRect().width;
    const gap = 20;

    productGrid.scrollBy({
        left: direction * (cardWidth + gap),
        behavior: "smooth"
    });
}

if (homeProductsPrev) {
    homeProductsPrev.addEventListener("click", () => {
        scrollHomeProducts(-1);
    });
}

if (homeProductsNext) {
    homeProductsNext.addEventListener("click", () => {
        scrollHomeProducts(1);
    });
}
const searchToggleButton = document.getElementById("searchToggleButton");
const headerSearch = document.getElementById("headerSearch");
const productSearch = document.getElementById("productSearch");
const searchButton = document.getElementById("searchButton");

const cartButton = document.getElementById("cartButton");

// ==========================================
// LOAD CATEGORIES FROM SUPABASE
// ==========================================

async function loadCategories() {
    if (typeof supabaseClient === "undefined") {
        console.error("Supabase client not found.");
        return;
    }

    try {
        const { data, error } = await supabaseClient
            .from("categories")
            .select("id, name, emoji, parent_id, image_url")
            .eq("is_active", true)
            .order("id");

        if (error) throw error;

        const categoryData = data || [];

        const mainCategories = categoryData.filter(category =>
            category.parent_id === null
        );

        categories = mainCategories.map(parent => ({
            ...parent,
            subcategories: categoryData.filter(child =>
                child.parent_id !== null &&
                String(child.parent_id) === String(parent.id)
            )
        }));

        renderMenu();
        renderCollections();
        renderProducts();

    } catch (error) {
        console.error("Could not load categories:", error.message);
    }
}
// ==========================================
// LOAD PRODUCTS FROM SUPABASE
// ==========================================

async function loadProducts() {
    if (
        (!productGrid && !document.getElementById("favoritesContainer")) ||
        typeof supabaseClient === "undefined"
    ) {
        return;
    }

    if (productGrid) {
        productGrid.innerHTML = "<p>Loading products...</p>";
    }

    try {
        const { data, error } = await supabaseClient
            .from("products")
            .select("id, name, category, subcategory, description, price, mrp, is_year_end_sale, image_url, stock")
            .eq("is_active", true)
            .order("created_at", { ascending: false });

        if (error) throw error;

        products = (data || []).map(product => ({
            ...product,
            id: String(product.id),
            category: String(product.category || "").trim(),
            subcategory: String(product.subcategory || "").trim(),
            price: Number(product.price || 0),
            stock: Number(product.stock || 0)
        }));

        // Update product details in the cart without deleting
        // items that are not loaded on the current page.
        // Preserve quantities and selected colour variants.

        cart = cart.map(item => {
            const product = products.find(product =>
                String(product.id) === String(item.id)
            );

            if (!product) {
                return item;
            }

            return {
                ...item,
                ...product,
                quantity: Math.max(1, Number(item.quantity) || 1),
                selected_color: item.selected_color || null
            };
        });

        saveCart();

        renderProducts();
        renderCart();
        updateFavoritesCount();
        renderFavoritesPage();

    } catch (error) {
        console.error("Could not load products:", error.message);

        if (productGrid) {
            productGrid.innerHTML = `
                <p class="empty-products">
                    We couldn't load products right now. Please refresh the page.
                </p>
            `;
        }

        const favoritesPage = document.getElementById("favoritesContainer");

        if (favoritesPage) {
            favoritesPage.innerHTML =
                "<p>Could not load favorites. Please refresh the page.</p>";
        }
    }
}
// ==========================================
// HAMBURGER MENU
// ==========================================

if (menuButton && menuOverlay) {
    menuButton.addEventListener("click", () => {
        menuOverlay.classList.add("active");
    });
}

if (closeMenu && menuOverlay) {
    closeMenu.addEventListener("click", () => {
        menuOverlay.classList.remove("active");
    });
}

if (menuOverlay) {
    menuOverlay.addEventListener("click", event => {
        if (event.target === menuOverlay) {
            menuOverlay.classList.remove("active");
        }
    });
}

// ==========================================
// CATEGORY FILTERING
// ==========================================

function productMatchesCategory(product, categoryName) {
    const selectedName = normalizeName(categoryName);

    if (selectedName === "all") {
        return true;
    }

    const productCategory = normalizeName(product.category);
    const productSubcategory = normalizeName(product.subcategory);

    const parentCategory = categories.find(category =>
        normalizeName(category.name) === selectedName
    );

    if (parentCategory) {
        if (productCategory === selectedName) {
            return true;
        }

        const childNames = parentCategory.subcategories.map(child =>
            normalizeName(child.name)
        );

        return childNames.includes(productSubcategory) ||
            childNames.includes(productCategory);
    }

    const selectedSubcategory = categories
        .flatMap(category => category.subcategories)
        .find(subcategory =>
            normalizeName(subcategory.name) === selectedName
        );

    if (selectedSubcategory) {
        return productSubcategory === selectedName ||
            productCategory === selectedName;
    }

    return false;
}

function showCategory(categoryName) {
    if (!productGrid) return;

    selectedCategory = categoryName;
    searchQuery = "";

    if (productSearch) {
        productSearch.value = "";
    }

    hideSearchSuggestions();

    if (collectionGrid) {
        collectionGrid.hidden = true;
    }

    productGrid.hidden = false;

    renderProducts(categoryName);

    const headerHeight =
        document.querySelector(".main-header")?.offsetHeight || 0;

    const top =
        productGrid.getBoundingClientRect().top +
        window.scrollY -
        headerHeight -
        25;

    window.scrollTo({
        top: Math.max(0, top),
        behavior: "smooth"
    });
}

// ==========================================
// RENDER HAMBURGER CATEGORY MENU
// ==========================================

function renderMenu() {
    if (!categoryMenu) return;

    categoryMenu.innerHTML = "";

    categories.forEach(category => {
        const wrapper = document.createElement("div");
        wrapper.className = "category-menu-item";

        const button = document.createElement("button");
        button.className = "category-toggle";
        button.type = "button";

        button.innerHTML = `
            <span>
                ${escapeHTML(category.emoji || "✨")}
                ${escapeHTML(category.name)}
            </span>
            <span>+</span>
        `;

        const subcategoryList = document.createElement("div");
        subcategoryList.className = "subcategory-list";
        subcategoryList.hidden = true;

        button.addEventListener("click", () => {
            const isOpening = subcategoryList.hidden;

            subcategoryList.hidden = !isOpening;

            button.querySelector("span:last-child").textContent =
                isOpening ? "−" : "+";
        });

        category.subcategories.forEach(subcategory => {
            const link = document.createElement("a");

            link.href = "#shop";
            link.className = "subcategory-link";
            link.textContent = subcategory.name;

            link.addEventListener("click", event => {
                event.preventDefault();

                window.location.href =
                    `category.html?category=${encodeURIComponent(subcategory.name)}`;
            });

            subcategoryList.appendChild(link);
        });

        wrapper.appendChild(button);
        wrapper.appendChild(subcategoryList);

        categoryMenu.appendChild(wrapper);
    });
}

// ==========================================
// COLLECTION CARDS
// ==========================================

function renderCollections() {
    if (!collectionGrid) return;

    collectionGrid.innerHTML = "";

    categories.slice(0, 3).forEach(category => {
        const card = document.createElement("button");
        card.className = "collection-card";
        card.type = "button";

        const name = normalizeName(category.name);

        // Use the image uploaded from the admin dashboard first.
        let imageURL = category.image_url || "";

        // Use the existing default images only when no admin image exists.
        if (!imageURL) {
            if (name.includes("jewel")) {
                imageURL = "https://aferando.com/cdn/shop/articles/18_Best_Anti-Tarnish_Gold_Jewellery_Pieces_Under_Rs.500_fa4a7be6-0b08-4d47-96f9-34f129f9e12b_1280x.png?v=1790162274";
            } else if (name.includes("hair")) {
                imageURL = "https://i.ebayimg.com/images/g/6RAAAOSwuJJm3iGB/s-l1200.jpg";
            } else if (name.includes("henna")) {
                imageURL = "https://i.etsystatic.com/25464070/r/il/7f0abd/7775328175/il_500x500.7775328175_3qr9.jpg";
            } else if (name.includes("bouquet")) {
                imageURL = "https://flowerbouquet.pk/cdn/shop/files/371.png?v=1779452878&width=1445";
            } else if (name.includes("hamper") || name.includes("gift")) {
                imageURL = "https://www.ardkeen.com/cdn/shop/files/killea1_2048x.jpg?v=1756989455";
            }
        }

        const imageHTML = imageURL
            ? `<img
                    src="${escapeHTML(imageURL)}"
                    alt="${escapeHTML(category.name)}"
                    loading="lazy"
               >`
            : `<span>${escapeHTML(category.emoji || "✨")}</span>`;

        card.innerHTML = `
            <div class="collection-image">
                ${imageHTML}
            </div>

            <div class="collection-info">
                <h3>${escapeHTML(category.name)}</h3>
                <p>Explore our collection</p>
                <span>EXPLORE NOW</span>
            </div>
        `;

        card.addEventListener("click", () => {
            window.location.href =
                `category.html?category=${encodeURIComponent(category.name)}`;
        });

        collectionGrid.appendChild(card);
    });
}

// ==========================================
// SEARCH
// ==========================================

let searchSuggestions = null;

if (headerSearch) {
    searchSuggestions = document.createElement("div");
    searchSuggestions.id = "searchSuggestions";
    searchSuggestions.className = "search-suggestions";
    searchSuggestions.hidden = true;

    headerSearch.appendChild(searchSuggestions);
}

if (searchToggleButton && headerSearch && productSearch) {
    searchToggleButton.addEventListener("click", () => {
        const isOpen = headerSearch.classList.toggle("active");

        if (isOpen) {
            productSearch.focus();
        } else {
            hideSearchSuggestions();
        }
    });
}

function hideSearchSuggestions() {
    if (!searchSuggestions) return;

    searchSuggestions.hidden = true;
    searchSuggestions.innerHTML = "";
}

function updateSearchSuggestions() {
    if (!productSearch || !searchSuggestions) return;

    const query = normalizeName(productSearch.value);

    if (!query) {
        hideSearchSuggestions();
        return;
    }

    const matches = products.filter(product =>
        normalizeName(product.name).includes(query) ||
        normalizeName(product.category).includes(query) ||
        normalizeName(product.subcategory).includes(query) ||
        normalizeName(product.description).includes(query)
    ).slice(0, 6);

    searchSuggestions.innerHTML = "";
    searchSuggestions.hidden = false;

    if (matches.length === 0) {
        searchSuggestions.innerHTML = `
            <p class="no-search-results">
                No matching products found.
            </p>
        `;
        return;
    }

    matches.forEach(product => {
        const result = document.createElement("button");

        result.type = "button";
        result.className = "search-result";

        result.innerHTML = `
            <img
                src="${escapeHTML(product.image_url || "")}"
                alt="${escapeHTML(product.name)}"
            >

            <span>
                <strong>${escapeHTML(product.name)}</strong>
                <small>${escapeHTML(product.subcategory || product.category)}</small>
            </span>

            <strong>${formatPrice(product.price)}</strong>
        `;

        result.addEventListener("click", () => {
            window.location.href =
                `product.html?id=${encodeURIComponent(product.id)}`;
        });

        searchSuggestions.appendChild(result);
    });
}

function performSearch() {
    if (!productSearch) return;

    searchQuery = productSearch.value.trim();
    selectedCategory = "All";

    renderProducts("All");
    hideSearchSuggestions();
}

if (productSearch) {
    productSearch.addEventListener("input", updateSearchSuggestions);

    productSearch.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            performSearch();
        }

        if (event.key === "Escape") {
            hideSearchSuggestions();
        }
    });
}

if (searchButton) {
    searchButton.addEventListener("click", performSearch);
}

// ==========================================
// DISPLAY PRODUCTS
// ==========================================

function renderProducts(category = selectedCategory) {
    if (!productGrid) return;

    selectedCategory = category;
    productGrid.hidden = false;

    const query = normalizeName(searchQuery);

    const filteredProducts = products.filter(product => {
        const matchesCategory = productMatchesCategory(product, category);

        const matchesSearch =
            normalizeName(product.name).includes(query) ||
            normalizeName(product.category).includes(query) ||
            normalizeName(product.subcategory).includes(query) ||
            normalizeName(product.description).includes(query);

        return matchesCategory && matchesSearch;
    });

    productGrid.innerHTML = "";

    if (filteredProducts.length === 0) {
        productGrid.innerHTML = `
            <p class="empty-products">
                No products found in this category.
            </p>
        `;
        return;
    }

    filteredProducts.forEach(product => {
        const card = document.createElement("div");
        card.className = "product-card";
        card.dataset.productId = product.id;

        // Find the cart line for this product that has no colour variant.
        const cartIndex = cart.findIndex(item =>
            String(item.id) === String(product.id) &&
            !item.selected_color
        );

        const cartItem = cartIndex >= 0 ? cart[cartIndex] : null;

        const saved = isFavorite(product.id);

        const price = Number(product.price || 0);
        const mrp = Number(product.mrp ?? product.price ?? 0);

        const actualDiscount = mrp > price && mrp > 0
            ? ((mrp - price) / mrp) * 100
            : 0;
        const discountLabel = product.is_year_end_sale === true &&
            Number(product.sale_discount_percent) > 0
                ? String(Number(product.sale_discount_percent))
                : (actualDiscount > 0 ? String(Math.round(actualDiscount)) : "0");

        let priceHTML = `
            <span class="product-price">
                ${formatPrice(price)}
            </span>
        `;

        if (mrp > price) {
            priceHTML = `
                <div class="product-pricing">
                    <span class="product-price">
                        ${formatPrice(price)}
                    </span>

                    <del class="product-mrp">
                        ${formatPrice(mrp)}
                    </del>

                    <span class="product-discount">
                        ${discountLabel}% OFF
                    </span>
                </div>
            `;
        }

        let stockMessage = "";

        if (product.stock === 0) {
            stockMessage = "Out of Stock";
        } else if (product.stock <= 3) {
            stockMessage = `Only ${product.stock} left`;
        } else {
            stockMessage = "In Stock";
        }

        const imageHTML = product.image_url
            ? `<img
                src="${escapeHTML(product.image_url)}"
                alt="${escapeHTML(product.name)}"
                loading="lazy"
                style="width:100%;height:100%;object-fit:cover;"
            >`
            : "Image coming soon";

        let buttonHTML = "";

        if (product.stock <= 0) {
            buttonHTML = `
                <button type="button" class="add-to-cart" disabled>
                    Out of Stock
                </button>
            `;
        } else if (cartItem) {
            buttonHTML = `
                <div class="product-quantity">
                    <button
                        type="button"
                        data-action="decrease"
                        data-index="${cartIndex}">−</button>

                    <span>${cartItem.quantity}</span>

                    <button
                        type="button"
                        data-action="increase"
                        data-index="${cartIndex}"
                        ${cartItem.quantity >= product.stock ? "disabled" : ""}>+</button>
                </div>
            `;
        } else {
            buttonHTML = `
                <button
                    type="button"
                    class="add-to-cart"
                    data-product-id="${escapeHTML(product.id)}">
                    Add to Bag
                </button>
            `;
        }

        card.innerHTML = `
            <div class="product-image-placeholder">
                ${imageHTML}
                ${product.is_year_end_sale === true ? '<span class="sale-product-badge">SALE</span>' : ""}

                <button
                    type="button"
                    class="favorite-toggle ${saved ? "is-favorite" : ""}"
                    data-product-id="${escapeHTML(product.id)}"
                    aria-label="${saved ? "Remove from" : "Add to"} favorites"
                    aria-pressed="${saved}">
                    ${saved ? "♥" : "♡"}
                </button>
            </div>

            <div class="product-details">
                <span class="product-category">
                    ${escapeHTML(product.subcategory || product.category)}
                </span>

                <h3>${escapeHTML(product.name)}</h3>

                ${priceHTML}

                <p class="stock-message ${product.stock === 0 ? "out-of-stock" : ""}">
                    ${stockMessage}
                </p>

                ${buttonHTML}
            </div>
        `;

        productGrid.appendChild(card);
    });
}

// ==========================================
// CART POPUP
// ==========================================

if (cartButton && !document.getElementById("cartOverlay")) {
    document.body.insertAdjacentHTML("beforeend", `
        <div class="cart-overlay" id="cartOverlay">
            <div class="cart-popup" role="dialog"
                 aria-modal="true"
                 aria-labelledby="cartTitle">

                <div class="cart-popup-header">
                    <h2 id="cartTitle">Your Shopping Bag</h2>

                    <button
                        id="closeCart"
                        class="close-cart"
                        aria-label="Close shopping bag">×</button>
                </div>

                <div id="cartItems"></div>

                <div class="cart-popup-footer">
                    <div class="cart-total">
                        <strong>Subtotal</strong>
                        <strong id="cartSubtotal">₹0</strong>
                    </div>

                    <button class="cart-continue" id="continueShopping">
                        CONTINUE SHOPPING
                    </button>

                    <button class="proceed-checkout" id="proceedCheckout">
                        PROCEED TO CHECKOUT →
                    </button>
                </div>
            </div>
        </div>
    `);
}

const cartOverlay = document.getElementById("cartOverlay");
const closeCart = document.getElementById("closeCart");
const continueShopping = document.getElementById("continueShopping");

function openCart() {
    cartOverlay?.classList.add("active");
}

function closeCartPopup() {
    cartOverlay?.classList.remove("active");
}

if (cartButton) {
    cartButton.addEventListener("click", openCart);
}

if (closeCart) {
    closeCart.addEventListener("click", closeCartPopup);
}

if (continueShopping) {
    continueShopping.addEventListener("click", closeCartPopup);
}

if (cartOverlay) {
    cartOverlay.addEventListener("click", event => {
        if (event.target === cartOverlay) {
            closeCartPopup();
        }
    });
}

// ==========================================
// ADD TO CART, FAVORITES AND PRODUCT QUANTITY
// ==========================================

if (productGrid) {
    productGrid.addEventListener("click", event => {
        const button = event.target.closest("button");

        if (button && !button.disabled) {

            // FAVORITES BUTTON
            if (button.classList.contains("favorite-toggle")) {
                toggleFavorite(button.dataset.productId);
                return;
            }

            // ADD TO CART BUTTON
            if (button.classList.contains("add-to-cart")) {
                const id = String(button.dataset.productId);

                const product = products.find(item =>
                    String(item.id) === id
                );

                if (!product || product.stock <= 0) return;

                const existingIndex = cart.findIndex(item =>
                    String(item.id) === id && !item.selected_color
                );

                if (existingIndex >= 0) {
                    const existingItem = cart[existingIndex];

                    if (existingItem.quantity >= product.stock) return;

                    existingItem.quantity++;
                } else {
                    cart.push({
                        ...product,
                        quantity: 1
                    });
                }

                saveCart();
                renderProducts();
                renderCart();
                openCart();
                return;
            }

            // PRODUCT GRID QUANTITY BUTTONS
            const action = button.dataset.action;
            const index = Number(button.dataset.index);

            if (
                (action === "increase" || action === "decrease") &&
                Number.isInteger(index) &&
                cart[index]
            ) {
                const item = cart[index];

                const product = products.find(product =>
                    String(product.id) === String(item.id)
                );

                const stock = product
                    ? Number(product.stock)
                    : Number(item.stock);

                if (action === "increase") {
                    if (Number(item.quantity) < stock) {
                        item.quantity++;
                    } else {
                        return;
                    }
                }

                if (action === "decrease") {
                    item.quantity--;

                    if (item.quantity <= 0) {
                        cart.splice(index, 1);
                    }
                }

                saveCart();
                renderProducts();
                renderCart();
                return;
            }
        }

        // OPEN PRODUCT DETAIL PAGE WHEN THE CARD IS CLICKED
        const card = event.target.closest(".product-card");

        if (card) {
            window.location.href =
                `product.html?id=${encodeURIComponent(card.dataset.productId)}`;
        }
    });
}

// ==========================================
// DISPLAY CART
// ==========================================

function renderCart() {
    const cartItems = document.getElementById("cartItems");
    const cartSubtotal = document.getElementById("cartSubtotal");
    const cartCount = document.getElementById("cartCount");

    const totalQuantity = cart.reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
    );

    if (cartCount) {
        cartCount.textContent = totalQuantity;
    }

    if (!cartItems || !cartSubtotal) return;

    cartItems.innerHTML = "";

    if (cart.length === 0) {
        cartItems.innerHTML =
            "<p>Your shopping bag is currently empty.</p>";
    }

    cart.forEach((item, index) => {
        const row = document.createElement("div");
        row.className = "cart-item";

        const product = products.find(product =>
            String(product.id) === String(item.id)
        );

        const rawStock = product
            ? product.stock
            : item.stock;

        const hasStockLimit =
            rawStock !== undefined &&
            rawStock !== null &&
            rawStock !== "";

        const stock = hasStockLimit
            ? Math.max(0, Number(rawStock) || 0)
            : Infinity;

        const exceedsStock =
            hasStockLimit && Number(item.quantity) > stock;

        row.innerHTML = `
            <div>
                <strong>${escapeHTML(item.name)}</strong>

                ${
                    item.selected_color?.name
                        ? `<p>Color: ${escapeHTML(item.selected_color.name)}</p>`
                        : ""
                }

                <p>${formatPrice(item.price)} × ${item.quantity}</p>

                ${
                    exceedsStock
                        ? `<p class="out-of-stock">
                            Only ${stock} available in stock.
                            Please reduce your quantity.
                        </p>`
                        : ""
                }
            </div>

            <div class="cart-actions">
                <button
                    type="button"
                    data-action="decrease"
                    data-index="${index}">−</button>

                <span>${item.quantity}</span>

                <button
                    type="button"
                    data-action="increase"
                    data-index="${index}"
                    ${Number(item.quantity) >= stock ? "disabled" : ""}>+</button>

                <button
                    type="button"
                    data-action="remove"
                    data-index="${index}">Remove</button>
            </div>
        `;

        cartItems.appendChild(row);
    });

    cartSubtotal.textContent = formatPrice(getSubtotal());
}

// ==========================================
// CART ITEM BUTTONS
// ==========================================

const cartItemsContainer = document.getElementById("cartItems");

if (cartItemsContainer) {
    cartItemsContainer.addEventListener("click", event => {
        const button = event.target.closest("button");
        if (!button) return;

        const index = Number(button.dataset.index);
        const action = button.dataset.action;

        if (!Number.isInteger(index) || !cart[index]) return;

        const item = cart[index];

        const product = products.find(product =>
            String(product.id) === String(item.id)
        );

        const rawStock = product
            ? product.stock
            : item.stock;

        const hasStockLimit =
            rawStock !== undefined &&
            rawStock !== null &&
            rawStock !== "";

        const stock = hasStockLimit
            ? Math.max(0, Number(rawStock) || 0)
            : Infinity;

        if (action === "increase") {
            if (Number(item.quantity) < stock) {
                item.quantity = Number(item.quantity) + 1;
            } else {
                alert("You've reached the available stock limit.");
                return;
            }
        }

        if (action === "decrease") {
            item.quantity = Number(item.quantity) - 1;

            if (item.quantity <= 0) {
                cart.splice(index, 1);
            }
        }

        if (action === "remove") {
            cart.splice(index, 1);
        }

        saveCart();
        renderProducts();
        renderCart();
        renderCheckout();
    });
}

// ==========================================
// PROCEED TO CHECKOUT
// ==========================================

const proceedCheckout = document.getElementById("proceedCheckout");

if (proceedCheckout) {
    proceedCheckout.addEventListener("click", () => {
        if (cart.length === 0) {
            alert("Your shopping bag is empty!");
            return;
        }

        saveCart();
        window.location.href = "checkout.html";
    });
}

// ==========================================
// CHECKOUT PAGE
// ==========================================

const checkoutItems = document.getElementById("checkoutItems");
const checkoutSubtotal = document.getElementById("checkoutSubtotal");
const checkoutTotal = document.getElementById("checkoutTotal");
const checkoutForm = document.getElementById("checkoutForm");

// COUPON VARIABLES

let appliedCoupon = null;

const couponCodeInput = document.getElementById("couponCodeInput");
const applyCouponButton = document.getElementById("applyCouponButton");
const couponMessage = document.getElementById("couponMessage");
const couponDiscountDisplay = document.getElementById("couponDiscount");

async function renderCheckout() {
    if (!checkoutItems) return;

    checkoutItems.innerHTML = "";

    if (cart.length === 0) {
        checkoutItems.innerHTML = `
            <div class="checkout-empty">
                Your shopping bag is empty.
                <p><a href="index.html#shop">Return to shopping</a></p>
            </div>
        `;

        if (checkoutSubtotal) checkoutSubtotal.textContent = "₹0";
        if (checkoutTotal) checkoutTotal.textContent = "₹0";

        if (checkoutForm) {
            checkoutForm.querySelectorAll("input, textarea, button")
                .forEach(element => {
                    element.disabled = true;
                });
        }

        return;
    }

    const { data, error } = await supabaseClient
        .from("products")
        .select("id, stock, is_active")
        .in("id", cart.map(item => item.id));

    if (error || !data) {
        checkoutItems.innerHTML =
            "<p>Unable to verify product availability. Please refresh.</p>";
        return;
    }

    const unavailable = [];

    cart.forEach(item => {
        const latestProduct = data.find(product =>
            String(product.id) === String(item.id)
        );

        const availableStock = latestProduct && latestProduct.is_active
            ? Number(latestProduct.stock || 0)
            : 0;

        if (Number(item.quantity) > availableStock) {
            unavailable.push(item.name);
        }
    });

    if (unavailable.length > 0) {
        checkoutItems.innerHTML = `
            <p class="out-of-stock">
                Some products are no longer available in the requested
                quantities. Please return to your shopping bag and update it.
            </p>
        `;

        const submitButton = checkoutForm?.querySelector(
            'button[type="submit"]'
        );

        if (submitButton) {
            submitButton.disabled = true;
        }

        return;
    }

    cart.forEach(item => {
        const row = document.createElement("div");
        row.className = "checkout-item";

        row.innerHTML = `
            <span>
                ${escapeHTML(item.name)}
                ${
                    item.selected_color?.name
                        ? ` - ${escapeHTML(item.selected_color.name)}`
                        : ""
                }
                × ${item.quantity}
            </span>

            <strong>${formatPrice(item.price * item.quantity)}</strong>
        `;

        checkoutItems.appendChild(row);
    });

    const subtotal = getSubtotal();
    const discount = appliedCoupon ? appliedCoupon.discount : 0;

    if (checkoutSubtotal) {
        checkoutSubtotal.textContent = formatPrice(subtotal);
    }

    if (checkoutTotal) {
        checkoutTotal.textContent = formatPrice(subtotal - discount);
    }

    if (couponDiscountDisplay) {
        couponDiscountDisplay.textContent = formatPrice(discount);
    }

    const submitButton = checkoutForm?.querySelector(
        'button[type="submit"]'
    );

    if (submitButton) {
        submitButton.disabled = false;
    }
}

// ==========================================
// COUPON APPLICATION
// ==========================================

if (applyCouponButton) {
    applyCouponButton.addEventListener("click", async () => {
        const code = couponCodeInput?.value.trim().toUpperCase();

        if (!code) {
            if (couponMessage) {
                couponMessage.textContent = "Please enter a coupon code.";
            }

            appliedCoupon = null;

            if (couponDiscountDisplay) {
                couponDiscountDisplay.textContent = "₹0";
            }

            if (checkoutTotal) {
                checkoutTotal.textContent = formatPrice(getSubtotal());
            }

            return;
        }

        applyCouponButton.disabled = true;
        applyCouponButton.textContent = "CHECKING...";

        try {
            const subtotal = getSubtotal();

            const { data, error } = await supabaseClient.functions.invoke(
                "swift-api",
                {
                    body: {
                        action: "validate_coupon",
                        coupon_code: code,
                        subtotal: subtotal
                    }
                }
            );

            if (error) throw error;

            if (!data || !data.success) {
                throw new Error(
                    data?.error || "Unable to verify coupon."
                );
            }

            appliedCoupon = {
                code: data.couponCode,
                discount: Number(data.discountAmount)
            };

            if (couponDiscountDisplay) {
                couponDiscountDisplay.textContent =
                    formatPrice(appliedCoupon.discount);
            }

            if (checkoutTotal) {
                checkoutTotal.textContent = formatPrice(data.total);
            }

            if (couponMessage) {
                couponMessage.textContent =
                    "Coupon applied successfully!";
            }

        } catch (error) {
            console.error("Coupon validation error:", error);

            appliedCoupon = null;

            if (couponDiscountDisplay) {
                couponDiscountDisplay.textContent = "₹0";
            }

            if (checkoutTotal) {
                checkoutTotal.textContent = formatPrice(getSubtotal());
            }

            let errorMessage =
                error.message || "Unable to apply coupon.";

            if (error.context) {
                try {
                    const responseData = await error.context.json();

                    errorMessage =
                        responseData.error || errorMessage;

                    console.error("Server response:", responseData);

                } catch (parseError) {
                    console.error(
                        "Could not read server response:",
                        parseError
                    );
                }
            }

            if (couponMessage) {
                couponMessage.textContent = errorMessage;
            }

        } finally {
            applyCouponButton.disabled = false;
            applyCouponButton.textContent = "APPLY";
        }
    });
}

// ==========================================
// CHECKOUT FORM
// ==========================================

if (checkoutForm) {
    checkoutForm.addEventListener("submit", async event => {
        event.preventDefault();

        const status = document.getElementById("checkoutStatus");

        if (cart.length === 0) {
            alert("Your shopping bag is empty.");
            return;
        }

        const name =
            document.getElementById("customerName").value.trim();

        const phone =
            document.getElementById("customerPhone").value.trim();

        const address =
            document.getElementById("customerAddress").value.trim();

        const city =
            document.getElementById("customerCity").value.trim();

        const pincode =
            document.getElementById("customerPincode").value.trim();

        if (!/^[6-9]\d{9}$/.test(phone)) {
            alert("Please enter a valid 10-digit Indian mobile number.");
            return;
        }

        if (!/^\d{6}$/.test(pincode)) {
            alert("Please enter a valid 6-digit PIN code.");
            return;
        }

        if (
            typeof supabaseClient === "undefined" ||
            !supabaseClient
        ) {
            alert("Database connection is unavailable.");
            return;
        }

        const subtotal = getSubtotal();

        const discountAmount = appliedCoupon
            ? appliedCoupon.discount
            : 0;

        const orderData = {
            name: name,
            phone: phone,
            address: address,
            customer_city: city,
            customer_pin_code: pincode,
            items: cart,
            subtotal: subtotal,
            coupon_code: appliedCoupon ? appliedCoupon.code : null,
            discount_amount: discountAmount,
            delivery_fee: 0,
            total: subtotal - discountAmount,
            status: "Pending"
        };

        const submitButton = checkoutForm.querySelector(
            'button[type="submit"]'
        );

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "SUBMITTING ORDER...";
        }

        if (status) {
            status.textContent = "Submitting your order...";
        }

        try {
            const { data, error } = await supabaseClient.functions.invoke(
                "swift-api",
                {
                    body: orderData
                }
            );

            if (error) {
                let message =
                    error.message ||
                    "Order submission failed. Please try again.";

                try {
                    const responseBody = await error.context.json();

                    if (responseBody?.error) {
                        message = responseBody.error;
                    }
                } catch {
                    // Keep the original error message.
                }

                throw new Error(message);
            }

            localStorage.removeItem("adoraPendingOrder");

            if (status) {
                status.textContent =
                    `Order #${data.orderId} submitted successfully!`;
            }

            alert(
                `Your order has been submitted successfully! Order ID: ${data.orderId}`
            );

        } catch (error) {
            console.error("Order submission error:", error);

            if (status) {
                status.textContent =
                    "Unable to submit your order: " + error.message;
            }

            alert(
                error.message ||
                "Order submission failed. Please try again."
            );

        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "PREPARE MY ORDER";
            }
        }
    });
}

async function loadCustomerReviews() {
    const container = document.getElementById("reviewsContainer");

    if (!container) return;

    container.innerHTML = "<p>Loading customer reviews...</p>";

    try {
        const { data, error } = await supabaseClient
            .from("customer_reviews")
            .select("customer_name, review_text, rating, created_at")
            .eq("is_published", true)
            .order("created_at", { ascending: false });

        if (error) throw error;

        if (!data || data.length === 0) {
            container.innerHTML =
                "<p>Be the first to share your experience with Adora Jewels.</p>";
            return;
        }

        container.innerHTML = data.map(review => {
            const rating = Math.min(
                5,
                Math.max(0, Number(review.rating) || 0)
            );

            return `
                <article class="review-card">
                    <div class="review-stars"
                         aria-label="${rating} out of 5 stars">
                        ${"★".repeat(rating)}${"☆".repeat(5 - rating)}
                    </div>

                    <p>${escapeHTML(review.review_text)}</p>

                    <span class="review-author">
                        ${escapeHTML(review.customer_name)}
                    </span>
                </article>
            `;
        }).join("");

    } catch (error) {
        console.error("Could not load customer reviews:", error);
        container.innerHTML =
            "<p>Customer reviews are temporarily unavailable.</p>";
    }
}


// ==========================================
// PUBLIC REVIEW SUBMISSION
// ==========================================

const writeReviewButton = document.getElementById("writeReviewButton");
const publicReviewForm = document.getElementById("publicReviewForm");

writeReviewButton?.addEventListener("click", () => {
    publicReviewForm.hidden = !publicReviewForm.hidden;

    writeReviewButton.textContent = publicReviewForm.hidden
        ? "WRITE A REVIEW"
        : "CLOSE REVIEW FORM";
});

publicReviewForm?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = document.getElementById("publicReviewName").value.trim();
    const rating = Number(
        document.getElementById("publicReviewRating").value
    );
    const reviewText = document.getElementById("publicReviewText").value.trim();

    const message = document.getElementById("publicReviewMessage");
    const button = document.getElementById("submitPublicReview");

    if (!name || !reviewText || !Number.isInteger(rating) ||
        rating < 1 || rating > 5) {
        message.textContent = "Please complete all fields correctly.";
        return;
    }

    button.disabled = true;
    button.textContent = "SUBMITTING...";

    message.textContent = "";

    try {
        const { error } = await supabaseClient
            .from("customer_reviews")
            .insert({
                customer_name: name,
                rating: rating,
                review_text: reviewText,
                is_published: false
            });

        if (error) throw error;

        publicReviewForm.reset();

        message.textContent =
            "Thank you! Your review has been submitted for approval.";

    } catch (error) {
        console.error("Review submission error:", error);

        message.textContent =
            "Could not submit your review. Please try again.";
    } finally {
        button.disabled = false;
        button.textContent = "SUBMIT REVIEW";
    }
});


// ==========================================
// INITIALISE WEBSITE
// ==========================================

renderCart();
renderCheckout();
updateFavoritesCount();

document.addEventListener("DOMContentLoaded", () => {
    loadCategories();
    loadProducts();
    loadCustomerReviews();
    loadStoreContactNumber();
    initHeroCarousel();
});

// ==========================================
// HERO BANNER CAROUSEL
// ==========================================

function initHeroCarousel() {
    const carousel = document.querySelector(".hero-carousel");
    if (!carousel) return;

    const slides = Array.from(carousel.querySelectorAll(".hero-slide"));
    const dots = Array.from(carousel.querySelectorAll(".hero-carousel-dot"));
    const previousButton = carousel.querySelector(".hero-carousel-prev");
    const nextButton = carousel.querySelector(".hero-carousel-next");

    if (slides.length < 2) return;

    let activeIndex = 0;
    let autoplayId = null;
    let pointerStartX = null;

    const showSlide = (index) => {
        activeIndex = (index + slides.length) % slides.length;

        slides.forEach((slide, slideIndex) => {
            const isActive = slideIndex === activeIndex;
            slide.classList.toggle("is-active", isActive);
            slide.setAttribute("aria-hidden", String(!isActive));

            if (slide.matches("a")) {
                slide.tabIndex = isActive ? 0 : -1;
            }
        });

        dots.forEach((dot, dotIndex) => {
            const isActive = dotIndex === activeIndex;
            dot.classList.toggle("is-active", isActive);
            dot.setAttribute("aria-pressed", String(isActive));
        });
    };

    const stopAutoplay = () => {
        if (autoplayId) {
            window.clearInterval(autoplayId);
            autoplayId = null;
        }
    };

    const startAutoplay = () => {
        stopAutoplay();

        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        autoplayId = window.setInterval(() => {
            showSlide(activeIndex + 1);
        }, 5000);
    };

    const goTo = (index) => {
        showSlide(index);
        startAutoplay();
    };

    previousButton?.addEventListener("click", () => goTo(activeIndex - 1));
    nextButton?.addEventListener("click", () => goTo(activeIndex + 1));

    dots.forEach(dot => {
        dot.addEventListener("click", () => {
            goTo(Number(dot.dataset.goTo));
        });
    });

    carousel.addEventListener("mouseenter", stopAutoplay);
    carousel.addEventListener("mouseleave", startAutoplay);
    carousel.addEventListener("focusin", stopAutoplay);
    carousel.addEventListener("focusout", event => {
        if (!carousel.contains(event.relatedTarget)) startAutoplay();
    });

    carousel.addEventListener("pointerdown", event => {
        if (event.pointerType === "mouse") return;
        pointerStartX = event.clientX;
    });

    carousel.addEventListener("pointerup", event => {
        if (pointerStartX === null) return;

        const distance = event.clientX - pointerStartX;
        pointerStartX = null;

        if (Math.abs(distance) < 45) return;
        goTo(activeIndex + (distance < 0 ? 1 : -1));
    });

    carousel.addEventListener("pointercancel", () => {
        pointerStartX = null;
    });

    showSlide(1);
    startAutoplay();
}
