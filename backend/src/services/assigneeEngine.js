// =============================================================
// services/assigneeEngine.js — Employee Assignment Engine
// Replaces: backend/assignee_engine.py
//
// Converts SQLAlchemy ORM queries → Prisma queries.
// Keeps identical scoring algorithm (skills, availability, load).
// =============================================================

const { prisma } = require('../config/database');

/**
 * Find the best available employee for a ticket.
 * Replaces: suggest_assignee() in assignee_engine.py
 *
 * Scoring system (0-100 points):
 *   - Skill match:    0-40 pts (category in skillTags)
 *   - Availability:   0-30 pts (Available=30, Busy=10)
 *   - Low load:       0-20 pts (lower ticket count = higher score)
 *   - Fast resolver:  0-10 pts (lower avgResolutionTime = bonus)
 *
 * @param {string} department   - Target department
 * @param {string} category     - Ticket category (for skill matching)
 * @param {string} severity     - Ticket severity
 * @returns {Promise<{ employeeId, employeeName, reason }>}
 */
async function suggestAssignee(department, category, severity) {
  // Get available employees in the target department
  let candidates = await prisma.employee.findMany({
    where: {
      department,
      isActive: true,
      availability: { not: 'On_Leave' },  // Skip employees on leave
    },
  });

  // Fallback: any available employee if no departmental match
  if (candidates.length === 0) {
    candidates = await prisma.employee.findMany({
      where: {
        isActive: true,
        availability: 'Available',
      },
    });
  }

  if (candidates.length === 0) {
    return {
      employeeId: null,
      employeeName: null,
      reason: 'No available employees found',
    };
  }

  // Score each candidate — same algorithm as Python version
  const categoryLower = (category || '').toLowerCase();

  const scored = candidates.map(emp => {
    let score = 0;

    // Skill match bonus (0-40 points)
    const skills = (emp.skillTags || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    if (skills.includes(categoryLower)) {
      score += 40;
    } else if (skills.some(skill => skill.includes(categoryLower) || categoryLower.includes(skill))) {
      score += 20;
    }

    // Availability bonus (0-30 points)
    if (emp.availability === 'Available') score += 30;
    else if (emp.availability === 'Busy') score += 10;

    // Lower load = better (0-20 points)
    const loadPenalty = Math.min(emp.currentTicketLoad * 4, 20);
    score += (20 - loadPenalty);

    // Faster resolution time bonus (0-10 points)
    if (emp.avgResolutionTime > 0) {
      const timeBonus = Math.max(0, 10 - emp.avgResolutionTime);
      score += timeBonus;
    }

    return { emp, score };
  });

  // Sort by score descending, pick best
  scored.sort((a, b) => b.score - a.score);
  const best = scored[0].emp;

  return {
    employeeId: best.id,
    employeeName: best.name,
    reason: `Best match: ${best.name} (Dept: ${best.department}, Load: ${best.currentTicketLoad}, Score: ${scored[0].score.toFixed(0)})`,
  };
}


/**
 * Find an alternative employee for escalation.
 * Replaces: find_alternative_assignee() in assignee_engine.py
 *
 * @param {string} department         - Department to search in
 * @param {number} excludeEmployeeId  - Exclude current assignee
 * @returns {Promise<{ employeeId, employeeName, reason }>}
 */
async function findAlternativeAssignee(department, excludeEmployeeId) {
  // Find available employees in dept, excluding current assignee
  let candidates = await prisma.employee.findMany({
    where: {
      department,
      isActive: true,
      availability: 'Available',
      id: { not: excludeEmployeeId },
    },
    orderBy: { currentTicketLoad: 'asc' },  // Least loaded first
  });

  // Broaden to any available employee if no departmental match
  if (candidates.length === 0) {
    candidates = await prisma.employee.findMany({
      where: {
        isActive: true,
        availability: 'Available',
        id: { not: excludeEmployeeId },
      },
      orderBy: { currentTicketLoad: 'asc' },
    });
  }

  if (candidates.length > 0) {
    const emp = candidates[0];
    return {
      employeeId: emp.id,
      employeeName: emp.name,
      reason: `Escalation reassignment to ${emp.name}`,
    };
  }

  return {
    employeeId: null,
    employeeName: null,
    reason: 'No alternative employees available for escalation',
  };
}


module.exports = { suggestAssignee, findAlternativeAssignee };
