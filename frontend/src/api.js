/**
 * src/api.js — Centralized API client
 * Replaces: frontend/src/api.js (old version)
 *
 * KEY CHANGES vs old version:
 * 1. Reads JWT token from localStorage and sends in Authorization header
 * 2. Backend is now Express on port 5000 (not FastAPI on 8000)
 * 3. Added auth endpoints (login, register, me)
 * 4. Socket.io connection helper added
 */

import { io } from 'socket.io-client';

// ─── Base URL ─────────────────────────────────────────────────
// In development, Vite proxy forwards /api → http://localhost:5000
// In production, set VITE_API_URL to your backend URL
let BASE_URL = '/api';
if (import.meta.env.VITE_API_URL) {
  const apiUrl = import.meta.env.VITE_API_URL;
  BASE_URL = apiUrl.startsWith('http') ? `${apiUrl}/api` : `https://${apiUrl}/api`;
}

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// ─── HTTP Request Helper ──────────────────────────────────────
async function request(url, options = {}) {
  // Attach JWT token from localStorage to every request
  const token = localStorage.getItem('authToken');
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),  // NEW: JWT auth
    },
    ...options,
  };

  const response = await fetch(`${BASE_URL}${url}`, config);

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    // If 401, clear stale auth data
    if (response.status === 401) {
      localStorage.removeItem('authToken');
      localStorage.removeItem('authUser');
    }
    throw new Error(error.error || error.detail || `HTTP ${response.status}`);
  }

  return response.json();
}

// ─── Auth API ─────────────────────────────────────────────────
// NEW: Replaces frontend-only mock auth
export const authApi = {
  login: (email, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (data) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  me: () => request('/auth/me'),
};

// ─── Tickets API ──────────────────────────────────────────────
export const ticketApi = {
  create: (data) => request('/tickets', { method: 'POST', body: JSON.stringify(data) }),
  list: (params = {}) => {
    const query = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([_, v]) => v))
    ).toString();
    return request(`/tickets?${query}`);
  },
  listByEmail: (email) => request(`/tickets?user_email=${encodeURIComponent(email)}`),
  get: (id) => request(`/tickets/${id}`),
  updateStatus: (id, data) => request(`/tickets/${id}/status`, { method: 'PATCH', body: JSON.stringify(data) }),
  addNote: (id, data) => request(`/tickets/${id}/notes`, { method: 'POST', body: JSON.stringify(data) }),
  getNotes: (id) => request(`/tickets/${id}/notes`),
  getTimeline: (id) => request(`/tickets/${id}/timeline`),
  submitFeedback: (id, data) => request(`/tickets/${id}/feedback`, { method: 'POST', body: JSON.stringify(data) }),
  escalate: (id) => request(`/tickets/${id}/escalate`, { method: 'POST' }),
  addReply: (id, data) => request(`/tickets/${id}/replies`, { method: 'POST', body: JSON.stringify(data) }),
  getReplies: (id) => request(`/tickets/${id}/replies`),
  giveReplyFeedback: (id, replyId, data) => request(`/tickets/${id}/replies/${replyId}/feedback`, { method: 'PATCH', body: JSON.stringify(data) }),
  getNotifications: (id) => request(`/tickets/${id}/notifications`),
  checkEscalations: () => request('/tickets/check-escalations', { method: 'POST' }),
};

// ─── Employees API ────────────────────────────────────────────
export const employeeApi = {
  list: (params = {}) => {
    const query = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([_, v]) => v !== undefined && v !== ''))
    ).toString();
    return request(`/employees?${query}`);
  },
  get: (id) => request(`/employees/${id}`),
  create: (data) => request('/employees', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/employees/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deactivate: (id) => request(`/employees/${id}`, { method: 'DELETE' }),
  departments: () => request('/employees/departments/list'),
  activeTickets: () => request('/employees/active-tickets'),
};

// ─── Analytics API ────────────────────────────────────────────
export const analyticsApi = {
  overview: () => request('/analytics/overview'),
  departmentLoad: () => request('/analytics/department-load'),
  topCategories: () => request('/analytics/top-categories'),
  severityDistribution: () => request('/analytics/severity-distribution'),
  resolutionTrend: () => request('/analytics/resolution-trend'),
  employeePerformance: () => request('/analytics/employee-performance'),
};

// ─── Health API ───────────────────────────────────────────────
export const healthApi = {
  check: () => request('/health'),
};

// ─── Socket.io Connection ─────────────────────────────────────
// Replaces: FastAPI WebSocket (ws://localhost:8000/ws)
// Usage: const socket = createSocket(); socket.on('ticket_update', handler);
export function createSocket() {
  const token = localStorage.getItem('authToken');
  return io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
  });
}
