/**
 * App.jsx — Root component (Node.js migration version)
 * Replaces: old App.jsx
 *
 * KEY CHANGES vs old version:
 * 1. Auth loaded from localStorage (JWT token) instead of sessionStorage (mock)
 * 2. onLogin receives full user object from JWT response
 * 3. Socket.io connection established on app mount
 * 4. All pages reused — only auth mechanism changed
 */

import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { Headphones, ListTodo, Users, BarChart3, Menu, CircleDot, LogOut, User, ShieldCheck } from 'lucide-react';
import { createSocket } from './api.js';

// Pages — same as original
import LoginPage from './pages/LoginPage.jsx';
import UserPortal from './pages/UserPortal.jsx';
import TicketList from './pages/TicketList.jsx';
import TicketDetail from './pages/TicketDetail.jsx';
import EmployeeDirectory from './pages/EmployeeDirectory.jsx';
import Analytics from './pages/Analytics.jsx';

// ─── Auth helpers (localStorage — persists JWT) ──────────────
function loadAuth() {
  try {
    const token = localStorage.getItem('authToken');
    const user = localStorage.getItem('authUser');
    if (token && user) return JSON.parse(user);
    return null;
  } catch { return null; }
}

function clearAuth() {
  localStorage.removeItem('authToken');
  localStorage.removeItem('authUser');
}

// ─── Nav Items (same as original) ────────────────────────────
const userNavItems  = [{ path: '/', icon: Headphones, label: 'Support Portal' }];
const adminNavItems = [
  { path: '/tickets',   icon: ListTodo,  label: 'Ticket Management' },
  { path: '/employees', icon: Users,     label: 'Employee Directory' },
  { path: '/analytics', icon: BarChart3, label: 'Analytics Dashboard' },
];

function NavItem({ path, icon: Icon, label, onClose }) {
  return (
    <NavLink to={path} end={path === '/'} onClick={onClose}
      className={({ isActive }) =>
        `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 ${
          isActive ? 'bg-white/[.08] text-white' : 'text-neutral-400 hover:text-white hover:bg-white/[.04]'
        }`
      }>
      <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} />
      {label}
    </NavLink>
  );
}

function Sidebar({ isOpen, onClose, role, email, onLogout }) {
  const isAdmin = role === 'admin';
  const navItems = isAdmin ? adminNavItems : userNavItems;

  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={onClose} />}
      <aside className={`fixed top-0 left-0 h-full z-50 w-64 bg-[#0f0f0f] border-r border-[#2a2a2a] flex flex-col transition-transform duration-300 lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        {/* Logo */}
        <div className="px-5 py-5 border-b border-[#2a2a2a]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#22c55e] flex items-center justify-center">
              <CircleDot className="w-4 h-4 text-black" strokeWidth={2.5} />
            </div>
            <div>
              <h1 className="text-[15px] font-semibold text-white leading-tight">AI Tickets</h1>
              <p className="text-[11px] text-neutral-500 leading-tight">Smart Support v2</p>
            </div>
          </div>
        </div>

        {/* Role badge */}
        <div className="px-4 py-3 border-b border-[#1a1a1a]">
          <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${isAdmin ? 'bg-blue-500/10 border border-blue-500/20' : 'bg-[#22c55e]/10 border border-[#22c55e]/20'}`}>
            {isAdmin ? <ShieldCheck className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" /> : <User className="w-3.5 h-3.5 text-[#22c55e] flex-shrink-0" />}
            <div className="min-w-0">
              <p className={`text-[10px] font-semibold uppercase tracking-wider ${isAdmin ? 'text-blue-400' : 'text-[#22c55e]'}`}>
                {isAdmin ? 'Administrator' : 'User'} · JWT Auth
              </p>
              <p className="text-[10px] text-neutral-500 truncate">{email}</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-5 overflow-y-auto">
          <div>
            <p className="px-3 text-[10px] font-semibold text-neutral-600 uppercase tracking-widest mb-2">
              {isAdmin ? 'Admin' : 'User'}
            </p>
            <div className="space-y-0.5">
              {navItems.map(item => <NavItem key={item.path} {...item} onClose={onClose} />)}
            </div>
          </div>
        </nav>

        {/* Footer */}
        <div className="px-4 py-4 border-t border-[#2a2a2a] space-y-2">
          <div className="flex items-center gap-2 px-3 py-2">
            <div className="w-2 h-2 rounded-full bg-[#22c55e]" />
            <span className="text-xs text-neutral-500">System Online · Node.js</span>
          </div>
          <button id="sidebar-logout-btn" onClick={onLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-neutral-500 hover:text-red-400 hover:bg-red-500/5 transition-all">
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}

function Layout({ children, role, email, onLogout }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  return (
    <div className="min-h-screen bg-[#0f0f0f]">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} role={role} email={email} onLogout={onLogout} />
      <div className="lg:hidden fixed top-0 left-0 right-0 z-30 bg-[#0f0f0f] border-b border-[#2a2a2a] px-4 py-3">
        <button onClick={() => setSidebarOpen(true)} className="p-2 rounded-lg hover:bg-white/5 transition-colors">
          <Menu className="w-5 h-5 text-white" />
        </button>
      </div>
      <main className="lg:ml-64 min-h-screen pt-16 lg:pt-0">
        <div className="p-6 lg:p-8 max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  );
}

export default function App() {
  const [auth, setAuth] = useState(() => loadAuth());

  // Setup Socket.io connection when logged in
  useEffect(() => {
    if (!auth) return;
    const socket = createSocket();
    socket.on('connect', () => console.log('[Socket.io] Connected:', socket.id));
    socket.on('tickets_changed', (data) => console.log('[Socket.io] Tickets changed:', data));
    return () => socket.disconnect();
  }, [auth]);

  const handleLogin = (role, email, user) => {
    setAuth({ role, email, ...user });
  };

  const handleLogout = () => {
    clearAuth();
    setAuth(null);
  };

  if (!auth) {
    return <Router><LoginPage onLogin={handleLogin} /></Router>;
  }

  const { role, email } = auth;
  const isAdmin = role === 'admin';

  return (
    <Router>
      <Layout role={role} email={email} onLogout={handleLogout}>
        <Routes>
          {isAdmin ? (
            <>
              <Route path="/tickets" element={<TicketList />} />
              <Route path="/tickets/:id" element={<TicketDetail />} />
              <Route path="/employees" element={<EmployeeDirectory />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="*" element={<Navigate to="/tickets" replace />} />
            </>
          ) : (
            <>
              <Route path="/" element={<UserPortal />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </>
          )}
        </Routes>
      </Layout>
    </Router>
  );
}
