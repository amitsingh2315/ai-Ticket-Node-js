// =============================================================
// controllers/ticketController.js
// Replaces: backend/routers/tickets.py (FastAPI router)
// =============================================================

const { prisma } = require('../config/database');
const { analyzeTicket } = require('../services/aiService');
const { routeTicket } = require('../services/routingEngine');
const { suggestAssignee, findAlternativeAssignee } = require('../services/assigneeEngine');
const { isAdmin } = require('../middleware/auth');
const {
  serializeTicket,
  serializeReply,
  serializeFeedback,
  serializeNote,
  serializeTimeline,
  serializeNotification,
} = require('../models/serializers');

const AUTO_RESOLVE_TEMPLATES = {
  password: `Hello,\n\nWe've received your request regarding password assistance. You can reset your password by visiting: https://portal.company.com/reset-password\n\nSteps:\n1. Click the link above\n2. Enter your registered email address\n3. Check your inbox for a reset link (also check spam folder)\n4. Create a new strong password\n\nIf you continue to experience issues, please reply to this ticket.\n\nBest regards,\nAI Support Assistant`,
  leave: `Hello,\n\nThank you for your inquiry about leave policy.\n\nOur leave policy details are available at: https://hr.company.com/leave-policy\n\nKey highlights:\n• Annual leave: 24 days per year\n• Sick leave: 12 days per year\n• Apply via the HR portal at least 3 days in advance\n• Emergency leave can be applied retroactively within 48 hours\n\nFor specific questions, please contact hr@company.com.\n\nBest regards,\nAI Support Assistant`,
  billing: `Hello,\n\nWe've received your billing inquiry. Here's what we can help with:\n\n• View your invoices: https://billing.company.com/invoices\n• Payment methods: https://billing.company.com/payment\n• Billing cycle: Monthly, processed on the 1st\n\nIf you need a specific invoice adjustment or have a disputed charge, please provide the invoice number and we'll escalate to our finance team.\n\nBest regards,\nAI Support Assistant`,
  hr: `Hello,\n\nThank you for reaching out to HR Support.\n\nHere are some useful resources:\n• Employee handbook: https://hr.company.com/handbook\n• Benefits portal: https://hr.company.com/benefits\n• HR policies: https://hr.company.com/policies\n\nIf your query requires personal attention, an HR representative will follow up within 24 hours.\n\nBest regards,\nAI Support Assistant`,
  status: `Hello,\n\nThank you for checking in on your request.\n\nYou can track the status of all your tickets at: https://portal.company.com/my-tickets\n\nCurrent processing times:\n• Standard requests: 1-2 business days\n• Urgent requests: 4-8 hours\n• Critical issues: 1-2 hours\n\nIf your issue is urgent, please update the ticket priority.\n\nBest regards,\nAI Support Assistant`,
  default: `Hello,\n\nThank you for contacting support. We've analyzed your request and believe we can help resolve it quickly.\n\nBased on our analysis, here's what we recommend:\n• Check our knowledge base: https://help.company.com\n• FAQ section: https://help.company.com/faq\n\nIf this doesn't resolve your issue, please let us know and we'll connect you with a specialist.\n\nBest regards,\nAI Support Assistant`,
};

function getAutoResponse(category, description) {
  const lower = (description || '').toLowerCase();
  for (const [keyword, template] of Object.entries(AUTO_RESOLVE_TEMPLATES)) {
    if (keyword !== 'default' && lower.includes(keyword)) return template;
  }
  const categoryMap = {
    Access: AUTO_RESOLVE_TEMPLATES.password,
    HR: AUTO_RESOLVE_TEMPLATES.hr,
    Billing: AUTO_RESOLVE_TEMPLATES.billing,
  };
  return categoryMap[category] || AUTO_RESOLVE_TEMPLATES.default;
}

async function addTimeline(ticketId, eventType, description, { oldValue = null, newValue = null, actor = 'System' } = {}) {
  return prisma.ticketTimeline.create({ data: { ticketId, eventType, description, oldValue, newValue, actor } });
}

async function sendNotification(ticketId, recipientEmail, subject, body, notificationType) {
  return prisma.notification.create({ data: { ticketId, recipientEmail, subject, body, notificationType } });
}

function broadcastTicketUpdate(req, ticketId, eventData) {
  const io = req.app.get('io');
  if (!io) return;
  io.to(`ticket_${ticketId}`).emit('ticket_update', eventData);
  io.emit('tickets_changed', { ticketId, event: eventData.type });
}

function generateTitle(description) {
  const stopWords = new Set(['i', 'my', 'me', 'the', 'a', 'an', 'is', 'am', 'are', 'was', 'were', 'to', 'and', 'but', 'or', 'in', 'on', 'at', 'for', 'of', 'with', 'it', 'this', 'that', 'do', 'did', 'not', 'can', 'cannot', 'have', 'has', 'had']);
  const words = description.split(/\s+/);
  const meaningful = words.filter((word) => !stopWords.has(word.toLowerCase().replace(/[.,!?;:]/g, '')));
  const titleWords = meaningful.length >= 6 ? meaningful.slice(0, 8) : words.slice(0, 8);
  return titleWords.join(' ').replace(/[.,!?;:]$/, '').slice(0, 200) || 'Support Request';
}

const TICKET_INCLUDE = {
  assignee: { select: { name: true, availability: true } },
  replies: { orderBy: { createdAt: 'asc' } },
  feedback: true,
};

function ticketAccessWhere(req, ticketId) {
  return isAdmin(req.user) ? { id: ticketId } : { id: ticketId, userEmail: req.user.email };
}

async function decrementLoadSafely(employeeId) {
  if (!employeeId) return;
  const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (employee && employee.currentTicketLoad > 0) {
    await prisma.employee.update({ where: { id: employeeId }, data: { currentTicketLoad: { decrement: 1 } } });
  }
}

async function createTicket(req, res, next) {
  try {
    const { title: rawTitle, description, user_email, attachment_url } = req.body;
    if (!description || description.trim().length < 10) {
      return res.status(400).json({ error: 'description must be at least 10 characters long' });
    }

    const userEmail = isAdmin(req.user) ? user_email : req.user.email;
    if (!userEmail) return res.status(400).json({ error: 'user_email is required' });

    const title = rawTitle && rawTitle.trim() ? rawTitle.trim() : generateTitle(description);
    const ticket = await prisma.ticket.create({
      data: { title, description, userEmail, attachmentUrl: attachment_url || null, status: 'New' },
    });
    await addTimeline(ticket.id, 'created', 'Ticket created by user', { actor: userEmail });

    const ai = await analyzeTicket(title, description, userEmail);
    const updateData = {
      category: ai.category,
      aiSummary: ai.ai_summary,
      severity: ai.severity,
      recommendedResolutionPath: ai.recommended_resolution_path,
      sentiment: ai.sentiment,
      suggestedDepartment: ai.suggested_department,
      suggestedEmployee: ai.suggested_employee || null,
      confidenceScore: ai.confidence_score,
      estimatedResolutionTime: ai.estimated_resolution_time,
    };

    await addTimeline(ticket.id, 'ai_analysis', `AI Analysis: ${ai.category} | ${ai.severity} | ${ai.recommended_resolution_path}`, { actor: 'AI Engine' });

    if (ai.recommended_resolution_path === 'Auto-resolve') {
      const autoResponse = getAutoResponse(ai.category, description);
      Object.assign(updateData, {
        autoResolved: true,
        autoResponse,
        status: 'Resolved',
        department: ai.suggested_department,
        resolvedAt: new Date(),
      });
      await addTimeline(ticket.id, 'auto_resolved', 'Ticket auto-resolved by AI', { actor: 'AI Engine' });
      await sendNotification(ticket.id, userEmail, `[Resolved] ${title}`, autoResponse, 'resolved');
    } else {
      const routing = routeTicket(ai.category, ai.severity, ai.ai_summary, description);
      Object.assign(updateData, { department: routing.department, severity: routing.severity });
      await addTimeline(ticket.id, 'routed', `Routed to ${routing.department}: ${routing.routingReason}`, { actor: 'Routing Engine' });

      const assignment = await suggestAssignee(routing.department, ai.category, routing.severity);
      if (assignment.employeeId) {
        Object.assign(updateData, { assigneeId: assignment.employeeId, status: 'Assigned', assignedAt: new Date() });
        await prisma.employee.update({ where: { id: assignment.employeeId }, data: { currentTicketLoad: { increment: 1 } } });
        await addTimeline(ticket.id, 'assigned', `Assigned to ${assignment.employeeName}: ${assignment.reason}`, { actor: 'Assignment Engine' });
        await sendNotification(ticket.id, userEmail, `[Assigned] ${title}`, `Your ticket has been assigned to ${assignment.employeeName} in the ${routing.department} department.`, 'status_change');
      }
    }

    const updated = await prisma.ticket.update({ where: { id: ticket.id }, data: updateData, include: TICKET_INCLUDE });
    const serialized = serializeTicket(updated);
    broadcastTicketUpdate(req, ticket.id, { type: 'ticket_created', ticket: serialized });
    res.status(201).json(serialized);
  } catch (err) {
    next(err);
  }
}

async function listTickets(req, res, next) {
  try {
    const { status, department, severity, category, search, user_email, skip = 0, limit = 50 } = req.query;
    const where = {};
    if (status) where.status = status;
    if (department) where.department = department;
    if (severity) where.severity = severity;
    if (category) where.category = category;
    if (isAdmin(req.user)) {
      if (user_email) where.userEmail = user_email;
    } else {
      where.userEmail = req.user.email;
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const tickets = await prisma.ticket.findMany({
      where,
      include: TICKET_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip: Number.parseInt(skip, 10),
      take: Number.parseInt(limit, 10),
    });
    res.json(tickets.map(serializeTicket));
  } catch (err) {
    next(err);
  }
}

async function getTicket(req, res, next) {
  try {
    const ticket = await prisma.ticket.findFirst({
      where: ticketAccessWhere(req, Number.parseInt(req.params.id, 10)),
      include: TICKET_INCLUDE,
    });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    res.json(serializeTicket(ticket));
  } catch (err) {
    next(err);
  }
}

async function updateTicketStatus(req, res, next) {
  try {
    const ticketId = Number.parseInt(req.params.id, 10);
    const { status, actor = 'System' } = req.body;
    if (!status) return res.status(400).json({ error: 'status is required' });

    const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const oldStatus = ticket.status;
    const updateData = { status };
    if (status === 'Resolved') {
      updateData.resolvedAt = new Date();
      await decrementLoadSafely(ticket.assigneeId);
    }

    await prisma.ticket.update({ where: { id: ticketId }, data: updateData });
    await addTimeline(ticketId, 'status_change', `Status changed from ${oldStatus} to ${status}`, { oldValue: oldStatus, newValue: status, actor });
    await sendNotification(ticketId, ticket.userEmail, `[Status Update] ${ticket.title}`, `Your ticket status has been updated from ${oldStatus} to ${status}.`, 'status_change');
    broadcastTicketUpdate(req, ticketId, { type: 'status_updated', ticketId, oldStatus, newStatus: status });
    res.json({ message: 'Status updated', old_status: oldStatus, new_status: status });
  } catch (err) {
    next(err);
  }
}

async function addNote(req, res, next) {
  try {
    const ticketId = Number.parseInt(req.params.id, 10);
    const { author, content, is_internal = true } = req.body;
    if (!author || !content) return res.status(400).json({ error: 'author and content are required' });

    const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const note = await prisma.ticketNote.create({ data: { ticketId, author, content, isInternal: is_internal } });
    await addTimeline(ticketId, 'note', `Note added by ${author}`, { actor: author });
    if (!is_internal) {
      await prisma.ticket.update({ where: { id: ticketId }, data: { status: 'Pending Info' } });
      await sendNotification(ticketId, ticket.userEmail, `[Info Requested] ${ticket.title}`, content, 'info_request');
    }
    res.status(201).json(serializeNote(note));
  } catch (err) {
    next(err);
  }
}

async function getNotes(req, res, next) {
  try {
    const notes = await prisma.ticketNote.findMany({
      where: { ticketId: Number.parseInt(req.params.id, 10) },
      orderBy: { createdAt: 'asc' },
    });
    res.json(notes.map(serializeNote));
  } catch (err) {
    next(err);
  }
}

async function getTimeline(req, res, next) {
  try {
    const ticketId = Number.parseInt(req.params.id, 10);
    const ticket = await prisma.ticket.findFirst({ where: ticketAccessWhere(req, ticketId) });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const timeline = await prisma.ticketTimeline.findMany({ where: { ticketId }, orderBy: { createdAt: 'asc' } });
    res.json(timeline.map(serializeTimeline));
  } catch (err) {
    next(err);
  }
}

async function getNotifications(req, res, next) {
  try {
    const ticketId = Number.parseInt(req.params.id, 10);
    const ticket = await prisma.ticket.findFirst({ where: ticketAccessWhere(req, ticketId) });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const notifications = await prisma.notification.findMany({ where: { ticketId }, orderBy: { createdAt: 'desc' } });
    res.json(notifications.map(serializeNotification));
  } catch (err) {
    next(err);
  }
}

async function submitFeedback(req, res, next) {
  try {
    const ticketId = Number.parseInt(req.params.id, 10);
    const { is_helpful, comment } = req.body;
    if (typeof is_helpful !== 'boolean') return res.status(400).json({ error: 'is_helpful must be boolean' });

    const ticket = await prisma.ticket.findFirst({ where: ticketAccessWhere(req, ticketId) });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const existing = await prisma.feedback.findUnique({ where: { ticketId } });
    if (existing) return res.status(400).json({ error: 'Feedback already submitted' });

    const feedback = await prisma.feedback.create({ data: { ticketId, isHelpful: is_helpful, comment } });
    await addTimeline(ticketId, 'feedback', `Feedback: ${is_helpful ? 'Helpful' : 'Not helpful'}`, { actor: ticket.userEmail });

    if (!is_helpful) {
      const routing = routeTicket(ticket.category, ticket.severity, ticket.aiSummary || '', ticket.description);
      const assignment = await suggestAssignee(routing.department, ticket.category, routing.severity);
      const updateData = { autoResolved: false, status: 'New', resolvedAt: null, department: routing.department };
      if (assignment.employeeId) {
        Object.assign(updateData, { assigneeId: assignment.employeeId, status: 'Assigned', assignedAt: new Date() });
        await prisma.employee.update({ where: { id: assignment.employeeId }, data: { currentTicketLoad: { increment: 1 } } });
      }
      await prisma.ticket.update({ where: { id: ticketId }, data: updateData });
      await addTimeline(ticketId, 'reopened', 'Ticket reopened due to unhelpful auto-resolution', { actor: 'System' });
    }

    broadcastTicketUpdate(req, ticketId, { type: 'feedback_submitted', ticketId });
    res.status(201).json(serializeFeedback(feedback));
  } catch (err) {
    next(err);
  }
}

async function escalateTicket(req, res, next) {
  try {
    const ticketId = Number.parseInt(req.params.id, 10);
    const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const alt = await findAlternativeAssignee(ticket.department || 'IT', ticket.assigneeId || 0);
    if (!alt.employeeId) return res.status(400).json({ error: alt.reason });

    await decrementLoadSafely(ticket.assigneeId);
    await prisma.employee.update({ where: { id: alt.employeeId }, data: { currentTicketLoad: { increment: 1 } } });
    await prisma.ticket.update({ where: { id: ticketId }, data: { assigneeId: alt.employeeId, escalated: true, assignedAt: new Date() } });
    await addTimeline(ticketId, 'escalation', `Escalated: ${alt.reason}`, { actor: 'Escalation Engine' });

    broadcastTicketUpdate(req, ticketId, { type: 'ticket_escalated', ticketId, newAssignee: alt.employeeName });
    res.json({ message: 'Ticket escalated', new_assignee: alt.employeeName });
  } catch (err) {
    next(err);
  }
}

async function createReply(req, res, next) {
  try {
    const ticketId = Number.parseInt(req.params.id, 10);
    const { author_email, author_name, content, is_employee_reply = true } = req.body;
    if (!content || !content.trim()) return res.status(400).json({ error: 'content is required' });

    const ticket = await prisma.ticket.findFirst({ where: ticketAccessWhere(req, ticketId) });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const employeeReply = isAdmin(req.user) ? Boolean(is_employee_reply) : false;
    const authorEmail = isAdmin(req.user) ? (author_email || req.user.email) : req.user.email;
    const authorName = isAdmin(req.user) ? (author_name || req.user.name) : req.user.name;

    const reply = await prisma.ticketReply.create({
      data: { ticketId, authorEmail, authorName, content, isEmployeeReply: employeeReply },
    });

    if (employeeReply) {
      if (['Assigned', 'New'].includes(ticket.status)) {
        await prisma.ticket.update({ where: { id: ticketId }, data: { status: 'In Progress' } });
      }
      await addTimeline(ticketId, 'reply', `Employee reply from ${authorName}`, { actor: authorName });
      await sendNotification(ticketId, ticket.userEmail, `[Reply] ${ticket.title}`, `You have a new reply from ${authorName}:\n\n${content}`, 'reply');
    } else {
      await addTimeline(ticketId, 'reply', `User reply from ${authorName}`, { actor: authorEmail });
    }

    const serialized = serializeReply(reply);
    broadcastTicketUpdate(req, ticketId, { type: 'reply_added', ticketId, reply: serialized });
    res.status(201).json(serialized);
  } catch (err) {
    next(err);
  }
}

async function getReplies(req, res, next) {
  try {
    const ticketId = Number.parseInt(req.params.id, 10);
    const ticket = await prisma.ticket.findFirst({ where: ticketAccessWhere(req, ticketId) });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const replies = await prisma.ticketReply.findMany({ where: { ticketId }, orderBy: { createdAt: 'asc' } });
    res.json(replies.map(serializeReply));
  } catch (err) {
    next(err);
  }
}

async function replyFeedback(req, res, next) {
  try {
    const ticketId = Number.parseInt(req.params.id, 10);
    const replyId = Number.parseInt(req.params.replyId, 10);
    const { is_helpful } = req.body;
    if (typeof is_helpful !== 'boolean') return res.status(400).json({ error: 'is_helpful must be boolean' });

    const ticket = await prisma.ticket.findFirst({ where: ticketAccessWhere(req, ticketId) });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const reply = await prisma.ticketReply.findFirst({ where: { id: replyId, ticketId } });
    if (!reply) return res.status(404).json({ error: 'Reply not found' });

    await prisma.ticketReply.update({ where: { id: replyId }, data: { feedbackHelpful: is_helpful } });
    await addTimeline(ticketId, 'reply_feedback', `User feedback on reply: ${is_helpful ? 'Satisfied ✓' : 'Not satisfied ✗'}`, { actor: ticket.userEmail });

    if (is_helpful && !['Resolved', 'Closed'].includes(ticket.status)) {
      await prisma.ticket.update({ where: { id: ticketId }, data: { status: 'Resolved', resolvedAt: new Date() } });
      await decrementLoadSafely(ticket.assigneeId);
      await addTimeline(ticketId, 'resolved', 'Ticket resolved — user satisfied with reply', { actor: 'System' });
    }

    if (!is_helpful) {
      const alt = await findAlternativeAssignee(ticket.department || 'IT', ticket.assigneeId || 0);
      if (alt.employeeId) {
        await decrementLoadSafely(ticket.assigneeId);
        await prisma.employee.update({ where: { id: alt.employeeId }, data: { currentTicketLoad: { increment: 1 } } });
        await prisma.ticket.update({ where: { id: ticketId }, data: { assigneeId: alt.employeeId, status: 'Assigned', assignedAt: new Date() } });
        await addTimeline(ticketId, 'reassigned', `Reassigned to ${alt.employeeName} — user not satisfied`, { actor: 'System' });
      }
    }

    broadcastTicketUpdate(req, ticketId, { type: 'reply_feedback', ticketId, isHelpful: is_helpful });
    res.json({ message: 'Feedback recorded', is_helpful });
  } catch (err) {
    next(err);
  }
}

async function checkEscalations(req, res, next) {
  try {
    const cutoff = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const stale = await prisma.ticket.findMany({
      where: { status: 'Assigned', severity: { in: ['High', 'Critical'] }, assignedAt: { lt: cutoff }, escalated: false },
    });

    let count = 0;
    for (const ticket of stale) {
      const alt = await findAlternativeAssignee(ticket.department || 'IT', ticket.assigneeId || 0);
      if (!alt.employeeId) continue;
      await decrementLoadSafely(ticket.assigneeId);
      await prisma.employee.update({ where: { id: alt.employeeId }, data: { currentTicketLoad: { increment: 1 } } });
      await prisma.ticket.update({ where: { id: ticket.id }, data: { assigneeId: alt.employeeId, escalated: true, assignedAt: new Date() } });
      await addTimeline(ticket.id, 'escalation', `Auto-escalated (2h timeout): ${alt.reason}`, { actor: 'Escalation Engine' });
      count += 1;
    }

    res.json({ message: `Checked escalations, ${count} tickets escalated` });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createTicket,
  listTickets,
  getTicket,
  updateTicketStatus,
  addNote,
  getNotes,
  getTimeline,
  getNotifications,
  submitFeedback,
  escalateTicket,
  checkEscalations,
  createReply,
  getReplies,
  replyFeedback,
};
