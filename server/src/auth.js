const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('./db');

const SECRET = process.env.JWT_SECRET || 'hungernova-dev-secret-change-me';

// All roles in the platform (from the requirements doc + recovery support).
const ROLES = {
  recipient: 'Person needing food, goods or support',
  donor: 'Individual donor (money, food, clothes, goods)',
  business: 'Restaurant / grocery / retailer / farm / manufacturer / corporate partner',
  volunteer: 'Volunteer (packing, sorting, shifts)',
  driver: 'Volunteer driver / courier (pickups and deliveries)',
  center_manager: 'Collection center / food bank / shelter manager',
  organization: 'Verified nonprofit / campaign organizer',
  recovery_counselor: 'Drug & alcohol recovery support counselor',
  buyer: 'Auction buyer / exchange participant',
  admin: 'Platform administrator',
};

// Roles anyone can pick at sign-up. Others need admin verification.
const SELF_SERVE = ['recipient', 'donor', 'volunteer', 'driver', 'buyer'];
const NEEDS_VERIFICATION = ['business', 'center_manager', 'organization', 'recovery_counselor'];

function sign(user) {
  return jwt.sign({ id: user.id }, SECRET, { expiresIn: '30d' });
}

function publicUser(u) {
  if (!u) return null;
  const { passwordHash, ...rest } = u;
  return rest;
}

function hash(pw) { return bcrypt.hashSync(pw, 10); }
function check(pw, h) { return bcrypt.compareSync(pw, h || ''); }

// Attaches req.user when a valid token is present (never blocks).
function optionalAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (token) {
    try {
      const { id } = jwt.verify(token, SECRET);
      const u = db.get('users', id);
      if (u && !u.suspended) req.user = u;
    } catch { /* ignore bad tokens */ }
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in first.' });
  next();
}

// requireRole('admin', 'center_manager') -> user must hold one of them.
// Verification-required roles only count once an admin verified the user.
function hasRole(user, ...roles) {
  if (!user) return false;
  if (user.roles.includes('admin')) return true;
  return roles.some((r) => user.roles.includes(r) && (!NEEDS_VERIFICATION.includes(r) || user.verified));
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Please sign in first.' });
    if (!hasRole(req.user, ...roles)) {
      return res.status(403).json({ error: `This needs one of these verified roles: ${roles.join(', ')}` });
    }
    next();
  };
}

function audit(user, action, target) {
  db.insert('audit', { userId: user ? user.id : null, userName: user ? user.name : 'anonymous', action, target });
}

function notify(userId, text) {
  if (userId) db.insert('notifications', { userId, text, read: false });
}

module.exports = {
  ROLES, SELF_SERVE, NEEDS_VERIFICATION, sign, publicUser, hash, check,
  optionalAuth, requireAuth, requireRole, hasRole, audit, notify,
};
