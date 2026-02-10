// Estado de la aplicación
let products = [];
let cart = [];
let sales = [];
let currentFilter = 'todos';
let isAdminLoggedIn = false;

// NUEVO: Control de paneles abiertos
let openPanels = [];

// NUEVO: Estado de descuentos
let discountConfig = {
    active: false,
    event: '',
    emoji: '🎉',
    percentage: 10,
    startDate: '',
    endDate: ''
};

// Variables del temporizador del carrito
let cartTimer = null;
let cartTimerEndTime = null;
const CART_TIMEOUT_MINUTES = 10; // 10 minutos

// Credenciales de administrador
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'toscana2026';

// Número de WhatsApp
const WHATSAPP_NUMBER = '5493777751002';

// Cargar datos al iniciar
document.addEventListener('DOMContentLoaded', () => {
    // Control de la intro animada
    handleIntroAnimation();
    
    typeWriterEffect();
    checkAdminSession();
    loadProducts();
    loadCart();
    loadSales();
    loadDiscountConfig(); // NUEVO: Cargar configuración de descuentos
    renderProducts();
    updateCartUI();
    
    // Restaurar el temporizador si hay uno activo
    restoreCartTimer();
    
    // ⚠️ PROTECCIÓN: Validar elementos del DOM antes de agregar listeners
    const productImage = document.getElementById('product-image');
    const productForm = document.getElementById('product-form');
    const productPrice = document.getElementById('product-price');
    const salePrice = document.getElementById('sale-price');
    const saleDate = document.getElementById('sale-date');
    const discountStartDate = document.getElementById('discount-start-date');
    
    if (productImage) {
        productImage.addEventListener('change', handleImagePreview);
    }
    if (productForm) {
        productForm.addEventListener('submit', handleProductSubmit);
    }
    if (productPrice) {
        productPrice.addEventListener('input', formatPriceInput);
    }
    if (salePrice) {
        salePrice.addEventListener('input', formatPriceInput);
    }
    
    // Establecer fecha actual por defecto
    const today = new Date().toISOString().split('T')[0];
    if (saleDate) {
        saleDate.value = today;
    }
    
    // NUEVO: Establecer fecha de inicio por defecto para descuentos
    if (discountStartDate) {
        discountStartDate.value = today;
    }
    
    // NUEVO: Actualizar vista previa de descuento al cargar
    updateDiscountPreview();
    
    // NUEVO: Listener para cerrar paneles con ESC
    document.addEventListener('keydown', handleEscapeKey);
    
    // NUEVO: Verificar validez de promociones cada minuto
    setInterval(checkPromotionValidity, 60000);
    checkPromotionValidity(); // Verificar inmediatamente al cargar
    
    // NUEVO: Listener para botón atrás del navegador
    window.addEventListener('popstate', handleBackNavigation);
    
    // NUEVO: Configurar eventos de clic fuera de los paneles
    setupPanelClickOutside();
});

// ========== CONTROL DE INTRO ANIMADA ==========
function handleIntroAnimation() {
    const introScreen = document.getElementById('intro-screen');
    
    // Verificar si es la primera vez que se carga la página en esta sesión
    const hasSeenIntro = sessionStorage.getItem('hasSeenIntro');
    
    if (hasSeenIntro) {
        // Si ya vio la intro, ocultarla inmediatamente
        introScreen.classList.add('hidden');
    } else {
        // Mostrar la intro y marcarla como vista
        sessionStorage.setItem('hasSeenIntro', 'true');
        
        // Ocultar la intro después de 4 segundos (duración de la animación)
        setTimeout(() => {
            introScreen.classList.add('hidden');
        }, 4000);
    }
}

// ========== ANIMACIÓN DE SLOGAN ==========
function typeWriterEffect() {
    const sloganElement = document.getElementById('slogan');
    const text = 'CADA JOYA ES UN PEDACITO DE NUESTRO SUEÑO';
    let i = 0;
    
    function typeWriter() {
        if (i < text.length) {
            sloganElement.textContent += text.charAt(i);
            i++;
            setTimeout(typeWriter, 50);
        }
    }
    
    typeWriter();
}

// ========== SONIDO AL AGREGAR AL CARRITO ==========
function playCartSound() {
    const audio = document.getElementById('cart-sound');
    if (audio) {
        audio.currentTime = 0;
        audio.play().catch(e => console.log('No se pudo reproducir el sonido:', e));
    }
}

// ========== SONIDO PARA AVISOS/ALERTAS ==========
function playAlertSound() {
    const audio = document.getElementById('alert-sound');
    if (audio) {
        audio.currentTime = 0;
        audio.play().catch(e => console.log('No se pudo reproducir el sonido de aviso:', e));
    }
}

// Función personalizada de alert con sonido
function alertWithSound(message) {
    playAlertSound();
    // Pequeño delay para que el sonido comience antes de que el alert bloquee
    setTimeout(() => {
        alert(message);
    }, 100);
}

// ========== FORMATEO DE PRECIO EN INPUT ==========
function formatPriceInput(e) {
    let input = e.target;
    let value = input.value;
    let numbers = value.replace(/[^\d]/g, '');
    
    if (numbers === '') {
        input.value = '';
        return;
    }
    
    let numericValue = parseInt(numbers) / 100;
    let formatted = numericValue.toLocaleString('es-AR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
    
    input.value = '$' + formatted;
    input.setSelectionRange(input.value.length, input.value.length);
}

// ========== FUNCIÓN PARA CAPITALIZAR NOMBRES ==========
function capitalizeWords(str) {
    return str
        .toLowerCase()
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

// ========== AUTENTICACIÓN ==========
function checkAdminSession() {
    const adminSession = localStorage.getItem('adminSession');
    if (adminSession === 'true') {
        isAdminLoggedIn = true;
        updateAdminUI();
    }
}

function showLoginForm() {
    const loginModal = document.getElementById('login-modal');
    const loginForm = document.getElementById('login-form');
    loginModal.style.display = 'flex';
    loginForm.style.display = 'block';
    document.getElementById('login-error').textContent = '';
    pushPanelState('login-modal');
}

function hideLoginForm() {
    const loginModal = document.getElementById('login-modal');
    const loginForm = document.getElementById('login-form');
    loginModal.style.display = 'none';
    loginForm.style.display = 'none';
    document.getElementById('admin-username').value = '';
    document.getElementById('admin-password').value = '';
    document.getElementById('login-error').textContent = '';
    syncHistoryOnManualClose('login-modal');
}

function handleLogin(event) {
    event.preventDefault();
    
    const username = document.getElementById('admin-username').value;
    const password = document.getElementById('admin-password').value;
    const errorDiv = document.getElementById('login-error');
    
    if (username === ADMIN_USER && password === ADMIN_PASS) {
        isAdminLoggedIn = true;
        localStorage.setItem('adminSession', 'true');
        hideLoginForm();
        updateAdminUI();
        renderProducts();
        renderAdminProducts(); // NUEVO: Renderizar lista de productos en admin
        alertWithSound('✅ ¡Bienvenido Administrador!');
    } else {
        errorDiv.textContent = '❌ Usuario o contraseña incorrectos';
        document.getElementById('admin-password').value = '';
    }
}

function logout() {
    if (confirm('¿Cerrar sesión de administrador?')) {
        isAdminLoggedIn = false;
        localStorage.removeItem('adminSession');
        updateAdminUI();
        renderProducts();
        alertWithSound('👋 Sesión cerrada');
    }
}

function updateAdminUI() {
    const btnLogin = document.getElementById('btn-login');
    const btnAddProduct = document.getElementById('btn-add-product');
    const btnSales = document.getElementById('btn-sales');
    const btnReceipt = document.getElementById('btn-receipt');
    const btnLogout = document.getElementById('btn-logout');
    const cartIcon = document.querySelector('.cart-icon');
    
    if (isAdminLoggedIn) {
        btnLogin.style.display = 'none';
        btnAddProduct.style.display = 'block';
        btnSales.style.display = 'block';
        btnReceipt.style.display = 'block';
        btnLogout.style.display = 'block';
        
        // Ocultar completamente el carrito en modo administrador
        cartIcon.style.display = 'none';
    } else {
        btnLogin.style.display = 'block';
        btnAddProduct.style.display = 'none';
        btnSales.style.display = 'none';
        btnReceipt.style.display = 'none';
        btnLogout.style.display = 'none';
        
        // Mostrar el carrito en modo usuario
        cartIcon.style.display = 'flex';
        
        // 🔧 CORRECCIÓN: Forzar reflow del navegador para recalcular el layout
        // Esto evita que el carrito se desalinee al cambiar de display: none a flex
        void cartIcon.offsetHeight;
        
        // Asegurar que mantenga las propiedades de alineación
        cartIcon.style.alignItems = 'center';
        cartIcon.style.justifyContent = 'center';
    }
}

// ========== NUEVO: GESTIÓN DE PESTAÑAS ==========
function switchTab(tabName) {
    // Ocultar todos los contenidos de pestañas
    const tabContents = document.querySelectorAll('.tab-content');
    tabContents.forEach(content => content.classList.remove('active'));
    
    // Quitar clase active de todos los botones
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach(btn => btn.classList.remove('active'));
    
    // Mostrar el contenido seleccionado
    const selectedTab = document.getElementById(`tab-${tabName}`);
    if (selectedTab) {
        selectedTab.classList.add('active');
    }
    
    // Activar el botón correspondiente
    event.target.classList.add('active');
    
    // Si cambiamos a la pestaña de descuentos, renderizar productos
    if (tabName === 'discounts') {
        renderAdminProducts();
        updatePromotionStatus();
    }
}

// ========== NUEVO: PANEL ADMIN CON PESTAÑAS ==========
function toggleAdminPanel() {
    const panel = document.getElementById('admin-panel');
    if (!panel) return;
    
    const panelFloating = panel.closest('.admin-panel-floating');
    if (!panelFloating) return;
    
    const isHidden = panel.classList.contains('hidden');
    
    if (!isHidden) {
        // Si se está cerrando el panel, resetear el formulario
        const productForm = document.getElementById('product-form');
        const imagePreview = document.getElementById('image-preview');
        const tabProductsH3 = document.querySelector('#tab-products h3');
        const productImage = document.getElementById('product-image');
        
        if (productForm) productForm.reset();
        if (imagePreview) imagePreview.innerHTML = '';
        if (productForm) delete productForm.dataset.editingId;
        if (tabProductsH3) tabProductsH3.textContent = 'Nuevo Producto';
        if (productImage) productImage.setAttribute('required', 'required');
        
        panel.classList.add('hidden');
        panelFloating.classList.remove('active');
        syncHistoryOnManualClose('admin-panel');
    } else {
        // Al abrir, cargar la pestaña de productos por defecto
        switchTab('products');
        renderAdminProducts();
        
        panel.classList.remove('hidden');
        panelFloating.classList.add('active');
        pushPanelState('admin-panel');
    }
}

// Mantener compatibilidad con función antigua
function toggleAdminForm() {
    toggleAdminPanel();
}

// ========== UTILIDADES ==========
function capitalizeText(text) {
    if (!text) return '';
    return text.toLowerCase().replace(/(^\w|\.\s+\w)/g, letter => letter.toUpperCase());
}

function formatPrice(price) {
    return price.toLocaleString('es-AR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

// ========== NUEVO: FUNCIONES DE DESCUENTO ==========

// Calcular precio con descuento
function calculateDiscountedPrice(originalPrice) {
    if (!discountConfig.active) return originalPrice;
    const discount = originalPrice * (discountConfig.percentage / 100);
    return originalPrice - discount;
}

// Verificar si un producto tiene descuento aplicado
function hasDiscount(product) {
    return product.hasDiscount === true && discountConfig.active;
}

// Actualizar vista previa del descuento
function updateDiscountPreview() {
    const eventSelect = document.getElementById('discount-event');
    const percentageInput = document.getElementById('discount-percentage');
    const activeCheckbox = document.getElementById('discount-active');
    
    const previewEmoji = document.getElementById('preview-emoji');
    const previewText = document.getElementById('preview-text');
    const previewEvent = document.getElementById('preview-event');
    const previewPrice = document.getElementById('preview-price');
    
    if (!eventSelect || !percentageInput) return;
    
    const selectedValue = eventSelect.value;
    const percentage = parseInt(percentageInput.value) || 10;
    const isActive = activeCheckbox.checked;
    
    if (selectedValue) {
        const [eventName, emoji] = selectedValue.split('|');
        previewEmoji.textContent = emoji;
        previewText.textContent = `${percentage}% OFF`;
        previewEvent.textContent = eventName;
        
        // Calcular precio de ejemplo
        const examplePrice = 10000;
        const discountedPrice = examplePrice * (1 - percentage / 100);
        previewPrice.textContent = `$${formatPrice(discountedPrice)}`;
    } else {
        previewEmoji.textContent = '🎉';
        previewText.textContent = `${percentage}% OFF`;
        previewEvent.textContent = 'Selecciona una fecha especial';
        
        const examplePrice = 10000;
        const discountedPrice = examplePrice * (1 - percentage / 100);
        previewPrice.textContent = `$${formatPrice(discountedPrice)}`;
    }
}

// Establecer porcentaje rápido
function setDiscountPercentage(percentage) {
    document.getElementById('discount-percentage').value = percentage;
    updateDiscountPreview();
}

// Guardar configuración de descuento
function saveDiscountConfig() {
    const eventSelect = document.getElementById('discount-event');
    const percentageInput = document.getElementById('discount-percentage');
    const activeCheckbox = document.getElementById('discount-active');
    
    const selectedValue = eventSelect.value;
    const percentage = parseInt(percentageInput.value);
    
    if (!selectedValue) {
        alertWithSound('⚠️ Por favor selecciona una fecha especial');
        return;
    }
    
    if (!percentage || percentage < 1 || percentage > 99) {
        alertWithSound('⚠️ El porcentaje debe estar entre 1% y 99%');
        return;
    }
    
    const [eventName, emoji] = selectedValue.split('|');
    
    discountConfig = {
        active: activeCheckbox.checked,
        event: eventName,
        emoji: emoji,
        percentage: percentage
    };
    
    localStorage.setItem('discountConfig', JSON.stringify(discountConfig));
    
    // Actualizar productos y UI
    renderProducts();
    renderAdminProducts();
    updatePromotionStatus();
    
    alertWithSound('✅ Configuración de descuento guardada');
}

// Cargar configuración de descuento
function loadDiscountConfig() {
    const saved = localStorage.getItem('discountConfig');
    if (saved) {
        // ⚠️ PROTECCIÓN: try-catch para prevenir crash si localStorage está corrupto
        try {
            discountConfig = JSON.parse(saved);
        } catch (error) {
            console.error('❌ Error al cargar configuración de descuento:', error);
            // Resetear a valores por defecto si hay error
            discountConfig = {
                active: false,
                event: '',
                emoji: '🎉',
                percentage: 10,
                startDate: '',
                endDate: ''
            };
            // Limpiar el dato corrupto
            localStorage.removeItem('discountConfig');
        }
        
        // Restaurar valores en el formulario
        const eventSelect = document.getElementById('discount-event');
        const percentageInput = document.getElementById('discount-percentage');
        const activeCheckbox = document.getElementById('discount-active');
        
        if (eventSelect && discountConfig.event) {
            // Buscar la opción que coincida
            const options = eventSelect.querySelectorAll('option');
            options.forEach(option => {
                if (option.value.startsWith(discountConfig.event)) {
                    eventSelect.value = option.value;
                }
            });
        }
        
        if (percentageInput) {
            percentageInput.value = discountConfig.percentage;
        }
        
        if (activeCheckbox) {
            activeCheckbox.checked = discountConfig.active;
        }
    }
}

// Aplicar descuento a todos los productos
function applyDiscountToAll() {
    const eventSelect = document.getElementById('discount-event');
    const percentageInput = document.getElementById('discount-percentage');
    const activeCheckbox = document.getElementById('discount-active');
    
    if (!eventSelect.value) {
        alertWithSound('⚠️ Por favor selecciona una fecha especial primero');
        return;
    }
    
    if (!activeCheckbox.checked) {
        alertWithSound('⚠️ Por favor activa la promoción primero');
        return;
    }
    
    // Guardar la configuración primero
    saveDiscountConfig();
    
    // Aplicar descuento a todos los productos
    products.forEach(product => {
        product.hasDiscount = true;
    });
    
    saveProducts();
    renderProducts();
    renderAdminProducts();
    
    alertWithSound(`✅ Descuento del ${discountConfig.percentage}% aplicado a todos los productos`);
}

// Aplicar/quitar descuento individual
function toggleProductDiscount(productId) {
    if (!discountConfig.active) {
        alertWithSound('⚠️ Por favor activa una promoción primero en la pestaña de Gestión de Descuentos');
        return;
    }
    
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    product.hasDiscount = !product.hasDiscount;
    
    saveProducts();
    renderProducts();
    renderAdminProducts();
    
    const action = product.hasDiscount ? 'aplicado' : 'quitado';
    alertWithSound(`✅ Descuento ${action} para "${product.name}"`);
}

// Actualizar estado de promoción
function updatePromotionStatus() {
    const statusDiv = document.getElementById('promotion-status');
    if (!statusDiv) return;
    
    if (discountConfig.active && discountConfig.event) {
        statusDiv.innerHTML = `
            <div class="promo-active-banner">
                <span class="promo-icon">${discountConfig.emoji}</span>
                <span class="promo-text">Promoción activa: <strong>${discountConfig.event} - ${discountConfig.percentage}% OFF</strong></span>
            </div>
        `;
    } else {
        statusDiv.innerHTML = `
            <div class="promo-inactive-banner">
                <span class="promo-text">⭕ No hay promoción activa</span>
            </div>
        `;
    }
}

// Renderizar productos en panel de administración
function renderAdminProducts() {
    const container = document.getElementById('admin-products-container');
    if (!container) return;
    
    if (products.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #999; padding: 20px;">No hay productos creados aún</p>';
        return;
    }
    
    container.innerHTML = products.map(product => {
        const hasProductDiscount = hasDiscount(product);
        const originalPrice = product.price;
        const discountedPrice = calculateDiscountedPrice(originalPrice);
        
        return `
            <div class="admin-product-item">
                <img src="${product.image}" alt="${product.name}" class="admin-product-img">
                <div class="admin-product-info">
                    <h4>${capitalizeText(product.name)}</h4>
                    <p class="admin-product-price">
                        ${hasProductDiscount ? `
                            <span class="original-price-small">$${formatPrice(originalPrice)}</span>
                            <span class="discounted-price-small">$${formatPrice(discountedPrice)}</span>
                            <span class="discount-badge-small">${discountConfig.emoji} ${discountConfig.percentage}% OFF</span>
                        ` : `
                            <span>$${formatPrice(originalPrice)}</span>
                        `}
                    </p>
                    <p class="admin-product-stock">Stock: ${product.stock}</p>
                </div>
                <div class="admin-product-actions">
                    <button class="btn-edit-small" onclick="editProduct(${product.id})" title="Editar">✏️</button>
                    <button class="btn-delete-small" onclick="deleteProduct(${product.id})" title="Eliminar">🗑️</button>
                    ${discountConfig.active ? `
                        <button 
                            class="btn-discount-small ${hasProductDiscount ? 'active' : ''}" 
                            onclick="toggleProductDiscount(${product.id})"
                            title="${hasProductDiscount ? 'Quitar descuento' : 'Aplicar descuento'}"
                        >
                            ${hasProductDiscount ? '❌' : '🎁'}
                        </button>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');
}

// ========== MANEJO DE PRODUCTOS ==========
function handleImagePreview(e) {
    const file = e.target.files[0];
    const preview = document.getElementById('image-preview');
    
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            preview.innerHTML = `<img src="${e.target.result}" alt="Preview">`;
        };
        reader.readAsDataURL(file);
    }
}

function handleProductSubmit(e) {
    e.preventDefault();
    
    const name = document.getElementById('product-name').value;
    const category = document.getElementById('product-category').value;
    const priceInput = document.getElementById('product-price').value;
    const price = parseFloat(priceInput.replace('$', '').replace(/\./g, '').replace(',', '.'));
    
    if (isNaN(price) || price <= 0) {
        alertWithSound('❌ Por favor ingresa un precio válido');
        return;
    }
    
    const stock = parseInt(document.getElementById('product-stock').value);
    const description = document.getElementById('product-description').value;
    const imageFile = document.getElementById('product-image').files[0];
    const editingId = document.getElementById('product-form').dataset.editingId;
    
    // Función para guardar/actualizar producto
    const saveProduct = (imageData) => {
        if (editingId) {
            // Modo edición
            const productIndex = products.findIndex(p => p.id == editingId);
            if (productIndex !== -1) {
                products[productIndex] = {
                    ...products[productIndex],
                    name,
                    category,
                    price,
                    stock,
                    description,
                    image: imageData || products[productIndex].image
                };
                alertWithSound('✅ Producto actualizado exitosamente');
            }
        } else {
            // Modo creación
            const product = {
                id: Date.now(),
                name,
                category,
                price,
                stock,
                description,
                image: imageData,
                hasDiscount: false // NUEVO: Por defecto sin descuento
            };
            products.push(product);
            alertWithSound('✅ Producto agregado exitosamente');
        }
        
        saveProducts();
        renderProducts();
        renderAdminProducts(); // NUEVO: Actualizar lista admin
        
        // Reset del formulario
        document.getElementById('product-form').reset();
        document.getElementById('image-preview').innerHTML = '';
        delete document.getElementById('product-form').dataset.editingId;
        document.querySelector('#tab-products h3').textContent = 'Nuevo Producto';
        document.getElementById('product-image').setAttribute('required', 'required');
        toggleAdminPanel();
    };
    
    // Si hay imagen nueva, leerla
    if (imageFile) {
        const reader = new FileReader();
        reader.onload = (e) => {
            saveProduct(e.target.result);
        };
        reader.readAsDataURL(imageFile);
    } else {
        // Si no hay imagen nueva (modo edición sin cambiar imagen)
        saveProduct(null);
    }
}

function deleteProduct(id) {
    if (confirm('¿Eliminar este producto?')) {
        const cartItem = cart.find(item => item.id === id);
        if (cartItem) {
            alertWithSound('⚠️ Este producto está en el carrito. Por favor elimínalo del carrito primero.');
            return;
        }
        
        products = products.filter(p => p.id !== id);
        saveProducts();
        renderProducts();
        renderAdminProducts(); // NUEVO: Actualizar lista admin
        alertWithSound('✅ Producto eliminado');
    }
}

function editProduct(id) {
    const product = products.find(p => p.id === id);
    if (!product) return;
    
    // Cambiar a la pestaña de productos
    switchTab('products');
    
    // Llenar el formulario con los datos del producto
    document.getElementById('product-name').value = product.name;
    document.getElementById('product-category').value = product.category;
    document.getElementById('product-price').value = '$' + formatPrice(product.price);
    document.getElementById('product-stock').value = product.stock;
    document.getElementById('product-description').value = product.description;
    
    // Mostrar preview de la imagen
    const preview = document.getElementById('image-preview');
    preview.innerHTML = `<img src="${product.image}" alt="Preview">`;
    
    // Cambiar el título del formulario
    const formTitle = document.querySelector('#tab-products h3');
    formTitle.textContent = 'Editar Producto';
    
    // Guardar el ID del producto que se está editando
    document.getElementById('product-form').dataset.editingId = id;
    
    // Hacer que el campo de imagen no sea requerido al editar
    document.getElementById('product-image').removeAttribute('required');
    
    // Mostrar el panel si está oculto
    const panel = document.getElementById('admin-panel');
    if (panel.classList.contains('hidden')) {
        panel.classList.remove('hidden');
    }
}

function adjustStock(productId, change) {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    const newStock = product.stock + change;
    if (newStock < 0) {
        alertWithSound('⚠️ El stock no puede ser negativo');
        return;
    }
    
    const cartItem = cart.find(item => item.id === productId);
    if (cartItem && newStock < cartItem.quantity) {
        alert(`⚠️ Hay ${cartItem.quantity} unidades en el carrito. No puedes reducir el stock por debajo de esa cantidad.`);
        return;
    }
    
    product.stock = newStock;
    saveProducts();
    renderProducts();
    renderAdminProducts(); // NUEVO: Actualizar lista admin
}

// ========== FILTROS Y RENDERIZADO ==========
function filterProducts(category) {
    currentFilter = category;
    
    const buttons = document.querySelectorAll('.filter-btn');
    buttons.forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    
    renderProducts();
}

function renderProducts() {
    const grid = document.getElementById('products-grid');
    const filtered = currentFilter === 'todos' 
        ? products 
        : products.filter(p => p.category === currentFilter);
    
    if (filtered.length === 0) {
        grid.innerHTML = '<p style="text-align:center; color:white; grid-column: 1/-1;">No hay productos en esta categoría</p>';
        return;
    }
    
    grid.innerHTML = filtered.map(product => {
        // NUEVO: Calcular precios con descuento
        const hasProductDiscount = hasDiscount(product);
        const originalPrice = product.price;
        const discountedPrice = calculateDiscountedPrice(originalPrice);
        const finalPrice = hasProductDiscount ? discountedPrice : originalPrice;
        
        const stockControl = isAdminLoggedIn ? `
            <div class="stock-control">
                <button class="stock-btn" onclick="adjustStock(${product.id}, -1)">-</button>
                <span class="stock-number">${product.stock}</span>
                <button class="stock-btn" onclick="adjustStock(${product.id}, 1)">+</button>
                <span class="stock-label ${product.stock > 0 ? 'stock-available' : 'stock-empty'}">
                    ${product.stock > 0 ? 'Disponible' : 'Sin stock'}
                </span>
            </div>
        ` : `
            <div class="stock-info">
                <span class="stock-label ${product.stock > 0 ? 'stock-available' : 'stock-empty'}">
                    ${product.stock > 0 ? `✓ ${product.stock} disponible${product.stock > 1 ? 's' : ''}` : '✗ Sin stock'}
                </span>
            </div>
        `;
        
        // NUEVO: Badge de descuento
        const discountBadge = hasProductDiscount ? `
            <div class="discount-badge">
                <div class="discount-badge-top">
                    ${discountConfig.emoji} ${discountConfig.percentage}% OFF
                </div>
                <div class="discount-badge-bottom">
                    ${discountConfig.event}
                </div>
            </div>
        ` : '';
        
        return `
            <div class="product-card">
                ${discountBadge}
                <img src="${product.image}" alt="${product.name}" class="product-image">
                <div class="product-info">
                    <span class="product-category">${product.category}</span>
                    <h3 class="product-name">${capitalizeText(product.name)}</h3>
                    <p class="product-description">${capitalizeText(product.description)}</p>
                    ${hasProductDiscount ? `
                        <div class="product-price-discount">
                            <span class="original-price">$${formatPrice(originalPrice)}</span>
                            <span class="arrow">→</span>
                            <span class="discounted-price">$${formatPrice(discountedPrice)}</span>
                        </div>
                    ` : `
                        <div class="product-price">$${formatPrice(originalPrice)}</div>
                    `}
                    ${stockControl}
                    <div class="product-actions">
                        ${!isAdminLoggedIn ? `
                            <button 
                                class="btn-add-cart full-width" 
                                onclick="addToCart(${product.id})"
                                ${product.stock === 0 ? 'disabled' : ''}
                            >
                                ${product.stock === 0 ? 'Sin Stock' : '🛒 Agregar'}
                            </button>
                        ` : `
                            <button class="btn-edit" onclick="editProduct(${product.id})">✏️ Editar</button>
                            <button class="btn-delete" onclick="deleteProduct(${product.id})">🗑️ Eliminar</button>
                        `}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// ========== FUNCIONES DEL CARRITO ==========
function addToCart(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    // Verificar stock disponible
    if (product.stock === 0) {
        alertWithSound('⚠️ Este producto no tiene stock disponible');
        return;
    }
    
    // Verificar si el producto ya está en el carrito
    const existingItem = cart.find(item => item.id === productId);
    
    if (existingItem) {
        // Verificar que haya stock disponible para agregar uno más
        if (product.stock === 0) {
            alertWithSound('⚠️ No hay más stock disponible de este producto');
            return;
        }
        existingItem.quantity++;
    } else {
        // Calcular el precio (con descuento si aplica)
        const finalPrice = hasDiscount(product) ? calculateDiscountedPrice(product.price) : product.price;
        
        // Agregar nuevo item al carrito
        cart.push({
            id: product.id,
            name: product.name,
            price: finalPrice,
            quantity: 1,
            image: product.image
        });
    }
    
    // Descontar del stock
    product.stock--;
    
    // Guardar cambios
    saveProducts();
    saveCart();
    
    // Actualizar UI
    renderProducts();
    updateCartUI();
    
    // Reproducir sonido
    playCartSound();
    
    // Abrir el carrito automáticamente
    toggleCart(true);
    
    // Iniciar temporizador del carrito
    startCartTimer();
}

function removeFromCart(productId) {
    const cartItem = cart.find(item => item.id === productId);
    if (!cartItem) return;
    
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    // Devolver el stock
    product.stock += cartItem.quantity;
    
    // Eliminar del carrito
    cart = cart.filter(item => item.id !== productId);
    
    // Guardar cambios
    saveProducts();
    saveCart();
    
    // Actualizar UI
    renderProducts();
    updateCartUI();
    
    // Si el carrito queda vacío, detener el temporizador
    if (cart.length === 0) {
        stopCartTimer();
    }
}

function clearCart() {
    if (cart.length === 0) {
        alertWithSound('El carrito ya está vacío');
        return;
    }
    
    if (!confirm('¿Vaciar el carrito? Se devolverá el stock de todos los productos.')) {
        return;
    }
    
    // Devolver el stock de todos los productos en el carrito
    cart.forEach(cartItem => {
        const product = products.find(p => p.id === cartItem.id);
        if (product) {
            product.stock += cartItem.quantity;
        }
    });
    
    // Vaciar el carrito
    cart = [];
    
    // Guardar cambios
    saveProducts();
    saveCart();
    
    // Actualizar UI
    renderProducts();
    updateCartUI();
    
    // Detener el temporizador
    stopCartTimer();
    
    alertWithSound('✅ Carrito vaciado');
}

function updateQuantity(productId, change) {
    const cartItem = cart.find(item => item.id === productId);
    if (!cartItem) return;
    
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    const newQuantity = cartItem.quantity + change;
    
    // Si la nueva cantidad es 0 o menor, eliminar el producto
    if (newQuantity <= 0) {
        removeFromCart(productId);
        return;
    }
    
    // Verificar si hay suficiente stock para aumentar
    if (change > 0) {
        // Calcular cuánto stock está disponible (stock actual + lo que ya está en el carrito)
        const availableStock = product.stock;
        
        if (availableStock === 0) {
            alertWithSound('⚠️ No hay más stock disponible de este producto');
            return;
        }
        
        // Aumentar cantidad en el carrito
        cartItem.quantity = newQuantity;
        
        // Descontar del stock del producto
        product.stock--;
    } else {
        // Disminuir cantidad en el carrito
        cartItem.quantity = newQuantity;
        
        // Devolver stock al producto
        product.stock++;
    }
    
    // Guardar cambios
    saveProducts();
    saveCart();
    
    // Actualizar UI
    renderProducts();
    updateCartUI();
}

function updateCartUI() {
    const cartCount = document.getElementById('cart-count');
    const cartItems = document.getElementById('cart-items');
    const cartTotal = document.getElementById('cart-total');
    const cartTimerElement = document.getElementById('cart-timer');
    
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    cartCount.textContent = totalItems;
    
    if (cart.length === 0) {
        cartItems.innerHTML = `
            <div class="empty-cart">
                <h3>😊 Tu carrito está vacío</h3>
                <p>Agregá productos para comenzar</p>
            </div>
        `;
        cartTotal.textContent = '$0.00';
        // Ocultar el temporizador si el carrito está vacío
        if (cartTimerElement) {
            cartTimerElement.style.display = 'none';
        }
        return;
    }
    
    // Mostrar el temporizador si hay productos en el carrito
    if (cartTimerElement) {
        cartTimerElement.style.display = 'flex';
    }
    
    cartItems.innerHTML = cart.map(item => `
        <div class="cart-item">
            <img src="${item.image}" alt="${item.name}" class="cart-item-image">
            <div class="cart-item-info">
                <div class="cart-item-name">${capitalizeText(item.name)}</div>
                <div class="cart-item-price">$${formatPrice(item.price)}</div>
                <div class="cart-item-quantity">
                    <button class="qty-btn" onclick="updateQuantity(${item.id}, -1)">-</button>
                    <span>${item.quantity}</span>
                    <button class="qty-btn" onclick="updateQuantity(${item.id}, 1)">+</button>
                    <button class="remove-item" onclick="removeFromCart(${item.id})">🗑</button>
                </div>
            </div>
        </div>
    `).join('');
    
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    cartTotal.textContent = `$${formatPrice(total)}`;
}

function toggleCart(forceOpen = null) {
    const sidebar = document.getElementById('cart-sidebar');
    const overlay = document.getElementById('overlay');
    
    if (forceOpen !== null) {
        if (forceOpen) {
            sidebar.classList.add('active');
            overlay.classList.add('active');
            pushPanelState('cart');
        } else {
            sidebar.classList.remove('active');
            overlay.classList.remove('active');
            syncHistoryOnManualClose('cart');
        }
    } else {
        const isActive = sidebar.classList.contains('active');
        sidebar.classList.toggle('active');
        overlay.classList.toggle('active');
        
        if (!isActive) {
            pushPanelState('cart');
        } else {
            syncHistoryOnManualClose('cart');
        }
    }
}

function sendWhatsAppOrder() {
    if (cart.length === 0) {
        alertWithSound('El carrito está vacío');
        return;
    }
    
    // El stock ya fue descontado cuando se agregaron productos al carrito,
    // así que solo necesitamos enviar el mensaje y limpiar el carrito
    
    let message = '🛍️ *Hola! Quiero hacer un pedido:*\n\n';
    
    cart.forEach(item => {
        message += `• ${capitalizeText(item.name)}\n`;
        message += `  Cantidad: ${item.quantity}\n`;
        message += `  Precio unitario: $${formatPrice(item.price)}\n`;
        message += `  Subtotal: $${formatPrice(item.price * item.quantity)}\n\n`;
    });
    
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    message += `💰 *Total: $${formatPrice(total)}*\n\n`;
    message += '¿Podrías confirmar la disponibilidad? ¡Gracias!';
    
    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMessage}`;
    
    // Abrir WhatsApp
    window.open(whatsappUrl, '_blank');
    
    // NO descontamos stock aquí porque ya se descontó al agregar al carrito
    // Solo limpiamos el carrito
    cart = [];
    saveCart();
    updateCartUI();
    
    // Detener el temporizador
    stopCartTimer();
    
    // Notificar al usuario
    alertWithSound('✅ Pedido enviado por WhatsApp.');
}

// ========== PERSISTENCIA ==========
function saveProducts() {
    localStorage.setItem('products', JSON.stringify(products));
}

function loadProducts() {
    const saved = localStorage.getItem('products');
    if (saved) {
        // ⚠️ PROTECCIÓN: try-catch para prevenir crash si localStorage está corrupto
        try {
            products = JSON.parse(saved);
        } catch (error) {
            console.error('❌ Error al cargar productos:', error);
            // Usar productos por defecto si hay error
            products = [];
            // Limpiar el dato corrupto
            localStorage.removeItem('products');
        }
    } else {
        products = [
            {
                id: 1,
                name: 'aros dorados elegantes',
                category: 'aros',
                price: 2500.00,
                stock: 10,
                description: 'hermosos aros dorados con diseño minimalista. perfectos para cualquier ocasión.',
                image: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="300" height="300"%3E%3Crect fill="%23f0d9a8" width="300" height="300"/%3E%3Ccircle cx="150" cy="150" r="80" fill="none" stroke="%23d4af37" stroke-width="15"/%3E%3C/svg%3E'
            },
            {
                id: 2,
                name: 'pulsera de plata',
                category: 'pulseras',
                price: 3250.50,
                stock: 5,
                description: 'pulsera de plata 925 con detalles únicos. acabado brillante.',
                image: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="300" height="300"%3E%3Crect fill="%23e8e8e8" width="300" height="300"/%3E%3Cellipse cx="150" cy="150" rx="100" ry="40" fill="none" stroke="%23c0c0c0" stroke-width="15"/%3E%3C/svg%3E'
            },
            {
                id: 3,
                name: 'anillo de compromiso',
                category: 'anillos',
                price: 8599.99,
                stock: 3,
                description: 'elegante anillo con cristal central. diseño clásico y atemporal.',
                image: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="300" height="300"%3E%3Crect fill="%23fff5f0" width="300" height="300"/%3E%3Ccircle cx="150" cy="150" r="60" fill="none" stroke="%23ffd700" stroke-width="12"/%3E%3Ccircle cx="150" cy="150" r="15" fill="%23fff"/%3E%3C/svg%3E'
            }
        ];
        saveProducts();
    }
}

function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
}

function loadCart() {
    const saved = localStorage.getItem('cart');
    if (saved) {
        // ⚠️ PROTECCIÓN: try-catch para prevenir crash si localStorage está corrupto
        try {
            cart = JSON.parse(saved);
        } catch (error) {
            console.error('❌ Error al cargar carrito:', error);
            // Resetear carrito si hay error
            cart = [];
            // Limpiar el dato corrupto
            localStorage.removeItem('cart');
        }
    }
}

// ========== GESTIÓN DE VENTAS ==========
function toggleSalesPanel() {
    const modal = document.getElementById('sales-panel');
    if (modal.style.display === 'none' || modal.style.display === '') {
        modal.style.display = 'flex';
        generateMonthOptions();
        renderSales();
        updateMonthlyBalance();
        pushPanelState('sales-panel');
    } else {
        modal.style.display = 'none';
        syncHistoryOnManualClose('sales-panel');
    }
}

function handleSaleSubmit(event) {
    event.preventDefault();
    
    const product = document.getElementById('sale-product').value;
    const quantity = parseInt(document.getElementById('sale-quantity').value);
    const priceInput = document.getElementById('sale-price').value;
    const price = parseFloat(priceInput.replace('$', '').replace(/\./g, '').replace(',', '.'));
    const date = document.getElementById('sale-date').value;
    
    if (isNaN(price) || price <= 0) {
        alertWithSound('❌ Por favor ingresa un precio válido');
        return;
    }
    
    const sale = {
        id: Date.now(),
        product,
        quantity,
        price,
        date,
        total: price * quantity
    };
    
    sales.unshift(sale); // Agregar al inicio del array
    saveSales();
    generateMonthOptions();
    renderSales();
    updateMonthlyBalance();
    
    // Limpiar formulario
    document.getElementById('sale-form').reset();
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('sale-date').value = today;
    
    alertWithSound('✅ Venta registrada exitosamente');
}

function renderSales() {
    const salesList = document.getElementById('sales-list');
    const totalAmountEl = document.getElementById('total-sales-amount');
    const totalCountEl = document.getElementById('total-sales-count');
    
    // Calcular totales
    const totalAmount = sales.reduce((sum, sale) => sum + sale.total, 0);
    const totalCount = sales.length;
    
    totalAmountEl.textContent = '$' + formatPrice(totalAmount);
    totalCountEl.textContent = totalCount;
    
    if (sales.length === 0) {
        salesList.innerHTML = `
            <div class="empty-sales">
                <h4>📝 No hay ventas registradas</h4>
                <p>Comienza a registrar tus ventas usando el formulario arriba</p>
            </div>
        `;
        return;
    }
    
    salesList.innerHTML = sales.map(sale => {
        const saleDate = new Date(sale.date + 'T00:00:00');
        const formattedDate = saleDate.toLocaleDateString('es-AR', { 
            day: '2-digit', 
            month: '2-digit', 
            year: 'numeric' 
        });
        
        return `
            <div class="sale-item">
                <div class="sale-item-header">
                    <div class="sale-item-product">${capitalizeText(sale.product)}</div>
                    <div class="sale-item-date">📅 ${formattedDate}</div>
                </div>
                <div class="sale-item-details">
                    <div class="sale-item-info">
                        <div class="sale-info-item">
                            <span class="sale-info-label">Cantidad</span>
                            <span class="sale-info-value">${sale.quantity} un.</span>
                        </div>
                        <div class="sale-info-item">
                            <span class="sale-info-label">Precio Unit.</span>
                            <span class="sale-info-value">$${formatPrice(sale.price)}</span>
                        </div>
                    </div>
                    <div style="display: flex; align-items: center;">
                        <div style="text-align: right; margin-right: 10px;">
                            <div class="sale-info-label">Total</div>
                            <div class="sale-item-total">$${formatPrice(sale.total)}</div>
                        </div>
                        <button onclick="deleteSale(${sale.id})" class="btn-delete-sale">🗑️</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function deleteSale(id) {
    if (confirm('¿Eliminar esta venta del historial?')) {
        sales = sales.filter(s => s.id !== id);
        saveSales();
        generateMonthOptions();
        renderSales();
        updateMonthlyBalance();
        alertWithSound('✅ Venta eliminada');
    }
}

function clearSalesHistory() {
    if (confirm('⚠️ ¿Estás seguro de que deseas eliminar TODO el historial de ventas? Esta acción no se puede deshacer.')) {
        sales = [];
        saveSales();
        generateMonthOptions();
        renderSales();
        updateMonthlyBalance();
        alertWithSound('✅ Historial de ventas limpiado');
    }
}

function saveSales() {
    localStorage.setItem('sales', JSON.stringify(sales));
}

function loadSales() {
    const saved = localStorage.getItem('sales');
    if (saved) {
        // ⚠️ PROTECCIÓN: try-catch para prevenir crash si localStorage está corrupto
        try {
            sales = JSON.parse(saved);
        } catch (error) {
            console.error('❌ Error al cargar ventas:', error);
            // Resetear ventas si hay error
            sales = [];
            // Limpiar el dato corrupto
            localStorage.removeItem('sales');
        }
    }
}

function generateMonthOptions() {
    const monthFilter = document.getElementById('month-filter');
    
    // Obtener todos los meses únicos de las ventas
    const monthsSet = new Set();
    sales.forEach(sale => {
        const date = new Date(sale.date + 'T00:00:00');
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        monthsSet.add(monthKey);
    });
    
    // Convertir a array y ordenar (más reciente primero)
    const months = Array.from(monthsSet).sort().reverse();
    
    // Nombres de meses en español
    const monthNames = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    
    // Generar opciones
    let options = '<option value="all">Todos los meses</option>';
    months.forEach(monthKey => {
        const [year, month] = monthKey.split('-');
        const monthName = monthNames[parseInt(month) - 1];
        options += `<option value="${monthKey}">${monthName} ${year}</option>`;
    });
    
    monthFilter.innerHTML = options;
}

function updateMonthlyBalance() {
    const selectedMonth = document.getElementById('month-filter').value;
    const monthlyCountEl = document.getElementById('monthly-sales-count');
    const monthlyAmountEl = document.getElementById('monthly-sales-amount');
    
    let filteredSales = sales;
    
    if (selectedMonth !== 'all') {
        filteredSales = sales.filter(sale => {
            const date = new Date(sale.date + 'T00:00:00');
            const saleMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            return saleMonth === selectedMonth;
        });
    }
    
    const monthlyCount = filteredSales.length;
    const monthlyAmount = filteredSales.reduce((sum, sale) => sum + sale.total, 0);
    
    monthlyCountEl.textContent = monthlyCount;
    monthlyAmountEl.textContent = '$' + formatPrice(monthlyAmount);
}

// ========== FUNCIONES DE EXPORTACIÓN ==========

function exportToExcel() {
    if (sales.length === 0) {
        alertWithSound('❌ No hay ventas para exportar');
        return;
    }

    try {
        // Preparar datos para Excel
        const selectedMonth = document.getElementById('month-filter').value;
        let filteredSales = sales;
        
        if (selectedMonth !== 'all') {
            filteredSales = sales.filter(sale => {
                const date = new Date(sale.date + 'T00:00:00');
                const saleMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                return saleMonth === selectedMonth;
            });
        }

        if (filteredSales.length === 0) {
            alertWithSound('❌ No hay ventas en el período seleccionado');
            return;
        }

        // Crear datos de resumen
        const totalAmount = filteredSales.reduce((sum, sale) => sum + sale.total, 0);
        const totalCount = filteredSales.length;

        // Nombres de meses
        const monthNames = [
            'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
            'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
        ];

        let periodTitle = 'Todas las ventas';
        if (selectedMonth !== 'all') {
            const [year, month] = selectedMonth.split('-');
            periodTitle = `${monthNames[parseInt(month) - 1]} ${year}`;
        }

        // Crear datos del resumen
        const summaryData = [
            ['REPORTE DE VENTAS - TOSCANA SHOP'],
            [''],
            ['Período:', periodTitle],
            ['Fecha de generación:', new Date().toLocaleDateString('es-AR')],
            [''],
            ['RESUMEN'],
            ['Total de ventas:', totalCount],
            ['Monto total:', `$${formatPrice(totalAmount)}`],
            ['Precio promedio:', `$${formatPrice(totalAmount / totalCount)}`],
            [''],
            ['DETALLE DE VENTAS']
        ];

        // Crear encabezados de la tabla
        const headers = [['Fecha', 'Producto', 'Cantidad', 'Precio Unitario', 'Total']];

        // Crear filas de datos
        const salesData = filteredSales.map(sale => {
            const saleDate = new Date(sale.date + 'T00:00:00');
            const formattedDate = saleDate.toLocaleDateString('es-AR');
            
            return [
                formattedDate,
                capitalizeText(sale.product),
                sale.quantity,
                `$${formatPrice(sale.price)}`,
                `$${formatPrice(sale.total)}`
            ];
        });

        // Combinar todos los datos
        const allData = [...summaryData, ...headers, ...salesData];

        // Crear libro de trabajo
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(allData);

        // Estilo de columnas (ajustar anchos)
        ws['!cols'] = [
            { wch: 12 }, // Fecha
            { wch: 30 }, // Producto
            { wch: 10 }, // Cantidad
            { wch: 15 }, // Precio Unitario
            { wch: 15 }  // Total
        ];

        // Agregar hoja al libro
        XLSX.utils.book_append_sheet(wb, ws, 'Ventas');

        // Generar nombre de archivo
        const fileName = selectedMonth === 'all' 
            ? `Ventas_Toscana_Todas.xlsx`
            : `Ventas_Toscana_${selectedMonth}.xlsx`;

        // Descargar archivo
        XLSX.writeFile(wb, fileName);

        alertWithSound('✅ Archivo Excel generado exitosamente');
    } catch (error) {
        console.error('Error al exportar a Excel:', error);
        alertWithSound('❌ Error al generar el archivo Excel');
    }
}

function exportToPDF() {
    if (sales.length === 0) {
        alertWithSound('❌ No hay ventas para exportar');
        return;
    }

    try {
        const selectedMonth = document.getElementById('month-filter').value;
        let filteredSales = sales;
        
        if (selectedMonth !== 'all') {
            filteredSales = sales.filter(sale => {
                const date = new Date(sale.date + 'T00:00:00');
                const saleMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                return saleMonth === selectedMonth;
            });
        }

        if (filteredSales.length === 0) {
            alertWithSound('❌ No hay ventas en el período seleccionado');
            return;
        }

        // Calcular totales
        const totalAmount = filteredSales.reduce((sum, sale) => sum + sale.total, 0);
        const totalCount = filteredSales.length;

        // Nombres de meses
        const monthNames = [
            'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
            'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
        ];

        let periodTitle = 'Todas las ventas';
        if (selectedMonth !== 'all') {
            const [year, month] = selectedMonth.split('-');
            periodTitle = `${monthNames[parseInt(month) - 1]} ${year}`;
        }

        // Crear PDF
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // Título
        doc.setFontSize(18);
        doc.setTextColor(102, 126, 234);
        doc.text('REPORTE DE VENTAS', 105, 20, { align: 'center' });
        
        doc.setFontSize(16);
        doc.text('TOSCANA SHOP', 105, 28, { align: 'center' });

        // Información del período
        doc.setFontSize(11);
        doc.setTextColor(0, 0, 0);
        doc.text(`Período: ${periodTitle}`, 20, 40);
        doc.text(`Fecha de generación: ${new Date().toLocaleDateString('es-AR')}`, 20, 46);

        // Resumen en recuadros
        doc.setFillColor(102, 126, 234);
        doc.rect(20, 55, 80, 25, 'F');
        doc.rect(110, 55, 80, 25, 'F');

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(10);
        doc.text('Total de Ventas', 60, 63, { align: 'center' });
        doc.setFontSize(16);
        doc.text(totalCount.toString(), 60, 72, { align: 'center' });

        doc.setFontSize(10);
        doc.text('Monto Total', 150, 63, { align: 'center' });
        doc.setFontSize(16);
        doc.text(`$${formatPrice(totalAmount)}`, 150, 72, { align: 'center' });

        // Precio promedio
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(11);
        doc.text(`Precio promedio por venta: $${formatPrice(totalAmount / totalCount)}`, 20, 88);

        // Tabla de ventas
        const tableData = filteredSales.map(sale => {
            const saleDate = new Date(sale.date + 'T00:00:00');
            const formattedDate = saleDate.toLocaleDateString('es-AR');
            
            return [
                formattedDate,
                capitalizeText(sale.product),
                sale.quantity.toString(),
                `$${formatPrice(sale.price)}`,
                `$${formatPrice(sale.total)}`
            ];
        });

        doc.autoTable({
            startY: 95,
            head: [['Fecha', 'Producto', 'Cant.', 'Precio Unit.', 'Total']],
            body: tableData,
            theme: 'striped',
            headStyles: {
                fillColor: [102, 126, 234],
                textColor: 255,
                fontStyle: 'bold',
                halign: 'center'
            },
            bodyStyles: {
                fontSize: 9
            },
            columnStyles: {
                0: { cellWidth: 25, halign: 'center' },  // Fecha
                1: { cellWidth: 70 },                     // Producto
                2: { cellWidth: 20, halign: 'center' },   // Cantidad
                3: { cellWidth: 30, halign: 'right' },    // Precio Unit
                4: { cellWidth: 30, halign: 'right' }     // Total
            },
            alternateRowStyles: {
                fillColor: [245, 245, 245]
            },
            margin: { top: 95 }
        });

        // Pie de página
        const pageCount = doc.internal.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(128, 128, 128);
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.text(
                `Página ${i} de ${pageCount}`,
                105,
                doc.internal.pageSize.height - 10,
                { align: 'center' }
            );
        }

        // Generar nombre de archivo
        const fileName = selectedMonth === 'all'
            ? `Ventas_Toscana_Todas.pdf`
            : `Ventas_Toscana_${selectedMonth}.pdf`;

        // Descargar PDF
        doc.save(fileName);

        alertWithSound('✅ Archivo PDF generado exitosamente');
    } catch (error) {
        console.error('Error al exportar a PDF:', error);
        alertWithSound('❌ Error al generar el archivo PDF');
    }
}

// ========== TEMPORIZADOR DEL CARRITO ==========

function startCartTimer() {
    // Detener cualquier temporizador previo
    if (cartTimer) {
        clearInterval(cartTimer);
    }
    
    // Establecer el tiempo de finalización (10 minutos desde ahora)
    cartTimerEndTime = Date.now() + (CART_TIMEOUT_MINUTES * 60 * 1000);
    
    // Guardar en localStorage
    localStorage.setItem('cartTimerEndTime', cartTimerEndTime);
    
    // Actualizar display inmediatamente
    updateTimerDisplay();
    
    // Iniciar el intervalo
    cartTimer = setInterval(() => {
        updateTimerDisplay();
    }, 1000);
}

function stopCartTimer() {
    if (cartTimer) {
        clearInterval(cartTimer);
        cartTimer = null;
    }
    cartTimerEndTime = null;
    localStorage.removeItem('cartTimerEndTime');
    
    // Ocultar el temporizador
    const timerElement = document.getElementById('cart-timer');
    if (timerElement) {
        timerElement.style.display = 'none';
    }
}

function updateTimerDisplay() {
    if (!cartTimerEndTime) return;
    
    const now = Date.now();
    const timeLeft = cartTimerEndTime - now;
    
    if (timeLeft <= 0) {
        // Tiempo agotado - limpiar carrito
        expireCart();
        return;
    }
    
    // Calcular minutos y segundos
    const minutes = Math.floor(timeLeft / 60000);
    const seconds = Math.floor((timeLeft % 60000) / 1000);
    
    // Formatear el display
    const display = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    const timerDisplay = document.getElementById('timer-display');
    const timerElement = document.getElementById('cart-timer');
    
    if (timerDisplay) {
        timerDisplay.textContent = display;
    }
    
    // Cambiar estilos según el tiempo restante
    if (timerElement) {
        timerElement.classList.remove('warning', 'critical');
        
        if (timeLeft <= 60000) { // Menos de 1 minuto - crítico
            timerElement.classList.add('critical');
        } else if (timeLeft <= 180000) { // Menos de 3 minutos - advertencia
            timerElement.classList.add('warning');
        }
    }
}

function restoreCartTimer() {
    const savedEndTime = localStorage.getItem('cartTimerEndTime');
    
    if (savedEndTime && cart.length > 0) {
        cartTimerEndTime = parseInt(savedEndTime);
        
        const now = Date.now();
        const timeLeft = cartTimerEndTime - now;
        
        if (timeLeft <= 0) {
            // El tiempo ya expiró
            expireCart();
        } else {
            // Restaurar el temporizador
            updateTimerDisplay();
            cartTimer = setInterval(() => {
                updateTimerDisplay();
            }, 1000);
        }
    }
}

function expireCart() {
    // Detener el temporizador
    stopCartTimer();
    
    // Devolver el stock
    cart.forEach(item => {
        const product = products.find(p => p.id === item.id);
        if (product) {
            product.stock += item.quantity;
        }
    });
    
    // Guardar productos actualizados
    saveProducts();
    renderProducts();
    
    // Limpiar el carrito
    cart = [];
    saveCart();
    updateCartUI();
    
    // Notificar al usuario
    alertWithSound('⏱️ El tiempo ha expirado. Tu carrito ha sido vaciado y el stock restaurado.');
}

// ========== GENERADOR DE COMPROBANTES ==========

let receiptItemCount = 1;

function showReceiptForm() {
    const modal = document.getElementById('receipt-modal');
    modal.style.display = 'flex';
    
    // Reiniciar formulario
    document.getElementById('receipt-form').reset();
    receiptItemCount = 1;
    
    // Limpiar items adicionales
    const container = document.getElementById('receipt-items-container');
    const firstItem = container.querySelector('.receipt-item');
    container.innerHTML = '';
    container.innerHTML = '<h4 style="color: #667eea; margin: 20px 0 10px 0;">Productos</h4>';
    container.appendChild(firstItem.cloneNode(true));
    
    // Configurar número de ticket auto-incrementado (pero editable)
    const nextTicketNumber = getNextTicketNumber();
    document.getElementById('receipt-number').value = nextTicketNumber;
    
    // Establecer fecha actual por defecto
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('receipt-date').value = today;
    
    // Agregar event listeners para formato de precio
    updateReceiptPriceFormatters();
    updateReceiptTotal();
    
    pushPanelState('receipt-modal');
}

function hideReceiptForm() {
    const modal = document.getElementById('receipt-modal');
    modal.style.display = 'none';
    syncHistoryOnManualClose('receipt-modal');
}

function getNextTicketNumber() {
    const lastNumber = localStorage.getItem('lastTicketNumber');
    return lastNumber ? parseInt(lastNumber) + 1 : 1;
}

function saveTicketNumber(number) {
    localStorage.setItem('lastTicketNumber', number);
}

function addReceiptItem() {
    receiptItemCount++;
    const container = document.getElementById('receipt-items-container');
    
    const newItem = document.createElement('div');
    newItem.className = 'receipt-item';
    newItem.setAttribute('data-item', receiptItemCount);
    newItem.innerHTML = `
        <div class="form-row">
            <div class="form-group" style="flex: 2;">
                <label>Producto:</label>
                <input type="text" class="receipt-product-name" required placeholder="Ej: Aros artesanales">
            </div>
            <div class="form-group" style="flex: 1;">
                <label>Cantidad:</label>
                <input type="number" class="receipt-product-qty" min="1" value="1" required onchange="updateReceiptTotal()">
            </div>
            <div class="form-group" style="flex: 1;">
                <label>Precio ($):</label>
                <input type="text" class="receipt-product-price" required placeholder="$0,00">
            </div>
        </div>
        <button type="button" onclick="removeReceiptItem(this)" class="btn-secondary" style="width: 100%; margin-top: 10px;">🗑️ Eliminar</button>
    `;
    
    container.appendChild(newItem);
    updateReceiptPriceFormatters();
}

function removeReceiptItem(button) {
    button.closest('.receipt-item').remove();
    updateReceiptTotal();
}

function updateReceiptPriceFormatters() {
    const priceInputs = document.querySelectorAll('.receipt-product-price');
    priceInputs.forEach(input => {
        // Remover listeners anteriores
        input.removeEventListener('input', formatPriceInput);
        input.removeEventListener('change', updateReceiptTotal);
        
        // Agregar nuevos listeners
        input.addEventListener('input', formatPriceInput);
        input.addEventListener('change', updateReceiptTotal);
    });
    
    const qtyInputs = document.querySelectorAll('.receipt-product-qty');
    qtyInputs.forEach(input => {
        input.removeEventListener('change', updateReceiptTotal);
        input.addEventListener('change', updateReceiptTotal);
    });
}

function updateReceiptTotal() {
    const items = document.querySelectorAll('.receipt-item');
    let total = 0;
    
    items.forEach(item => {
        const qty = parseInt(item.querySelector('.receipt-product-qty').value) || 0;
        const priceStr = item.querySelector('.receipt-product-price').value;
        const price = parseFloat(priceStr.replace('$', '').replace(/\./g, '').replace(',', '.')) || 0;
        total += qty * price;
    });
    
    document.getElementById('receipt-total-display').textContent = '$' + formatPrice(total);
}

function generateReceipt(event) {
    event.preventDefault();
    
    try {
        // Obtener datos del formulario
        const ticketNumber = document.getElementById('receipt-number').value;
        const customerName = document.getElementById('receipt-customer').value;
        const paymentMethod = document.getElementById('receipt-payment').value;
        const status = document.getElementById('receipt-status').value;
        
        // Obtener items
        const items = [];
        const itemElements = document.querySelectorAll('.receipt-item');
        let total = 0;
        
        itemElements.forEach(item => {
            const name = item.querySelector('.receipt-product-name').value;
            const qty = parseInt(item.querySelector('.receipt-product-qty').value);
            const priceStr = item.querySelector('.receipt-product-price').value;
            const price = parseFloat(priceStr.replace('$', '').replace(/\./g, '').replace(',', '.'));
            
            items.push({
                name: name,
                qty: qty,
                price: price,
                subtotal: qty * price
            });
            
            total += qty * price;
        });
        
        // Generar PDF
        const { jsPDF } = window.jspdf;
        
        // CORRECCIÓN: Usar siempre formato ticket (80mm) para todos los dispositivos
        const doc = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: [80, 200]
        });
        
        // Configuración de fuente
        doc.setFont('courier');
        
        let y = 10;
        const lineHeight = 5;
        const maxWidth = 70;
        const centerX = 40;
        const rightX = 75;
        const leftX = 5;
        
        // Logo y Header
        doc.setFontSize(16);
        doc.setFont('courier', 'bold');
        doc.text('TOSCANA SHOP', centerX, y, { align: 'center' });
        y += lineHeight;
        
        doc.setFontSize(10);
        doc.setFont('courier', 'normal');
        doc.text('Accesorios', centerX, y, { align: 'center' });
        y += lineHeight + 2;
        
        // Línea separadora
        const separatorLine = '----------------------------------------';
        doc.setFontSize(8);
        doc.text(separatorLine, centerX, y, { align: 'center' });
        y += lineHeight;
        
        // Fecha y hora actuales (automáticas)
        const now = new Date();
        const fecha = now.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const hora = now.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
        
        doc.setFontSize(9);
        doc.text(`Fecha: ${fecha}`, leftX, y);
        y += lineHeight;
        doc.text(`Hora : ${hora}`, leftX, y);
        y += lineHeight;
        
        // Número de ticket
        doc.setFont('courier', 'bold');
        doc.text(`Ticket N°: ${String(ticketNumber).padStart(6, '0')}`, leftX, y);
        doc.setFont('courier', 'normal');
        y += lineHeight;
        
        // Línea separadora
        doc.setFontSize(8);
        doc.text(separatorLine, centerX, y, { align: 'center' });
        y += lineHeight;
        
        // Nombre del cliente
        doc.setFontSize(9);
        doc.text('Cliente:', leftX, y);
        y += lineHeight;
        // Capitalizar el nombre del cliente (Primera letra de cada palabra en mayúscula)
        const customerNameCapitalized = capitalizeWords(customerName);
        const customerLines = doc.splitTextToSize(customerNameCapitalized, maxWidth);
        customerLines.forEach(line => {
            doc.text(line, leftX, y);
            y += lineHeight;
        });
        
        // Línea separadora
        doc.setFontSize(8);
        doc.text(separatorLine, centerX, y, { align: 'center' });
        y += lineHeight + 1;
        
        // Items
        doc.setFontSize(9);
        items.forEach(item => {
            const itemLine = item.qty > 1 
                ? `${item.name} x${item.qty}`
                : item.name;
            
            // Nombre del producto
            const lines = doc.splitTextToSize(itemLine, maxWidth - 25);
            lines.forEach(line => {
                doc.text(line, leftX, y);
                y += lineHeight;
            });
            
            // Precio alineado a la derecha
            y -= lineHeight;
            doc.text(`$${formatPrice(item.subtotal)}`, rightX, y, { align: 'right' });
            y += lineHeight + 1;
        });
        
        y += 1;
        
        // Línea separadora
        doc.setFontSize(8);
        doc.text(separatorLine, centerX, y, { align: 'center' });
        y += lineHeight;
        
        // Total
        doc.setFontSize(11);
        doc.setFont('courier', 'bold');
        doc.text('TOTAL', leftX, y);
        doc.text(`$${formatPrice(total)}`, rightX, y, { align: 'right' });
        doc.setFont('courier', 'normal');
        y += lineHeight + 2;
        
        // Línea separadora
        doc.setFontSize(8);
        doc.text(separatorLine, centerX, y, { align: 'center' });
        y += lineHeight;
        
        // Forma de pago
        doc.setFontSize(9);
        doc.text('Forma de pago:', leftX, y);
        y += lineHeight;
        doc.setFont('courier', 'bold');
        doc.text(paymentMethod, centerX, y, { align: 'center' });
        doc.setFont('courier', 'normal');
        y += lineHeight + 2;
        
        // Línea separadora
        doc.setFontSize(8);
        doc.text(separatorLine, centerX, y, { align: 'center' });
        y += lineHeight;
        
        // Estado
        doc.setFontSize(9);
        doc.text('Estado:', leftX, y);
        doc.setFont('courier', 'bold');
        
        // Color según estado
        if (status === 'Pagado') {
            doc.setTextColor(0, 128, 0);
        } else if (status === 'Pendiente') {
            doc.setTextColor(255, 165, 0);
        } else if (status === 'Cancelado') {
            doc.setTextColor(255, 0, 0);
        }
        
        doc.text(status, rightX, y, { align: 'right' });
        doc.setTextColor(0, 0, 0);
        doc.setFont('courier', 'normal');
        y += lineHeight + 3;
        
        // Mensaje final
        doc.setFontSize(8);
        doc.text('¡Gracias por su compra!', centerX, y, { align: 'center' });
        y += lineHeight;
        doc.text('Conserve este ticket', centerX, y, { align: 'center' });
        
        // Guardar número de ticket
        saveTicketNumber(ticketNumber);
        
        // Descargar PDF
        const fileName = `Ticket_${String(ticketNumber).padStart(6, '0')}.pdf`;
        doc.save(fileName);
        
        alertWithSound('✅ Comprobante generado exitosamente');
        hideReceiptForm();
        
    } catch (error) {
        console.error('Error al generar comprobante:', error);
        
        // Mensaje de error más específico
        let errorMessage = '❌ Error al generar el comprobante';
        
        if (error.message) {
            errorMessage += ': ' + error.message;
        }
        
        alertWithSound(errorMessage);
    }
}
// ========== NUEVAS FUNCIONES: FECHA LÍMITE Y VALIDEZ ==========

// Calcular días restantes de una promoción
function calculateDaysRemaining(endDate) {
    if (!endDate) return null;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const end = new Date(endDate);
    end.setHours(0, 0, 0, 0);
    
    const diffTime = end - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return diffDays;
}

// Verificar si la promoción está vigente
function isPromotionValid() {
    if (!discountConfig.startDate || !discountConfig.endDate) {
        return true; // Si no hay fechas, está siempre vigente
    }
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const start = new Date(discountConfig.startDate);
    start.setHours(0, 0, 0, 0);
    
    const end = new Date(discountConfig.endDate);
    end.setHours(23, 59, 59, 999);
    
    return today >= start && today <= end;
}

// Verificar validez de promociones y desactivar si venció
function checkPromotionValidity() {
    if (!discountConfig.active) return;
    
    if (discountConfig.endDate && !isPromotionValid()) {
        // La promoción venció
        discountConfig.active = false;
        localStorage.setItem('discountConfig', JSON.stringify(discountConfig));
        
        // Actualizar UI si está en admin
        if (isAdminLoggedIn) {
            const activeCheckbox = document.getElementById('discount-active');
            if (activeCheckbox) {
                activeCheckbox.checked = false;
            }
            updateDiscountPreview();
            renderProducts();
            renderAdminProducts();
            
            // Mostrar notificación
            alertWithSound(`⏰ La promoción "${discountConfig.event}" ha finalizado automáticamente.`);
        }
    }
}

// Actualizar estado de validez en el formulario
function updateValidityStatus() {
    const statusDiv = document.getElementById('validity-status');
    if (!statusDiv) return;
    
    const startDate = document.getElementById('discount-start-date').value;
    const endDate = document.getElementById('discount-end-date').value;
    
    if (!startDate || !endDate) {
        statusDiv.innerHTML = `
            <div class="validity-info">
                <span class="validity-icon">ℹ️</span>
                <span>Define las fechas de inicio y fin para establecer la vigencia</span>
            </div>
        `;
        return;
    }
    
    const daysRemaining = calculateDaysRemaining(endDate);
    const start = new Date(startDate);
    const end = new Date(endDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);
    
    // Validar que la fecha de fin sea posterior a la de inicio
    if (end < start) {
        statusDiv.innerHTML = `
            <div class="validity-error">
                <span class="validity-icon">❌</span>
                <span>La fecha de fin debe ser posterior a la fecha de inicio</span>
            </div>
        `;
        return;
    }
    
    // Promoción futura
    if (today < start) {
        const daysUntilStart = Math.ceil((start - today) / (1000 * 60 * 60 * 24));
        statusDiv.innerHTML = `
            <div class="validity-pending">
                <span class="validity-icon">⏳</span>
                <span>Promoción programada - Comienza en ${daysUntilStart} día${daysUntilStart !== 1 ? 's' : ''}</span>
            </div>
        `;
        return;
    }
    
    // Promoción vencida
    if (daysRemaining < 0) {
        statusDiv.innerHTML = `
            <div class="validity-expired">
                <span class="validity-icon">❌</span>
                <span>La promoción finalizó el ${new Date(endDate).toLocaleDateString('es-AR')}</span>
                <button onclick="renewPromotion()" class="btn-renew">🔄 Renovar</button>
            </div>
        `;
        return;
    }
    
    // Promoción vigente
    const totalDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
    const elapsedDays = Math.ceil((today - start) / (1000 * 60 * 60 * 24));
    const progressPercent = (elapsedDays / totalDays) * 100;
    
    let statusClass = 'validity-active';
    let icon = '✅';
    let message = `ACTIVA - Quedan ${daysRemaining} día${daysRemaining !== 1 ? 's' : ''}`;
    
    // Alerta si quedan 3 días o menos
    if (daysRemaining <= 3 && daysRemaining > 0) {
        statusClass = 'validity-warning';
        icon = '⚠️';
        message = `ACTIVA - Quedan ${daysRemaining} día${daysRemaining !== 1 ? 's' : ''} (¡Por vencer!)`;
    } else if (daysRemaining === 0) {
        statusClass = 'validity-warning';
        icon = '⚠️';
        message = 'ACTIVA - ¡Último día!';
    }
    
    statusDiv.innerHTML = `
        <div class="${statusClass}">
            <div class="validity-header">
                <span class="validity-icon">${icon}</span>
                <span class="validity-message">${message}</span>
            </div>
            <div class="validity-progress-bar">
                <div class="validity-progress-fill" style="width: ${progressPercent}%"></div>
            </div>
            <div class="validity-dates">
                Desde: ${new Date(startDate).toLocaleDateString('es-AR')} • 
                Hasta: ${new Date(endDate).toLocaleDateString('es-AR')}
            </div>
        </div>
    `;
}

// Renovar promoción (extender fecha de fin)
function renewPromotion() {
    const today = new Date().toISOString().split('T')[0];
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const nextWeekStr = nextWeek.toISOString().split('T')[0];
    
    document.getElementById('discount-start-date').value = today;
    document.getElementById('discount-end-date').value = nextWeekStr;
    
    updateDiscountPreview();
    alertWithSound('✅ Fechas renovadas. No olvides guardar los cambios.');
}

// ========== NUEVAS FUNCIONES: BUSCADOR DE PRODUCTOS ==========

// Filtrar productos en la lista de administración
function filterAdminProducts() {
    const searchInput = document.getElementById('product-search-input');
    const categoryFilter = document.getElementById('product-filter-category');
    const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';
    const selectedCategory = categoryFilter ? categoryFilter.value : 'todos';
    
    // Si no hay búsqueda ni filtro, mostrar todos
    if (searchTerm === '' && selectedCategory === 'todos') {
        renderAdminProducts();
        updateSearchResultsCount(products.length, products.length);
        return;
    }
    
    // Filtrar productos por nombre y categoría
    const filteredProducts = products.filter(product => {
        const matchesSearch = searchTerm === '' || product.name.toLowerCase().includes(searchTerm);
        const matchesCategory = selectedCategory === 'todos' || product.category === selectedCategory;
        
        return matchesSearch && matchesCategory;
    });
    
    renderAdminProducts(filteredProducts);
    updateSearchResultsCount(filteredProducts.length, products.length);
}

// Limpiar búsqueda
function clearProductSearch() {
    const searchInput = document.getElementById('product-search-input');
    const categoryFilter = document.getElementById('product-filter-category');
    
    if (searchInput) searchInput.value = '';
    if (categoryFilter) categoryFilter.value = 'todos';
    
    filterAdminProducts();
}

// Actualizar contador de resultados
function updateSearchResultsCount(showing, total) {
    const countDiv = document.getElementById('search-results-count');
    if (!countDiv) return;
    
    if (showing === total) {
        countDiv.innerHTML = `<span class="count-badge">📊 Mostrando ${total} producto${total !== 1 ? 's' : ''}</span>`;
    } else {
        countDiv.innerHTML = `<span class="count-badge count-filtered">🔍 Mostrando ${showing} de ${total} producto${total !== 1 ? 's' : ''}</span>`;
    }
}

// ========== NUEVA FUNCIÓN: CERRAR PANELES CON ESC ==========

function handleEscapeKey(event) {
    if (event.key === 'Escape' || event.keyCode === 27) {
        // Cerrar panel de administración
        const adminPanel = document.getElementById('admin-panel');
        if (adminPanel && !adminPanel.classList.contains('hidden')) {
            toggleAdminPanel();
            return;
        }
        
        // Cerrar panel de ventas
        const salesModal = document.getElementById('sales-panel');
        if (salesModal && salesModal.style.display === 'flex') {
            toggleSalesPanel();
            return;
        }
        
        // Cerrar formulario de comprobante
        const receiptModal = document.getElementById('receipt-modal');
        if (receiptModal && receiptModal.style.display === 'flex') {
            hideReceiptForm();
            return;
        }
        
        // Cerrar formulario de login
        const loginModal = document.getElementById('login-modal');
        if (loginModal && loginModal.style.display === 'flex') {
            hideLoginForm();
            return;
        }
        
        // Cerrar carrito
        const cartSidebar = document.getElementById('cart-sidebar');
        if (cartSidebar && cartSidebar.classList.contains('active')) {
            toggleCart(false);
            return;
        }
    }
}

// ========== ACTUALIZACIÓN DE FUNCIONES EXISTENTES ==========

// Actualizar la función updateDiscountPreview para incluir validez
const originalUpdateDiscountPreview = updateDiscountPreview;
updateDiscountPreview = function() {
    if (originalUpdateDiscountPreview) {
        originalUpdateDiscountPreview();
    }
    
    const eventSelect = document.getElementById('discount-event');
    const percentageInput = document.getElementById('discount-percentage');
    const activeCheckbox = document.getElementById('discount-active');
    const startDateInput = document.getElementById('discount-start-date');
    const endDateInput = document.getElementById('discount-end-date');
    
    const previewEmoji = document.getElementById('preview-emoji');
    const previewText = document.getElementById('preview-text');
    const previewEvent = document.getElementById('preview-event');
    const previewPrice = document.getElementById('preview-price');
    
    if (!eventSelect || !percentageInput) return;
    
    const selectedValue = eventSelect.value;
    const percentage = parseInt(percentageInput.value) || 10;
    const isActive = activeCheckbox ? activeCheckbox.checked : false;
    
    if (selectedValue) {
        const [eventName, emoji] = selectedValue.split('|');
        if (previewEmoji) previewEmoji.textContent = emoji;
        if (previewText) previewText.textContent = `${percentage}% OFF`;
        
        // Agregar días restantes si hay fecha de fin
        let eventText = eventName;
        if (endDateInput && endDateInput.value) {
            const daysRemaining = calculateDaysRemaining(endDateInput.value);
            if (daysRemaining !== null && daysRemaining >= 0) {
                eventText += ` • ${daysRemaining}d`;
            }
        }
        if (previewEvent) previewEvent.textContent = eventText;
        
        // Calcular precio de ejemplo
        const examplePrice = 10000;
        const discountedPrice = examplePrice * (1 - percentage / 100);
        if (previewPrice) previewPrice.textContent = `$${formatPrice(discountedPrice)}`;
    } else {
        if (previewEmoji) previewEmoji.textContent = '🎉';
        if (previewText) previewText.textContent = `${percentage}% OFF`;
        if (previewEvent) previewEvent.textContent = 'Selecciona una fecha especial';
        
        const examplePrice = 10000;
        const discountedPrice = examplePrice * (1 - percentage / 100);
        if (previewPrice) previewPrice.textContent = `$${formatPrice(discountedPrice)}`;
    }
    
    // Actualizar estado de validez
    updateValidityStatus();
};

// Actualizar saveDiscountConfig para incluir fechas
const originalSaveDiscountConfig = saveDiscountConfig;
saveDiscountConfig = function() {
    const eventSelect = document.getElementById('discount-event');
    const percentageInput = document.getElementById('discount-percentage');
    const activeCheckbox = document.getElementById('discount-active');
    const startDateInput = document.getElementById('discount-start-date');
    const endDateInput = document.getElementById('discount-end-date');
    
    const selectedValue = eventSelect.value;
    const percentage = parseInt(percentageInput.value);
    const startDate = startDateInput.value;
    const endDate = endDateInput.value;
    
    if (!selectedValue) {
        alertWithSound('⚠️ Por favor selecciona una fecha especial');
        return;
    }
    
    if (!percentage || percentage < 1 || percentage > 99) {
        alertWithSound('⚠️ El porcentaje debe estar entre 1% y 99%');
        return;
    }
    
    // Validar fechas si están definidas
    if (startDate && endDate) {
        const start = new Date(startDate);
        const end = new Date(endDate);
        
        if (end < start) {
            alertWithSound('⚠️ La fecha de fin debe ser posterior a la fecha de inicio');
            return;
        }
    }
    
    const [eventName, emoji] = selectedValue.split('|');
    
    discountConfig = {
        active: activeCheckbox.checked,
        event: eventName,
        emoji: emoji,
        percentage: percentage,
        startDate: startDate,
        endDate: endDate
    };
    
    // Verificar validez antes de guardar
    if (discountConfig.active && !isPromotionValid()) {
        alertWithSound('⚠️ No puedes activar una promoción que no está dentro de su periodo de vigencia');
        return;
    }
    
    localStorage.setItem('discountConfig', JSON.stringify(discountConfig));
    
    // Actualizar productos y UI
    renderProducts();
    renderAdminProducts();
    updatePromotionStatus();
    
    alertWithSound('✅ Configuración de descuento guardada');
};

// Actualizar loadDiscountConfig para cargar fechas
const originalLoadDiscountConfig = loadDiscountConfig;
loadDiscountConfig = function() {
    const saved = localStorage.getItem('discountConfig');
    if (saved) {
        // ⚠️ PROTECCIÓN: try-catch para prevenir crash si localStorage está corrupto
        try {
            discountConfig = JSON.parse(saved);
        } catch (error) {
            console.error('❌ Error al cargar configuración de descuento (override):', error);
            // Resetear a valores por defecto si hay error
            discountConfig = {
                active: false,
                event: '',
                emoji: '🎉',
                percentage: 10,
                startDate: '',
                endDate: ''
            };
            // Limpiar el dato corrupto
            localStorage.removeItem('discountConfig');
        }
        
        // Restaurar valores en el formulario
        const eventSelect = document.getElementById('discount-event');
        const percentageInput = document.getElementById('discount-percentage');
        const activeCheckbox = document.getElementById('discount-active');
        const startDateInput = document.getElementById('discount-start-date');
        const endDateInput = document.getElementById('discount-end-date');
        
        if (eventSelect && discountConfig.event) {
            const options = eventSelect.querySelectorAll('option');
            options.forEach(option => {
                if (option.value.startsWith(discountConfig.event)) {
                    eventSelect.value = option.value;
                }
            });
        }
        
        if (percentageInput) {
            percentageInput.value = discountConfig.percentage;
        }
        
        if (activeCheckbox) {
            activeCheckbox.checked = discountConfig.active;
        }
        
        if (startDateInput && discountConfig.startDate) {
            startDateInput.value = discountConfig.startDate;
        }
        
        if (endDateInput && discountConfig.endDate) {
            endDateInput.value = discountConfig.endDate;
        }
    }
};

// Actualizar renderAdminProducts para aceptar productos filtrados
const originalRenderAdminProducts = renderAdminProducts;
renderAdminProducts = function(productsToRender = null) {
    const container = document.getElementById('admin-products-container');
    if (!container) return;
    
    const productsList = productsToRender || products;
    
    if (productsList.length === 0) {
        if (productsToRender && products.length > 0) {
            // Hay productos pero no coinciden con la búsqueda
            container.innerHTML = `
                <div class="no-results">
                    <span style="font-size: 48px;">🔍</span>
                    <p style="color: #666; margin-top: 10px;">No se encontraron productos</p>
                    <button onclick="clearProductSearch()" class="btn-secondary" style="margin-top: 15px;">
                        Limpiar búsqueda
                    </button>
                </div>
            `;
        } else {
            container.innerHTML = '<p style="text-align: center; color: #999; padding: 20px;">No hay productos creados aún</p>';
        }
        
        // Actualizar contador
        updateSearchResultsCount(productsList.length, products.length);
        return;
    }
    
    container.innerHTML = productsList.map(product => {
        const hasProductDiscount = hasDiscount(product);
        const originalPrice = product.price;
        const discountedPrice = calculateDiscountedPrice(originalPrice);
        
        return `
            <div class="admin-product-item">
                <img src="${product.image}" alt="${product.name}" class="admin-product-img">
                <div class="admin-product-info">
                    <h4>${capitalizeText(product.name)}</h4>
                    <p class="admin-product-price">
                        ${hasProductDiscount ? `
                            <span class="original-price-small">$${formatPrice(originalPrice)}</span>
                            <span class="discounted-price-small">$${formatPrice(discountedPrice)}</span>
                            <span class="discount-badge-small">${discountConfig.emoji} ${discountConfig.percentage}% OFF</span>
                        ` : `
                            <span>$${formatPrice(originalPrice)}</span>
                        `}
                    </p>
                    <p class="admin-product-stock">Stock: ${product.stock}</p>
                </div>
                <div class="admin-product-actions">
                    <button class="btn-edit-small" onclick="editProduct(${product.id})" title="Editar">✏️</button>
                    <button class="btn-delete-small" onclick="deleteProduct(${product.id})" title="Eliminar">🗑️</button>
                    ${discountConfig.active ? `
                        <button 
                            class="btn-discount-small ${hasProductDiscount ? 'active' : ''}" 
                            onclick="toggleProductDiscount(${product.id})"
                            title="${hasProductDiscount ? 'Quitar descuento' : 'Aplicar descuento'}"
                        >
                            ${hasProductDiscount ? '❌' : '🎁'}
                        </button>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');
    
    // Actualizar contador
    updateSearchResultsCount(productsList.length, products.length);
};

// Actualizar updatePromotionStatus para mostrar días restantes
const originalUpdatePromotionStatus = updatePromotionStatus;
updatePromotionStatus = function() {
    const statusDiv = document.getElementById('promotion-status');
    if (!statusDiv) return;
    
    if (discountConfig.active && discountConfig.event) {
        let daysInfo = '';
        if (discountConfig.endDate) {
            const daysRemaining = calculateDaysRemaining(discountConfig.endDate);
            if (daysRemaining !== null) {
                if (daysRemaining > 0) {
                    daysInfo = ` (${daysRemaining} día${daysRemaining !== 1 ? 's' : ''} restante${daysRemaining !== 1 ? 's' : ''})`;
                } else if (daysRemaining === 0) {
                    daysInfo = ' (¡Último día!)';
                } else {
                    daysInfo = ' (Vencida)';
                }
            }
        }
        
        statusDiv.innerHTML = `
            <div class="promo-active-banner">
                <span class="promo-icon">${discountConfig.emoji}</span>
                <span class="promo-text">Promoción activa: <strong>${discountConfig.event} - ${discountConfig.percentage}% OFF${daysInfo}</strong></span>
            </div>
        `;
    } else {
        statusDiv.innerHTML = `
            <div class="promo-inactive-banner">
                <span class="promo-text">⭕ No hay promoción activa</span>
            </div>
        `;
    }
};

// ========== FUNCIÓN DE BÚSQUEDA Y FILTRADO DE PRODUCTOS ==========

// ========== GESTIÓN DE NAVEGACIÓN HACIA ATRÁS Y CIERRE DE PANELES ==========

// Función para agregar un panel al historial
function pushPanelState(panelName) {
    if (!openPanels.includes(panelName)) {
        openPanels.push(panelName);
        history.pushState({ panel: panelName }, '', '');
    }
}

// Función para remover un panel del historial
function popPanelState(panelName) {
    const index = openPanels.indexOf(panelName);
    if (index > -1) {
        openPanels.splice(index, 1);
    }
}

// Función para sincronizar historial cuando se cierra manualmente un panel
function syncHistoryOnManualClose(panelName) {
    // Verificar si este panel está en el array de paneles abiertos
    if (openPanels.includes(panelName)) {
        // Si está en el array, significa que tiene un estado en el historial
        // Retrocedemos en el historial para mantener la sincronización
        if (openPanels.length > 0 && openPanels[openPanels.length - 1] === panelName) {
            // Solo retrocedemos si es el último panel abierto
            history.back();
        } else {
            // Si no es el último, solo removemos del array sin retroceder
            popPanelState(panelName);
        }
    }
}

// Manejar el botón atrás del navegador
function handleBackNavigation(event) {
    if (openPanels.length > 0) {
        const lastPanel = openPanels[openPanels.length - 1];
        closePanel(lastPanel, true); // true = viene de popstate
    }
}

// Cerrar panel específico
function closePanel(panelName, fromPopstate = false) {
    switch(panelName) {
        case 'admin-panel':
            const adminPanel = document.getElementById('admin-panel');
            if (!adminPanel) return;
            
            const adminPanelFloating = adminPanel.closest('.admin-panel-floating');
            if (!adminPanelFloating) return;
            
            adminPanel.classList.add('hidden');
            adminPanelFloating.classList.remove('active');
            
            // Resetear formulario
            const productForm = document.getElementById('product-form');
            const imagePreview = document.getElementById('image-preview');
            const tabProductsH3 = document.querySelector('#tab-products h3');
            const productImage = document.getElementById('product-image');
            
            if (productForm) productForm.reset();
            if (imagePreview) imagePreview.innerHTML = '';
            if (productForm) delete productForm.dataset.editingId;
            if (tabProductsH3) tabProductsH3.textContent = 'Nuevo Producto';
            if (productImage) productImage.setAttribute('required', 'required');
            break;
            
        case 'sales-panel':
            const salesPanel = document.getElementById('sales-panel');
            if (salesPanel) salesPanel.style.display = 'none';
            break;
            
        case 'cart':
            const sidebar = document.getElementById('cart-sidebar');
            const overlay = document.getElementById('overlay');
            if (sidebar) sidebar.classList.remove('active');
            if (overlay) overlay.classList.remove('active');
            break;
            
        case 'login-modal':
            const loginModal = document.getElementById('login-modal');
            const loginForm = document.getElementById('login-form');
            const adminUsername = document.getElementById('admin-username');
            const adminPassword = document.getElementById('admin-password');
            const loginError = document.getElementById('login-error');
            
            if (loginModal) loginModal.style.display = 'none';
            if (loginForm) loginForm.style.display = 'none';
            if (adminUsername) adminUsername.value = '';
            if (adminPassword) adminPassword.value = '';
            if (loginError) loginError.textContent = '';
            break;
            
        case 'receipt-modal':
            const receiptModal = document.getElementById('receipt-modal');
            if (receiptModal) receiptModal.style.display = 'none';
            break;
    }
    
    // Si viene de popstate, solo removemos del array
    // Si NO viene de popstate (clic fuera o ESC), sincronizamos con historial
    if (fromPopstate) {
        popPanelState(panelName);
    } else {
        syncHistoryOnManualClose(panelName);
    }
}

// Función para detectar clics fuera del panel
function setupPanelClickOutside() {
    // Panel de administración
    const adminPanelFloating = document.querySelector('.admin-panel-floating');
    if (adminPanelFloating) {
        adminPanelFloating.addEventListener('click', function(e) {
            if (e.target === adminPanelFloating && adminPanelFloating.classList.contains('active')) {
                closePanel('admin-panel');
            }
        });
    }
    
    // Panel de ventas
    const salesPanel = document.getElementById('sales-panel');
    if (salesPanel) {
        salesPanel.addEventListener('click', function(e) {
            if (e.target === salesPanel) {
                closePanel('sales-panel');
            }
        });
    }
    
    // Modal de login
    const loginModal = document.getElementById('login-modal');
    if (loginModal) {
        loginModal.addEventListener('click', function(e) {
            if (e.target === loginModal) {
                closePanel('login-modal');
            }
        });
    }
    
    // Modal de recibo
    const receiptModal = document.getElementById('receipt-modal');
    if (receiptModal) {
        receiptModal.addEventListener('click', function(e) {
            if (e.target === receiptModal) {
                closePanel('receipt-modal');
            }
        });
    }
}

// setupPanelClickOutside() se llama desde el DOMContentLoaded principal