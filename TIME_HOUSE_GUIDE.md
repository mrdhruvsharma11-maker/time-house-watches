# Time House Watches — Complete Setup & Secret Admin Guide

## 1. Live URLs
- **Storefront (Public Website):** `http://localhost:3000`
- **Secret Admin Panel:** `http://localhost:3000/admin.html`

---

## 2. Secret Admin Trigger (100% Hidden from Customers)
- General users **cannot** see any "Admin", "Store Admin", or "Admin Portal" link anywhere in the menu, page, or footer.
- **How to open the Secret Admin Panel:**
  1. Scroll to the **very bottom (footer)** of the website.
  2. Click or tap **10 times** on the copyright text: `© 2026 Time House Watches.`
  3. It will automatically open the Secret Admin Login page (`admin.html`).
- **Default Admin PIN / Password:** `timehouse2026`
  *(No PIN hint is shown on the login screen. You can change this PIN anytime inside Admin Panel → Store Settings → New Admin Password.)*

---

## 3. Admin Panel Features (Full CRUD)
- **Products Tab:**
  - **Editable Product ID:** Change any product's ID (e.g. `TH-001` → `ROLEX-01`)
  - **Add / Edit / Delete:** Update Brand, Name, Selling Price (`₹`), Original MRP, Stock Status, Categories (`Men`, `Women`, `Automatic`, `Couple`), Features (`|` separated), Description, and Photos (upload from device or paste URL).
- **Orders Tab:**
  - View all customer orders saved from the Checkout form.
  - Update order status (`Pending`, `Confirmed`, `Shipped`, `Delivered`, `Cancelled`).
  - Direct **WhatsApp** chat button for each customer.
- **Store Settings Tab:**
  - Update Shop Name, Tagline, Hero Title/Subtitle, WhatsApp number, Phone, Email, Instagram, About Us, Footer, and Admin Password.

---

## 4. MongoDB & Server Setup
- **Start Server:** `node server.js`
- **Database Mode:**
  - Automatically connects to `MONGODB_URI` (or `mongodb://127.0.0.1:27017/timehouse`).
  - If MongoDB is not running locally, it automatically saves everything in `data/db.json` (seeded with all 58 watches from `data/seed.json`).

## 5. Project Files
- `server.js` — Express + MongoDB REST API server
- `index.html` — Storefront HTML (with 3D Hero Watch)
- `styles.css` — Luxury styling, responsive layout, tactile hover scaling
- `app.js` — Interactive catalog, search/budget filter, Wishlist, Bag, Product Detail, Checkout, and 10-tap secret trigger
- `admin.html` — Secret Admin Portal
- `data/seed.json` & `data/db.json` — Product catalog and orders storage
