// =============================================================
// services/aiService.js — AI Analysis Service
// Replaces: backend/ai_service.py
//
// Translates Python async Groq/Claude calls → Node.js Groq SDK
// Keeps exact same logic: Groq → Claude → Mock fallback
// Keeps same prompt template and keyword-based mock rules
// =============================================================

const Groq = require('groq-sdk');

// ─── LLM Prompt Template ─────────────────────────────────────
// Identical to ai_service.py TICKET_ANALYSIS_PROMPT

const TICKET_ANALYSIS_PROMPT = `You are an expert IT support ticket analyst for an enterprise organization.
Analyze the following support ticket and return a STRICTLY structured JSON response.

## TICKET DETAILS
Title: {title}
Description: {description}
User Email: {user_email}

## INSTRUCTIONS
1. Carefully read the ticket title and description.
2. Categorize the ticket into exactly ONE of the allowed categories.
3. Assess the severity based on business impact and urgency.
4. Determine if the ticket can be auto-resolved (simple FAQs, password resets, policy questions, status inquiries) or needs human assignment.
5. Detect the user's emotional sentiment.
6. Suggest the most appropriate department and employee role.
7. Provide a confidence score (0.0 to 1.0) for your analysis.
8. Estimate resolution time realistically.

## HANDLING EDGE CASES
- If the ticket is UNCLEAR or VAGUE: Set category to "Other", severity to "Medium", confidence_score below 0.5, and recommend "Assign to department".
- If the ticket contains MULTIPLE ISSUES: Focus on the PRIMARY/most urgent issue for categorization, mention others in ai_summary.
- If the user is EMOTIONAL/FRUSTRATED: Set sentiment to "Frustrated", consider bumping severity if warranted, and always recommend "Assign to department" for frustrated users with complex issues.
- If the ticket is a SIMPLE FAQ/REQUEST (password reset, leave policy, billing clarification, status check): Recommend "Auto-resolve".

## ALLOWED VALUES
Category: Billing, Bug, Access, HR, Server, DB, Feature, Other
Severity: Critical, High, Medium, Low
Recommended Resolution Path: Auto-resolve, Assign to department
Sentiment: Frustrated, Neutral, Polite

## REQUIRED OUTPUT FORMAT
Return ONLY valid JSON with these exact keys (no markdown, no explanation, no additional text):
{
    "category": "<one of allowed categories>",
    "ai_summary": "<concise 1-2 sentence summary of the issue>",
    "severity": "<one of allowed severities>",
    "recommended_resolution_path": "<Auto-resolve or Assign to department>",
    "sentiment": "<one of allowed sentiments>",
    "suggested_department": "<department name>",
    "suggested_employee": "<role/title of ideal assignee or null>",
    "confidence_score": <float between 0.0 and 1.0>,
    "estimated_resolution_time": "<e.g. 30 minutes, 2 hours, 1 day>"
}`;


// ─── Mock AI Rules (Keyword-based fallback) ──────────────────
// Identical to ai_service.py MOCK_RULES

const MOCK_RULES = {
  password:      { category: 'Access',   severity: 'Low',      path: 'Auto-resolve',         dept: 'IT',          time: '15 minutes' },
  reset:         { category: 'Access',   severity: 'Low',      path: 'Auto-resolve',         dept: 'IT',          time: '15 minutes' },
  login:         { category: 'Access',   severity: 'Medium',   path: 'Auto-resolve',         dept: 'IT',          time: '30 minutes' },
  billing:       { category: 'Billing',  severity: 'Medium',   path: 'Auto-resolve',         dept: 'Finance',     time: '1 hour'     },
  invoice:       { category: 'Billing',  severity: 'Medium',   path: 'Auto-resolve',         dept: 'Finance',     time: '1 hour'     },
  payment:       { category: 'Billing',  severity: 'Medium',   path: 'Assign to department', dept: 'Finance',     time: '2 hours'    },
  payroll:       { category: 'Billing',  severity: 'High',     path: 'Assign to department', dept: 'Finance',     time: '4 hours'    },
  reimbursement: { category: 'Billing',  severity: 'Medium',   path: 'Assign to department', dept: 'Finance',     time: '2 days'     },
  bug:           { category: 'Bug',      severity: 'High',     path: 'Assign to department', dept: 'Engineering', time: '4 hours'    },
  error:         { category: 'Bug',      severity: 'High',     path: 'Assign to department', dept: 'Engineering', time: '4 hours'    },
  crash:         { category: 'Bug',      severity: 'Critical', path: 'Assign to department', dept: 'Engineering', time: '2 hours'    },
  broken:        { category: 'Bug',      severity: 'High',     path: 'Assign to department', dept: 'Engineering', time: '4 hours'    },
  server:        { category: 'Server',   severity: 'Critical', path: 'Assign to department', dept: 'DevOps',      time: '1 hour'     },
  down:          { category: 'Server',   severity: 'Critical', path: 'Assign to department', dept: 'DevOps',      time: '1 hour'     },
  outage:        { category: 'Server',   severity: 'Critical', path: 'Assign to department', dept: 'DevOps',      time: '1 hour'     },
  database:      { category: 'DB',       severity: 'Critical', path: 'Assign to department', dept: 'Engineering', time: '2 hours'    },
  db:            { category: 'DB',       severity: 'Critical', path: 'Assign to department', dept: 'Engineering', time: '2 hours'    },
  query:         { category: 'DB',       severity: 'High',     path: 'Assign to department', dept: 'Engineering', time: '3 hours'    },
  leave:         { category: 'HR',       severity: 'Low',      path: 'Auto-resolve',         dept: 'HR',          time: '15 minutes' },
  hr:            { category: 'HR',       severity: 'Low',      path: 'Auto-resolve',         dept: 'HR',          time: '30 minutes' },
  policy:        { category: 'HR',       severity: 'Low',      path: 'Auto-resolve',         dept: 'HR',          time: '15 minutes' },
  vacation:      { category: 'HR',       severity: 'Low',      path: 'Auto-resolve',         dept: 'HR',          time: '15 minutes' },
  feature:       { category: 'Feature',  severity: 'Medium',   path: 'Assign to department', dept: 'Product',     time: '1 week'     },
  request:       { category: 'Feature',  severity: 'Medium',   path: 'Assign to department', dept: 'Product',     time: '3 days'     },
  access:        { category: 'Access',   severity: 'High',     path: 'Assign to department', dept: 'IT',          time: '1 hour'     },
  permission:    { category: 'Access',   severity: 'High',     path: 'Assign to department', dept: 'IT',          time: '1 hour'     },
  compliance:    { category: 'Other',    severity: 'High',     path: 'Assign to department', dept: 'Legal',       time: '2 days'     },
  legal:         { category: 'Other',    severity: 'High',     path: 'Assign to department', dept: 'Legal',       time: '2 days'     },
  marketing:     { category: 'Other',    severity: 'Low',      path: 'Assign to department', dept: 'Marketing',   time: '3 days'     },
};


/**
 * Detect sentiment from text using keyword matching.
 * Replaces: _detect_sentiment() in ai_service.py
 */
function detectSentiment(text) {
  const lower = text.toLowerCase();
  const frustratedWords = ['urgent', 'frustrated', 'angry', 'terrible', 'worst', 'unacceptable', 'immediately', 'asap', 'broken again', 'still not'];
  const politeWords = ['please', 'thank', 'appreciate', 'kindly', 'would be great', 'when you get a chance'];

  const frustCount = frustratedWords.filter(w => lower.includes(w)).length;
  const politeCount = politeWords.filter(w => lower.includes(w)).length;

  if (frustCount > politeCount) return 'Frustrated';
  if (politeCount > frustCount) return 'Polite';
  return 'Neutral';
}


/**
 * Mock AI analysis — keyword matching fallback.
 * Replaces: mock_analyze_ticket() in ai_service.py
 */
function mockAnalyzeTicket(title, description, userEmail) {
  const combined = `${title} ${description}`.toLowerCase();
  const sentiment = detectSentiment(combined);

  // Find first matching keyword rule
  let bestMatch = null;
  for (const [keyword, rule] of Object.entries(MOCK_RULES)) {
    if (combined.includes(keyword)) {
      bestMatch = rule;
      break;
    }
  }

  // Default if no match
  if (!bestMatch) {
    bestMatch = { category: 'Other', severity: 'Medium', path: 'Assign to department', dept: 'IT', time: '4 hours' };
  }

  const summary = bestMatch.path === 'Auto-resolve'
    ? `User reports an issue related to ${bestMatch.category.toLowerCase()}. This appears to be a common inquiry that can be resolved automatically.`
    : `User reports an issue related to ${bestMatch.category.toLowerCase()}. This requires attention from the ${bestMatch.dept} department.`;

  const confidence = parseFloat((Math.random() * (0.95 - 0.75) + 0.75).toFixed(2));

  return {
    category: bestMatch.category,
    ai_summary: summary,
    severity: bestMatch.severity,
    recommended_resolution_path: bestMatch.path,
    sentiment,
    suggested_department: bestMatch.dept,
    suggested_employee: null,
    confidence_score: confidence,
    estimated_resolution_time: bestMatch.time,
    source: 'mock',  // Track which engine was used
  };
}


/**
 * Analyze ticket using Groq API (primary).
 * Replaces: analyze_with_groq() in ai_service.py
 * Uses groq-sdk npm package instead of Python groq library.
 */
async function analyzeWithGroq(title, description, userEmail) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  try {
    const client = new Groq({ apiKey });

    // Build prompt by replacing placeholders
    const prompt = TICKET_ANALYSIS_PROMPT
      .replace('{title}', title)
      .replace('{description}', description)
      .replace('{user_email}', userEmail);

    const response = await client.chat.completions.create({
      model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: 'You are a precise ticket analysis AI. Return only valid JSON.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.1,
      max_tokens: 500,
    });

    const content = response.choices[0].message.content.trim();

    // Extract JSON from potential markdown code blocks
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const data = JSON.parse(jsonMatch[0]);
      data.source = 'groq';
      return data;
    }
  } catch (err) {
    console.error('[AI Service] Groq error:', err.message);
  }

  return null;
}


/**
 * Main ticket analysis function.
 * Replaces: analyze_ticket() in ai_service.py
 *
 * Priority: Groq → Mock fallback
 * (Claude removed for simplicity; easy to add back)
 */
async function analyzeTicket(title, description, userEmail) {
  // Try Groq first (if API key is configured)
  const groqResult = await analyzeWithGroq(title, description, userEmail);
  if (groqResult) {
    console.log('[AI Service] Analysis completed via Groq');
    return groqResult;
  }

  // Fallback to mock engine
  console.log('[AI Service] Using mock analysis (no GROQ_API_KEY set)');
  return mockAnalyzeTicket(title, description, userEmail);
}


module.exports = { analyzeTicket, mockAnalyzeTicket };
