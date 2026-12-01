// ---------- Admin account ----------
// CHANGE THESE before you use the site. Only this account can add/delete/restock
// products and see Order History + Total Sales. Everyone else who signs up is a customer.
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'Howdyunicorn091020';
const ADMIN_NAME = 'Store Owner';

// Pages that only the admin can open
const ADMIN_PAGES = ['products', 'history'];

// ---------- Helpers ----------
const $ = id => document.getElementById(id);
const peso = n => '₱' + Number(n).toFixed(2);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = (key, fallback) => JSON.parse(localStorage.getItem(key)) ?? fallback;
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));

function say(el, text, ok) {
    el.textContent = text;
    el.className = 'msg' + (ok ? ' ok' : '');
}

// ---------- State ----------
let cart = [];

// Sample products on first run
if (!localStorage.getItem('pe_products')) {
    save('pe_products', [
        { id: 1, name: 'Paracetamol 500mg', price: 5, stock: 100, image: 'images/paracetamol.jpg' },
        { id: 2, name: 'Ibuprofen 200mg', price: 8, stock: 60, image: 'images/ibuprofen.jpg' },
        { id: 3, name: 'Amoxicillin 500mg', price: 15, stock: 40, image: 'images/amoxicillin.png' },
        { id: 4, name: 'Cetirizine 10mg', price: 10, stock: 8, image: 'images/cetirizine.png' },
        { id: 5, name: 'Vitamin C 500mg', price: 7, stock: 0, image: 'images/vitamin_c.png' },
        { id: 6, name: 'Biogesic', price: 12, stock: 25, image: 'images/biogesic.png' },
        { id: 7, name: 'Bioflu', price: 9, stock: 25, image: 'images/bioflu.png' },
        { id: 8, name: 'Neozep', price: 6, stock: 30, image: 'images/neozep.png' },
        { id: 9, name: 'Diatabz', price: 20, stock: 50, image: 'images/diatabz.png' },
        { id: 10, name: 'Solmux', price: 18, stock: 12, image: 'images/solmux.png' },
        { id: 11, name: '70% Alcohol', price: 25, stock: 15, image: 'images/alcohol.png' },
        { id: 12, name: 'Safeguard', price: 30, stock: 20, image: 'images/safeguard.png' },
        { id: 13, name: 'Bioderm', price: 30, stock: 20, image: 'images/bioderm.png' },
    ]);
}

// Older saved products without stock get a default of 20
save('pe_products', load('pe_products', []).map(p => ({ ...p, stock: p.stock ?? 20 })));

// ---------- Authentication (demo only, stored in the browser) ----------
async function hash(text) {
    if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return btoa(text); // fallback if hashing is unavailable
}

// Makes sure the admin account exists and matches ADMIN_USER / ADMIN_PASS above.
// Every other account is a customer.
async function seedAdmin() {
    const users = load('pe_users', []).filter(u => u.username === u.username.toLowerCase());
    const passHash = await hash(ADMIN_PASS);
    const admin = users.find(u => u.username === ADMIN_USER);

    if (admin) {
        admin.password = passHash;
        admin.role = 'admin';
    } else {
        users.push({ name: ADMIN_NAME, username: ADMIN_USER, password: passHash, role: 'admin' });
    }
    users.forEach(u => { if (u.username !== ADMIN_USER) u.role = 'customer'; });
    save('pe_users', users);
}

// The logged-in user, with their role read from the saved accounts
function currentUser() {
    const session = load('pe_session', null);
    if (!session) return null;
    const u = load('pe_users', []).find(x => x.username === session.username);
    return u ? { name: u.name, username: u.username, role: u.role || 'customer' } : null;
}

const isAdmin = () => (currentUser() || {}).role === 'admin';

function showAuthTab(login) {
    $('loginForm').hidden = !login;
    $('signupForm').hidden = login;
    $('tabLogin').classList.toggle('active', login);
    $('tabSignup').classList.toggle('active', !login);
    say($('authMsg'), '');
}
$('tabLogin').onclick = () => showAuthTab(true);
$('tabSignup').onclick = () => showAuthTab(false);

$('signupForm').onsubmit = async e => {
    e.preventDefault();
    const users = load('pe_users', []);
    const username = $('suUser').value.trim().toLowerCase();

    if ($('suPass').value !== $('suPass2').value) return say($('authMsg'), 'Passwords do not match.');
    if (users.some(u => u.username === username)) return say($('authMsg'), 'Username already taken.');

    users.push({ name: $('suName').value.trim(), username, password: await hash($('suPass').value), role: 'customer' });
    save('pe_users', users);
    e.target.reset();
    showAuthTab(true);
    say($('authMsg'), 'Account created! You can now log in.', true);
};

$('loginForm').onsubmit = async e => {
    e.preventDefault();
    const username = $('loginUser').value.trim().toLowerCase();
    const password = await hash($('loginPass').value);
    const user = load('pe_users', []).find(u => u.username === username && u.password === password);

    if (!user) return say($('authMsg'), 'Invalid username or password.');
    save('pe_session', { username: user.username });
    cart = [];
    e.target.reset();
    startApp();
};

$('logoutBtn').onclick = () => {
    localStorage.removeItem('pe_session');
    cart = [];
    $('appView').hidden = true;
    $('authView').hidden = false;
    showAuthTab(true);
};

function startApp() {
    const user = currentUser();
    $('authView').hidden = !!user;
    $('appView').hidden = !user;
    if (!user) return;

    const admin = user.role === 'admin';
    $('who').textContent = '👤 ' + user.name + (admin ? ' (Admin)' : '');

    // Customers don't see the admin pages in the menu or admin-only cards on Home
    document.querySelectorAll('#nav button').forEach(b => {
        b.hidden = ADMIN_PAGES.includes(b.dataset.page) && !admin;
    });
    document.querySelectorAll('.admin-only').forEach(el => {
        el.hidden = !admin;
    });

    showPage('home');
}

// ---------- Navigation ----------
function showPage(page) {
    if (ADMIN_PAGES.includes(page) && !isAdmin()) page = 'home';
    document.querySelectorAll('.page').forEach(p => p.hidden = p.id !== 'page-' + page);
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.page === page));
    renderAll();
}

$('nav').onclick = e => {
    const page = e.target.dataset.page;
    if (page) showPage(page);
};

// ---------- Home Page ----------
function renderHome() {
    const user = currentUser();
    if (!user) return;

    const products = load('pe_products', []);
    const orders = load('pe_orders', []);

    $('welcomeHeading').textContent = `Welcome back, ${user.name}! 👋`;
    $('statAvailable').textContent = products.filter(p => p.stock > 0).length;
    $('statLowStock').textContent = products.filter(p => p.stock <= 10).length;
    $('statOrders').textContent = orders.length;
    $('statRevenue').textContent = peso(orders.reduce((sum, o) => sum + o.total, 0));

    $('homeCatalog').innerHTML = products.map(p => `
        <div class="catalog-item">
            ${imgHTML(p)}
            <h4>${esc(p.name)}</h4>
            <div class="price">${peso(p.price)}</div>
            <div style="margin-bottom: 10px;">${stockBadge(p.stock)}</div>
            <button class="btn small" ${p.stock <= 0 ? 'disabled' : ''} onclick="quickOrder(${p.id})">
                ${p.stock > 0 ? 'Order Now' : 'Out of Stock'}
            </button>
        </div>
    `).join('') || '<p class="muted">No products available.</p>';
}

function quickOrder(id) {
    showPage('orders');
    $('orderProduct').value = id;
    renderPreview();
    $('orderQty').focus();
}

// ---------- Products ----------
function resizeImage(file) {
    return new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                const scale = Math.min(1, 200 / Math.max(img.width, img.height));
                const canvas = document.createElement('canvas');
                canvas.width = img.width * scale;
                canvas.height = img.height * scale;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.8));
            };
            img.onerror = () => resolve('');
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

const imgHTML = p => p.image
    ? `<img class="thumb" src="${p.image}" alt="${esc(p.name)}">`
    : '<div class="thumb">💊</div>';

let imageTarget = null;
function changeImage(id) {
    if (!isAdmin()) return;
    imageTarget = id;
    $('changeImage').click();
}

$('changeImage').onchange = async e => {
    const file = e.target.files[0];
    if (!file || !isAdmin()) return;
    const products = load('pe_products', []);
    products.find(p => p.id === imageTarget).image = await resizeImage(file);
    save('pe_products', products);
    e.target.value = '';
    renderAll();
};

function stockBadge(n) {
    if (n <= 0) return '<span class="badge out">Out of stock</span>';
    if (n <= 10) return '<span class="badge low">Low stock</span>';
    return '<span class="badge ok">In stock</span>';
}

function renderProducts() {
    const products = load('pe_products', []);

    $('productBody').innerHTML = products.map(p =>
        `<tr><td>${imgHTML(p)}</td><td>${esc(p.name)}</td><td>${peso(p.price)}</td><td>${p.stock}</td><td>${stockBadge(p.stock)}</td>
     <td><button class="btn small" onclick="changeImage(${p.id})">Photo</button>
         <button class="btn small" onclick="restockProduct(${p.id})">Restock</button>
         <button class="btn small danger" onclick="deleteProduct(${p.id})">Delete</button></td></tr>`
    ).join('') || '<tr><td colspan="6">No products yet.</td></tr>';

    $('orderProduct').innerHTML = products.map(p =>
        `<option value="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>${esc(p.name)} — ${peso(p.price)} (${p.stock > 0 ? p.stock + ' in stock' : 'Out of stock'})</option>`
    ).join('');
    renderPreview();
}

function renderPreview() {
    const p = load('pe_products', []).find(x => x.id == $('orderProduct').value);
    $('orderPreview').innerHTML = p ? `${imgHTML(p)}<span>${esc(p.name)}<br><strong>${peso(p.price)}</strong></span>` : '';
}
$('orderProduct').onchange = renderPreview;

$('productForm').onsubmit = async e => {
    e.preventDefault();
    if (!isAdmin()) return;
    const file = $('pImage').files[0];
    const image = file ? await resizeImage(file) : '';
    const products = load('pe_products', []);
    products.push({
        id: Date.now(),
        image,
        name: $('pName').value.trim(),
        price: parseFloat($('pPrice').value),
        stock: parseInt($('pStock').value) || 0
    });
    save('pe_products', products);
    e.target.reset();
    $('pStock').value = 0;
    renderAll();
};

function restockProduct(id) {
    if (!isAdmin()) return;
    const amount = parseInt(prompt('How many units to add to stock?'));
    if (!amount || amount < 1) return;
    const products = load('pe_products', []);
    products.find(p => p.id === id).stock += amount;
    save('pe_products', products);
    renderAll();
}

function deleteProduct(id) {
    if (!isAdmin()) return;
    if (!confirm('Delete this product?')) return;
    save('pe_products', load('pe_products', []).filter(p => p.id !== id));
    cart = cart.filter(i => i.id !== id);
    renderAll();
}

// ---------- Orders ----------
$('addToCart').onclick = () => {
    const product = load('pe_products', []).find(p => p.id == $('orderProduct').value);
    const qty = parseInt($('orderQty').value);

    if (!product) return say($('orderMsg'), 'Please add a product first.');
    if (!qty || qty < 1) return say($('orderMsg'), 'Enter a valid quantity.');

    const existing = cart.find(i => i.id === product.id);
    const available = product.stock - (existing ? existing.qty : 0);
    if (qty > available) return say($('orderMsg'), `Only ${available} more of ${product.name} available in stock.`);

    if (existing) existing.qty += qty;
    else cart.push({ id: product.id, name: product.name, price: product.price, qty });

    $('orderQty').value = 1;
    say($('orderMsg'), `${product.name} added.`, true);
    renderCart();
};

const cartTotal = () => cart.reduce((sum, i) => sum + i.price * i.qty, 0);

function renderCart() {
    $('cartBody').innerHTML = cart.map((i, idx) =>
        `<tr><td>${esc(i.name)}</td><td>${peso(i.price)}</td><td>${i.qty}</td>
     <td>${peso(i.price * i.qty)}</td>
     <td><button class="btn small danger" onclick="removeItem(${idx})">✕</button></td></tr>`
    ).join('') || '<tr><td colspan="5">No items yet.</td></tr>';

    $('cartTotal').textContent = peso(cartTotal());
    updateChange();
}

function removeItem(idx) { cart.splice(idx, 1); renderCart(); }

function updateChange() {
    const change = parseFloat($('payment').value || 0) - cartTotal();
    $('change').textContent = peso(change > 0 ? change : 0);
}
$('payment').oninput = updateChange;

$('clearCart').onclick = () => { cart = []; $('payment').value = ''; renderCart(); };

// ---------- Payment & Receipt ----------
$('payBtn').onclick = () => {
    const user = currentUser();
    if (!user) return;

    const total = cartTotal();
    const paid = parseFloat($('payment').value);

    if (!cart.length) return say($('payMsg'), 'The order is empty.');
    if (isNaN(paid)) return say($('payMsg'), 'Enter the customer payment.');
    if (paid < total) return say($('payMsg'), `Insufficient payment. Short by ${peso(total - paid)}.`);

    const products = load('pe_products', []);
    for (const item of cart) {
        const p = products.find(x => x.id === item.id);
        if (!p || p.stock < item.qty) return say($('payMsg'), `Not enough stock for ${item.name}.`);
    }
    cart.forEach(item => { products.find(x => x.id === item.id).stock -= item.qty; });
    save('pe_products', products);

    const orders = load('pe_orders', []);
    const order = {
        id: orders.length + 1,
        date: new Date().toLocaleString(),
        customer: user.name,
        items: cart,
        total,
        paid,
        change: paid - total
    };
    orders.push(order);
    save('pe_orders', orders);

    showReceipt(order);
    cart = [];
    $('payment').value = '';
    say($('payMsg'), 'Payment successful!', true);
    renderAll();
};

function receiptHTML(o) {
    return `<h2 style="text-align:center">💊 PharmaEase</h2>
    <p>Order #${o.id}<br>${o.date}<br>Customer: ${esc(o.customer || o.cashier || '-')}</p>
    <table>
      <tr><th>Item</th><th>Qty</th><th>Subtotal</th></tr>
      ${o.items.map(i => `<tr><td>${esc(i.name)}</td><td>${i.qty}</td><td>${peso(i.price * i.qty)}</td></tr>`).join('')}
    </table>
    <p>Total: <strong>${peso(o.total)}</strong><br>Paid: ${peso(o.paid)}<br>Change: ${peso(o.change)}</p>
    <p class="muted" style="text-align:center">Thank you for your purchase!</p>
    <button class="btn small" onclick="window.print()">Print</button>`;
}

function showReceipt(o) {
    $('receipt').innerHTML = receiptHTML(o);
    $('receipt').hidden = false;
    $('receipt').scrollIntoView({ behavior: 'smooth' });
}

// ---------- History & Sales (admin only) ----------
function renderHistory() {
    if (!isAdmin()) return;
    const orders = load('pe_orders', []);
    const sales = orders.reduce((sum, o) => sum + o.total, 0);

    $('totalSales').textContent = peso(sales);
    $('orderCount').textContent = `${orders.length} completed transaction(s)`;

    $('historyBody').innerHTML = orders.slice().reverse().map(o =>
        `<tr><td>#${o.id}</td><td>${o.date}</td><td>${esc(o.customer || o.cashier || '-')}</td>
     <td>${o.items.map(i => `${esc(i.name)} ×${i.qty}`).join(', ')}</td>
     <td>${peso(o.total)}</td><td>${peso(o.paid)}</td><td>${peso(o.change)}</td>
     <td><button class="btn small" onclick="viewReceipt(${o.id})">Receipt</button></td></tr>`
    ).join('') || '<tr><td colspan="8">No transactions yet.</td></tr>';
}

function viewReceipt(id) {
    if (!isAdmin()) return;
    const order = load('pe_orders', []).find(o => o.id === id);
    showPage('orders');
    showReceipt(order);
}

// ---------- Init ----------
function renderAll() { renderHome(); renderProducts(); renderCart(); renderHistory(); }
seedAdmin().then(startApp);