const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { MongoClient } = require('mongodb');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const SEED_FILE = path.join(DATA_DIR, 'seed.json');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/timehouse';
const DEFAULT_ADMIN_PASS = process.env.ADMIN_PASSWORD || 'timehouse2026';

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use(express.static(__dirname, { index: 'index.html' }));

// Active in-memory admin tokens
const activeTokens = new Set();

function loadSeedData() {
  if (!fs.existsSync(SEED_FILE)) {
    return {
      settings: {
        shopName: 'Time House Watches',
        tagline: 'Handpicked watches, delivered to you',
        heroTitle: 'Time, with a point of view.',
        heroSubtitle: 'Explore considered styles from selected watch collections. Find a watch by brand or set your budget.',
        whatsapp: '918837898950',
        phone: '+91 88378 98950',
        email: 'hello@example.com',
        instagram: 'timehouse.sample',
        about: 'Time House Watches curates timeless wristwatches for every style and occasion.',
        currency: '₹',
        footer: '© 2026 Time House Watches.',
        adminPassword: DEFAULT_ADMIN_PASS
      },
      homeHidden: [],
      products: []
    };
  }
  const raw = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
  return {
    settings: {
      heroTitle: 'Time, with a point of view.',
      heroSubtitle: 'Explore considered styles from selected watch collections. Find a watch by brand or set your budget.',
      adminPassword: DEFAULT_ADMIN_PASS,
      ...raw.settings
    },
    homeHidden: raw.homeHidden || [],
    products: (raw.products || []).map((p, idx) => ({
      ...p,
      id: p.id || `TH-${String(idx + 1).padStart(3, '0')}`,
      mrp: Number(p.mrp) || Math.round((Number(p.price) || 0) * 1.35 / 50) * 50,
      stock: p.stock || 'In Stock',
      orderIndex: typeof p.orderIndex === 'number' ? p.orderIndex : idx
    }))
  };
}

// Storage abstraction: MongoDB primary, local JSON fallback
let dbMode = 'json-fallback';
let mongoDb = null;

function readJsonDb() {
  if (!fs.existsSync(DB_FILE)) {
    const seed = loadSeedData();
    const initial = {
      settings: seed.settings,
      homeHidden: seed.homeHidden,
      products: seed.products,
      orders: []
    };
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function writeJsonDb(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

async function initDatabase() {
  // Always ensure JSON fallback is initialized
  readJsonDb();

  try {
    const client = new MongoClient(MONGODB_URI, {
      serverSelectionTimeoutMS: 2000,
      connectTimeoutMS: 2000
    });
    await client.connect();
    mongoDb = client.db();
    await mongoDb.command({ ping: 1 });
    dbMode = 'mongodb';

    // Seed MongoDB if empty
    const prodCount = await mongoDb.collection('products').countDocuments();
    if (prodCount === 0) {
      const seed = loadSeedData();
      if (seed.products.length) {
        await mongoDb.collection('products').insertMany(seed.products);
      }
      await mongoDb.collection('settings').updateOne(
        { _id: 'main' },
        { $set: { ...seed.settings, homeHidden: seed.homeHidden } },
        { upsert: true }
      );
      console.log(`Seeded ${seed.products.length} products into MongoDB.`);
    }
    console.log('Connected to MongoDB:', MONGODB_URI);
  } catch (err) {
    dbMode = 'json-fallback';
    mongoDb = null;
    console.log('MongoDB not detected locally — using persistent JSON store (data/db.json). Set MONGODB_URI to connect MongoDB.');
  }
}

async function getSettingsDoc() {
  if (dbMode === 'mongodb' && mongoDb) {
    const doc = await mongoDb.collection('settings').findOne({ _id: 'main' });
    if (doc) {
      const { _id, ...rest } = doc;
      return rest;
    }
  }
  return readJsonDb().settings;
}

async function saveSettingsDoc(updates) {
  if (dbMode === 'mongodb' && mongoDb) {
    await mongoDb.collection('settings').updateOne(
      { _id: 'main' },
      { $set: updates },
      { upsert: true }
    );
    return getSettingsDoc();
  }
  const db = readJsonDb();
  db.settings = { ...db.settings, ...updates };
  writeJsonDb(db);
  return db.settings;
}

async function getAllProducts() {
  if (dbMode === 'mongodb' && mongoDb) {
    const list = await mongoDb.collection('products').find({}).sort({ orderIndex: 1, id: 1 }).toArray();
    return list.map(({ _id, ...rest }) => rest);
  }
  return readJsonDb().products.sort((a, b) => (a.orderIndex ?? 9999) - (b.orderIndex ?? 9999));
}

async function createProduct(product) {
  if (dbMode === 'mongodb' && mongoDb) {
    const exists = await mongoDb.collection('products').findOne({ id: product.id });
    if (exists) throw new Error(`Product ID "${product.id}" already exists.`);
    await mongoDb.collection('products').insertOne({ ...product });
    return product;
  }
  const db = readJsonDb();
  if (db.products.some(p => p.id === product.id)) {
    throw new Error(`Product ID "${product.id}" already exists.`);
  }
  db.products.unshift(product);
  writeJsonDb(db);
  return product;
}

async function updateProduct(currentId, updates) {
  const targetNewId = updates.id ? String(updates.id).trim() : currentId;
  if (!targetNewId) throw new Error('Product ID cannot be empty.');

  if (dbMode === 'mongodb' && mongoDb) {
    const existing = await mongoDb.collection('products').findOne({ id: currentId });
    if (!existing) return null;
    if (targetNewId !== currentId) {
      const conflict = await mongoDb.collection('products').findOne({ id: targetNewId });
      if (conflict) throw new Error(`Product ID "${targetNewId}" is already in use.`);
    }
    const merged = { ...existing, ...updates, id: targetNewId, updatedAt: new Date().toISOString() };
    delete merged._id;
    await mongoDb.collection('products').updateOne({ id: currentId }, { $set: merged });
    return merged;
  }

  const db = readJsonDb();
  const idx = db.products.findIndex(p => p.id === currentId);
  if (idx === -1) return null;
  if (targetNewId !== currentId && db.products.some(p => p.id === targetNewId)) {
    throw new Error(`Product ID "${targetNewId}" is already in use.`);
  }
  db.products[idx] = {
    ...db.products[idx],
    ...updates,
    id: targetNewId,
    updatedAt: new Date().toISOString()
  };
  writeJsonDb(db);
  return db.products[idx];
}

async function deleteProduct(id) {
  if (dbMode === 'mongodb' && mongoDb) {
    const res = await mongoDb.collection('products').deleteOne({ id });
    return res.deletedCount > 0;
  }
  const db = readJsonDb();
  const before = db.products.length;
  db.products = db.products.filter(p => p.id !== id);
  if (db.products.length === before) return false;
  writeJsonDb(db);
  return true;
}

async function getAllOrders() {
  if (dbMode === 'mongodb' && mongoDb) {
    const list = await mongoDb.collection('orders').find({}).sort({ createdAt: -1 }).toArray();
    return list.map(({ _id, ...rest }) => rest);
  }
  return readJsonDb().orders.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function createOrder(order) {
  if (dbMode === 'mongodb' && mongoDb) {
    await mongoDb.collection('orders').insertOne({ ...order });
    return order;
  }
  const db = readJsonDb();
  db.orders.unshift(order);
  writeJsonDb(db);
  return order;
}

async function updateOrder(id, updates) {
  if (dbMode === 'mongodb' && mongoDb) {
    const res = await mongoDb.collection('orders').findOneAndUpdate(
      { id },
      { $set: { ...updates, updatedAt: new Date().toISOString() } },
      { returnDocument: 'after' }
    );
    if (!res) return null;
    const { _id, ...rest } = res;
    return rest;
  }
  const db = readJsonDb();
  const idx = db.orders.findIndex(o => o.id === id);
  if (idx === -1) return null;
  db.orders[idx] = { ...db.orders[idx], ...updates, updatedAt: new Date().toISOString() };
  writeJsonDb(db);
  return db.orders[idx];
}

async function deleteOrder(id) {
  if (dbMode === 'mongodb' && mongoDb) {
    const res = await mongoDb.collection('orders').deleteOne({ id });
    return res.deletedCount > 0;
  }
  const db = readJsonDb();
  const before = db.orders.length;
  db.orders = db.orders.filter(o => o.id !== id);
  if (db.orders.length === before) return false;
  writeJsonDb(db);
  return true;
}

function requireAdmin(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token || !activeTokens.has(token)) {
    return res.status(401).json({ error: 'Unauthorized. Please log in to the Admin Panel.' });
  }
  next();
}

// Public health & bootstrap
app.get('/api/health', async (req, res) => {
  const products = await getAllProducts();
  const orders = await getAllOrders();
  res.json({ ok: true, dbMode, productsCount: products.length, ordersCount: orders.length });
});

app.get('/api/bootstrap', async (req, res) => {
  try {
    const [settings, products] = await Promise.all([getSettingsDoc(), getAllProducts()]);
    const { adminPassword, ...publicSettings } = settings || {};
    const homeHidden = readJsonDb().homeHidden || [];
    res.json({ settings: publicSettings, products, homeHidden, dbMode });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin auth
app.post('/api/admin/login', async (req, res) => {
  try {
    const { password } = req.body || {};
    const settings = await getSettingsDoc();
    const expected = settings?.adminPassword || DEFAULT_ADMIN_PASS;
    if (!password || String(password) !== String(expected)) {
      return res.status(401).json({ error: 'Incorrect admin password / PIN.' });
    }
    const token = crypto.randomBytes(24).toString('hex');
    activeTokens.add(token);
    res.json({ ok: true, token, dbMode });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/logout', (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (token) activeTokens.delete(token);
  res.json({ ok: true });
});

// Products CRUD
app.get('/api/products', async (req, res) => {
  try {
    const products = await getAllProducts();
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/products', requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    const products = await getAllProducts();
    const id = (body.id && String(body.id).trim()) || `TH-${String(products.length + 1).padStart(3, '0')}`;
    const price = Number(body.price) || 0;
    const mrp = Number(body.mrp) || Math.round(price * 1.35 / 50) * 50;
    const newProduct = {
      id,
      slug: `${body.brand || 'watch'}-${body.name || id}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48),
      brand: String(body.brand || '').trim(),
      name: String(body.name || '').trim(),
      price,
      mrp,
      features: String(body.features || '').trim(),
      photos: Array.isArray(body.photos) ? body.photos.filter(Boolean) : [],
      categories: Array.isArray(body.categories) ? body.categories.filter(Boolean) : [],
      sourceUrl: String(body.sourceUrl || '').trim(),
      description: String(body.description || '').trim(),
      hiddenOnHome: Boolean(body.hiddenOnHome),
      stock: String(body.stock || 'In Stock'),
      orderIndex: typeof body.orderIndex === 'number' ? body.orderIndex : -1,
      createdAt: new Date().toISOString()
    };
    if (!newProduct.brand || !newProduct.name) {
      return res.status(400).json({ error: 'Brand and Product Name are required.' });
    }
    const created = await createProduct(newProduct);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/products/:id', requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    const updates = {};
    if (body.id !== undefined) updates.id = String(body.id).trim();
    if (body.brand !== undefined) updates.brand = String(body.brand).trim();
    if (body.name !== undefined) updates.name = String(body.name).trim();
    if (body.price !== undefined) updates.price = Number(body.price) || 0;
    if (body.mrp !== undefined) updates.mrp = Number(body.mrp) || 0;
    if (body.features !== undefined) updates.features = String(body.features);
    if (body.photos !== undefined) updates.photos = Array.isArray(body.photos) ? body.photos.filter(Boolean) : [];
    if (body.categories !== undefined) updates.categories = Array.isArray(body.categories) ? body.categories.filter(Boolean) : [];
    if (body.description !== undefined) updates.description = String(body.description);
    if (body.hiddenOnHome !== undefined) updates.hiddenOnHome = Boolean(body.hiddenOnHome);
    if (body.stock !== undefined) updates.stock = String(body.stock);
    if (body.orderIndex !== undefined) updates.orderIndex = Number(body.orderIndex);

    const updated = await updateProduct(req.params.id, updates);
    if (!updated) return res.status(404).json({ error: 'Product not found.' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/products/:id', requireAdmin, async (req, res) => {
  try {
    const ok = await deleteProduct(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Product not found.' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Orders
app.get('/api/orders', requireAdmin, async (req, res) => {
  try {
    const orders = await getAllOrders();
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.customerName || !b.phone || !b.address) {
      return res.status(400).json({ error: 'Name, phone number, and delivery address are required.' });
    }
    const order = {
      id: 'ORD-' + Date.now().toString(36).toUpperCase(),
      customerName: String(b.customerName).trim(),
      phone: String(b.phone).trim(),
      address: String(b.address).trim(),
      city: String(b.city || '').trim(),
      pincode: String(b.pincode || '').trim(),
      notes: String(b.notes || '').trim(),
      paymentMethod: String(b.paymentMethod || 'Cash on Delivery / WhatsApp Confirm'),
      items: Array.isArray(b.items) ? b.items : [],
      totalAmount: Number(b.totalAmount) || 0,
      status: 'Pending',
      createdAt: new Date().toISOString()
    };
    const created = await createOrder(order);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/orders/:id', requireAdmin, async (req, res) => {
  try {
    const updated = await updateOrder(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: 'Order not found.' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/orders/:id', requireAdmin, async (req, res) => {
  try {
    const ok = await deleteOrder(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Order not found.' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Settings
app.get('/api/settings', async (req, res) => {
  try {
    const settings = await getSettingsDoc();
    const { adminPassword, ...publicSettings } = settings || {};
    res.json(publicSettings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/settings', requireAdmin, async (req, res) => {
  try {
    const updates = { ...(req.body || {}) };
    if (!updates.adminPassword) delete updates.adminPassword;
    const saved = await saveSettingsDoc(updates);
    const { adminPassword, ...publicSettings } = saved || {};
    res.json(publicSettings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

initDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`Time House Watches server running at http://localhost:${PORT} (mode: ${dbMode})`);
  });
});
