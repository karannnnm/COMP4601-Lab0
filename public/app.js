// Product elements
const searchForm = document.getElementById('search-form');
const searchName = document.getElementById('search-name');
const searchInStock = document.getElementById('search-instock');
const showAllBtn = document.getElementById('show-all-btn');
const productsList = document.getElementById('products-list');

const createForm = document.getElementById('create-form');
const createResult = document.getElementById('create-result');

const viewForm = document.getElementById('view-form');
const viewResult = document.getElementById('view-result');

const reviewForm = document.getElementById('review-form');
const reviewResult = document.getElementById('review-result');

const reviewsForm = document.getElementById('reviews-form');
const reviewsResult = document.getElementById('reviews-result');

// Order elements
const orderForm = document.getElementById('order-form');
const orderResult = document.getElementById('order-result');
const orderItemsContainer = document.getElementById('order-items-container');
const addItemBtn = document.getElementById('add-item-btn');
const refreshOrdersBtn = document.getElementById('refresh-orders-btn');
const ordersList = document.getElementById('orders-list');
const viewOrderForm = document.getElementById('view-order-form');
const viewOrderResult = document.getElementById('view-order-result');

// Tab elements
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

// Store products for order dropdown
let allProducts = [];

// Helper function to display results
function showResult(element, content, isError = false, isSuccess = false) {
    element.classList.remove('error', 'success');
    element.classList.add('show');
    
    if (isError) {
        element.classList.add('error');
    } else if (isSuccess) {
        element.classList.add('success');
    }
    
    if (typeof content === 'string' && content.startsWith('<!DOCTYPE')) {
        // HTML content - display in iframe
        element.innerHTML = `<iframe srcdoc="${content.replace(/"/g, '&quot;')}"></iframe>`;
    } else if (typeof content === 'object') {
        element.innerHTML = `<pre>${JSON.stringify(content, null, 2)}</pre>`;
    } else {
        element.innerHTML = `<pre>${content}</pre>`;
    }
}
function renderProducts(products) {
    if (products.length === 0) {
        productsList.innerHTML = '<div class="no-products">No products found.</div>';
        return;
    }
    
    productsList.innerHTML = products.map(product => {
        const avgRating = product.reviews && product.reviews.length > 0
            ? (product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.reviews.length).toFixed(1)
            : 'N/A';
        
        return `
            <div class="product-item">
                <h3>${escapeHtml(product.name)}</h3>
                <div class="price">$${product.price}</div>
                <div class="details">
                    <p><strong>ID:</strong> ${product.id}</p>
                    <p><strong>Dimensions:</strong> ${product.dimensions.x} x ${product.dimensions.y} x ${product.dimensions.z}</p>
                    <p><strong>Stock:</strong> <span class="${product.stock > 0 ? 'in-stock' : 'out-of-stock'}">
                        ${product.stock > 0 ? `${product.stock} units` : 'Out of stock'}
                    </span></p>
                    <p><strong>Rating:</strong> ${avgRating}/10 (${product.reviews ? product.reviews.length : 0} reviews)</p>
                </div>
            </div>
        `;
    }).join('');
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Load all products
async function loadProducts(params = {}) {
    try {
        productsList.classList.add('loading');
        
        const queryParams = new URLSearchParams();
        if (params.name) queryParams.append('name', params.name);
        if (params.inStock) queryParams.append('inStock', 'true');
        
        const url = '/products' + (queryParams.toString() ? '?' + queryParams.toString() : '');
        const response = await fetch(url);
        const products = await response.json();
        
        renderProducts(products);
    } catch (error) {
        productsList.innerHTML = `<div class="no-products">Error loading products: ${error.message}</div>`;
    } finally {
        productsList.classList.remove('loading');
    }
}

// Quick view functions (called from product cards)
async function quickView(id) {
    document.getElementById('view-id').value = id;
    document.getElementById('view-format').value = 'json';
    viewForm.dispatchEvent(new Event('submit'));
}

async function quickViewHTML(id) {
    document.getElementById('view-id').value = id;
    document.getElementById('view-format').value = 'html';
    viewForm.dispatchEvent(new Event('submit'));
}

// Event Listeners

// Search form
searchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await loadProducts({
        name: searchName.value.trim(),
        inStock: searchInStock.checked
    });
});

// Show all button
showAllBtn.addEventListener('click', async () => {
    searchName.value = '';
    searchInStock.checked = false;
    await loadProducts();
});

// Create product form
createForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const product = {
        name: document.getElementById('create-name').value.trim(),
        price: parseFloat(document.getElementById('create-price').value),
        dimensions: {
            x: parseInt(document.getElementById('create-dim-x').value),
            y: parseInt(document.getElementById('create-dim-y').value),
            z: parseInt(document.getElementById('create-dim-z').value)
        },
        stock: parseInt(document.getElementById('create-stock').value)
    };
    
    try {
        const response = await fetch('/products', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(product)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showResult(createResult, data, false, true);
            createForm.reset();
            // Refresh products list
            await loadProducts();
        } else {
            showResult(createResult, data, true);
        }
    } catch (error) {
        showResult(createResult, { error: error.message }, true);
    }
});

// View product form
viewForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const id = document.getElementById('view-id').value;
    const format = document.getElementById('view-format').value;
    
    try {
        const headers = {};
        if (format === 'html') {
            headers['Accept'] = 'text/html';
        } else {
            headers['Accept'] = 'application/json';
        }
        
        const response = await fetch(`/products/${id}`, { headers });
        
        if (format === 'html') {
            const html = await response.text();
            if (response.ok) {
                showResult(viewResult, html);
            } else {
                showResult(viewResult, JSON.parse(html), true);
            }
        } else {
            const data = await response.json();
            if (response.ok) {
                showResult(viewResult, data);
            } else {
                showResult(viewResult, data, true);
            }
        }
    } catch (error) {
        showResult(viewResult, { error: error.message }, true);
    }
});

// Add review form
reviewForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const productId = document.getElementById('review-product-id').value;
    const rating = parseInt(document.getElementById('review-rating').value);
    
    try {
        const response = await fetch(`/products/${productId}/reviews`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ rating })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showResult(reviewResult, { message: 'Review added successfully!', review: data }, false, true);
            reviewForm.reset();
            // Refresh products list
            await loadProducts();
        } else {
            showResult(reviewResult, data, true);
        }
    } catch (error) {
        showResult(reviewResult, { error: error.message }, true);
    }
});

// View reviews form
reviewsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const productId = document.getElementById('reviews-product-id').value;
    const format = document.getElementById('reviews-format').value;
    
    try {
        const headers = {};
        if (format === 'html') {
            headers['Accept'] = 'text/html';
        } else {
            headers['Accept'] = 'application/json';
        }
        
        const response = await fetch(`/products/${productId}/reviews`, { headers });
        
        if (format === 'html') {
            const html = await response.text();
            if (response.ok) {
                showResult(reviewsResult, html);
            } else {
                showResult(reviewsResult, JSON.parse(html), true);
            }
        } else {
            const data = await response.json();
            if (response.ok) {
                showResult(reviewsResult, data);
            } else {
                showResult(reviewsResult, data, true);
            }
        }
    } catch (error) {
        showResult(reviewsResult, { error: error.message }, true);
    }
});

// ==================== TAB SWITCHING ====================
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const targetTab = btn.dataset.tab;
        
        // Update active button
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        // Update active content
        tabContents.forEach(content => {
            content.classList.remove('active');
            if (content.id === `${targetTab}-tab`) {
                content.classList.add('active');
            }
        });
        
        // Load orders when switching to orders tab
        if (targetTab === 'orders') {
            loadOrders();
            populateProductDropdowns();
        }
    });
});

// ==================== ORDER FUNCTIONS ====================

// Populate product dropdowns for order form
async function populateProductDropdowns() {
    try {
        const response = await fetch('/products');
        allProducts = await response.json();
        
        document.querySelectorAll('.order-product-select').forEach(select => {
            const currentValue = select.value;
            select.innerHTML = '<option value="">-- Select Product --</option>';
            
            allProducts.forEach(product => {
                const option = document.createElement('option');
                option.value = product.id;
                option.textContent = `${product.name} - $${product.price} (Stock: ${product.stock})`;
                option.disabled = product.stock === 0;
                select.appendChild(option);
            });
            
            if (currentValue) {
                select.value = currentValue;
            }
        });
    } catch (error) {
        console.error('Error loading products for dropdown:', error);
    }
}

// Add new order item row
addItemBtn.addEventListener('click', () => {
    const newRow = document.createElement('div');
    newRow.className = 'order-item-row';
    newRow.innerHTML = `
        <select class="order-product-select" required>
            <option value="">-- Select Product --</option>
        </select>
        <input type="number" class="order-quantity" min="1" value="1" placeholder="Qty" required>
        <button type="button" class="btn btn-remove" onclick="removeOrderItem(this)">Remove</button>
    `;
    orderItemsContainer.appendChild(newRow);
    populateProductDropdowns();
});

// Remove order item row
function removeOrderItem(button) {
    const rows = orderItemsContainer.querySelectorAll('.order-item-row');
    if (rows.length > 1) {
        button.parentElement.remove();
    } else {
        showResult(orderResult, { error: 'Order must have at least one item' }, true);
    }
}

// Submit order
orderForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const customerName = document.getElementById('order-customer').value.trim();
    const itemRows = orderItemsContainer.querySelectorAll('.order-item-row');
    
    const items = [];
    itemRows.forEach(row => {
        const productId = parseInt(row.querySelector('.order-product-select').value);
        const quantity = parseInt(row.querySelector('.order-quantity').value);
        
        if (productId && quantity > 0) {
            items.push({ productId, quantity });
        }
    });
    
    if (items.length === 0) {
        showResult(orderResult, { error: 'Please select at least one product' }, true);
        return;
    }
    
    try {
        const response = await fetch('/orders', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ customerName, items })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showResult(orderResult, { 
                message: 'Order placed successfully!', 
                order: data 
            }, false, true);
            orderForm.reset();
            // Reset to single item row
            orderItemsContainer.innerHTML = `
                <div class="order-item-row">
                    <select class="order-product-select" required>
                        <option value="">-- Select Product --</option>
                    </select>
                    <input type="number" class="order-quantity" min="1" value="1" placeholder="Qty" required>
                    <button type="button" class="btn btn-remove" onclick="removeOrderItem(this)">Remove</button>
                </div>
            `;
            populateProductDropdowns();
            loadOrders();
            // Refresh products to show updated stock
            loadProducts();
        } else {
            showResult(orderResult, data, true);
        }
    } catch (error) {
        showResult(orderResult, { error: error.message }, true);
    }
});

// Load all orders
async function loadOrders() {
    try {
        const response = await fetch('/orders');
        const orders = await response.json();
        
        if (orders.length === 0) {
            ordersList.innerHTML = '<p class="no-orders">No orders yet. Create one above!</p>';
            return;
        }
        
        ordersList.innerHTML = orders.map(order => `
            <div class="order-item">
                <h3>
                    <span>Order #${order.id}</span>
                    <span class="order-total">$${order.totalAmount}</span>
                </h3>
                <div class="order-details">
                    <p><strong>Customer:</strong> ${escapeHtml(order.customerName)}</p>
                    <p><strong>Items:</strong> ${order.itemCount} product(s)</p>
                    <p><strong>Date:</strong> ${new Date(order.createdAt).toLocaleString()}</p>
                </div>
                <button class="btn btn-primary view-order-btn" onclick="viewOrderDetails(${order.id})">View Details</button>
            </div>
        `).join('');
    } catch (error) {
        ordersList.innerHTML = `<p class="no-orders">Error loading orders: ${error.message}</p>`;
    }
}

// View specific order details
async function viewOrderDetails(orderId) {
    document.getElementById('view-order-id').value = orderId;
    viewOrderForm.dispatchEvent(new Event('submit'));
}

// View order form submit
viewOrderForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const orderId = document.getElementById('view-order-id').value;
    
    try {
        const response = await fetch(`/orders/${orderId}`);
        const data = await response.json();
        
        if (response.ok) {
            // Format nice display
            const itemsHtml = data.items.map(item => `
                <div class="order-summary-item">
                    <span>${escapeHtml(item.productName)} x ${item.quantity}</span>
                    <span>$${item.subtotal}</span>
                </div>
            `).join('');
            
            const summaryHtml = `
                <div class="order-summary">
                    <h4>Order #${data.id} - ${escapeHtml(data.customerName)}</h4>
                    <p><strong>Date:</strong> ${new Date(data.createdAt).toLocaleString()}</p>
                    <hr style="margin: 0.5rem 0; border: none; border-top: 1px solid #c6f6d5;">
                    ${itemsHtml}
                    <div class="order-summary-total">
                        Total: $${data.totalAmount}
                    </div>
                </div>
            `;
            
            viewOrderResult.classList.remove('error', 'success');
            viewOrderResult.classList.add('show');
            viewOrderResult.innerHTML = summaryHtml;
        } else {
            showResult(viewOrderResult, data, true);
        }
    } catch (error) {
        showResult(viewOrderResult, { error: error.message }, true);
    }
});

// Refresh orders button
refreshOrdersBtn.addEventListener('click', () => {
    loadOrders();
    populateProductDropdowns();
});

// Initial load
loadProducts();
