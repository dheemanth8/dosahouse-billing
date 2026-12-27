import { useState } from 'react';
import type { FormEvent } from 'react';
import { KeyRound, UserPlus, X } from 'lucide-react';
import type { StaffUser, UserRole } from '../types';

export function StaffPage({
  users,
  currentUserId,
  onAddUser,
  onToggleActive,
  onResetPassword,
}: {
  users: StaffUser[];
  currentUserId: string;
  onAddUser: (u: { username: string; displayName: string; password: string; role: UserRole }) => void;
  onToggleActive: (id: string) => void;
  onResetPassword: (id: string, newPassword: string) => void;
}) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('cashier');
  const [error, setError] = useState('');
  const [resetTarget, setResetTarget] = useState<StaffUser | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetError, setResetError] = useState('');

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const uname = username.trim().toLowerCase();
    if (uname.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (users.some((u) => u.username.toLowerCase() === uname)) {
      setError('Username already exists.');
      return;
    }
    if (password.length < 4) {
      setError('Password/PIN must be at least 4 characters.');
      return;
    }
    onAddUser({
      username: uname,
      displayName: displayName.trim() || uname,
      password,
      role,
    });
    setUsername('');
    setDisplayName('');
    setPassword('');
    setRole('cashier');
  };

  return (
    <div className="page-scroll">
      <div className="page-header">
        <div>
          <h1 className="page-title">Staff &amp; Admin Logins</h1>
          <p className="page-subtitle">Manage cashier and owner accounts saved locally on this laptop.</p>
        </div>
      </div>

      <div className="panel-grid">
        <div className="panel">
          <h3>Active Accounts</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.displayName}</strong></td>
                    <td><code>{u.username}</code></td>
                    <td style={{ textTransform: 'uppercase', fontWeight: 700, fontSize: '0.72rem' }}>{u.role}</td>
                    <td>
                      <span className={`pill ${u.active ? 'pill--paid' : 'pill--void'}`}>
                        {u.active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <button
                          type="button"
                          className="btn btn--outline btn--sm"
                          onClick={() => {
                            setResetTarget(u);
                            setResetPasswordVal('');
                            setResetError('');
                          }}
                        >
                          Reset PIN
                        </button>
                        {u.id !== currentUserId && (
                          <button
                            type="button"
                            className={`btn btn--sm ${u.active ? 'btn--danger' : 'btn--green'}`}
                            onClick={() => onToggleActive(u.id)}
                          >
                            {u.active ? 'Disable' : 'Enable'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <h3>Add New Staff Account</h3>
          {error && <div className="alert-error">{error}</div>}
          <form onSubmit={handleAdd}>
            <div className="field">
              <label>Full Name</label>
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required placeholder="e.g. Ramesh Counter" />
            </div>
            <div className="field">
              <label>Username</label>
              <input value={username} onChange={(e) => setUsername(e.target.value)} required placeholder="e.g. ramesh" />
            </div>
            <div className="field">
              <label>Password / PIN</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Min 4 chars" />
            </div>
            <div className="field">
              <label>Role</label>
              <select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                <option value="cashier">Cashier (Order &amp; Billing)</option>
                <option value="admin">Admin (Owner Dashboard)</option>
              </select>
            </div>
            <button type="submit" className="btn btn--turmeric" style={{ width: '100%' }}>
              <UserPlus size={15} /> Create Login Account
            </button>
          </form>
        </div>
      </div>

      {resetTarget && (
        <div
          className="modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setResetTarget(null)}
        >
          <div className="modal-box" style={{ width: 'min(410px, 100%)' }}>
            <div className="modal-head">
              <h3>Reset Password / PIN</h3>
              <button
                type="button"
                className="btn btn--outline-light btn--sm"
                onClick={() => setResetTarget(null)}
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginTop: 0, fontSize: '0.88rem', lineHeight: 1.5 }}>
                Set a new password / PIN for <strong>{resetTarget.displayName}</strong> (<code>@{resetTarget.username}</code>).
                The old password will stop working immediately.
              </p>
              {resetError && <div className="alert-error">{resetError}</div>}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (resetPasswordVal.length < 4) {
                    setResetError('Password / PIN must be at least 4 characters.');
                    return;
                  }
                  onResetPassword(resetTarget.id, resetPasswordVal);
                  setResetTarget(null);
                  setResetPasswordVal('');
                  setResetError('');
                }}
              >
                <div className="field">
                  <label htmlFor="reset-pin-input">New Password / PIN (min 4 chars)</label>
                  <input
                    id="reset-pin-input"
                    type="password"
                    autoFocus
                    value={resetPasswordVal}
                    onChange={(e) => setResetPasswordVal(e.target.value)}
                    placeholder="Enter new password / PIN"
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => setResetTarget(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn--turmeric">
                    <KeyRound size={15} /> Save New Password
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
