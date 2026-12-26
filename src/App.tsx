import { useCallback, useEffect, useState } from 'react';
import { LoginScreen } from './components/LoginScreen';
import { ReceiptPreview } from './components/ReceiptPreview';
import { Sidebar } from './components/Sidebar';
import type { AppView } from './components/Sidebar';
import { exportBillsToExcel } from './lib/excel';
import { roundMoney, toLocalDateKey } from './lib/format';
import { printBill } from './lib/printer';
import { createInitialDb, formatBillNumber, loadDatabase, saveDatabase } from './lib/storage';
import { AdminDashboard } from './pages/AdminDashboard';
import { BillsHistoryPage } from './pages/BillsHistoryPage';
import { PosPage } from './pages/PosPage';
import { SettingsPage } from './pages/SettingsPage';
import { StaffPage } from './pages/StaffPage';
import type {
  BillRecord,
  CartItem,
  LocalDatabase,
  OrderType,
  PaymentMode,
  PrinterSettings,
  SmartCardMember,
  StaffUser,
  UserRole,
} from './types';

interface Toast {
  id: string;
  msg: string;
  kind: 'info' | 'success' | 'error';
}

export default function App() {
  const [db, setDb] = useState<LocalDatabase>(() => createInitialDb());
  const [loaded, setLoaded] = useState(false);
  const [user, setUser] = useState<StaffUser | null>(null);
  const [view, setView] = useState<AppView>('pos');
  const [previewBill, setPreviewBill] = useState<BillRecord | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((msg: string, kind: Toast['kind'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, msg, kind }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3600);
  }, []);

  useEffect(() => {
    loadDatabase().then((data) => {
      setDb(data);
      setLoaded(true);
    });
  }, []);

  const persist = async (nextDb: LocalDatabase) => {
    setDb(nextDb);
    await saveDatabase(nextDb);
  };

  const handlePrint = async (bill: BillRecord) => {
    const res = await printBill(bill, db.settings);
    if (res.ok) {
      toast(
        res.mode === 'electron'
          ? `Sent ${bill.billNumber} to thermal printer.`
          : `Opened print dialog for ${bill.billNumber}.`,
        'success',
      );
    } else {
      toast(`Printer notice: ${res.error || 'Check printer connection.'}`, 'error');
    }
  };

  const handleCompleteBill = async (payload: {
    orderType: OrderType;
    items: CartItem[];
    paymentMode: PaymentMode;
    note: string;
    smartCard: SmartCardMember | null;
  }): Promise<BillRecord> => {
    const itemsSubtotal = roundMoney(payload.items.reduce((s, i) => s + i.unitPrice * i.qty, 0));
    const parcelTotal = roundMoney(payload.items.reduce((s, i) => s + i.parcelCharge * i.qty, 0));
    const subtotal = roundMoney(itemsSubtotal + parcelTotal);
    const discountPct = payload.smartCard
      ? Number(payload.smartCard.discount_pct || db.settings.smartCardDiscountPct || 10)
      : 0;
    const discountAmount = payload.smartCard ? roundMoney(itemsSubtotal * (discountPct / 100)) : 0;
    const taxable = Math.max(0, subtotal - discountAmount);
    const taxPct = Number(db.settings.taxPct || 0);
    const taxAmount = taxPct > 0 ? roundMoney(taxable * (taxPct / 100)) : 0;
    const grandTotal = roundMoney(taxable + taxAmount);

    const nextSeq = db.lastBillSeq + 1;
    const bill: BillRecord = {
      id: `b-${Date.now()}`,
      billNumber: formatBillNumber(nextSeq),
      createdAt: new Date().toISOString(),
      cashierName: user?.displayName || 'Counter',
      cashierUsername: user?.username || 'cashier',
      orderType: payload.orderType,
      items: payload.items,
      itemsSubtotal,
      parcelTotal,
      subtotal,
      discountPct,
      discountAmount,
      taxPct,
      taxAmount,
      grandTotal,
      paymentMode: payload.paymentMode,
      note: payload.note,
      status: 'paid',
      smartCard: payload.smartCard
        ? {
            rdh_code: payload.smartCard.rdh_code,
            full_name: payload.smartCard.full_name,
            mobile: payload.smartCard.mobile,
            syncedToSupabase: payload.smartCard.source === 'supabase',
          }
        : undefined,
    };

    const nextMembers = [...db.cachedMembers];
    if (payload.smartCard) {
      const idx = nextMembers.findIndex((m) => m.rdh_code === payload.smartCard!.rdh_code);
      if (idx >= 0) {
        nextMembers[idx] = { ...nextMembers[idx], total_visits: nextMembers[idx].total_visits + 1 };
      } else {
        nextMembers.push({ ...payload.smartCard, total_visits: payload.smartCard.total_visits + 1 });
      }
    }

    const nextDb: LocalDatabase = {
      ...db,
      lastBillSeq: nextSeq,
      bills: [bill, ...db.bills],
      cachedMembers: nextMembers,
    };
    await persist(nextDb);

    toast(`${bill.billNumber} saved (${payload.paymentMode.toUpperCase()})`, 'success');
    setPreviewBill(bill);

    if (db.settings.autoPrint && window.rdhDesktop?.isElectron) {
      await handlePrint(bill);
    }

    if (db.settings.autoBackupExcelOnBill) {
      const todayKey = toLocalDateKey(new Date());
      const todayBills = nextDb.bills.filter((b) => toLocalDateKey(b.createdAt) === todayKey);
      exportBillsToExcel(todayBills, `auto-backup-${todayKey}`).catch(() => undefined);
    }

    return bill;
  };

  const handleVoidBill = async (billId: string) => {
    const nextBills = db.bills.map((b) =>
      b.id === billId ? { ...b, status: 'void' as const, voidReason: `Voided by ${user?.username}` } : b,
    );
    await persist({ ...db, bills: nextBills });
    toast('Bill marked as VOID.', 'info');
  };

  const handleAddUser = async (input: {
    username: string;
    displayName: string;
    password: string;
    role: UserRole;
  }) => {
    const newUser: StaffUser = {
      id: `u-${Date.now()}`,
      ...input,
      active: true,
      createdAt: new Date().toISOString(),
    };
    await persist({ ...db, users: [...db.users, newUser] });
    toast(`Created account @${newUser.username}`, 'success');
  };

  const handleToggleUser = async (id: string) => {
    const nextUsers = db.users.map((u) => (u.id === id ? { ...u, active: !u.active } : u));
    await persist({ ...db, users: nextUsers });
  };

  const handleResetPassword = async (id: string, newPassword: string) => {
    const nextUsers = db.users.map((u) => (u.id === id ? { ...u, password: newPassword } : u));
    await persist({ ...db, users: nextUsers });
    toast('Password/PIN updated.', 'success');
  };

  const handleSaveSettings = async (nextSettings: PrinterSettings) => {
    await persist({ ...db, settings: nextSettings });
  };

  const handleAddCachedMember = async (m: SmartCardMember) => {
    const filtered = db.cachedMembers.filter((c) => c.rdh_code !== m.rdh_code);
    await persist({ ...db, cachedMembers: [m, ...filtered] });
  };

  if (!loaded) {
    return (
      <div style={{ height: '100vh', display: 'grid', placeItems: 'center', background: 'var(--obsidian)', color: 'var(--turmeric)', fontFamily: 'var(--font-display)', fontSize: '1.5rem' }}>
        Loading Raja’s Dosa House Billing...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        users={db.users}
        onLogin={(loggedIn) => {
          setUser(loggedIn);
          setView(loggedIn.role === 'admin' ? 'dashboard' : 'pos');
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        user={user}
        activeView={view}
        settings={db.settings}
        onNavigate={setView}
        onLogout={() => {
          setUser(null);
          setPreviewBill(null);
        }}
      />

      <main className="app-main">
        {view === 'pos' && (
          <PosPage
            user={user}
            settings={db.settings}
            cachedMembers={db.cachedMembers}
            onCompleteBill={handleCompleteBill}
            onToast={toast}
          />
        )}
        {view === 'dashboard' && user.role === 'admin' && (
          <AdminDashboard bills={db.bills} onPreviewBill={setPreviewBill} onToast={toast} />
        )}
        {view === 'bills' && (
          <BillsHistoryPage
            bills={db.bills}
            user={user}
            onPreviewBill={setPreviewBill}
            onVoidBill={handleVoidBill}
            onToast={toast}
          />
        )}
        {view === 'staff' && user.role === 'admin' && (
          <StaffPage
            users={db.users}
            currentUserId={user.id}
            onAddUser={handleAddUser}
            onToggleActive={handleToggleUser}
            onResetPassword={handleResetPassword}
          />
        )}
        {view === 'settings' && user.role === 'admin' && (
          <SettingsPage
            settings={db.settings}
            cachedMembers={db.cachedMembers}
            onSaveSettings={handleSaveSettings}
            onAddCachedMember={handleAddCachedMember}
            onToast={toast}
          />
        )}
      </main>

      <ReceiptPreview
        bill={previewBill}
        settings={db.settings}
        onClose={() => setPreviewBill(null)}
        onPrint={handlePrint}
      />

      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-item toast-item--${t.kind}`}>
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}
