// =============================================================
// routes/tickets.js — Ticket API Routes
// Replaces: backend/routers/tickets.py (APIRouter prefix)
//
// Maps Express routes to controller functions.
// authenticate middleware protects all routes.
// =============================================================

const express = require('express');
const router = express.Router();
const { authenticate, requireAdmin } = require('../middleware/auth');
const {
  createTicket, listTickets, getTicket, updateTicketStatus,
  addNote, getNotes, getTimeline, getNotifications,
  submitFeedback, escalateTicket, checkEscalations,
  createReply, getReplies, replyFeedback,
} = require('../controllers/ticketController');

// All ticket routes require authentication
// (Remove authenticate middleware if you want public access)
router.use(authenticate);

// Core CRUD
router.post('/', createTicket);                               // POST   /api/tickets
router.get('/', listTickets);                                 // GET    /api/tickets?status=&dept=...
router.get('/:id', getTicket);                                // GET    /api/tickets/:id
router.patch('/:id/status', requireAdmin, updateTicketStatus); // PATCH /api/tickets/:id/status

// Notes
router.post('/:id/notes', requireAdmin, addNote);             // POST   /api/tickets/:id/notes
router.get('/:id/notes', requireAdmin, getNotes);             // GET    /api/tickets/:id/notes

// Timeline
router.get('/:id/timeline', getTimeline);                     // GET    /api/tickets/:id/timeline

// Notifications
router.get('/:id/notifications', getNotifications);           // GET    /api/tickets/:id/notifications

// Feedback on auto-resolved ticket
router.post('/:id/feedback', submitFeedback);                 // POST   /api/tickets/:id/feedback

// Escalation
router.post('/:id/escalate', requireAdmin, escalateTicket);   // POST   /api/tickets/:id/escalate
router.post('/check-escalations', requireAdmin, checkEscalations); // POST /api/tickets/check-escalations

// Replies (real-time chat)
router.post('/:id/replies', createReply);                     // POST   /api/tickets/:id/replies
router.get('/:id/replies', getReplies);                       // GET    /api/tickets/:id/replies
router.patch('/:id/replies/:replyId/feedback', replyFeedback);// PATCH  /api/tickets/:id/replies/:replyId/feedback

module.exports = router;
