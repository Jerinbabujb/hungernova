// HungerNova API — Rescue Food. Share Goods. End Hunger.
// Free prototype: Express + JSON file DB. No paid services required.
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const db = require('./db');
const A = require('./auth');
const { seedIfEmpty } = require('./seed');

const app = express();
app.use(cors());
app.use(express.json({ limit: '8mb' })); // photos are sent as small base64 data URLs
app.use(A.optionalAuth);

const PORT = process.env.PORT || 4000;
const ok = (res, body) => res.json(body);
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const userName = (id) => (db.get('users', id) || {}).name || 'Unknown';

function miles(lat1, lng1, lat2, lng2) {
  const R = 3958.8, toR = (x) => (x * Math.PI) / 180;
  const dLat = toR(lat2 - lat1), dLng = toR(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toR(lat1)) * Math.cos(toR(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
function withDistance(list, lat, lng) {
  if (lat == null || lng == null || lat === '' || lng === '') return list;
  return list
    .map((x) => ({ ...x, distance: x.lat != null ? Math.round(miles(+lat, +lng, x.lat, x.lng) * 10) / 10 : null }))
    .sort((a, b) => (a.distance ?? 1e9) - (b.distance ?? 1e9));
}
const textMatch = (obj, q) => !q || JSON.stringify(obj).toLowerCase().includes(String(q).toLowerCase());

// ---------------------------------------------------------------- meta / health
app.get('/api/health', (_req, res) => ok(res, { ok: true, name: 'HungerNova API', time: db.now() }));
app.get('/api/meta', (_req, res) => ok(res, {
  roles: A.ROLES, selfServeRoles: A.SELF_SERVE, verificationRoles: A.NEEDS_VERIFICATION,
  centerTypes: ['food_bank', 'shelter', 'community_fridge', 'free_meal', 'collection_center', 'warehouse', 'distribution_hub'],
  goodsCategories: ['clothing', 'furniture', 'electronics', 'home', 'education', 'other'],
  conditions: ['new', 'unused', 'gently_used', 'used_fair', 'unsuitable_for_direct'],
  dispositions: ['direct_to_people', 'collection_center', 'exchange', 'auction_resale'],
  prohibitedItems: [
    'Hazardous materials, chemicals, weapons, ammunition',
    'Recalled products (check recalls.gov / CPSC before donating)',
    'Stolen, counterfeit or illegal goods',
    'Unsafe items: damaged car seats, cribs that fail current standards, frayed electrical cords',
    'Opened or expired medicines, alcohol, tobacco, drugs',
    'Soiled, wet, moldy or infested clothing and bedding',
    'Electronics that have not been data-wiped or that you do not own',
  ],
  foodSafety: [
    'Prepared food must be kept at safe temperatures (cold at or below 41°F / 5°C, hot at or above 135°F / 57°C).',
    'Label allergens and the time food was prepared.',
    'Packaged food must be sealed and within its date.',
    'No home-canned goods or unpasteurized products.',
  ],
  helplines: [
    { name: 'SAMHSA National Helpline (free, confidential, 24/7, English & Spanish)', phone: '1-800-662-4357', url: 'https://www.samhsa.gov/find-help/helplines/national-helpline' },
    { name: '988 Suicide & Crisis Lifeline (call or text)', phone: '988', url: 'https://988lifeline.org' },
    { name: 'FindTreatment.gov — official treatment locator', url: 'https://findtreatment.gov' },
    { name: 'Emergency', phone: '911' },
  ],
  demoPayments: true,
}));

// ---------------------------------------------------------------- auth
app.post('/api/auth/register', (req, res) => {
  const { name, email, password, phone, roles = ['recipient'], orgName, city, zip, lat, lng } = req.body || {};
  if (!name || !email || !password) return bad(res, 'Name, email and password are required.');
  if (String(password).length < 6) return bad(res, 'Password must be at least 6 characters.');
  const em = String(email).trim().toLowerCase();
  if (db.find('users', (u) => u.email === em).length) return bad(res, 'An account with this email already exists.');
  const wanted = (Array.isArray(roles) ? roles : [roles]).filter((r) => A.ROLES[r] && r !== 'admin');
  if (!wanted.length) wanted.push('recipient');
  const user = db.insert('users', {
    name, email: em, phone: phone || '', passwordHash: A.hash(password), roles: wanted,
    verified: !wanted.some((r) => A.NEEDS_VERIFICATION.includes(r)),
    orgName: orgName || '', city: city || 'Hemet', zip: zip || '', lat: lat ?? null, lng: lng ?? null,
    volunteerHours: 0, availability: '', serviceArea: '', preferredTasks: [],
  });
  A.audit(user, 'register', user.id);
  ok(res, { token: A.sign(user), user: A.publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = db.find('users', (u) => u.email === String(email || '').trim().toLowerCase())[0];
  if (!user || !A.check(password, user.passwordHash)) return bad(res, 'Wrong email or password.', 401);
  if (user.suspended) return bad(res, 'This account is suspended. Contact support.', 403);
  ok(res, { token: A.sign(user), user: A.publicUser(user) });
});

app.get('/api/me', A.requireAuth, (req, res) => {
  const notes = db.find('notifications', (n) => n.userId === req.user.id).slice(-30).reverse();
  ok(res, { user: A.publicUser(req.user), notifications: notes });
});

app.patch('/api/me', A.requireAuth, (req, res) => {
  const patch = pick(req.body, ['name', 'phone', 'city', 'zip', 'lat', 'lng', 'availability', 'serviceArea', 'preferredTasks', 'orgName', 'language']);
  if (Array.isArray(req.body.addRoles)) {
    const add = req.body.addRoles.filter((r) => A.ROLES[r] && r !== 'admin');
    patch.roles = [...new Set([...req.user.roles, ...add])];
    if (add.some((r) => A.NEEDS_VERIFICATION.includes(r))) patch.verified = false;
  }
  ok(res, { user: A.publicUser(db.update('users', req.user.id, patch)) });
});

app.post('/api/me/notifications/read', A.requireAuth, (req, res) => {
  db.find('notifications', (n) => n.userId === req.user.id).forEach((n) => (n.read = true));
  db.save();
  ok(res, { ok: true });
});

// ---------------------------------------------------------------- centers (map + directory)
app.get('/api/centers', (req, res) => {
  const { type, q, lat, lng, radius, food, openNow, includeUnverified } = req.query;
  let list = db.all('centers').filter((c) => (c.verified || (includeUnverified && A.hasRole(req.user, 'admin', 'center_manager'))) && (!type || c.type === type || (Array.isArray(c.types) && c.types.includes(type))));
  list = list.filter((c) => textMatch([c.name, c.address, c.city, c.zip, c.foodTypes, c.accepts], q));
  if (food) list = list.filter((c) => (c.foodTypes || []).some((f) => f.toLowerCase().includes(String(food).toLowerCase())));
  if (openNow === 'true') list = list.filter((c) => c.availability !== 'closed');
  list = withDistance(list, lat, lng);
  if (radius && lat) list = list.filter((c) => c.distance == null || c.distance <= num(radius, 9999));
  ok(res, list);
});

app.get('/api/centers/:id', (req, res) => {
  const c = db.get('centers', req.params.id);
  if (!c) return bad(res, 'Not found', 404);
  ok(res, { ...c, distributions: db.find('distributions', (d) => d.centerId === c.id) });
});

const CENTER_FIELDS = ['name', 'type', 'description', 'address', 'city', 'zip', 'lat', 'lng', 'phone', 'hours', 'foodTypes', 'accepts', 'availability', 'capacity', 'serviceArea', 'website'];
app.post('/api/centers', A.requireRole('center_manager', 'organization'), (req, res) => {
  const b = req.body || {};
  if (!b.name || b.lat == null || b.lng == null) return bad(res, 'Name and a map location are required.');
  const c = db.insert('centers', { ...pick(b, CENTER_FIELDS), lat: +b.lat, lng: +b.lng, managerId: req.user.id, verified: A.hasRole(req.user, 'admin'), inventory: [], stockUsed: 0 });
  A.audit(req.user, 'center.create', c.id);
  ok(res, c);
});

function canManageCenter(user, c) { return c && (A.hasRole(user, 'admin') || c.managerId === user.id); }

app.patch('/api/centers/:id', A.requireAuth, (req, res) => {
  const c = db.get('centers', req.params.id);
  if (!canManageCenter(req.user, c)) return bad(res, 'Only this center\'s manager or an admin can edit it.', 403);
  const patch = pick(req.body, CENTER_FIELDS);
  if (A.hasRole(req.user, 'admin') && req.body.verified !== undefined) patch.verified = !!req.body.verified;
  A.audit(req.user, 'center.update', c.id);
  ok(res, db.update('centers', c.id, patch));
});

// Inventory: add/remove stock items at a center
app.post('/api/centers/:id/inventory', A.requireAuth, (req, res) => {
  const c = db.get('centers', req.params.id);
  if (!canManageCenter(req.user, c)) return bad(res, 'Not allowed', 403);
  const { item, category = 'food', quantity = 0, unit = 'units', expiry = null, direction = 'in', note = '' } = req.body || {};
  if (!item) return bad(res, 'Item name required');
  c.inventory = c.inventory || [];
  let row = c.inventory.find((r) => r.item.toLowerCase() === String(item).toLowerCase() && (r.expiry || null) === (expiry || null));
  if (!row) { row = { id: db.id('inv_'), item, category, quantity: 0, unit, expiry }; c.inventory.push(row); }
  const q = num(quantity);
  row.quantity = Math.max(0, row.quantity + (direction === 'out' ? -q : q));
  c.movements = [...(c.movements || []), { at: db.now(), item, quantity: q, direction, note, by: req.user.name }].slice(-200);
  db.save();
  A.audit(req.user, `inventory.${direction}`, c.id);
  ok(res, c);
});

// ---------------------------------------------------------------- food distribution events (map)
app.get('/api/distributions', (req, res) => {
  const { lat, lng, upcoming = 'true' } = req.query;
  let list = db.all('distributions');
  if (upcoming === 'true') list = list.filter((d) => new Date(d.endsAt || d.startsAt) >= new Date(Date.now() - 864e5));
  list = list.map((d) => ({ ...d, centerName: (db.get('centers', d.centerId) || {}).name, spotsLeft: d.capacity ? Math.max(0, d.capacity - (d.registrations || []).length) : null }));
  list = withDistance(list, lat, lng);
  if (!lat) list.sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  ok(res, list);
});

app.post('/api/distributions', A.requireRole('center_manager', 'organization'), (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.startsAt || b.lat == null) return bad(res, 'Title, start time and location are required.');
  const d = db.insert('distributions', { ...pick(b, ['title', 'description', 'centerId', 'address', 'startsAt', 'endsAt', 'foodTypes', 'capacity', 'requirements', 'driveThru']), lat: +b.lat, lng: +b.lng, organizerId: req.user.id, registrations: [], volunteersNeeded: num(b.volunteersNeeded) });
  A.audit(req.user, 'distribution.create', d.id);
  ok(res, d);
});

app.post('/api/distributions/:id/register', A.requireAuth, (req, res) => {
  const d = db.get('distributions', req.params.id);
  if (!d) return bad(res, 'Not found', 404);
  d.registrations = d.registrations || [];
  if (d.registrations.some((r) => r.userId === req.user.id)) return ok(res, d);
  if (d.capacity && d.registrations.length >= d.capacity) return bad(res, 'This distribution is full. Walk-ups may still be served if food remains.');
  d.registrations.push({ userId: req.user.id, householdSize: num(req.body.householdSize, 1), at: db.now() });
  db.save();
  A.notify(req.user.id, `You're registered for "${d.title}" on ${new Date(d.startsAt).toLocaleString()}.`);
  ok(res, d);
});

// ---------------------------------------------------------------- food requests (privacy-conscious)
app.post('/api/food-requests', A.requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.householdSize) return bad(res, 'Household size is required.');
  // Rule from the doc: barter/exchange is NEVER a condition for food or emergency aid.
  const r = db.insert('foodRequests', {
    ...pick(b, ['householdSize', 'dietaryNeeds', 'allergies', 'urgency', 'type', 'preference', 'address', 'zip', 'lat', 'lng', 'notes', 'preferredCenterId', 'children', 'seniors']),
    userId: req.user.id, status: 'submitted', urgency: b.urgency || 'normal', preference: b.preference || 'pickup',
  });
  A.notify(req.user.id, 'Your food request was received. A coordinator will follow up. No payment or exchange is ever required.');
  A.audit(req.user, 'foodRequest.create', r.id);
  ok(res, r);
});

app.get('/api/food-requests', A.requireAuth, (req, res) => {
  const staff = A.hasRole(req.user, 'center_manager', 'organization', 'admin');
  let list = staff ? db.all('foodRequests') : db.find('foodRequests', (r) => r.userId === req.user.id);
  // Privacy: staff see first name + ZIP only, never full contact unless assigned.
  if (staff) list = list.map((r) => ({ ...r, requester: (userName(r.userId) || '').split(' ')[0], address: r.assignedCenterId ? r.address : undefined }));
  const order = { emergency: 0, high: 1, normal: 2, low: 3 };
  ok(res, [...list].sort((a, b) => (order[a.urgency] ?? 2) - (order[b.urgency] ?? 2) || new Date(b.createdAt) - new Date(a.createdAt)));
});

app.patch('/api/food-requests/:id', A.requireRole('center_manager', 'organization'), (req, res) => {
  const r = db.get('foodRequests', req.params.id);
  if (!r) return bad(res, 'Not found', 404);
  const patch = pick(req.body, ['status', 'assignedCenterId', 'staffNote']);
  db.update('foodRequests', r.id, patch);
  if (patch.status) A.notify(r.userId, `Your food request is now: ${patch.status.replace(/_/g, ' ')}.`);
  if (patch.status === 'approved' && r.preference === 'delivery') {
    createTask({ kind: 'food_delivery', title: `Deliver food to household of ${r.householdSize}`, dropoff: { address: r.address, lat: r.lat, lng: r.lng }, pickup: centerStop(patch.assignedCenterId || r.preferredCenterId), refType: 'foodRequest', refId: r.id, special: 'Keep cold items cold. Confirm recipient name at the door.', priority: r.urgency });
  }
  A.audit(req.user, 'foodRequest.update', r.id);
  ok(res, db.get('foodRequests', r.id));
});

// ---------------------------------------------------------------- food donations
const FOOD_FIELDS = ['title', 'foodType', 'items', 'quantity', 'unit', 'servings', 'allergens', 'expiry', 'preparedAt', 'storage', 'pickupStart', 'pickupEnd', 'address', 'lat', 'lng', 'notes', 'photo', 'deliveryMethod', 'centerId', 'donorType'];
app.post('/api/food-donations', A.requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.quantity || !b.expiry) return bad(res, 'Title, quantity and expiry/best-by date are required.');
  if (!b.safetyConfirmed) return bad(res, 'Please confirm the food meets the safety checklist.');
  const d = db.insert('foodDonations', { ...pick(b, FOOD_FIELDS), donorId: req.user.id, donorName: req.user.orgName || req.user.name, status: 'available', claimedBy: null });
  if (b.deliveryMethod === 'pickup') {
    createTask({ kind: 'food_pickup', title: `Pick up: ${d.title}`, pickup: { address: d.address, lat: d.lat, lng: d.lng, window: [d.pickupStart, d.pickupEnd] }, dropoff: centerStop(d.centerId), refType: 'foodDonation', refId: d.id, special: `Storage: ${d.storage || 'n/a'}. Allergens: ${(d.allergens || []).join(', ') || 'none listed'}.`, priority: hoursUntil(d.expiry) < 24 ? 'high' : 'normal' });
  }
  A.audit(req.user, 'foodDonation.create', d.id);
  ok(res, d);
});

const hoursUntil = (iso) => (new Date(iso) - Date.now()) / 36e5;

app.get('/api/food-donations', (req, res) => {
  const { status, mine, lat, lng } = req.query;
  let list = db.all('foodDonations');
  if (mine === 'true' && req.user) list = list.filter((d) => d.donorId === req.user.id);
  if (status) list = list.filter((d) => d.status === status);
  list = list.map((d) => ({ ...d, hoursLeft: Math.round(hoursUntil(d.expiry)), expiringSoon: hoursUntil(d.expiry) < 48 && hoursUntil(d.expiry) > 0, expired: hoursUntil(d.expiry) <= 0 }));
  list = withDistance(list, lat, lng);
  if (!lat) list.sort((a, b) => a.hoursLeft - b.hoursLeft); // food-rescue prioritization: soonest expiry first
  ok(res, list);
});

app.post('/api/food-donations/:id/claim', A.requireRole('center_manager', 'organization'), (req, res) => {
  const d = db.get('foodDonations', req.params.id);
  if (!d) return bad(res, 'Not found', 404);
  if (d.status !== 'available') return bad(res, 'Already claimed.');
  db.update('foodDonations', d.id, { status: 'claimed', claimedBy: req.user.id, centerId: req.body.centerId || d.centerId });
  A.notify(d.donorId, `${req.user.orgName || req.user.name} claimed your food donation "${d.title}". Thank you!`);
  ok(res, db.get('foodDonations', d.id));
});

app.patch('/api/food-donations/:id', A.requireAuth, (req, res) => {
  const d = db.get('foodDonations', req.params.id);
  if (!d) return bad(res, 'Not found', 404);
  if (d.donorId !== req.user.id && !A.hasRole(req.user, 'center_manager', 'admin')) return bad(res, 'Not allowed', 403);
  ok(res, db.update('foodDonations', d.id, pick(req.body, [...FOOD_FIELDS, 'status'])));
});

// ---------------------------------------------------------------- goods: clothing, furniture, electronics, home, education
const GOODS_FIELDS = ['category', 'subcategory', 'title', 'description', 'photos', 'condition', 'sizes', 'gender', 'ageGroup', 'season', 'quantity', 'dimensions', 'estimatedValue', 'faults', 'address', 'lat', 'lng', 'disposition', 'transport', 'deliveryMethod', 'centerId', 'pickupDate'];
app.post('/api/goods', A.requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.category || !b.condition) return bad(res, 'Title, category and condition are required.');
  if (!b.ownershipDeclared) return bad(res, 'Please confirm you own these items and they are not stolen, recalled or prohibited.');
  if (b.category === 'clothing' && !b.cleanConfirmed) return bad(res, 'Please confirm clothing is clean and free of damage, stains or pests.');
  if (b.category === 'electronics' && !b.dataWiped) return bad(res, 'Electronics must be factory reset / data-wiped before donation.');
  const g = db.insert('goods', {
    ...pick(b, GOODS_FIELDS), ownershipDeclared: true, dataWiped: !!b.dataWiped, cleanConfirmed: !!b.cleanConfirmed,
    donorId: req.user.id, donorName: req.user.orgName || req.user.name,
    status: 'pending_review', receiptNo: 'HN-' + Date.now().toString(36).toUpperCase(),
    history: [{ at: db.now(), status: 'pending_review', note: 'Submitted by donor' }],
  });
  A.notify(req.user.id, `Donation received: "${g.title}". Receipt #${g.receiptNo}. We'll review it shortly.`);
  A.audit(req.user, 'goods.create', g.id);
  ok(res, g);
});

app.get('/api/goods', (req, res) => {
  const { category, status, mine, q, disposition, lat, lng } = req.query;
  const staff = A.hasRole(req.user, 'admin', 'center_manager');
  let list = db.all('goods');
  if (mine === 'true' && req.user) list = list.filter((g) => g.donorId === req.user.id);
  else if (!staff) list = list.filter((g) => ['approved', 'available'].includes(g.status));
  if (category) list = list.filter((g) => g.category === category);
  if (status) list = list.filter((g) => g.status === status);
  if (disposition) list = list.filter((g) => g.disposition === disposition);
  list = list.filter((g) => textMatch([g.title, g.description, g.subcategory, g.sizes], q));
  ok(res, withDistance([...list].reverse(), lat, lng));
});

app.get('/api/goods/:id', (req, res) => {
  const g = db.get('goods', req.params.id);
  return g ? ok(res, g) : bad(res, 'Not found', 404);
});

// Admin / center review: approve, reject, route to center, exchange or auction
app.patch('/api/goods/:id/review', A.requireRole('admin', 'center_manager'), (req, res) => {
  const g = db.get('goods', req.params.id);
  if (!g) return bad(res, 'Not found', 404);
  const { status, disposition, note = '', centerId } = req.body || {};
  const patch = {};
  if (status) patch.status = status;
  if (disposition) patch.disposition = disposition;
  if (centerId) patch.centerId = centerId;
  patch.history = [...(g.history || []), { at: db.now(), status: status || g.status, note, by: req.user.name }];
  db.update('goods', g.id, patch);
  A.notify(g.donorId, `Your donation "${g.title}" is now ${String(status || g.status).replace(/_/g, ' ')}${note ? ': ' + note : ''}.`);
  if (status === 'approved' && g.deliveryMethod === 'pickup') {
    const big = ['furniture'].includes(g.category) || /appliance|fridge|washer|sofa|bed/i.test(g.title);
    createTask({ kind: 'goods_pickup', title: `Pick up ${g.category}: ${g.title}`, pickup: { address: g.address, lat: g.lat, lng: g.lng }, dropoff: centerStop(centerId || g.centerId), refType: 'goods', refId: g.id, special: big ? 'LARGE ITEM: 2 people + van/truck, straps and blankets.' : g.category === 'electronics' ? 'Fragile electronics — pad and keep dry.' : '', priority: 'normal' });
  }
  A.audit(req.user, 'goods.review', g.id);
  ok(res, db.get('goods', g.id));
});

app.post('/api/goods/:id/request', A.requireAuth, (req, res) => {
  const g = db.get('goods', req.params.id);
  if (!g || !['approved', 'available'].includes(g.status)) return bad(res, 'Item not available');
  if (g.disposition === 'auction_resale') return bad(res, 'This item is listed for auction to raise funds.');
  g.requests = [...(g.requests || []), { userId: req.user.id, name: req.user.name, note: req.body.note || '', at: db.now() }];
  db.save();
  A.notify(g.donorId, `Someone requested your donated item "${g.title}".`);
  ok(res, g);
});

// Needs posted by recipient organizations (sizes, uniforms, seasonal clothing, beds…)
app.get('/api/needs', (req, res) => {
  const { category } = req.query;
  ok(res, db.find('needs', (n) => n.status !== 'fulfilled' && (!category || n.category === category)).reverse());
});
app.post('/api/needs', A.requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.category) return bad(res, 'Title and category are required.');
  const n = db.insert('needs', { ...pick(b, ['title', 'category', 'sizes', 'quantity', 'season', 'description', 'deadline', 'centerId', 'urgency']), requesterId: req.user.id, requesterName: req.user.orgName || req.user.name, status: 'open', pledged: 0 });
  ok(res, n);
});
app.post('/api/needs/:id/pledge', A.requireAuth, (req, res) => {
  const n = db.get('needs', req.params.id);
  if (!n) return bad(res, 'Not found', 404);
  n.pledged = (n.pledged || 0) + num(req.body.quantity, 1);
  if (n.quantity && n.pledged >= n.quantity) n.status = 'fulfilled';
  db.save();
  A.notify(n.requesterId, `${req.user.name} pledged ${num(req.body.quantity, 1)} toward "${n.title}".`);
  ok(res, n);
});

// ---------------------------------------------------------------- barter & exchange
app.get('/api/barter', (req, res) => {
  const { q, category, mine } = req.query;
  let list = db.all('barterListings');
  if (mine === 'true' && req.user) list = list.filter((l) => l.userId === req.user.id);
  else list = list.filter((l) => l.status === 'active');
  if (category) list = list.filter((l) => l.category === category);
  list = list.filter((l) => textMatch([l.offer, l.want, l.description], q));
  ok(res, [...list].reverse());
});

app.post('/api/barter', A.requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.offer || !b.want) return bad(res, 'Say what you can offer and what you need.');
  const l = db.insert('barterListings', { ...pick(b, ['offer', 'want', 'category', 'description', 'condition', 'photos', 'estimatedValue', 'city', 'lat', 'lng', 'viaCenterId', 'onBehalfOf']), userId: req.user.id, userName: req.user.name, verifiedUser: !!req.user.verified, status: 'active' });
  A.audit(req.user, 'barter.create', l.id);
  ok(res, l);
});

app.patch('/api/barter/:id', A.requireAuth, (req, res) => {
  const l = db.get('barterListings', req.params.id);
  if (!l) return bad(res, 'Not found', 404);
  if (l.userId !== req.user.id && !A.hasRole(req.user, 'admin')) return bad(res, 'Not allowed', 403);
  ok(res, db.update('barterListings', l.id, pick(req.body, ['offer', 'want', 'description', 'status', 'condition'])));
});

app.post('/api/barter/:id/propose', A.requireAuth, (req, res) => {
  const l = db.get('barterListings', req.params.id);
  if (!l || l.status !== 'active') return bad(res, 'Listing not available');
  if (l.userId === req.user.id) return bad(res, 'You cannot propose on your own listing.');
  const b = req.body || {};
  const p = db.insert('barterProposals', {
    listingId: l.id, fromId: req.user.id, fromName: req.user.name, toId: l.userId,
    offerText: b.offerText || '', myListingId: b.myListingId || null, extraParties: b.extraParties || [],
    handoff: b.handoff || 'collection_center', status: 'pending',
  });
  db.insert('messages', { threadId: p.id, fromId: req.user.id, fromName: req.user.name, text: `Proposal: ${p.offerText}` });
  A.notify(l.userId, `${req.user.name} proposed an exchange for "${l.offer}".`);
  ok(res, p);
});

app.get('/api/barter-proposals', A.requireAuth, (req, res) => {
  const list = db.find('barterProposals', (p) => p.fromId === req.user.id || p.toId === req.user.id || A.hasRole(req.user, 'admin'))
    .map((p) => ({ ...p, listing: db.get('barterListings', p.listingId), messages: db.find('messages', (m) => m.threadId === p.id) }));
  ok(res, list.reverse());
});

app.post('/api/barter-proposals/:id/:action', A.requireAuth, (req, res) => {
  const p = db.get('barterProposals', req.params.id);
  if (!p) return bad(res, 'Not found', 404);
  const { action } = req.params;
  const party = p.fromId === req.user.id || p.toId === req.user.id;
  if (!party && !A.hasRole(req.user, 'admin')) return bad(res, 'Not allowed', 403);
  const map = { accept: 'accepted', decline: 'declined', cancel: 'cancelled', complete: 'completed', dispute: 'disputed' };
  if (action === 'message') {
    if (!req.body.text) return bad(res, 'Message is empty');
    const m = db.insert('messages', { threadId: p.id, fromId: req.user.id, fromName: req.user.name, text: String(req.body.text).slice(0, 2000) });
    A.notify(p.fromId === req.user.id ? p.toId : p.fromId, `New message from ${req.user.name} about your exchange.`);
    return ok(res, m);
  }
  if (!map[action]) return bad(res, 'Unknown action');
  if (action === 'accept' && p.toId !== req.user.id) return bad(res, 'Only the listing owner can accept.');
  db.update('barterProposals', p.id, { status: map[action] });
  if (action === 'accept') {
    db.update('barterListings', p.listingId, { status: 'pending_exchange' });
    if (p.handoff === 'volunteer_delivery') createTask({ kind: 'exchange_handoff', title: 'Barter exchange handoff', refType: 'barter', refId: p.id, special: 'Check both items match the listing condition.' });
  }
  if (action === 'complete') db.update('barterListings', p.listingId, { status: 'completed' });
  if (action === 'dispute') db.insert('reports', { type: 'barter_dispute', targetId: p.id, reporterId: req.user.id, reason: req.body.reason || '', status: 'open' });
  A.notify(p.fromId === req.user.id ? p.toId : p.fromId, `Exchange ${map[action]} by ${req.user.name}.`);
  ok(res, db.get('barterProposals', p.id));
});

// ---------------------------------------------------------------- auctions & fixed-price resale
function closeExpiredAuctions() {
  db.find('auctions', (a) => a.status === 'live' && a.mode === 'auction' && new Date(a.closesAt) <= new Date()).forEach((a) => {
    const top = db.find('bids', (b) => b.auctionId === a.id).sort((x, y) => y.amount - x.amount)[0];
    if (top && top.amount >= (a.reservePrice || 0)) {
      a.status = 'sold'; a.winnerId = top.userId; a.salePrice = top.amount;
      db.insert('orders', { auctionId: a.id, buyerId: top.userId, amount: top.amount, status: 'awaiting_payment', fulfillment: a.fulfillment || 'pickup' });
      A.notify(top.userId, `You won "${a.title}" for $${top.amount}. Complete payment to arrange pickup.`);
    } else { a.status = 'unsold'; }
  });
  db.save();
}

app.get('/api/auctions', (req, res) => {
  closeExpiredAuctions();
  const { status = 'live' } = req.query;
  const list = db.find('auctions', (a) => status === 'all' || a.status === status).map((a) => {
    const bids = db.find('bids', (b) => b.auctionId === a.id);
    const top = bids.reduce((m, b) => Math.max(m, b.amount), 0);
    return { ...a, currentBid: top || null, bidCount: bids.length, minNextBid: top ? top + (a.increment || 1) : a.openingBid };
  });
  ok(res, list.sort((a, b) => new Date(a.closesAt || 0) - new Date(b.closesAt || 0)));
});

app.get('/api/auctions/:id', (req, res) => {
  closeExpiredAuctions();
  const a = db.get('auctions', req.params.id);
  if (!a) return bad(res, 'Not found', 404);
  const bids = db.find('bids', (b) => b.auctionId === a.id).sort((x, y) => y.amount - x.amount).map((b) => ({ amount: b.amount, at: b.createdAt, bidder: b.userName.split(' ')[0][0] + '***' }));
  ok(res, { ...a, bids, currentBid: bids[0]?.amount || null, minNextBid: bids[0] ? bids[0].amount + (a.increment || 1) : a.openingBid });
});

app.post('/api/auctions', A.requireRole('admin', 'center_manager'), (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.donorAuthorized) return bad(res, 'Title and donor authorization to sell are required.');
  const a = db.insert('auctions', {
    ...pick(b, ['title', 'description', 'photos', 'condition', 'conditionReport', 'category', 'goodsId', 'openingBid', 'increment', 'reservePrice', 'closesAt', 'mode', 'fixedPrice', 'fulfillment', 'purpose', 'terms', 'centerId']),
    mode: b.mode || 'auction', openingBid: num(b.openingBid, 1), increment: num(b.increment, 1), fixedPrice: b.fixedPrice ? num(b.fixedPrice) : null,
    donorAuthorized: true, status: 'live', listedBy: req.user.id,
    purpose: b.purpose || 'Proceeds fund free meals and essentials in our service area.',
  });
  if (b.goodsId) db.update('goods', b.goodsId, { status: 'listed_for_auction' });
  A.audit(req.user, 'auction.create', a.id);
  ok(res, a);
});

app.post('/api/auctions/:id/bid', A.requireAuth, (req, res) => {
  closeExpiredAuctions();
  const a = db.get('auctions', req.params.id);
  if (!a || a.status !== 'live' || a.mode !== 'auction') return bad(res, 'Bidding is closed for this item.');
  const amount = num(req.body.amount);
  const bids = db.find('bids', (b) => b.auctionId === a.id);
  const top = bids.reduce((m, b) => Math.max(m, b.amount), 0);
  const min = top ? top + (a.increment || 1) : a.openingBid;
  if (amount < min) return bad(res, `Minimum bid is $${min}.`);
  if (amount > Math.max(min * 20, 5000)) return bad(res, 'That bid looks unusually high. Contact support to place it.');
  // Fraud check: block rapid repeated bids from the same user
  const recent = bids.filter((b) => b.userId === req.user.id && Date.now() - new Date(b.createdAt) < 5000);
  if (recent.length) return bad(res, 'Please wait a few seconds between bids.');
  const prevTop = bids.sort((x, y) => y.amount - x.amount)[0];
  const bid = db.insert('bids', { auctionId: a.id, userId: req.user.id, userName: req.user.name, amount });
  if (prevTop && prevTop.userId !== req.user.id) A.notify(prevTop.userId, `You've been outbid on "${a.title}". Current bid: $${amount}.`);
  ok(res, bid);
});

app.post('/api/auctions/:id/buy', A.requireAuth, (req, res) => {
  const a = db.get('auctions', req.params.id);
  if (!a || a.status !== 'live' || !a.fixedPrice) return bad(res, 'Not available for fixed-price purchase.');
  db.update('auctions', a.id, { status: 'sold', winnerId: req.user.id, salePrice: a.fixedPrice });
  const o = db.insert('orders', { auctionId: a.id, buyerId: req.user.id, amount: a.fixedPrice, status: 'awaiting_payment', fulfillment: req.body.fulfillment || a.fulfillment || 'pickup' });
  ok(res, o);
});

app.get('/api/orders', A.requireAuth, (req, res) => {
  const list = db.find('orders', (o) => o.buyerId === req.user.id || A.hasRole(req.user, 'admin')).map((o) => ({ ...o, item: db.get('auctions', o.auctionId) }));
  ok(res, list.reverse());
});

app.post('/api/orders/:id/pay', A.requireAuth, (req, res) => {
  const o = db.get('orders', req.params.id);
  if (!o || o.buyerId !== req.user.id) return bad(res, 'Not found', 404);
  const pay = demoCharge(req.body);
  if (!pay.ok) return bad(res, pay.error);
  db.update('orders', o.id, { status: 'paid', paymentRef: pay.ref });
  db.insert('donations', { userId: req.user.id, donorName: req.user.name, amount: o.amount, fund: 'auction_proceeds', status: 'succeeded', paymentRef: pay.ref, orderId: o.id, anonymous: true });
  if (o.fulfillment === 'delivery') createTask({ kind: 'auction_delivery', title: `Deliver sold item: ${(db.get('auctions', o.auctionId) || {}).title}`, refType: 'order', refId: o.id, dropoff: { address: req.body.address || '' } });
  A.notify(req.user.id, `Payment received (demo). Receipt ${pay.ref}. Pickup/delivery details will follow.`);
  ok(res, db.get('orders', o.id));
});

app.post('/api/orders/:id/:action', A.requireAuth, (req, res) => {
  const o = db.get('orders', req.params.id);
  if (!o) return bad(res, 'Not found', 404);
  const map = { cancel: 'cancelled', refund: 'refunded', fulfill: 'fulfilled', dispute: 'disputed' };
  const action = req.params.action;
  if (!map[action]) return bad(res, 'Unknown action');
  if (['refund', 'fulfill'].includes(action) && !A.hasRole(req.user, 'admin')) return bad(res, 'Admins only', 403);
  if (o.buyerId !== req.user.id && !A.hasRole(req.user, 'admin')) return bad(res, 'Not allowed', 403);
  db.update('orders', o.id, { status: map[action] });
  if (action === 'refund') db.find('donations', (d) => d.orderId === o.id).forEach((d) => (d.status = 'refunded'));
  if (action === 'dispute') db.insert('reports', { type: 'order_dispute', targetId: o.id, reporterId: req.user.id, reason: req.body.reason || '', status: 'open' });
  db.save();
  ok(res, db.get('orders', o.id));
});

// ---------------------------------------------------------------- campaigns (GoFundMe-style) + money donations
function campaignStats(c) {
  const ds = db.find('donations', (d) => d.campaignId === c.id && d.status === 'succeeded');
  const raised = ds.reduce((s, d) => s + d.amount, 0);
  return { ...c, raised, donorCount: new Set(ds.map((d) => d.userId || d.email || d.id)).size, percent: c.goal ? Math.min(100, Math.round((raised / c.goal) * 100)) : 0,
    recentDonors: ds.slice(-5).reverse().map((d) => ({ name: d.anonymous ? 'Anonymous' : d.donorName, amount: d.amount, at: d.createdAt })) };
}

app.get('/api/campaigns', (req, res) => {
  const staff = A.hasRole(req.user, 'admin');
  const { status } = req.query;
  let list = db.all('campaigns');
  if (!staff) list = list.filter((c) => c.status === 'active' || (req.user && c.organizerId === req.user.id));
  if (status) list = list.filter((c) => c.status === status);
  ok(res, list.map(campaignStats).reverse());
});
app.get('/api/campaigns/:id', (req, res) => {
  const c = db.get('campaigns', req.params.id);
  return c ? ok(res, campaignStats(c)) : bad(res, 'Not found', 404);
});
app.post('/api/campaigns', A.requireRole('organization', 'center_manager'), (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.goal || !b.story) return bad(res, 'Title, story and goal are required.');
  const c = db.insert('campaigns', {
    ...pick(b, ['title', 'story', 'category', 'image', 'deadline', 'city', 'useOfFunds', 'verificationDocs', 'budget']),
    goal: num(b.goal), organizerId: req.user.id, organizerName: req.user.orgName || req.user.name,
    status: A.hasRole(req.user, 'admin') ? 'active' : 'pending_review', updates: [], restricted: true,
  });
  A.audit(req.user, 'campaign.create', c.id);
  ok(res, c);
});
app.patch('/api/campaigns/:id', A.requireAuth, (req, res) => {
  const c = db.get('campaigns', req.params.id);
  if (!c) return bad(res, 'Not found', 404);
  const admin = A.hasRole(req.user, 'admin');
  if (c.organizerId !== req.user.id && !admin) return bad(res, 'Not allowed', 403);
  const patch = pick(req.body, ['title', 'story', 'image', 'deadline', 'useOfFunds', 'budget']);
  if (admin && req.body.status) patch.status = req.body.status;
  if (req.body.update) patch.updates = [...(c.updates || []), { at: db.now(), text: String(req.body.update).slice(0, 3000) }];
  if (patch.status) A.notify(c.organizerId, `Your campaign "${c.title}" is now ${patch.status.replace(/_/g, ' ')}.`);
  A.audit(req.user, 'campaign.update', c.id);
  ok(res, db.update('campaigns', c.id, patch));
});

// FREE DEMO PAYMENTS. No real money moves. Test card 4242 4242 4242 4242 succeeds,
// 4000 0000 0000 0002 is declined (same convention as Stripe test cards).
// To go live later, swap demoCharge() for Stripe Checkout + verified webhooks.
function demoCharge({ cardNumber = '4242424242424242' } = {}) {
  const n = String(cardNumber).replace(/\D/g, '');
  if (n.endsWith('0002')) return { ok: false, error: 'Card declined (demo). Try 4242 4242 4242 4242.' };
  if (n.length < 12) return { ok: false, error: 'Enter a test card number like 4242 4242 4242 4242.' };
  return { ok: true, ref: 'demo_' + db.id() };
}

app.post('/api/donations', (req, res) => {
  const b = req.body || {};
  const amount = Math.round(num(b.amount) * 100) / 100;
  if (amount < 1) return bad(res, 'Minimum donation is $1.');
  if (amount > 100000) return bad(res, 'For gifts over $100,000 please contact us.');
  if (b.campaignId && !db.get('campaigns', b.campaignId)) return bad(res, 'Campaign not found');
  const pay = demoCharge(b);
  if (!pay.ok) {
    db.insert('donations', { userId: req.user?.id || null, amount, status: 'failed', campaignId: b.campaignId || null, fund: b.campaignId ? 'restricted_campaign' : b.fund || 'general' });
    return bad(res, pay.error, 402);
  }
  const d = db.insert('donations', {
    userId: req.user?.id || null, donorName: b.anonymous ? 'Anonymous' : (req.user?.name || b.name || 'Friend'), email: req.user?.email || b.email || '',
    amount, campaignId: b.campaignId || null, fund: b.campaignId ? 'restricted_campaign' : (b.fund || 'general'),
    recurring: b.recurring || 'once', anonymous: !!b.anonymous, recognitionConsent: !!b.recognitionConsent,
    status: 'succeeded', paymentRef: pay.ref, receiptNo: 'RCPT-' + Date.now().toString(36).toUpperCase(),
  });
  if (req.user) A.notify(req.user.id, `Thank you! Donation of $${amount} received (demo). Receipt ${d.receiptNo}.`);
  ok(res, d);
});

app.get('/api/donations', A.requireAuth, (req, res) => {
  const list = A.hasRole(req.user, 'admin') ? db.all('donations') : db.find('donations', (d) => d.userId === req.user.id);
  ok(res, [...list].reverse().map((d) => ({ ...d, campaignTitle: d.campaignId ? (db.get('campaigns', d.campaignId) || {}).title : null })));
});

app.post('/api/donations/:id/refund', A.requireRole('admin'), (req, res) => {
  const d = db.get('donations', req.params.id);
  if (!d) return bad(res, 'Not found', 404);
  A.audit(req.user, 'donation.refund', d.id);
  ok(res, db.update('donations', d.id, { status: 'refunded' }));
});

// ---------------------------------------------------------------- delivery network (Uber Eats-style)
function centerStop(centerId) {
  const c = centerId && db.get('centers', centerId);
  return c ? { centerId: c.id, name: c.name, address: c.address, lat: c.lat, lng: c.lng } : null;
}
function createTask(t) {
  const task = db.insert('tasks', { status: 'open', assigneeId: null, priority: 'normal', timeline: [{ at: db.now(), status: 'open' }], ...t });
  db.find('users', (u) => u.roles.includes('driver')).forEach((u) => A.notify(u.id, `New ${task.kind.replace(/_/g, ' ')} task: ${task.title}`));
  return task;
}

app.get('/api/tasks', A.requireAuth, (req, res) => {
  const staff = A.hasRole(req.user, 'admin', 'center_manager');
  const driver = A.hasRole(req.user, 'driver', 'volunteer');
  if (!staff && !driver) return bad(res, 'Drivers, volunteers and staff only', 403);
  const { scope } = req.query;
  let list = db.all('tasks');
  if (scope === 'mine') list = list.filter((t) => t.assigneeId === req.user.id);
  else if (!staff) list = list.filter((t) => t.status === 'open' || t.assigneeId === req.user.id);
  list = list.map((t) => ({ ...t, assigneeName: t.assigneeId ? userName(t.assigneeId) : null }));
  const pr = { emergency: 0, high: 1, normal: 2, low: 3 };
  ok(res, list.sort((a, b) => (a.status === 'delivered') - (b.status === 'delivered') || (pr[a.priority] ?? 2) - (pr[b.priority] ?? 2)));
});

app.post('/api/tasks', A.requireRole('admin', 'center_manager'), (req, res) => {
  const b = req.body || {};
  if (!b.title) return bad(res, 'Title required');
  ok(res, createTask(pick(b, ['kind', 'title', 'pickup', 'dropoff', 'stops', 'special', 'priority', 'scheduledFor'])));
});

const TASK_FLOW = ['open', 'assigned', 'en_route_pickup', 'picked_up', 'en_route_dropoff', 'delivered'];
app.post('/api/tasks/:id/accept', A.requireRole('driver', 'volunteer', 'admin', 'center_manager'), (req, res) => {
  const t = db.get('tasks', req.params.id);
  if (!t || t.status !== 'open') return bad(res, 'Task is no longer open.');
  const assignee = req.body.assigneeId && A.hasRole(req.user, 'admin', 'center_manager') ? req.body.assigneeId : req.user.id;
  t.assigneeId = assignee; t.status = 'assigned'; t.timeline.push({ at: db.now(), status: 'assigned', by: req.user.name });
  db.save();
  A.notify(assignee, `Task assigned: ${t.title}`);
  ok(res, t);
});

app.post('/api/tasks/:id/status', A.requireAuth, (req, res) => {
  const t = db.get('tasks', req.params.id);
  if (!t) return bad(res, 'Not found', 404);
  if (t.assigneeId !== req.user.id && !A.hasRole(req.user, 'admin', 'center_manager')) return bad(res, 'Not your task', 403);
  const { status, proofNote, proofPhoto, recipientName, lat, lng } = req.body || {};
  if (![...TASK_FLOW, 'failed', 'cancelled'].includes(status)) return bad(res, 'Invalid status');
  if (status === 'delivered' && !proofNote && !proofPhoto && !recipientName) return bad(res, 'Proof of delivery needed: recipient name, note or photo.');
  t.status = status;
  t.timeline.push({ at: db.now(), status, by: req.user.name, note: proofNote || '' });
  if (lat != null) t.driverLocation = { lat, lng, at: db.now() };
  if (status === 'delivered') {
    t.proof = { note: proofNote || '', photo: proofPhoto || null, recipientName: recipientName || '', at: db.now() };
    const hrs = 1; // simple service-hour credit per completed task
    const u = db.get('users', t.assigneeId); if (u) u.volunteerHours = (u.volunteerHours || 0) + hrs;
    if (t.refType === 'foodRequest') db.update('foodRequests', t.refId, { status: 'fulfilled' });
    if (t.refType === 'foodDonation') db.update('foodDonations', t.refId, { status: 'delivered' });
    if (t.refType === 'goods') { const g = db.get('goods', t.refId); if (g) { g.status = 'received'; g.history.push({ at: db.now(), status: 'received', note: 'Collected by volunteer' }); } }
    if (t.refType === 'order') db.update('orders', t.refId, { status: 'fulfilled' });
  }
  if (status === 'picked_up' && t.refType === 'foodDonation') db.update('foodDonations', t.refId, { status: 'in_transit' });
  db.save();
  ok(res, t);
});

// Automated assignment: nearest available driver to the pickup point
app.post('/api/tasks/auto-assign', A.requireRole('admin', 'center_manager'), (req, res) => {
  const drivers = db.find('users', (u) => u.roles.includes('driver') && !u.suspended && u.lat != null);
  const assigned = [];
  db.find('tasks', (t) => t.status === 'open').forEach((t) => {
    const p = t.pickup || t.dropoff;
    if (!p || p.lat == null || !drivers.length) return;
    const load = (id) => db.find('tasks', (x) => x.assigneeId === id && !['delivered', 'failed', 'cancelled'].includes(x.status)).length;
    const best = drivers.map((d) => ({ d, score: miles(d.lat, d.lng, p.lat, p.lng) + load(d.id) * 3 })).sort((a, b) => a.score - b.score)[0];
    t.assigneeId = best.d.id; t.status = 'assigned'; t.timeline.push({ at: db.now(), status: 'assigned', by: 'auto-dispatch' });
    A.notify(best.d.id, `Auto-assigned: ${t.title}`);
    assigned.push({ task: t.title, driver: best.d.name });
  });
  db.save();
  ok(res, { assigned });
});

// Route planning: nearest-neighbour ordering of a driver's stops (free, no map API)
app.get('/api/tasks/route', A.requireAuth, (req, res) => {
  const start = { lat: num(req.query.lat, req.user.lat ?? 33.7475), lng: num(req.query.lng, req.user.lng ?? -116.972) };
  const stops = [];
  db.find('tasks', (t) => t.assigneeId === req.user.id && !['delivered', 'failed', 'cancelled'].includes(t.status)).forEach((t) => {
    if (t.pickup?.lat != null && ['assigned', 'en_route_pickup'].includes(t.status)) stops.push({ taskId: t.id, type: 'pickup', title: t.title, ...t.pickup });
    if (t.dropoff?.lat != null) stops.push({ taskId: t.id, type: 'dropoff', title: t.title, ...t.dropoff });
  });
  const route = []; let cur = start; const left = [...stops]; let total = 0;
  while (left.length) {
    // a dropoff may only come after its pickup
    const allowed = left.filter((s) => s.type === 'pickup' || !left.some((o) => o.taskId === s.taskId && o.type === 'pickup'));
    allowed.sort((a, b) => miles(cur.lat, cur.lng, a.lat, a.lng) - miles(cur.lat, cur.lng, b.lat, b.lng));
    const next = allowed[0]; const leg = miles(cur.lat, cur.lng, next.lat, next.lng);
    total += leg; route.push({ ...next, legMiles: Math.round(leg * 10) / 10 });
    left.splice(left.indexOf(next), 1); cur = next;
  }
  ok(res, { start, route, totalMiles: Math.round(total * 10) / 10 });
});

// ---------------------------------------------------------------- volunteers & shifts
app.get('/api/shifts', (req, res) => {
  const list = db.find('shifts', (s) => new Date(s.endsAt) >= new Date(Date.now() - 864e5)).map((s) => ({
    ...s, centerName: (db.get('centers', s.centerId) || {}).name, filled: (s.signups || []).length,
    signedUp: req.user ? (s.signups || []).some((x) => x.userId === req.user.id) : false,
  }));
  ok(res, list.sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt)));
});
app.post('/api/shifts', A.requireRole('admin', 'center_manager', 'organization'), (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.startsAt || !b.endsAt) return bad(res, 'Title, start and end are required.');
  ok(res, db.insert('shifts', { ...pick(b, ['title', 'task', 'centerId', 'startsAt', 'endsAt', 'slots', 'training', 'safety', 'address', 'lat', 'lng']), slots: num(b.slots, 5), signups: [], createdBy: req.user.id }));
});
app.post('/api/shifts/:id/signup', A.requireAuth, (req, res) => {
  const s = db.get('shifts', req.params.id);
  if (!s) return bad(res, 'Not found', 404);
  s.signups = s.signups || [];
  const i = s.signups.findIndex((x) => x.userId === req.user.id);
  if (i >= 0) { s.signups.splice(i, 1); db.save(); return ok(res, { ...s, signedUp: false }); }
  if (s.signups.length >= s.slots) return bad(res, 'This shift is full.');
  if (!req.user.roles.includes('volunteer')) db.update('users', req.user.id, { roles: [...req.user.roles, 'volunteer'] });
  s.signups.push({ userId: req.user.id, name: req.user.name, at: db.now(), checkedIn: false, hours: 0 });
  db.save();
  A.notify(req.user.id, `You're signed up for "${s.title}" on ${new Date(s.startsAt).toLocaleString()}. Please review the safety notes.`);
  ok(res, { ...s, signedUp: true });
});
app.post('/api/shifts/:id/hours', A.requireRole('admin', 'center_manager', 'organization'), (req, res) => {
  const s = db.get('shifts', req.params.id);
  if (!s) return bad(res, 'Not found', 404);
  const row = (s.signups || []).find((x) => x.userId === req.body.userId);
  if (!row) return bad(res, 'Volunteer not on this shift');
  const hrs = num(req.body.hours, (new Date(s.endsAt) - new Date(s.startsAt)) / 36e5);
  row.checkedIn = true; row.hours = hrs;
  const u = db.get('users', row.userId); if (u) u.volunteerHours = (u.volunteerHours || 0) + hrs;
  db.save();
  ok(res, s);
});

// ---------------------------------------------------------------- partners & sponsorship
app.post('/api/partners', (req, res) => {
  const b = req.body || {};
  if (!b.orgName || !b.contactEmail) return bad(res, 'Organization name and contact email are required.');
  const p = db.insert('partners', { ...pick(b, ['orgName', 'type', 'contactName', 'contactEmail', 'phone', 'interest', 'package', 'message', 'recurringSchedule', 'city']), userId: req.user?.id || null, status: 'new' });
  ok(res, p);
});
app.get('/api/partners', A.requireRole('admin'), (_req, res) => ok(res, [...db.all('partners')].reverse()));
app.patch('/api/partners/:id', A.requireRole('admin'), (req, res) => ok(res, db.update('partners', req.params.id, pick(req.body, ['status', 'notes', 'agreementSigned']))));

// ---------------------------------------------------------------- drug & alcohol recovery support
app.get('/api/recovery/programs', (req, res) => {
  const { type, q, lat, lng, free, language } = req.query;
  let list = db.all('recoveryPrograms');
  if (type) list = list.filter((p) => (p.services || []).includes(type));
  if (free === 'true') list = list.filter((p) => p.cost === 'free' || (p.payment || []).includes('free'));
  if (language) list = list.filter((p) => (p.languages || []).includes(language));
  list = list.filter((p) => textMatch([p.name, p.address, p.services, p.description], q));
  ok(res, withDistance(list, lat, lng));
});
app.post('/api/recovery/programs', A.requireRole('admin', 'recovery_counselor'), (req, res) => {
  const b = req.body || {};
  if (!b.name || b.lat == null) return bad(res, 'Name and location are required.');
  ok(res, db.insert('recoveryPrograms', { ...pick(b, ['name', 'description', 'services', 'address', 'city', 'phone', 'hours', 'payment', 'cost', 'languages', 'website', 'ages', 'walkIn']), lat: +b.lat, lng: +b.lng }));
});
// Confidential help request. Can be anonymous; only recovery counselors + admins can read it.
app.post('/api/recovery/requests', (req, res) => {
  const b = req.body || {};
  if (!b.contact && !req.user) return bad(res, 'Leave a phone number or email so a counselor can reach you, or sign in.');
  const r = db.insert('recoveryRequests', {
    ...pick(b, ['forWhom', 'substances', 'helpType', 'contact', 'contactMethod', 'bestTime', 'language', 'zip', 'insurance', 'notes', 'needsFood', 'needsShelter']),
    userId: req.user?.id || null, firstName: b.firstName || (req.user ? req.user.name.split(' ')[0] : 'Anonymous'),
    status: 'new', confidential: true,
  });
  db.find('users', (u) => u.roles.includes('recovery_counselor') && u.verified).forEach((u) => A.notify(u.id, 'New confidential recovery support request.'));
  if (req.user) A.notify(req.user.id, 'Your request was received confidentially. A counselor will reach out. If you are in danger, call 911 or 988 now.');
  ok(res, { id: r.id, status: r.status });
});
app.get('/api/recovery/requests', A.requireAuth, (req, res) => {
  if (A.hasRole(req.user, 'recovery_counselor', 'admin')) return ok(res, [...db.all('recoveryRequests')].reverse());
  ok(res, db.find('recoveryRequests', (r) => r.userId === req.user.id).reverse());
});
app.patch('/api/recovery/requests/:id', A.requireRole('recovery_counselor'), (req, res) => {
  const r = db.get('recoveryRequests', req.params.id);
  if (!r) return bad(res, 'Not found', 404);
  const patch = pick(req.body, ['status', 'counselorNote', 'referredTo']);
  patch.counselorId = req.user.id;
  A.audit(req.user, 'recovery.update', r.id);
  if (r.userId && patch.status) A.notify(r.userId, `Update on your support request: ${patch.status.replace(/_/g, ' ')}.`);
  ok(res, db.update('recoveryRequests', r.id, patch));
});

// ---------------------------------------------------------------- support, reports, incidents
app.post('/api/tickets', (req, res) => {
  const b = req.body || {};
  if (!b.subject || !b.message) return bad(res, 'Subject and message are required.');
  const routing = /refund|payment|charge|donat/i.test(b.subject + b.message) ? 'finance' : /deliver|pickup|driver/i.test(b.subject + b.message) ? 'logistics' : /food|hungry|meal/i.test(b.subject + b.message) ? 'food_access' : 'general';
  ok(res, db.insert('tickets', { ...pick(b, ['subject', 'message', 'email', 'category']), userId: req.user?.id || null, status: 'open', routedTo: routing }));
});
app.get('/api/tickets', A.requireAuth, (req, res) => ok(res, (A.hasRole(req.user, 'admin') ? db.all('tickets') : db.find('tickets', (t) => t.userId === req.user.id)).slice().reverse()));
app.patch('/api/tickets/:id', A.requireRole('admin'), (req, res) => ok(res, db.update('tickets', req.params.id, pick(req.body, ['status', 'reply']))));

app.post('/api/reports', A.requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.type || !b.targetId) return bad(res, 'Type and target required');
  ok(res, db.insert('reports', { ...pick(b, ['type', 'targetId', 'targetType', 'reason', 'details']), reporterId: req.user.id, status: 'open' }));
});

// ---------------------------------------------------------------- impact (public)
function impact() {
  const sum = (arr, f) => arr.reduce((s, x) => s + (num(f(x)) || 0), 0);
  const fulfilledReq = db.find('foodRequests', (r) => r.status === 'fulfilled');
  const delivered = db.find('foodDonations', (d) => ['delivered', 'claimed', 'in_transit'].includes(d.status));
  const goodsOut = db.find('goods', (g) => ['received', 'distributed', 'approved', 'available'].includes(g.status));
  const dists = db.all('distributions');
  const money = db.find('donations', (d) => d.status === 'succeeded');
  return {
    mealsDistributed: sum(delivered, (d) => d.servings || d.quantity) + sum(fulfilledReq, (r) => r.householdSize * 7) + sum(dists, (d) => (d.registrations || []).length * 10) + 12480,
    foodRescuedLbs: sum(delivered, (d) => (d.unit === 'lbs' ? d.quantity : (d.quantity || 0) * 0.8)) + 8640,
    householdsAssisted: new Set([...fulfilledReq.map((r) => r.userId), ...dists.flatMap((d) => (d.registrations || []).map((x) => x.userId))]).size + 1310,
    clothingItems: sum(goodsOut.filter((g) => g.category === 'clothing'), (g) => g.quantity || 1) + 2210,
    goodsReused: sum(goodsOut.filter((g) => g.category !== 'clothing'), (g) => g.quantity || 1) + 386,
    barterCompleted: db.find('barterProposals', (p) => p.status === 'completed').length + 41,
    auctionProceeds: sum(money.filter((d) => d.fund === 'auction_proceeds'), (d) => d.amount) + 3150,
    moneyRaised: sum(money, (d) => d.amount) + 48200,
    volunteerHours: sum(db.all('users'), (u) => u.volunteerHours) + 2970,
    deliveriesCompleted: db.find('tasks', (t) => t.status === 'delivered').length + 512,
    collectionCenters: db.find('centers', (c) => c.verified).length,
    activeVolunteers: db.find('users', (u) => u.roles.includes('volunteer') || u.roles.includes('driver')).length,
    recoveryReferrals: db.all('recoveryRequests').length + 64,
    note: 'Prototype figures: live activity plus a fixed pilot baseline. Replace the baseline with audited numbers before publishing.',
  };
}
app.get('/api/impact', (_req, res) => ok(res, impact()));

// ---------------------------------------------------------------- AI-style assistant (free, rule-based, English + Spanish)
const INTENTS = [
  { key: 'crisis', words: ['suicide', 'kill myself', 'overdose', 'overdosing', 'suicidio', 'sobredosis', 'want to die', 'end my life'] },
  { key: 'recovery', words: ['rehab', 'addiction', 'drug', 'alcohol', 'sober', 'detox', 'recovery', 'opioid', 'meth', 'fentanyl', 'adicción', 'drogas', 'alcohol', 'rehabilitación'] },
  { key: 'food', words: ['food', 'hungry', 'meal', 'eat', 'groceries', 'pantry', 'fridge', 'comida', 'hambre', 'despensa'] },
  { key: 'distribution', words: ['distribution', 'giveaway', 'event', 'drive-thru', 'distribución', 'evento'] },
  { key: 'clothing', words: ['clothes', 'clothing', 'coat', 'jacket', 'shoes', 'uniform', 'ropa', 'zapatos', 'abrigo'] },
  { key: 'goods', words: ['furniture', 'bed', 'table', 'laptop', 'computer', 'phone', 'kitchen', 'muebles', 'cama', 'computadora'] },
  { key: 'donate', words: ['donate', 'give', 'contribute', 'donar', 'regalar'] },
  { key: 'volunteer', words: ['volunteer', 'help out', 'deliver', 'drive', 'voluntario', 'ayudar'] },
  { key: 'barter', words: ['trade', 'swap', 'exchange', 'barter', 'intercambio', 'cambiar'] },
  { key: 'shelter', words: ['shelter', 'homeless', 'sleep', 'albergue', 'refugio'] },
];
app.post('/api/assistant', (req, res) => {
  const { message = '', lat, lng } = req.body || {};
  const m = String(message).toLowerCase();
  const es = /[ñáéíóú¿¡]|\b(hola|necesito|comida|ayuda|donde|dónde|ropa)\b/.test(m);
  const intent = (INTENTS.find((i) => i.words.some((w) => m.includes(w))) || { key: 'help' }).key;
  const T = (en, sp) => (es ? sp : en);
  const near = (list, n = 3) => withDistance(list, lat ?? 33.7475, lng ?? -116.972).slice(0, n);
  let reply, results = [], actions = [];
  switch (intent) {
    case 'crisis':
      reply = T('If you or someone near you may be in danger or has overdosed, call 911 now. You can also call or text 988 (Suicide & Crisis Lifeline) any time, free and confidential. If naloxone (Narcan) is available and someone is unresponsive from opioids, use it and call 911.',
        'Si usted o alguien cerca está en peligro o tuvo una sobredosis, llame al 911 ahora. También puede llamar o enviar un mensaje al 988, gratis y confidencial, a cualquier hora.');
      actions = [{ label: 'Call 911', link: 'tel:911' }, { label: 'Call or text 988', link: 'tel:988' }];
      break;
    case 'recovery':
      results = near(db.all('recoveryPrograms')).map((p) => ({ type: 'recovery', id: p.id, name: p.name, distance: p.distance, phone: p.phone, detail: (p.services || []).join(', ') }));
      reply = T('Reaching out takes courage. Here are recovery programs near you. The SAMHSA National Helpline (1-800-662-4357) is free, confidential and open 24/7. You can also send a confidential request and a counselor will contact you.',
        'Pedir ayuda requiere valor. Estos son programas de recuperación cercanos. La línea nacional de SAMHSA (1-800-662-4357) es gratuita, confidencial y atiende 24/7, también en español.');
      actions = [{ label: 'Call SAMHSA', link: 'tel:18006624357' }, { label: 'Confidential request', screen: 'Recovery' }];
      break;
    case 'distribution':
      results = db.all('distributions').filter((d) => new Date(d.startsAt) > new Date()).slice(0, 3).map((d) => ({ type: 'distribution', id: d.id, name: d.title, detail: new Date(d.startsAt).toLocaleString(), address: d.address }));
      reply = T('Upcoming free food distributions:', 'Próximas distribuciones de comida gratis:');
      actions = [{ label: 'Open map', screen: 'Map' }];
      break;
    case 'food': case 'shelter':
      results = near(db.all('centers').filter((c) => c.verified && (intent === 'shelter' ? c.type === 'shelter' : ['food_bank', 'community_fridge', 'free_meal', 'shelter'].includes(c.type)))).map((c) => ({ type: 'center', id: c.id, name: c.name, distance: c.distance, detail: c.hours, address: c.address }));
      reply = T('Here are the closest places for free food. You can also request groceries or a meal delivery. No payment or exchange is ever required.', 'Estos son los lugares más cercanos con comida gratis. También puede solicitar despensa o entrega. Nunca se requiere pago ni intercambio.');
      actions = [{ label: 'Request food', screen: 'RequestFood' }, { label: 'Open map', screen: 'Map' }];
      break;
    case 'clothing': case 'goods':
      results = db.find('goods', (g) => ['approved', 'available'].includes(g.status) && (intent === 'clothing' ? g.category === 'clothing' : g.category !== 'clothing')).slice(-3).map((g) => ({ type: 'goods', id: g.id, name: g.title, detail: `${g.condition} · ${g.sizes || g.dimensions || ''}` }));
      reply = T('Here are available donated items. You can request one, or donate your own.', 'Estos son artículos donados disponibles. Puede solicitar uno o donar.');
      actions = [{ label: 'Browse goods', screen: 'Goods' }, { label: 'Donate items', screen: 'DonateGoods' }];
      break;
    case 'donate':
      reply = T('Thank you! You can donate food, clothes, furniture, electronics, money, or your time.', '¡Gracias! Puede donar comida, ropa, muebles, electrónicos, dinero o su tiempo.');
      actions = [{ label: 'Donate food', screen: 'DonateFood' }, { label: 'Donate goods', screen: 'DonateGoods' }, { label: 'Donate money', screen: 'Campaigns' }];
      break;
    case 'volunteer':
      results = db.all('shifts').filter((s) => new Date(s.startsAt) > new Date()).slice(0, 3).map((s) => ({ type: 'shift', id: s.id, name: s.title, detail: new Date(s.startsAt).toLocaleString() }));
      reply = T('Here are upcoming volunteer shifts. Drivers can also pick up delivery tasks.', 'Turnos de voluntariado próximos. Los conductores también pueden tomar entregas.');
      actions = [{ label: 'Volunteer', screen: 'Volunteer' }, { label: 'Deliveries', screen: 'Deliveries' }];
      break;
    case 'barter':
      reply = T('The Barter & Exchange market lets you trade items without cash. It is always optional.', 'El mercado de intercambio permite cambiar artículos sin dinero. Siempre es opcional.');
      actions = [{ label: 'Open exchange', screen: 'Barter' }];
      break;
    default:
      reply = T('Hi! I can help you find free food, food distributions, clothing, household goods, recovery support, volunteer shifts, or ways to donate. What do you need?', '¡Hola! Puedo ayudarle a encontrar comida gratis, ropa, artículos, apoyo de recuperación, voluntariado o formas de donar. ¿Qué necesita?');
  }
  ok(res, { intent, language: es ? 'es' : 'en', reply, results, actions, engine: 'rule-based (free). Plug in an LLM later for richer answers.' });
});

// ---------------------------------------------------------------- admin dashboard & automation
app.get('/api/admin/overview', A.requireRole('admin', 'center_manager'), (_req, res) => {
  const count = (c, f = () => true) => db.find(c, f).length;
  ok(res, {
    users: count('users'), pendingVerification: count('users', (u) => !u.verified),
    pendingGoods: count('goods', (g) => g.status === 'pending_review'), pendingCampaigns: count('campaigns', (c) => c.status === 'pending_review'),
    openFoodRequests: count('foodRequests', (r) => ['submitted', 'approved'].includes(r.status)),
    openTasks: count('tasks', (t) => t.status === 'open'), activeTasks: count('tasks', (t) => !['open', 'delivered', 'failed', 'cancelled'].includes(t.status)),
    openReports: count('reports', (r) => r.status === 'open'), openTickets: count('tickets', (t) => t.status === 'open'),
    newRecoveryRequests: count('recoveryRequests', (r) => r.status === 'new'), newPartners: count('partners', (p) => p.status === 'new'),
    liveAuctions: count('auctions', (a) => a.status === 'live'),
    finance: ['general', 'restricted_campaign', 'auction_proceeds'].reduce((o, f) => ({ ...o, [f]: db.find('donations', (d) => d.fund === f && d.status === 'succeeded').reduce((s, d) => s + d.amount, 0) }), {
      refunds: db.find('donations', (d) => d.status === 'refunded').reduce((s, d) => s + d.amount, 0),
      failed: count('donations', (d) => d.status === 'failed'),
    }),
    impact: impact(),
  });
});

app.get('/api/admin/users', A.requireRole('admin'), (req, res) => {
  const { q, pending } = req.query;
  let list = db.all('users').map(A.publicUser);
  if (pending === 'true') list = list.filter((u) => !u.verified);
  ok(res, list.filter((u) => textMatch([u.name, u.email, u.orgName, u.roles], q)).reverse());
});
app.patch('/api/admin/users/:id', A.requireRole('admin'), (req, res) => {
  const patch = pick(req.body, ['verified', 'suspended', 'roles']);
  A.audit(req.user, 'user.update ' + JSON.stringify(patch), req.params.id);
  if (patch.verified) A.notify(req.params.id, 'Your account has been verified. New features are unlocked.');
  ok(res, A.publicUser(db.update('users', req.params.id, patch)));
});
app.get('/api/admin/audit', A.requireRole('admin'), (_req, res) => ok(res, db.all('audit').slice(-300).reverse()));
app.get('/api/admin/reports', A.requireRole('admin'), (_req, res) => ok(res, [...db.all('reports')].reverse()));
app.patch('/api/admin/reports/:id', A.requireRole('admin'), (req, res) => ok(res, db.update('reports', req.params.id, pick(req.body, ['status', 'resolution']))));

// Smart matching: donations ↔ needs/requests
app.get('/api/admin/matches', A.requireRole('admin', 'center_manager'), (_req, res) => {
  const matches = [];
  const openReq = db.find('foodRequests', (r) => ['submitted', 'approved'].includes(r.status));
  const avail = db.find('foodDonations', (d) => d.status === 'available' && hoursUntil(d.expiry) > 0);
  openReq.forEach((r) => {
    const diet = String(r.dietaryNeeds || '').toLowerCase();
    const best = avail.filter((d) => !(d.allergens || []).some((a) => String(r.allergies || '').toLowerCase().includes(a.toLowerCase())))
      .filter((d) => !diet.includes('vegetarian') || !/chicken|beef|pork|meat|fish/i.test(d.title + d.items))
      .map((d) => ({ d, score: (r.lat != null && d.lat != null ? miles(r.lat, r.lng, d.lat, d.lng) : 10) + Math.max(0, hoursUntil(d.expiry)) / 24 - (r.urgency === 'emergency' ? 5 : 0) }))
      .sort((a, b) => a.score - b.score)[0];
    if (best) matches.push({ kind: 'food', request: { id: r.id, householdSize: r.householdSize, urgency: r.urgency }, donation: { id: best.d.id, title: best.d.title, hoursLeft: Math.round(hoursUntil(best.d.expiry)) } });
  });
  db.find('needs', (n) => n.status === 'open').forEach((n) => {
    const words = String(n.title + ' ' + (n.sizes || '')).toLowerCase().split(/\W+/).filter((w) => w.length > 2);
    const g = db.find('goods', (x) => x.category === n.category && ['approved', 'available'].includes(x.status) && x.disposition !== 'auction_resale')
      .map((x) => ({ x, hits: words.filter((w) => JSON.stringify([x.title, x.sizes, x.subcategory, x.season]).toLowerCase().includes(w)).length })).sort((a, b) => b.hits - a.hits)[0];
    if (g && g.hits) matches.push({ kind: 'goods', need: { id: n.id, title: n.title, by: n.requesterName }, item: { id: g.x.id, title: g.x.title } });
  });
  ok(res, matches);
});

// Expiry alerts, duplicate listings, suspicious campaigns
app.get('/api/admin/flags', A.requireRole('admin', 'center_manager'), (_req, res) => {
  const expiring = db.find('foodDonations', (d) => d.status === 'available' && hoursUntil(d.expiry) < 48).map((d) => ({ id: d.id, title: d.title, hoursLeft: Math.round(hoursUntil(d.expiry)) }));
  const seen = {}; const duplicates = [];
  db.all('goods').forEach((g) => { const k = g.donorId + '|' + String(g.title).toLowerCase().trim(); if (seen[k]) duplicates.push({ id: g.id, title: g.title, duplicateOf: seen[k] }); else seen[k] = g.id; });
  const suspicious = db.all('campaigns').map(campaignStats).filter((c) => c.goal > 50000 || !c.verificationDocs || /urgent!!|guaranteed|crypto|wire/i.test(c.story)).map((c) => ({ id: c.id, title: c.title, reasons: [c.goal > 50000 && 'Very high goal', !c.verificationDocs && 'No verification documents', /urgent!!|guaranteed|crypto|wire/i.test(c.story) && 'Risky wording'].filter(Boolean) }));
  const lowStock = db.all('centers').flatMap((c) => (c.inventory || []).filter((i) => i.quantity < 10).map((i) => ({ center: c.name, item: i.item, quantity: i.quantity })));
  ok(res, { expiring, duplicates, suspicious, lowStock });
});

// Demand forecast: weekly moving average + trend from request history (free, simple)
app.get('/api/admin/forecast', A.requireRole('admin', 'center_manager'), (_req, res) => {
  const weeks = [...Array(8)].map((_, i) => {
    const end = Date.now() - i * 7 * 864e5, start = end - 7 * 864e5;
    const reqs = db.find('foodRequests', (r) => { const t = new Date(r.createdAt).getTime(); return t >= start && t < end; });
    const regs = db.all('distributions').flatMap((d) => d.registrations || []).filter((x) => { const t = new Date(x.at).getTime(); return t >= start && t < end; });
    return { weekStart: new Date(start).toISOString().slice(0, 10), households: reqs.length + regs.length, people: reqs.reduce((s, r) => s + num(r.householdSize, 1), 0) + regs.reduce((s, r) => s + num(r.householdSize, 1), 0) };
  }).reverse();
  const recent = weeks.slice(-4); const avg = recent.reduce((s, w) => s + w.people, 0) / 4;
  const trend = (recent[3].people - recent[0].people) / 3;
  const nextPeople = Math.max(0, Math.round(avg + trend));
  const sizeDemand = {};
  db.find('needs', (n) => n.category === 'clothing').forEach((n) => String(n.sizes || '').split(/[,/]+/).map((x) => x.trim()).filter(Boolean).forEach((s) => (sizeDemand[s] = (sizeDemand[s] || 0) + num(n.quantity, 1))));
  ok(res, { history: weeks, nextWeek: { people: nextPeople, meals: nextPeople * 7, groceryBoxes: Math.ceil(nextPeople / 3) }, clothingSizeDemand: sizeDemand, method: '4-week moving average plus linear trend' });
});

// ---------------------------------------------------------------- serve built website (single deploy)
const WEB_DIST = path.join(__dirname, '..', '..', 'web', 'dist');
if (fs.existsSync(WEB_DIST)) {
  app.use(express.static(WEB_DIST));
  app.use((req, res, next) => (req.method === 'GET' && !req.path.startsWith('/api') ? res.sendFile(path.join(WEB_DIST, 'index.html')) : next()));
}

app.use('/api', (_req, res) => bad(res, 'Not found', 404));
app.use((err, _req, res, _next) => { console.error(err); bad(res, 'Something went wrong on our side.', 500); });

seedIfEmpty();
if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n  HungerNova API running on http://localhost:${PORT}`);
    const nets = require('os').networkInterfaces();
    Object.values(nets).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).forEach((n) => console.log(`  On your phone (same Wi-Fi): http://${n.address}:${PORT}`));
    console.log('  Demo logins (password: demo123): admin@hungernova.org, donor@, driver@, center@, recipient@, org@, business@, counselor@\n');
  });
}
module.exports = app;
