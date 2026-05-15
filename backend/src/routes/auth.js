// =============================================================
// routes/auth.js â€” Authentication Routes
// NEW FILE â€” Replaces the frontend-only mock login in LoginPage.jsx
// Provides real JWT-based login/register/me endpoints
// =============================================================

const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();
const { prisma } = require('../config/database');
const { generateToken, authenticate } = require('../middleware/auth');

/**
 * POST /api/auth/register
 * Register a new user account.
 * Body: { name, email, password, role? }
 */
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'name, email, and password are required' });
    }

    // Check if email already taken
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    // Hash password â€” bcrypt with 10 salt rounds
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        // Public registration always creates a standard user.
        role: 'user',
      },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });

    const token = generateToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/login
 * Login with email + password. Returns JWT token.
 * Body: { email, password }
 *
 * Demo credentials (seeded):
 *   Admin: admin@company.com / admin123
 *   User:  user@company.com  / user123
 */
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = generateToken(user);
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/me
 * Returns current logged-in user info from JWT.
 * Requires: Authorization: Bearer <token>
 */
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

