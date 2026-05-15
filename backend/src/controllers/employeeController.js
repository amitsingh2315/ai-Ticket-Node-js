// =============================================================
// controllers/employeeController.js
// Replaces: backend/routers/employees.py
// =============================================================

const { prisma } = require('../config/database');
const { serializeEmployee, toDbAvailability } = require('../models/serializers');

/** GET /api/employees — List employees with optional filters */
async function listEmployees(req, res, next) {
  try {
    const { department, availability, active_only = 'true' } = req.query;
    const where = {};
    if (active_only === 'true') where.isActive = true;
    if (department) where.department = department;
    if (availability) where.availability = toDbAvailability(availability);

    const employees = await prisma.employee.findMany({
      where,
      orderBy: { name: 'asc' },
    });
    res.json(employees.map(serializeEmployee));
  } catch (err) { next(err); }
}

/** GET /api/employees/active-tickets — Active ticket per employee */
async function getActiveTickets(req, res, next) {
  try {
    const activeStatuses = ['Assigned', 'In Progress', 'Pending Info'];
    const tickets = await prisma.ticket.findMany({
      where: { status: { in: activeStatuses }, assigneeId: { not: null } },
      include: { assignee: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    // One record per employee (most recent ticket)
    const seen = new Set();
    const results = [];
    for (const t of tickets) {
      if (t.assignee && !seen.has(t.assigneeId)) {
        seen.add(t.assigneeId);
        results.push({
          employee_id: t.assigneeId,
          employee_name: t.assignee.name,
          ticket_id: t.id,
          ticket_title: t.title,
          ticket_category: t.category,
        });
      }
    }
    res.json(results);
  } catch (err) { next(err); }
}

/** GET /api/employees/departments/list — All unique departments */
async function listDepartments(req, res, next) {
  try {
    const depts = await prisma.employee.findMany({
      select: { department: true },
      distinct: ['department'],
    });
    res.json(depts.map(d => d.department));
  } catch (err) { next(err); }
}

/** GET /api/employees/:id — Single employee */
async function getEmployee(req, res, next) {
  try {
    const emp = await prisma.employee.findUnique({ where: { id: parseInt(req.params.id) } });
    if (!emp) return res.status(404).json({ error: 'Employee not found' });
    res.json(serializeEmployee(emp));
  } catch (err) { next(err); }
}

/** POST /api/employees — Create employee */
async function createEmployee(req, res, next) {
  try {
    const { name, email, department, role, skill_tags, avg_resolution_time, current_ticket_load, availability } = req.body;
    const existing = await prisma.employee.findUnique({ where: { email } });
    if (existing) return res.status(400).json({ error: 'Employee with this email already exists' });

    const emp = await prisma.employee.create({
      data: {
        name,
        email,
        department,
        role,
        skillTags: skill_tags || '',
        avgResolutionTime: avg_resolution_time || 0,
        currentTicketLoad: current_ticket_load || 0,
        availability: toDbAvailability(availability),
      },
    });
    res.status(201).json(serializeEmployee(emp));
  } catch (err) { next(err); }
}

/** PUT /api/employees/:id — Update employee */
async function updateEmployee(req, res, next) {
  try {
    const id = parseInt(req.params.id);
    const data = {};
    const { name, email, department, role, skill_tags, avg_resolution_time, current_ticket_load, availability, is_active } = req.body;
    if (name !== undefined) data.name = name;
    if (email !== undefined) data.email = email;
    if (department !== undefined) data.department = department;
    if (role !== undefined) data.role = role;
    if (skill_tags !== undefined) data.skillTags = skill_tags;
    if (avg_resolution_time !== undefined) data.avgResolutionTime = avg_resolution_time;
    if (current_ticket_load !== undefined) data.currentTicketLoad = current_ticket_load;
    if (availability !== undefined) data.availability = toDbAvailability(availability);
    if (is_active !== undefined) data.isActive = is_active;

    const emp = await prisma.employee.update({ where: { id }, data }).catch(() => null);
    if (!emp) return res.status(404).json({ error: 'Employee not found' });
    res.json(serializeEmployee(emp));
  } catch (err) { next(err); }
}

/** DELETE /api/employees/:id — Soft delete (deactivate) */
async function deactivateEmployee(req, res, next) {
  try {
    const id = parseInt(req.params.id);
    const emp = await prisma.employee.update({ where: { id }, data: { isActive: false } }).catch(() => null);
    if (!emp) return res.status(404).json({ error: 'Employee not found' });
    res.json({ message: `Employee ${emp.name} deactivated` });
  } catch (err) { next(err); }
}

module.exports = { listEmployees, getActiveTickets, listDepartments, getEmployee, createEmployee, updateEmployee, deactivateEmployee };
