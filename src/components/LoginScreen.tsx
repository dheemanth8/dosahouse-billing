import { useState } from 'react';
import type { FormEvent } from 'react';
import { ShieldCheck, UserCheck } from 'lucide-react';
import type { StaffUser, UserRole } from '../types';
import { BrandLogo } from './Brand';

export function LoginScreen({
  users,
  onLogin,
}: {
  users: StaffUser[];
  onLogin: (user: StaffUser) => void;
}) {
  const [roleTab, setRoleTab] = useState<UserRole>('cashier');
  const [username, setUsername] = useState('cashier');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const switchRole = (role: UserRole) => {
    setRoleTab(role);
    setError('');
    setUsername(role === 'admin' ? 'admin' : 'cashier');
    setPassword('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const uname = username.trim().toLowerCase();
    const match = users.find(
      (u) => u.active && u.username.toLowerCase() === uname && u.password === password,
    );
    if (!match) {
      setError('Invalid username or password, or account is disabled.');
      return;
    }
    if (match.role !== roleTab) {
      setError(`This account belongs to ${match.role.toUpperCase()} login. Switch tab above.`);
      return;
    }
    onLogin(match);
  };

  return (
    <div className="login-shell">
      <div className="login-brand">
        <div>
          <BrandLogo variant="login" />
          <h1 className="login-headline">
            Counter Billing &amp;
            <br />
            <em>Owner Desk.</em>
          </h1>
          <p className="login-sub">
            Fast offline-first Windows POS designed for Raja’s Dosa House. Instant thermal receipt
            printing, optional Smart Card 10% verification synced with your website, and one-click
            Excel sales reports.
          </p>
        </div>
        <div className="login-meta">
          <span>100% Pure Veg</span>
          <span>·</span>
          <span>58mm / 80mm Thermal Print</span>
          <span>·</span>
          <span>Local Laptop Storage + Excel</span>
        </div>
      </div>

      <div className="login-form-side">
        <div className="login-card">
          <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--brass)' }}>
            Windows Billing Terminal
          </div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.7rem', fontWeight: 400, margin: '0.35rem 0 0' }}>
            Sign in to counter
          </h2>

          <div className="role-tabs">
            <button
              type="button"
              className={`role-tab ${roleTab === 'cashier' ? 'is-active' : ''}`}
              onClick={() => switchRole('cashier')}
            >
              <UserCheck size={15} /> Cashier Login
            </button>
            <button
              type="button"
              className={`role-tab ${roleTab === 'admin' ? 'is-active' : ''}`}
              onClick={() => switchRole('admin')}
            >
              <ShieldCheck size={15} /> Admin Login
            </button>
          </div>

          {error && <div className="alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="login-username">Username</label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="login-password">Password / PIN</label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn--turmeric btn--lg" style={{ width: '100%' }}>
              Sign in as {roleTab === 'admin' ? 'Admin' : 'Cashier'}
            </button>
          </form>

          <div className="login-hint">
            <strong>Default local logins</strong> (change anytime in Staff):
            <br />
            Cashier: <code>cashier</code> / <code>1234</code>
            <br />
            Admin: <code>admin</code> / <code>admin123</code>
          </div>
        </div>
      </div>
    </div>
  );
}
