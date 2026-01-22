const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Load initial products from products.json
let products = [];
try {
    const data = fs.readFileSync(path.join(__dirname, 'products.json'), 'utf8');
    products = JSON.parse(data);
    // Add empty reviews array to each product
    products = products.map(product => ({
        ...product,
        reviews: []
    }));
    console.log(`Loaded ${products.length} products from products.json`);
} catch (err) {
    console.error('Error loading products.json:', err.message);
    products = [];
}

function getNextProductId() {
    if (products.length === 0) return 0;
    return Math.max(...products.map(p => p.id)) + 1;
}

function findProductById(id) {
    return products.find(p => p.id === parseInt(id));
}

// Helper function to generate HTML for a product
function productToHTML(product) {
    const reviewsHTML = product.reviews.length > 0
        ? `<ul>${product.reviews.map((r, i) => `<li>Review ${i + 1}: ${r.rating}/10</li>`).join('')}</ul>`
        : '<p>No reviews yet.</p>';
    
    const avgRating = product.reviews.length > 0
        ? (product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.reviews.length).toFixed(1)
        : 'N/A';

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${product.name}</title>
    <style>
        body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }
        .product-card { border: 1px solid #ddd; border-radius: 8px; padding: 20px; }
        .product-name { color: #333; margin-bottom: 10px; }
        .product-price { font-size: 1.5em; color: #2e7d32; font-weight: bold; }
        .product-details { margin: 15px 0; }
        .product-details dt { font-weight: bold; color: #666; }
        .product-details dd { margin: 5px 0 10px 0; }
        .in-stock { color: #2e7d32; }
        .out-of-stock { color: #c62828; }
        a { color: #1976d2; }
    </style>
</head>
<body>
    <a href="/">&larr; Back to Products</a>
    <div class="product-card">
        <h1 class="product-name">${product.name}</h1>
        <p class="product-price">$${product.price}</p>
        <dl class="product-details">
            <dt>ID</dt>
            <dd>${product.id}</dd>
            <dt>Dimensions</dt>
            <dd>${product.dimensions.x} x ${product.dimensions.y} x ${product.dimensions.z}</dd>
            <dt>Stock</dt>
            <dd class="${product.stock > 0 ? 'in-stock' : 'out-of-stock'}">
                ${product.stock > 0 ? `${product.stock} units available` : 'Out of stock'}
            </dd>
            <dt>Average Rating</dt>
            <dd>${avgRating}</dd>
            <dt>Reviews (${product.reviews.length})</dt>
            <dd>${reviewsHTML}</dd>
        </dl>
    </div>
</body>
</html>`;
}

// Helper function to generate HTML for reviews
function reviewsToHTML(product) {
    const reviewsHTML = product.reviews.length > 0
        ? `<ul>${product.reviews.map((r, i) => `<li>Review ${i + 1}: ${r.rating}/10</li>`).join('')}</ul>`
        : '<p>No reviews yet.</p>';
    
    const avgRating = product.reviews.length > 0
        ? (product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.reviews.length).toFixed(1)
        : 'N/A';

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reviews for ${product.name}</title>
    <style>
        body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }
        h1 { color: #333; }
        .avg-rating { font-size: 1.2em; color: #666; margin-bottom: 20px; }
        ul { list-style: none; padding: 0; }
        li { background: #f5f5f5; padding: 10px 15px; margin: 5px 0; border-radius: 4px; }
        a { color: #1976d2; }
    </style>
</head>
<body>
    <a href="/">&larr; Back to Products</a>
    <h1>Reviews for ${product.name}</h1>
    <p class="avg-rating">Average Rating: ${avgRating}/10 (${product.reviews.length} reviews)</p>
    ${reviewsHTML}
</body>
</html>`;
}


//api endpoints

//   GET /products
//   - name: search by product name (case-insensitive partial match)
//   - inStock: 'true' to show only in-stock products, 'false' or omitted for all
app.get('/products', (req, res) => {
    const { name, inStock } = req.query;
    
    let result = [...products];
    
    if (name) {
        const searchTerm = name.toLowerCase();
        result = result.filter(p => p.name.toLowerCase().includes(searchTerm));
    }
    
    if (inStock === 'true') {
        result = result.filter(p => p.stock > 0);
    }
    
    res.json(result);
});

//   POST /products
//   - name: name of the product
//   - price: price of the product
//   - dimensions: dimensions of the product
//   - stock: stock of the product
app.post('/products', (req, res) => {
    const { name, price, dimensions, stock } = req.body;
    
    // Validate required fields
    if (!name || typeof name !== 'string') {
        return res.status(400).json({ error: 'Name is required and must be a string' });
    }
    if (price === undefined || typeof price !== 'number' || price < 0) {
        return res.status(400).json({ error: 'Price is required and must be a non-negative number' });
    }
    if (!dimensions || typeof dimensions.x !== 'number' || typeof dimensions.y !== 'number' || typeof dimensions.z !== 'number') {
        return res.status(400).json({ error: 'Dimensions (x, y, z) are required and must be numbers' });
    }
    if (stock === undefined || typeof stock !== 'number' || stock < 0 || !Number.isInteger(stock)) {
        return res.status(400).json({ error: 'Stock is required and must be a non-negative integer' });
    }
    
    const newProduct = {
        id: getNextProductId(),
        name: name.trim(),
        price,
        dimensions: {
            x: dimensions.x,
            y: dimensions.y,
            z: dimensions.z
        },
        stock,
        reviews: []
    };
    
    products.push(newProduct);
    
    // Return 201 Created with the new product and Location header
    res.status(201)
       .location(`/products/${newProduct.id}`)
       .json(newProduct);
});

//   GET /products/:id
//   - Get a specific product by ID
//   - Supports content negotiation: JSON (default) or HTML
app.get('/products/:id', (req, res) => {
    const product = findProductById(req.params.id);
    
    if (!product) {
        return res.status(404).json({ error: 'Product not found' });
    }
    
    // Content negotiation based on Accept header
    const acceptHeader = req.get('Accept') || '';
    
    if (acceptHeader.includes('text/html')) {
        res.type('html').send(productToHTML(product));
    } else {
        res.json(product);
    }
});

//   POST /products/:id/reviews
//   - Add a review for a specific product
//   - Request body: { rating: 1-10 }
app.post('/products/:id/reviews', (req, res) => {
    const product = findProductById(req.params.id);
    
    if (!product) {
        return res.status(404).json({ error: 'Product not found' });
    }
    
    const { rating } = req.body;
    
    // Validate rating
    if (rating === undefined || typeof rating !== 'number' || rating < 1 || rating > 10 || !Number.isInteger(rating)) {
        return res.status(400).json({ error: 'Rating is required and must be an integer between 1 and 10' });
    }
    
    const review = {
        rating,
        createdAt: new Date().toISOString()
    };
    
    product.reviews.push(review);
    
    // Return 201 Created
    res.status(201).json(review);
});



//   GET /products/:id/reviews
//   - Get all reviews for a specific product
//   - Supports content negotiation: JSON (default) or HTML
app.get('/products/:id/reviews', (req, res) => {
    const product = findProductById(req.params.id);
    
    if (!product) {
        return res.status(404).json({ error: 'Product not found' });
    }
    
    // Content negotiation based on Accept header
    const acceptHeader = req.get('Accept') || '';
    
    if (acceptHeader.includes('text/html')) {
        res.type('html').send(reviewsToHTML(product));
    } else {
        res.json({
            productId: product.id,
            productName: product.name,
            reviews: product.reviews,
            averageRating: product.reviews.length > 0
                ? product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.reviews.length
                : null
        });
    }
});


// Start server
//print the api endpoints
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`API Endpoints:`);
    console.log(`  GET    /products          - List/search products`);
    console.log(`  POST   /products          - Create a new product`);
    console.log(`  GET    /products/:id      - Get a product by ID`);
    console.log(`  POST   /products/:id/reviews - Add a review`);
    console.log(`  GET    /products/:id/reviews - Get reviews for a product`);
});
