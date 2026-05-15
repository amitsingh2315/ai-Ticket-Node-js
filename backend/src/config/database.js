// =============================================================
// config/database.js — Prisma Client Setup
// Replaces: backend/database.py (SQLAlchemy engine + SessionLocal)
//
// OLD:
//   engine = create_engine(DATABASE_URL)
//   SessionLocal = sessionmaker(...)
//   def get_db(): yield db
//
// NEW:
//   PrismaClient is a singleton — one shared connection pool
// =============================================================

const { PrismaClient } = require('@prisma/client');

// Singleton pattern — prevents multiple connections in development
// (Next.js/Node hot-reload creates new module instances)
const globalForPrisma = global;

const prisma = globalForPrisma.prisma || new PrismaClient({
  log: process.env.NODE_ENV === 'development'
    ? ['query', 'error', 'warn']   // Log SQL queries in dev mode
    : ['error'],                    // Only log errors in production
});

// Store reference so it's reused across hot-reloads in development
if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

module.exports = { prisma };
