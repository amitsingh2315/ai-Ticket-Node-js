// =============================================================
// server.js â€” Express.js Application Entry Point
// Replaces: backend/main.py (FastAPI)
//
// OLD â†’ NEW FILE MAP:
//   main.py                â†’  src/server.js
//   database.py            â†’  src/config/database.js
//   routers/tickets.py     â†’  src/routes/tickets.js + src/controllers/ticketController.js
//   routers/employees.py   â†’  src/routes/employees.js + src/controllers/employeeController.js
//   routers/analytics.py   â†’  src/routes/analytics.js + src/controllers/analyticsController.js
//   ai_service.py          â†’  src/services/aiService.js
//   routing_engine.py      â†’  src/services/routingEngine.js
//   assignee_engine.py     â†’  src/services/assigneeEngine.js
//   seed_data.py           â†’  src/prisma/seed.js
//   schemas.py             â†’  (handled by Prisma + manual validation)
//   WebSocket manager      â†’  Socket.io (replaces FastAPI WebSocket)
//   JWT Auth               â†’  NEW: src/middleware/auth.js + src/routes/auth.js
// =============================================================

const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// â”€â”€ Routes â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const authRoutes = require('./routes/auth');
const ticketRoutes = require('./routes/tickets');
const employeeRoutes = require('./routes/employees');
const analyticsRoutes = require('./routes/analytics');

// â”€â”€ Database (Prisma) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const { prisma } = require('./config/database');

// â”€â”€ Swagger API Docs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');
const path = require('path');

// â”€â”€ App Setup â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const app = express();
const server = http.createServer(app);           // Wrap with HTTP for Socket.io
const allowedOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map((origin) => origin.trim())
  : true;

// â”€â”€ Socket.io Setup (replaces FastAPI WebSocket manager) â”€â”€â”€â”€â”€â”€â”€â”€â”€
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
  },
});

// Attach io to app so controllers can broadcast events
app.set('io', io);

// â”€â”€ Middleware â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
app.use(helmet({
  crossOriginEmbedderPolicy: false,  // Allow Swagger UI to load
}));
app.use(cors({
  origin: allowedOrigins,
  credentials: true,
}));
app.use(morgan('dev'));                // HTTP request logger
app.use(express.json());              // Parse JSON request bodies
app.use(express.urlencoded({ extended: true }));

// â”€â”€ API Routes â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
app.use('/api/auth', authRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/analytics', analyticsRoutes);

// â”€â”€ Health Check â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Replaces: @app.get("/api/health")
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'AI Ticketing System',
    version: '2.0.0',
    stack: 'Node.js + Express + Prisma',
    timestamp: new Date().toISOString(),
  });
});

// â”€â”€ API Documentation (Swagger) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Replaces: FastAPI's /docs (auto-generated)
try {
  const swaggerDoc = YAML.load(path.join(__dirname, 'docs', 'swagger.yaml'));
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDoc, {
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: 'AI Ticketing System API',
  }));
} catch (e) {
  // Swagger doc optional â€” don't crash if missing
  console.log('[Docs] swagger.yaml not found â€” /docs endpoint disabled');
}

// â”€â”€ Root redirect â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
app.get('/', (req, res) => res.redirect('/docs'));

// â”€â”€ 404 Handler â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found', path: req.originalUrl });
});

// â”€â”€ Global Error Handler â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
app.use((err, req, res, next) => {
  console.error('[Error]', err.message);
  const status = err.status || 500;
  res.status(status).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// â”€â”€ Socket.io Connection Handling â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Replaces: FastAPI WebSocketDisconnect / ConnectionManager
io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));
    socket.user = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret-change-in-production');
    next();
  } catch {
    next(new Error('Invalid token'));
  }
});

io.on('connection', (socket) => {
  console.log(`[Socket.io] Client connected: ${socket.id}`);

  // Client can join a ticket room for targeted updates
  socket.on('join_ticket', async (ticketId) => {
    const ticket = await prisma.ticket.findUnique({
      where: { id: Number.parseInt(ticketId, 10) },
      select: { userEmail: true },
    });

    const canJoin = ticket && (socket.user.role === 'admin' || ticket.userEmail === socket.user.email);
    if (!canJoin) {
      socket.emit('error_message', { message: 'Not authorized for this ticket room.' });
      return;
    }

    socket.join(`ticket_${ticketId}`);
    console.log(`[Socket.io] ${socket.id} joined ticket_${ticketId}`);
  });

  socket.on('disconnect', () => {
    console.log(`[Socket.io] Client disconnected: ${socket.id}`);
  });
});

// â”€â”€ Startup â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Test DB connection
    await prisma.$connect();
    console.log('[DB] Connected to database successfully');

    server.listen(PORT, () => {
      console.log(`\nðŸš€ AI Ticketing System running on port ${PORT}`);
      console.log(`ðŸ“„ API Docs: http://localhost:${PORT}/docs`);
      console.log(`â¤ï¸  Health:  http://localhost:${PORT}/api/health\n`);
    });
  } catch (error) {
    console.error('[Startup] Failed to connect to database:', error.message);
    console.error('Make sure DATABASE_URL is set in .env and the DB is running.');
    process.exit(1);
  }
}

startServer();

// â”€â”€ Graceful Shutdown â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
process.on('SIGTERM', async () => {
  console.log('[Shutdown] SIGTERM received, closing connections...');
  await prisma.$disconnect();
  server.close(() => process.exit(0));
});

module.exports = { app, server, io };

