require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('Connected to MongoDB Atlas'))
    .catch(err => {
        console.error('MongoDB connection error:', err);
        process.exit(1);
    });

// Schemas
const productSchema = new mongoose.Schema({
    id: { type: Number, required: true, unique: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    dimensions: {
        x: { type: Number, required: true },
        y: { type: Number, required: true },
        z: { type: Number, required: true }
    },
    stock: { type: Number, required: true, default: 0 },
    reviews: [{
        rating: { type: Number, required: true, min: 1, max: 10 },
        createdAt: { type: Date, default: Date.now }
    }]
});

const orderSchema = new mongoose.Schema({
    id: { type: Number, required: true, unique: true },
    customerName: { type: String, required: true },
    items: [{
        productId: { type: Number, required: true },
        productName: { type: String, required: true },
        quantity: { type: Number, required: true },
        priceAtPurchase: { type: Number, required: true }
    }],
    totalAmount: { type: Number, required: true },
    createdAt: { type: Date, default: Date.now }
});

const Product = mongoose.model('Product', productSchema);
const Order = mongoose.model('Order', orderSchema);

// Seed database with initial products if empty
async function seedDatabase() {
    try {
        const count = await Product.countDocuments();
        if (count === 0) {
            const data = fs.readFileSync(path.join(__dirname, 'products.json'), 'utf8');
            const products = JSON.parse(data).map(p => ({ ...p, reviews: [] }));
            await Product.insertMany(products);
            console.log(`Seeded database with ${products.length} products`);
        } else {
            console.log(`Database already has ${count} products`);
        }
    } catch (err) {
        console.error('Error seeding database:', err.message);
    }
}

// Helper functions
async function getNextProductId() {
    const lastProduct = await Product.findOne().sort({ id: -1 });
    return lastProduct ? lastProduct.id + 1 : 0;
}

async function getNextOrderId() {
    const lastOrder = await Order.findOne().sort({ id: -1 });
    return lastOrder ? lastOrder.id + 1 : 1;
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


// ==================== PRODUCT ENDPOINTS ====================

//   GET /products
//   - name: search by product name (case-insensitive partial match)
//   - inStock: 'true' to show only in-stock products, 'false' or omitted for all
app.get('/products', async (req, res) => {
    try {
        const { name, inStock } = req.query;
        
        let query = {};
        
        if (name) {
            query.name = { $regex: name, $options: 'i' };
        }
        
        if (inStock === 'true') {
            query.stock = { $gt: 0 };
        }
        
        const products = await Product.find(query).select('-_id -__v');
        res.json(products);
    } catch (err) {
        res.status(500).json({ error: 'Server error', details: err.message });
    }
});

//   POST /products
//   - name: name of the product
//   - price: price of the product
//   - dimensions: dimensions of the product
//   - stock: stock of the product
app.post('/products', async (req, res) => {
    try {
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
        
        const newProduct = new Product({
            id: await getNextProductId(),
            name: name.trim(),
            price,
            dimensions: {
                x: dimensions.x,
                y: dimensions.y,
                z: dimensions.z
            },
            stock,
            reviews: []
        });
        
        await newProduct.save();
        
        // Return 201 Created with the new product and Location header
        const productObj = newProduct.toObject();
        delete productObj._id;
        delete productObj.__v;
        
        res.status(201)
           .location(`/products/${newProduct.id}`)
           .json(productObj);
    } catch (err) {
        res.status(500).json({ error: 'Server error', details: err.message });
    }
});

//   GET /products/:id
//   - Get a specific product by ID
//   - Supports content negotiation: JSON (default) or HTML
app.get('/products/:id', async (req, res) => {
    try {
        const product = await Product.findOne({ id: parseInt(req.params.id) }).select('-_id -__v');
        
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
    } catch (err) {
        res.status(500).json({ error: 'Server error', details: err.message });
    }
});

//   POST /products/:id/reviews
//   - Add a review for a specific product
//   - Request body: { rating: 1-10 }
app.post('/products/:id/reviews', async (req, res) => {
    try {
        const product = await Product.findOne({ id: parseInt(req.params.id) });
        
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
            createdAt: new Date()
        };
        
        product.reviews.push(review);
        await product.save();
        
        // Return 201 Created
        res.status(201).json({
            rating: review.rating,
            createdAt: review.createdAt.toISOString()
        });
    } catch (err) {
        res.status(500).json({ error: 'Server error', details: err.message });
    }
});

//   GET /products/:id/reviews
//   - Get all reviews for a specific product
//   - Supports content negotiation: JSON (default) or HTML
app.get('/products/:id/reviews', async (req, res) => {
    try {
        const product = await Product.findOne({ id: parseInt(req.params.id) }).select('-_id -__v');
        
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
    } catch (err) {
        res.status(500).json({ error: 'Server error', details: err.message });
    }
});


// ==================== ORDER ENDPOINTS ====================

//   POST /orders
//   - Create a new order
//   - Request body: { customerName: string, items: [{ productId: number, quantity: number }] }
app.post('/orders', async (req, res) => {
    try {
        const { customerName, items } = req.body;
        const errors = [];
        
        // Validate customer name
        if (!customerName || typeof customerName !== 'string' || customerName.trim() === '') {
            errors.push({ field: 'customerName', message: 'Purchaser name is required' });
        }
        
        // Validate items array
        if (!items || !Array.isArray(items) || items.length === 0) {
            errors.push({ field: 'items', message: 'Order must contain at least one item' });
        }
        
        if (errors.length > 0) {
            return res.status(409).json({ 
                error: 'Invalid order', 
                details: errors 
            });
        }
        
        // Validate each item and check stock
        const orderItems = [];
        let totalAmount = 0;
        
        for (const item of items) {
            // Validate item structure
            if (item.productId === undefined || item.productId === null || typeof item.productId !== 'number') {
                errors.push({ 
                    field: 'items', 
                    productId: item.productId,
                    message: 'Invalid product ID' 
                });
                continue;
            }
            
            if (!item.quantity || typeof item.quantity !== 'number' || item.quantity < 1 || !Number.isInteger(item.quantity)) {
                errors.push({ 
                    field: 'items', 
                    productId: item.productId,
                    message: 'Quantity must be a positive integer' 
                });
                continue;
            }
            
            // Check if product exists
            const product = await Product.findOne({ id: item.productId });
            
            if (!product) {
                errors.push({ 
                    field: 'items', 
                    productId: item.productId,
                    message: `Product with ID ${item.productId} does not exist` 
                });
                continue;
            }
            
            // Check if enough stock
            if (product.stock < item.quantity) {
                errors.push({ 
                    field: 'items', 
                    productId: item.productId,
                    productName: product.name,
                    message: `Insufficient stock for "${product.name}". Requested: ${item.quantity}, Available: ${product.stock}` 
                });
                continue;
            }
            
            // Add to order items
            orderItems.push({
                productId: product.id,
                productName: product.name,
                quantity: item.quantity,
                priceAtPurchase: product.price
            });
            
            totalAmount += product.price * item.quantity;
        }
        
        // If there are any errors, return 409 Conflict
        if (errors.length > 0) {
            return res.status(409).json({ 
                error: 'Invalid order', 
                details: errors 
            });
        }
        
        // All validations passed - reduce stock for each product
        for (const item of orderItems) {
            await Product.updateOne(
                { id: item.productId },
                { $inc: { stock: -item.quantity } }
            );
        }
        
        // Create the order
        const newOrder = new Order({
            id: await getNextOrderId(),
            customerName: customerName.trim(),
            items: orderItems,
            totalAmount,
            createdAt: new Date()
        });
        
        await newOrder.save();
        
        // Return 201 Created
        const orderObj = newOrder.toObject();
        delete orderObj._id;
        delete orderObj.__v;
        
        res.status(201)
           .location(`/orders/${newOrder.id}`)
           .json(orderObj);
           
    } catch (err) {
        res.status(500).json({ error: 'Server error', details: err.message });
    }
});

//   GET /orders
//   - Get all orders with links to individual orders
app.get('/orders', async (req, res) => {
    try {
        const orders = await Order.find().select('-_id -__v').sort({ createdAt: -1 });
        
        // Add links to each order
        const ordersWithLinks = orders.map(order => ({
            id: order.id,
            customerName: order.customerName,
            totalAmount: order.totalAmount,
            itemCount: order.items.length,
            createdAt: order.createdAt,
            link: `/orders/${order.id}`
        }));
        
        res.json(ordersWithLinks);
    } catch (err) {
        res.status(500).json({ error: 'Server error', details: err.message });
    }
});

//   GET /orders/:id
//   - Get a specific order by ID with product summary
app.get('/orders/:id', async (req, res) => {
    try {
        const order = await Order.findOne({ id: parseInt(req.params.id) }).select('-_id -__v');
        
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }
        
        // Create a summary with product details
        const orderSummary = {
            id: order.id,
            customerName: order.customerName,
            createdAt: order.createdAt,
            items: order.items.map(item => ({
                productId: item.productId,
                productName: item.productName,
                quantity: item.quantity,
                pricePerUnit: item.priceAtPurchase,
                subtotal: item.priceAtPurchase * item.quantity,
                productLink: `/products/${item.productId}`
            })),
            totalAmount: order.totalAmount
        };
        
        res.json(orderSummary);
    } catch (err) {
        res.status(500).json({ error: 'Server error', details: err.message });
    }
});


// Start server after seeding database
seedDatabase().then(() => {
    app.listen(PORT, () => {
        console.log(`Server running at http://localhost:${PORT}`);
        console.log(`API Endpoints:`);
        console.log(`  GET    /products              - List/search products`);
        console.log(`  POST   /products              - Create a new product`);
        console.log(`  GET    /products/:id          - Get a product by ID`);
        console.log(`  POST   /products/:id/reviews  - Add a review`);
        console.log(`  GET    /products/:id/reviews  - Get reviews for a product`);
        console.log(`  POST   /orders                - Create a new order`);
        console.log(`  GET    /orders                - List all orders`);
        console.log(`  GET    /orders/:id            - Get an order by ID`);
    });
});
