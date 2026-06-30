const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(bodyParser.json());
app.use(requestLogger);

const users = [
  { id: 'u1', name: 'Alice Johnson', email: 'alice@example.com', role: 'customer' },
  { id: 'u2', name: 'Brian Cole', email: 'brian@example.com', role: 'admin' },
  { id: 'u3', name: 'Carmen Lee', email: 'carmen@example.com', role: 'customer' },
];

const products = [
  { id: 'p1', name: 'Wireless Headphones', price: 89.99, inventory: 42, tags: ['electronics', 'audio'] },
  { id: 'p2', name: 'Coffee Mug', price: 12.5, inventory: 120, tags: ['kitchen', 'drinkware'] },
  { id: 'p3', name: 'Yoga Mat', price: 25.0, inventory: 76, tags: ['fitness', 'wellness'] },
];

const orders = [
  {
    id: 'o1',
    userId: 'u1',
    items: [
      { productId: 'p1', quantity: 1 },
      { productId: 'p2', quantity: 2 },
    ],
    status: 'processing',
    createdAt: new Date().toISOString(),
  },
];

function requestLogger(req, res, next) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.originalUrl}`);
  next();
}

function generateId(prefix) {
  const randomPart = Math.random().toString(36).substr(2, 8);
  return `${prefix}${randomPart}`;
}

function findResourceById(collection, id) {
  return collection.find(item => item.id === id);
}

function validateEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return typeof email === 'string' && emailRegex.test(email);
}

function validateUserPayload(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object') {
    errors.push('Payload must be a valid JSON object.');
    return errors;
  }

  if (!payload.name || typeof payload.name !== 'string') {
    errors.push('Name is required and must be a string.');
  }

  if (!payload.email || !validateEmail(payload.email)) {
    errors.push('A valid email address is required.');
  }

  if (payload.role && !['customer', 'admin', 'support'].includes(payload.role)) {
    errors.push('Role must be one of: customer, admin, support.');
  }

  return errors;
}

function validateProductPayload(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object') {
    errors.push('Payload must be a valid JSON object.');
    return errors;
  }

  if (!payload.name || typeof payload.name !== 'string') {
    errors.push('Product name is required and must be a string.');
  }

  if (typeof payload.price !== 'number' || payload.price < 0) {
    errors.push('Product price is required and must be a non-negative number.');
  }

  if (!Number.isInteger(payload.inventory) || payload.inventory < 0) {
    errors.push('Inventory must be an integer greater than or equal to 0.');
  }

  if (payload.tags && !Array.isArray(payload.tags)) {
    errors.push('Tags must be an array of strings.');
  }

  return errors;
}

function validateOrderPayload(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object') {
    errors.push('Payload must be a valid JSON object.');
    return errors;
  }

  if (!payload.userId || typeof payload.userId !== 'string') {
    errors.push('userId is required and must be a string.');
  }

  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    errors.push('Order items must be a non-empty array.');
    return errors;
  }

  payload.items.forEach((item, index) => {
    if (!item.productId || typeof item.productId !== 'string') {
      errors.push(`Item ${index + 1}: productId is required and must be a string.`);
    }
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      errors.push(`Item ${index + 1}: quantity is required and must be a positive integer.`);
    }
  });

  return errors;
}

function calculateOrderTotal(items) {
  return items.reduce((total, item) => {
    const product = findResourceById(products, item.productId);
    if (!product) {
      return total;
    }
    return total + product.price * item.quantity;
  }, 0);
}

function buildOrderResponse(order) {
  const customer = findResourceById(users, order.userId);
  const enrichedItems = order.items.map(item => {
    const product = findResourceById(products, item.productId);
    return {
      productId: item.productId,
      quantity: item.quantity,
      productName: product ? product.name : 'Unknown product',
      unitPrice: product ? product.price : 0,
      lineTotal: product ? product.price * item.quantity : 0,
    };
  });

  return {
    ...order,
    customerName: customer ? customer.name : 'Unknown customer',
    total: Number(calculateOrderTotal(order.items).toFixed(2)),
    items: enrichedItems,
  };
}

app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() });
});

app.get('/users', (req, res) => {
  res.json({ users });
});

app.post('/users', (req, res, next) => {
  const validationErrors = validateUserPayload(req.body);
  if (validationErrors.length > 0) {
    return res.status(400).json({ errors: validationErrors });
  }

  const exists = users.some(user => user.email === req.body.email);
  if (exists) {
    return res.status(409).json({ message: 'A user with that email already exists.' });
  }

  const newUser = {
    id: generateId('u'),
    name: req.body.name,
    email: req.body.email,
    role: req.body.role || 'customer',
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  res.status(201).json({ user: newUser });
});

app.get('/users/:id', (req, res) => {
  const user = findResourceById(users, req.params.id);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }
  res.json({ user });
});

app.put('/users/:id', (req, res) => {
  const user = findResourceById(users, req.params.id);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  const validationErrors = validateUserPayload(req.body);
  if (validationErrors.length > 0) {
    return res.status(400).json({ errors: validationErrors });
  }

  user.name = req.body.name;
  user.email = req.body.email;
  user.role = req.body.role || user.role;
  res.json({ user });
});

app.delete('/users/:id', (req, res) => {
  const index = users.findIndex(user => user.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ message: 'User not found.' });
  }

  users.splice(index, 1);
  res.status(204).send();
});

app.get('/products', (req, res) => {
  const { tag, minPrice, maxPrice } = req.query;
  let filtered = products.slice();

  if (tag) {
    filtered = filtered.filter(product => product.tags.includes(tag));
  }

  if (minPrice !== undefined) {
    const min = Number(minPrice);
    filtered = filtered.filter(product => product.price >= min);
  }

  if (maxPrice !== undefined) {
    const max = Number(maxPrice);
    filtered = filtered.filter(product => product.price <= max);
  }

  res.json({ products: filtered });
});

app.post('/products', (req, res) => {
  const validationErrors = validateProductPayload(req.body);
  if (validationErrors.length > 0) {
    return res.status(400).json({ errors: validationErrors });
  }

  const newProduct = {
    id: generateId('p'),
    name: req.body.name,
    price: req.body.price,
    inventory: req.body.inventory,
    tags: Array.isArray(req.body.tags) ? req.body.tags : [],
    createdAt: new Date().toISOString(),
  };

  products.push(newProduct);
  res.status(201).json({ product: newProduct });
});

app.get('/products/:id', (req, res) => {
  const product = findResourceById(products, req.params.id);
  if (!product) {
    return res.status(404).json({ message: 'Product not found.' });
  }
  res.json({ product });
});

app.patch('/products/:id', (req, res) => {
  const product = findResourceById(products, req.params.id);
  if (!product) {
    return res.status(404).json({ message: 'Product not found.' });
  }

  const updates = req.body;
  if (updates.name !== undefined) {
    product.name = updates.name;
  }
  if (updates.price !== undefined) {
    product.price = updates.price;
  }
  if (updates.inventory !== undefined) {
    product.inventory = updates.inventory;
  }
  if (updates.tags !== undefined && Array.isArray(updates.tags)) {
    product.tags = updates.tags;
  }

  res.json({ product });
});

app.delete('/products/:id', (req, res) => {
  const index = products.findIndex(product => product.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ message: 'Product not found.' });
  }

  products.splice(index, 1);
  res.status(204).send();
});

app.get('/orders', (req, res) => {
  const response = orders.map(buildOrderResponse);
  res.json({ orders: response });
});

app.get('/orders/:id', (req, res) => {
  const order = findResourceById(orders, req.params.id);
  if (!order) {
    return res.status(404).json({ message: 'Order not found.' });
  }
  res.json({ order: buildOrderResponse(order) });
});

app.get('/orders/user/:userId', (req, res) => {
  const userOrders = orders.filter(order => order.userId === req.params.userId);
  res.json({ orders: userOrders.map(buildOrderResponse) });
});

app.post('/orders', (req, res) => {
  const validationErrors = validateOrderPayload(req.body);
  if (validationErrors.length > 0) {
    return res.status(400).json({ errors: validationErrors });
  }

  const customer = findResourceById(users, req.body.userId);
  if (!customer) {
    return res.status(404).json({ message: 'Customer user not found.' });
  }

  for (const item of req.body.items) {
    const product = findResourceById(products, item.productId);
    if (!product) {
      return res.status(404).json({ message: `Product ${item.productId} not found.` });
    }
    if (product.inventory < item.quantity) {
      return res.status(400).json({
        message: `Insufficient inventory for product ${product.id}.`,
      });
    }
  }

  req.body.items.forEach(item => {
    const product = findResourceById(products, item.productId);
    product.inventory -= item.quantity;
  });

  const newOrder = {
    id: generateId('o'),
    userId: req.body.userId,
    items: req.body.items,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  orders.push(newOrder);
  res.status(201).json({ order: buildOrderResponse(newOrder) });
});

app.post('/orders/:id/status', (req, res) => {
  const order = findResourceById(orders, req.params.id);
  if (!order) {
    return res.status(404).json({ message: 'Order not found.' });
  }

  const { status } = req.body;
  const allowed = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
  if (!status || !allowed.includes(status)) {
    return res.status(400).json({ message: `Status must be one of: ${allowed.join(', ')}.` });
  }

  order.status = status;
  res.json({ order: buildOrderResponse(order) });
});

app.use((req, res, next) => {
  res.status(404).json({ message: 'Endpoint not found.' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Internal server error.', details: err.message });
});

app.listen(port, () => {
  console.log(`API server listening on http://localhost:${port}`);
});
