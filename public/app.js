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

// Initial load
loadProducts();
