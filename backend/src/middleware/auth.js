// =============================================================
// middleware/auth.js — JWT Authentication Middleware
// NEW FILE — No equivalent in old Python backend.
// The old system used mock session auth in the frontend only.
//
// This adds REAL JWT-based auth with role-based access control.
// Roles: 'user' (support portal) | 'admin' (full dashboard)
// =============================================================

const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
const JWT_EXPIRES = process.env.JWT_EXPIRES || '7d';

/**
 * Generate a JWT token for a user.
 * Called after successful login.
 */
function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES }
  );
}

/**
 * Middleware: Verify JWT token from Authorization header.
 * Usage: app.use('/protected-route', authenticate, handler)
 *
 * The client must send: Authorization: Bearer <token>
 */
function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided. Please log in.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);

    // Attach user info to request object for downstream handlers
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired. Please log in again.' });
    }
    return res.status(401).json({ error: 'Invalid token.' });
  }
}

/**
 * Middleware: Restrict route to admin role only.
 * Must be used AFTER authenticate middleware.
 *
 * Example: router.get('/admin-only', authenticate, requireAdmin, handler)
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  next();
}

function isAdmin(user) {
  return Boolean(user && user.role === 'admin');
}

/**
 * Optional middleware: Allows both user and admin, but also allows
 * unauthenticated access (for public endpoints).
 * Sets req.user if token is valid, otherwise req.user = null.
 */
function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      req.user = jwt.verify(token, JWT_SECRET);
    } else {
      req.user = null;
    }
  } catch {
    req.user = null;
  }
  next();
}

module.exports = { authenticate, requireAdmin, optionalAuth, generateToken, isAdmin };
