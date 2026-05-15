// =============================================================
// controllers/analyticsController.js
// Replaces: backend/routers/analytics.py
// =============================================================

const { prisma } = require('../config/database');

/** GET /api/analytics/overview */
async function getOverview(req, res, next) {
  try {
    const [total, openTickets, resolved, autoResolved, escalated, totalFeedback, helpfulFeedback] = await Promise.all([
      prisma.ticket.count(),
      prisma.ticket.count({ where: { status: { in: ['New', 'Assigned', 'In Progress', 'Pending Info'] } } }),
      prisma.ticket.count({ where: { status: { in: ['Resolved', 'Closed'] } } }),
      prisma.ticket.count({ where: { autoResolved: true } }),
      prisma.ticket.count({ where: { escalated: true } }),
      prisma.feedback.count(),
      prisma.feedback.count({ where: { isHelpful: true } }),
    ]);

    const successRate = totalFeedback > 0 ? parseFloat(((helpfulFeedback / totalFeedback) * 100).toFixed(1)) : 0;

    // Avg resolution time in hours
    const resolvedTickets = await prisma.ticket.findMany({
      where: { resolvedAt: { not: null }, createdAt: { not: null } },
      select: { createdAt: true, resolvedAt: true },
    });

    let avgHours = 0;
    if (resolvedTickets.length > 0) {
      const totalHours = resolvedTickets.reduce((sum, t) => {
        return sum + (new Date(t.resolvedAt) - new Date(t.createdAt)) / (1000 * 3600);
      }, 0);
      avgHours = parseFloat((totalHours / resolvedTickets.length).toFixed(1));
    }

    res.json({
      total_tickets: total,
      open_tickets: openTickets,
      resolved_tickets: resolved,
      auto_resolved_tickets: autoResolved,
      escalated_tickets: escalated,
      auto_resolution_success_rate: successRate,
      avg_resolution_time_hours: avgHours,
    });
  } catch (err) { next(err); }
}

/** GET /api/analytics/department-load */
async function getDepartmentLoad(req, res, next) {
  try {
    const grouped = await prisma.ticket.groupBy({
      by: ['department'],
      where: { department: { not: null } },
      _count: { id: true },
    });

    const results = await Promise.all(grouped.map(async ({ department, _count }) => {
      const deptResolved = await prisma.ticket.findMany({
        where: { department, resolvedAt: { not: null } },
        select: { createdAt: true, resolvedAt: true },
      });
      let avgTime = 0;
      if (deptResolved.length > 0) {
        const totalH = deptResolved.reduce((s, t) => s + (new Date(t.resolvedAt) - new Date(t.createdAt)) / (1000 * 3600), 0);
        avgTime = parseFloat((totalH / deptResolved.length).toFixed(1));
      }
      return { department, ticket_count: _count.id, avg_resolution_time: avgTime };
    }));

    res.json(results);
  } catch (err) { next(err); }
}

/** GET /api/analytics/top-categories */
async function getTopCategories(req, res, next) {
  try {
    const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const grouped = await prisma.ticket.groupBy({
      by: ['category'],
      where: { category: { not: null }, createdAt: { gte: oneWeekAgo } },
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 5,
    });
    res.json(grouped.map(g => ({ category: g.category, count: g._count.id })));
  } catch (err) { next(err); }
}

/** GET /api/analytics/severity-distribution */
async function getSeverityDistribution(req, res, next) {
  try {
    const grouped = await prisma.ticket.groupBy({
      by: ['severity'],
      _count: { id: true },
    });
    res.json(grouped.map(g => ({ severity: g.severity, count: g._count.id })));
  } catch (err) { next(err); }
}

/** GET /api/analytics/resolution-trend */
async function getResolutionTrend(req, res, next) {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const tickets = await prisma.ticket.findMany({
      where: { createdAt: { gte: thirtyDaysAgo } },
      select: { createdAt: true, resolvedAt: true },
    });

    const daily = {};
    for (const t of tickets) {
      const day = new Date(t.createdAt).toISOString().split('T')[0];
      if (!daily[day]) daily[day] = { date: day, created: 0, resolved: 0 };
      daily[day].created++;
      if (t.resolvedAt) {
        const resolvedDay = new Date(t.resolvedAt).toISOString().split('T')[0];
        if (resolvedDay === day) daily[day].resolved++;
      }
    }
    res.json(Object.values(daily).sort((a, b) => a.date.localeCompare(b.date)));
  } catch (err) { next(err); }
}

/** GET /api/analytics/employee-performance */
async function getEmployeePerformance(req, res, next) {
  try {
    const employees = await prisma.employee.findMany({ where: { isActive: true } });
    const results = await Promise.all(employees.map(async (emp) => {
      const [assigned, resolved] = await Promise.all([
        prisma.ticket.count({ where: { assigneeId: emp.id } }),
        prisma.ticket.count({ where: { assigneeId: emp.id, status: { in: ['Resolved', 'Closed'] } } }),
      ]);
      return { name: emp.name, department: emp.department, current_load: emp.currentTicketLoad, total_assigned: assigned, total_resolved: resolved, availability: emp.availability };
    }));
    res.json(results);
  } catch (err) { next(err); }
}

module.exports = { getOverview, getDepartmentLoad, getTopCategories, getSeverityDistribution, getResolutionTrend, getEmployeePerformance };
