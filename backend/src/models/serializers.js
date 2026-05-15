// Prisma uses camelCase internally, but the existing React UI still expects
// the original FastAPI-style snake_case API contract. Keep that boundary here.

const AVAILABILITY_TO_API = {
  Available: 'Available',
  Busy: 'Busy',
  On_Leave: 'On Leave',
};

const AVAILABILITY_TO_DB = {
  Available: 'Available',
  Busy: 'Busy',
  'On Leave': 'On_Leave',
  On_Leave: 'On_Leave',
};

function toApiAvailability(value) {
  return AVAILABILITY_TO_API[value] || value || 'Available';
}

function toDbAvailability(value) {
  return AVAILABILITY_TO_DB[value] || value || 'Available';
}

function serializeEmployee(employee) {
  if (!employee) return null;
  return {
    id: employee.id,
    name: employee.name,
    email: employee.email,
    department: employee.department,
    role: employee.role,
    skill_tags: employee.skillTags,
    avg_resolution_time: employee.avgResolutionTime,
    current_ticket_load: employee.currentTicketLoad,
    availability: toApiAvailability(employee.availability),
    is_active: employee.isActive,
    created_at: employee.createdAt,
    updated_at: employee.updatedAt,
  };
}

function serializeReply(reply) {
  if (!reply) return null;
  return {
    id: reply.id,
    ticket_id: reply.ticketId,
    author_email: reply.authorEmail,
    author_name: reply.authorName,
    content: reply.content,
    is_employee_reply: reply.isEmployeeReply,
    feedback_helpful: reply.feedbackHelpful,
    created_at: reply.createdAt,
  };
}

function serializeFeedback(feedback) {
  if (!feedback) return null;
  return {
    id: feedback.id,
    ticket_id: feedback.ticketId,
    is_helpful: feedback.isHelpful,
    comment: feedback.comment,
    created_at: feedback.createdAt,
  };
}

function serializeNote(note) {
  if (!note) return null;
  return {
    id: note.id,
    ticket_id: note.ticketId,
    author: note.author,
    content: note.content,
    is_internal: note.isInternal,
    created_at: note.createdAt,
  };
}

function serializeTimeline(event) {
  if (!event) return null;
  return {
    id: event.id,
    ticket_id: event.ticketId,
    event_type: event.eventType,
    description: event.description,
    old_value: event.oldValue,
    new_value: event.newValue,
    actor: event.actor,
    created_at: event.createdAt,
  };
}

function serializeNotification(notification) {
  if (!notification) return null;
  return {
    id: notification.id,
    ticket_id: notification.ticketId,
    recipient_email: notification.recipientEmail,
    subject: notification.subject,
    body: notification.body,
    notification_type: notification.notificationType,
    is_read: notification.isRead,
    created_at: notification.createdAt,
  };
}

function serializeTicket(ticket) {
  if (!ticket) return null;
  return {
    id: ticket.id,
    title: ticket.title,
    description: ticket.description,
    user_email: ticket.userEmail,
    attachment_url: ticket.attachmentUrl,
    category: ticket.category,
    ai_summary: ticket.aiSummary,
    severity: ticket.severity,
    recommended_resolution_path: ticket.recommendedResolutionPath,
    sentiment: ticket.sentiment,
    suggested_department: ticket.suggestedDepartment,
    suggested_employee: ticket.suggestedEmployee,
    confidence_score: ticket.confidenceScore,
    estimated_resolution_time: ticket.estimatedResolutionTime,
    status: ticket.status,
    department: ticket.department,
    assignee_id: ticket.assigneeId,
    auto_resolved: ticket.autoResolved,
    auto_response: ticket.autoResponse,
    escalated: ticket.escalated,
    created_at: ticket.createdAt,
    updated_at: ticket.updatedAt,
    assigned_at: ticket.assignedAt,
    resolved_at: ticket.resolvedAt,
    assignee_name: ticket.assignee?.name || null,
    assignee_availability: toApiAvailability(ticket.assignee?.availability),
    replies: (ticket.replies || []).map(serializeReply),
    feedback: ticket.feedback ? serializeFeedback(ticket.feedback) : null,
  };
}

module.exports = {
  serializeEmployee,
  serializeReply,
  serializeFeedback,
  serializeNote,
  serializeTimeline,
  serializeNotification,
  serializeTicket,
  toDbAvailability,
  toApiAvailability,
};
