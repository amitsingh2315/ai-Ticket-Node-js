// =============================================================
// services/routingEngine.js — Ticket Routing Engine
// Replaces: backend/routing_engine.py
//
// Identical logic — converts Python dict rules to JS objects.
// =============================================================

// ─── Department Routing Rules ──────────────────────────────────
// Replaces: ROUTING_RULES dict in routing_engine.py

const ROUTING_RULES = {
  DB:      { department: 'Engineering', severityOverride: 'Critical', fallbackDept: 'DevOps'      },
  Server:  { department: 'DevOps',      severityOverride: 'Critical', fallbackDept: 'Engineering' },
  Bug:     { department: 'Engineering', severityOverride: null,       fallbackDept: 'Product'     },
  Access:  { department: 'IT',          severityOverride: 'High',     fallbackDept: null          },
  Billing: { department: 'Finance',     severityOverride: null,       fallbackDept: null          },
  HR:      { department: 'HR',          severityOverride: null,       fallbackDept: null          },
  Feature: { department: 'Product',     severityOverride: null,       fallbackDept: 'Engineering' },
  Other:   { department: 'IT',          severityOverride: null,       fallbackDept: null          },
};

// ─── Keyword Overrides ─────────────────────────────────────────
// Replaces: KEYWORD_OVERRIDES dict in routing_engine.py

const KEYWORD_OVERRIDES = {
  payroll:        { department: 'Finance',    severityOverride: 'High' },
  reimbursement:  { department: 'Finance',    severityOverride: null   },
  leave:          { department: 'HR',         severityOverride: null   },
  compliance:     { department: 'Legal',      severityOverride: 'High' },
  legal:          { department: 'Legal',      severityOverride: 'High' },
  marketing:      { department: 'Marketing',  severityOverride: null   },
  campaign:       { department: 'Marketing',  severityOverride: null   },
  devops:         { department: 'DevOps',     severityOverride: null   },
  deployment:     { department: 'DevOps',     severityOverride: 'High' },
  infrastructure: { department: 'DevOps',     severityOverride: 'High' },
};


/**
 * Route ticket to correct department based on AI analysis.
 * Replaces: route_ticket() in routing_engine.py
 *
 * @param {string} category      - AI-determined ticket category
 * @param {string} severity      - AI-determined severity
 * @param {string} aiSummary     - AI-generated summary text
 * @param {string} description   - Original ticket description
 * @returns {{ department: string, severity: string, routingReason: string }}
 */
function routeTicket(category, severity, aiSummary, description) {
  const combinedText = `${aiSummary || ''} ${description || ''}`.toLowerCase();

  // Check keyword overrides first (more specific routing)
  for (const [keyword, override] of Object.entries(KEYWORD_OVERRIDES)) {
    if (combinedText.includes(keyword)) {
      const finalSeverity = override.severityOverride || severity;
      return {
        department: override.department,
        severity: finalSeverity,
        routingReason: `Keyword match: '${keyword}' → ${override.department}`,
      };
    }
  }

  // Fall back to category-based routing
  const rule = ROUTING_RULES[category] || ROUTING_RULES['Other'];
  const finalSeverity = rule.severityOverride || severity;

  return {
    department: rule.department,
    severity: finalSeverity,
    routingReason: `Category '${category}' → ${rule.department}`,
  };
}


module.exports = { routeTicket };
