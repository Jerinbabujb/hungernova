// Tiny JSON-file database. Free, zero setup, good for a prototype.
// Swap for PostgreSQL/MongoDB later without changing route logic much.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, '..', 'data', 'db.json');

const COLLECTIONS = [
  'users', 'centers', 'distributions', 'foodRequests', 'foodDonations',
  'goods', 'needs', 'barterListings', 'barterProposals', 'messages',
  'auctions', 'bids', 'orders', 'campaigns', 'donations', 'tasks',
  'shifts', 'partners', 'recoveryPrograms', 'recoveryRequests', 'tickets',
  'reports', 'notifications', 'audit',
];

let data = null;
let saveTimer = null;

function empty() {
  const d = {};
  COLLECTIONS.forEach((c) => (d[c] = []));
  return d;
}

function load() {
  if (data) return data;
  try {
    data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    COLLECTIONS.forEach((c) => { if (!Array.isArray(data[c])) data[c] = []; });
  } catch {
    data = empty();
  }
  return data;
}

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 50);
}

function flush() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

const id = (prefix = '') => prefix + crypto.randomBytes(6).toString('hex');
const now = () => new Date().toISOString();

const db = {
  load, save, flush, id, now, COLLECTIONS,
  reset() { data = empty(); flush(); },
  all(c) { return load()[c]; },
  find(c, fn) { return load()[c].filter(fn); },
  get(c, key) { return load()[c].find((x) => x.id === key); },
  insert(c, obj) {
    const rec = { id: id(), createdAt: now(), ...obj };
    load()[c].push(rec);
    save();
    return rec;
  },
  update(c, key, patch) {
    const rec = db.get(c, key);
    if (!rec) return null;
    Object.assign(rec, patch, { updatedAt: now() });
    save();
    return rec;
  },
  remove(c, key) {
    const arr = load()[c];
    const i = arr.findIndex((x) => x.id === key);
    if (i >= 0) { arr.splice(i, 1); save(); return true; }
    return false;
  },
};

module.exports = db;
