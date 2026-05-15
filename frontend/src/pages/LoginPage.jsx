/**
 * pages/LoginPage.jsx — JWT-based Login Page
 * Replaces: old LoginPage.jsx (mock session auth)
 *
 * KEY CHANGES:
 * - Calls POST /api/auth/login instead of storing mock session
 * - Saves JWT token to localStorage
 * - Role comes from server response, not hardcoded dropdown
 */

import React, { useState } from 'react';
import { CircleDot, Loader2, Eye, EyeOff, ShieldCheck, User } from 'lucide-react';
import { authApi } from '../api.js';

const DEMO_ACCOUNTS = [
  { label: 'Admin Demo', email: 'admin@company.com', password: 'admin123', role: 'admin', icon: ShieldCheck, color: 'blue' },
  { label: 'User Demo',  email: 'user@company.com',  password: 'user123',  role: 'user',  icon: User,        color: 'green' },
];

export default function LoginPage({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      // Call real JWT login endpoint
      const { token, user } = await authApi.login(email, password);
      // Persist token and user for page refreshes
      localStorage.setItem('authToken', token);
      localStorage.setItem('authUser', JSON.stringify(user));
      onLogin(user.role, user.email, user);
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  async function quickLogin(account) {
    setEmail(account.email);
    setPassword(account.password);
    setError('');
    setLoading(true);
    try {
      const { token, user } = await authApi.login(account.email, account.password);
      localStorage.setItem('authToken', token);
      localStorage.setItem('authUser', JSON.stringify(user));
      onLogin(user.role, user.email, user);
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-[#22c55e] flex items-center justify-center mb-4 shadow-lg shadow-green-500/20">
            <CircleDot className="w-6 h-6 text-black" strokeWidth={2.5} />
          </div>
          <h1 className="text-2xl font-bold text-white">AI Ticketing System</h1>
          <p className="text-sm text-neutral-500 mt-1">Sign in to continue</p>
        </div>

        {/* Demo account quick-login buttons */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          {DEMO_ACCOUNTS.map(acc => (
            <button
              key={acc.email}
              id={`quick-login-${acc.role}`}
              onClick={() => quickLogin(acc)}
              disabled={loading}
              className={`flex items-center gap-2.5 p-3 rounded-xl border transition-all hover:scale-[1.02] disabled:opacity-50 ${
                acc.color === 'blue'
                  ? 'bg-blue-500/10 border-blue-500/30 hover:border-blue-400/60'
                  : 'bg-green-500/10 border-green-500/30 hover:border-green-400/60'
              }`}
            >
              <acc.icon className={`w-4 h-4 ${acc.color === 'blue' ? 'text-blue-400' : 'text-green-400'}`} />
              <div className="text-left">
                <p className={`text-xs font-semibold ${acc.color === 'blue' ? 'text-blue-400' : 'text-green-400'}`}>{acc.label}</p>
                <p className="text-[10px] text-neutral-500">Quick access</p>
              </div>
            </button>
          ))}
        </div>

        {/* Divider */}
        <div className="flex items-center gap-3 mb-6">
          <div className="flex-1 h-px bg-[#2a2a2a]" />
          <span className="text-xs text-neutral-600">or sign in manually</span>
          <div className="flex-1 h-px bg-[#2a2a2a]" />
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="bg-[#141414] border border-[#2a2a2a] rounded-2xl p-6 space-y-4">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3 text-sm text-red-400">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-400 mb-1.5">Email</label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@company.com"
              required
              className="w-full bg-[#0f0f0f] border border-[#333] rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-[#22c55e] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-400 mb-1.5">Password</label>
            <div className="relative">
              <input
                id="login-password"
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full bg-[#0f0f0f] border border-[#333] rounded-lg px-3 py-2.5 pr-10 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-[#22c55e] transition-colors"
              />
              <button type="button" onClick={() => setShowPwd(!showPwd)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300">
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            id="login-submit"
            type="submit"
            disabled={loading}
            className="w-full bg-[#22c55e] hover:bg-[#16a34a] disabled:opacity-50 text-black font-semibold py-2.5 rounded-lg text-sm transition-all flex items-center justify-center gap-2"
          >
            {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Signing in...</> : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-xs text-neutral-600 mt-4">
          Demo: admin@company.com / admin123
        </p>
      </div>
    </div>
  );
}
