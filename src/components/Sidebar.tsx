import {
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Settings,
  ShoppingBag,
  Users,
} from 'lucide-react';
import type { PrinterSettings, StaffUser } from '../types';
import { BrandLogo } from './Brand';

export type AppView = 'pos' | 'dashboard' | 'bills' | 'staff' | 'settings';

export function Sidebar({
  user,
  activeView,
  settings,
  onNavigate,
  onLogout,
}: {
  user: StaffUser;
  activeView: AppView;
  settings: PrinterSettings;
  onNavigate: (view: AppView) => void;
  onLogout: () => void;
}) {
  const isElectron = Boolean(window.rdhDesktop?.isElectron);

  const items: Array<{ id: AppView; label: string; icon: typeof ShoppingBag; adminOnly?: boolean }> = [
    { id: 'pos', label: 'Order & Billing', icon: ShoppingBag },
    { id: 'dashboard', label: 'Daily Sales', icon: LayoutDashboard, adminOnly: true },
    { id: 'bills', label: 'Bill History', icon: ReceiptText },
    { id: 'staff', label: 'Staff Logins', icon: Users, adminOnly: true },
    { id: 'settings', label: 'Printer & Setup', icon: Settings, adminOnly: true },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <BrandLogo variant="sidebar" />
        <span className="sidebar-role-tag">{user.role === 'admin' ? 'Owner Admin' : 'Cashier POS'}</span>
      </div>

      <nav className="sidebar-nav">
        {items
          .filter((i) => !i.adminOnly || user.role === 'admin')
          .map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activeView === item.id ? 'is-active' : ''}`}
                onClick={() => onNavigate(item.id)}
              >
                <Icon size={17} />
                {item.label}
              </button>
            );
          })}
      </nav>

      <div className="sidebar-footer">
        <div className="printer-badge">
          <span className={`printer-dot ${isElectron ? '' : 'printer-dot--browser'}`} />
          <span>
            {isElectron
              ? settings.printerName || 'Default Windows Printer'
              : 'Browser Print Preview'}
          </span>
        </div>
        <div className="staff-chip">
          {user.displayName}
          <small>@{user.username}</small>
        </div>
        <button type="button" className="btn btn--outline-light btn--sm" onClick={onLogout}>
          <LogOut size={14} /> Logout
        </button>
      </div>
    </aside>
  );
}
