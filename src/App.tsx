import { useCallback, useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { DailySalesPreview } from './components/DailySalesPreview';
import { KitchenSlipsPreview } from './components/KitchenSlipsPreview';
import { LoginScreen } from './components/LoginScreen';
import { ReceiptPreview } from './components/ReceiptPreview';
import { Sidebar } from './components/Sidebar';
import type { AppView } from './components/Sidebar';
import { exportBillsToExcel } from './lib/excel';
import { MENU_ITEMS } from './data/menuData';
import { formatDateTime, getSmartCardCashbackPct, inr, roundMoney, toLocalDateKey } from './lib/format';
import { creditSmartCardCashback, redeemSmartCardWallet } from './lib/smartcard';
import {
  buildKitchenSlips,
  printBill,
  printDailySalesReport,
  printKitchenSlip,
  printKitchenSlips,
} from './lib/printer';
import type { DailySalesReportInput } from './lib/printer';
import { createInitialDb, formatBillNumber, loadDatabase, saveDatabase } from './lib/storage';
import { AdminDashboard } from './pages/AdminDashboard';
import { BillsHistoryPage } from './pages/BillsHistoryPage';
import { MenuPage } from './pages/MenuPage';
import { PosPage } from './pages/PosPage';
import { PrintersPage } from './pages/PrintersPage';
import { SettingsPage } from './pages/SettingsPage';
import { StaffPage } from './pages/StaffPage';
import type {
  BillRecord,
  CartItem,
  KitchenSlip,
  LocalDatabase,
  MenuItem,
  OrderType,
  PaymentMode,
  PrinterSettings,
  SmartCardMember,
  StaffUser,
  TableOrder,
  UserRole,
} from './types';

interface Toast {
  id: string;
  msg: string;
  kind: 'info' | 'success' | 'error';
}

export default function App() {
  const [db, setDb] = useState<LocalDatabase>(() => createInitialDb());
  const dbRef = useRef<LocalDatabase>(db);
  const [loaded, setLoaded] = useState(false);
  const [user, setUser] = useState<StaffUser | null>(null);
  const [view, setView] = useState<AppView>('pos');
  const [previewBill, setPreviewBill] = useState<BillRecord | null>(null);
  const [kitchenSlips, setKitchenSlips] = useState<KitchenSlip[] | null>(null);
  const [dailyReport, setDailyReport] = useState<DailySalesReportInput | null>(null);
  const [billToDelete, setBillToDelete] = useState<BillRecord | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((msg: string, kind: Toast['kind'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, msg, kind }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3600);
  }, []);

  useEffect(() => {
    loadDatabase().then((data) => {
      dbRef.current = data;
      setDb(data);
      setLoaded(true);
    });
  }, []);

  const persist = async (nextDb: LocalDatabase) => {
    dbRef.current = nextDb;
    setDb(nextDb);
    await saveDatabase(nextDb);
  };

  const handleUpdateTableOrder = (tableNumber: number, order: TableOrder | null) => {
    const current = dbRef.current;
    const nextTableOrders = { ...current.tableOrders };
    const key = String(tableNumber);
    if (order === null) {
      delete nextTableOrders[key];
    } else {
      nextTableOrders[key] = order;
    }
    void persist({ ...current, tableOrders: nextTableOrders });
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

  const handlePrintKitchenSlip = async (slip: KitchenSlip) => {
    const res = await printKitchenSlip(slip, dbRef.current.settings);
    if (res.ok) {
      toast(
        res.mode === 'electron'
          ? `Sent Slip ${slip.slipIndex} (${slip.groupTitle}) to kitchen printer.`
          : `Opened print dialog for ${slip.groupTitle}.`,
        'success',
      );
    } else {
      toast(`Kitchen printer notice: ${res.error || 'Check kitchen printer connection.'}`, 'error');
    }
  };

  const handlePrintAllKitchenSlips = async (slips: KitchenSlip[]) => {
    const res = await printKitchenSlips(slips, dbRef.current.settings);
    if (res.ok) {
      toast(
        res.mode === 'electron'
          ? `Sent ${res.printedCount} kitchen slip(s) to kitchen printer.`
          : `Opened print dialog for ${res.printedCount} kitchen slip(s).`,
        'success',
      );
    } else {
      toast(`Kitchen printer notice: ${res.error || 'Check kitchen printer connection.'}`, 'error');
    }
  };

  const handleSendToKitchen = async (payload: {
    tableNumber?: number;
    orderType: OrderType;
    items: CartItem[];
    note: string;
    isReprint?: boolean;
  }) => {
    const slips = buildKitchenSlips({
      items: payload.items,
      menuItems: dbRef.current.menuItems,
      tableNumber: payload.tableNumber,
      orderType: payload.orderType,
      note: payload.note,
      cashierName: user?.displayName || 'Counter',
      isReprint: payload.isReprint,
    });
    if (!slips.length) {
      toast('No items to send to kitchen.', 'info');
      return;
    }

    setKitchenSlips(slips);
    const label = payload.tableNumber ? `Table ${payload.tableNumber}` : 'Counter';
    toast(
      `Prepared ${slips.length} kitchen slip${slips.length === 1 ? '' : 's'} for ${label}.`,
      'info',
    );

    if (dbRef.current.settings.autoPrint && window.rdhDesktop?.isElectron) {
      await handlePrintAllKitchenSlips(slips);
    }
  };

  const handleOpenDailySales = (label: string, reportBills: BillRecord[]) => {
    setDailyReport({
      label,
      bills: reportBills,
      generatedAt: new Date().toISOString(),
      generatedBy: user?.displayName || 'Counter',
    });
  };

  const handlePrintDailySales = async (report: DailySalesReportInput) => {
    const res = await printDailySalesReport(report, db.settings);
    if (res.ok) {
      toast(
        res.mode === 'electron'
          ? `Sent daily sales bill (${report.label}) to thermal printer.`
          : `Opened print dialog for daily sales bill (${report.label}).`,
        'success',
      );
    } else {
      toast(`Printer notice: ${res.error || 'Check printer connection.'}`, 'error');
    }
  };

  const handleCompleteBill = async (payload: {
    orderType: OrderType;
    tableNumber?: number;
    items: CartItem[];
    paymentMode: PaymentMode;
    note: string;
    smartCard: SmartCardMember | null;
    walletRedeemAmount: number;
  }): Promise<BillRecord | null> => {
    const current = dbRef.current;
    const itemsSubtotal = roundMoney(payload.items.reduce((s, i) => s + i.unitPrice * i.qty, 0));
    const parcelTotal = roundMoney(payload.items.reduce((s, i) => s + i.parcelCharge * i.qty, 0));
    const subtotal = roundMoney(itemsSubtotal + parcelTotal);
    const taxPct = Number(current.settings.taxPct || 0);
    const taxAmount = taxPct > 0 ? roundMoney(subtotal * (taxPct / 100)) : 0;
    // Cashback Wallet model: NO instant discount deduction. Customer pays full bill.
    const fullBill = roundMoney(subtotal + taxAmount);

    const card = payload.smartCard;
    const maxRedeem = card ? roundMoney(Math.min(Math.max(0, Number(card.wallet_balance || 0)), fullBill)) : 0;
    const walletRedeemed = card
      ? roundMoney(Math.min(Math.max(0, Number(payload.walletRedeemAmount || 0)), maxRedeem))
      : 0;
    const amountCollected = roundMoney(Math.max(0, fullBill - walletRedeemed));
    const cashbackBaseAmount = amountCollected;

    let cashbackPct = card ? getSmartCardCashbackPct(cashbackBaseAmount) : 0;
    let cashbackCredited =
      card && cashbackBaseAmount > 0 ? roundMoney(cashbackBaseAmount * (cashbackPct / 100)) : 0;
    let walletBalanceAfter: number | undefined;
    let totalCashbackEarned: number | undefined;
    let syncedToSupabase = false;
    let walletSyncError: string | undefined;
    const nextHistoryEntries = [...(card?.wallet_history || [])];

    const nextSeq = current.lastBillSeq + 1;
    const billNumber = formatBillNumber(nextSeq);
    const billNote = payload.note
      ? `${billNumber} · ${payload.note}`
      : `${billNumber} · ${user?.username || 'cashier'}`;

    if (card) {
      if (card.source === 'supabase') {
        const mobile = card.mobile || '';
        let currentBal = roundMoney(Number(card.wallet_balance || 0));
        let currentEarned = roundMoney(Number(card.total_cashback_earned || 0));
        let redeemDone = false;

        // Step 1: Redeem wallet balance FIRST if requested
        if (walletRedeemed > 0) {
          const redeemRes = await redeemSmartCardWallet({
            mobile,
            amount: walletRedeemed,
            note: `Wallet redeemed on ${billNote}`,
          });
          if (!redeemRes.ok) {
            toast(`Wallet redeem failed: ${redeemRes.error || 'Please try again.'}`, 'error');
            return null;
          }
          redeemDone = true;
          currentBal =
            redeemRes.member?.wallet_balance !== undefined
              ? roundMoney(Number(redeemRes.member.wallet_balance))
              : roundMoney(Math.max(0, currentBal - walletRedeemed));
          walletBalanceAfter = currentBal;
          nextHistoryEntries.unshift({
            txn_type: 'wallet_redeem',
            bill_amount: fullBill,
            amount: walletRedeemed,
            balance_after: currentBal,
            note: `Wallet redeemed on ${billNote}`,
            created_at: new Date().toISOString(),
          });
        }

        // Step 2: Credit cashback on actual amount paid (after wallet redemption)
        if (cashbackBaseAmount > 0) {
          const creditRes = await creditSmartCardCashback({
            mobile,
            billAmount: cashbackBaseAmount,
            note: `Bill ${billNote}`,
          });
          if (creditRes.ok) {
            cashbackPct = Number(creditRes.cashback_pct ?? cashbackPct);
            cashbackCredited = roundMoney(Number(creditRes.credited ?? cashbackCredited));
            walletBalanceAfter =
              creditRes.member?.wallet_balance !== undefined
                ? roundMoney(Number(creditRes.member.wallet_balance))
                : roundMoney(currentBal + cashbackCredited);
            totalCashbackEarned =
              creditRes.member?.total_cashback_earned !== undefined
                ? roundMoney(Number(creditRes.member.total_cashback_earned))
                : roundMoney(currentEarned + cashbackCredited);
            syncedToSupabase = true;
            nextHistoryEntries.unshift({
              txn_type: 'cashback_credit',
              bill_amount: cashbackBaseAmount,
              cashback_pct: cashbackPct,
              amount: cashbackCredited,
              balance_after: walletBalanceAfter,
              note: `Bill ${billNote}`,
              created_at: new Date().toISOString(),
            });
          } else {
            walletSyncError = creditRes.error || 'Could not credit cashback to Supabase wallet.';
            cashbackCredited = 0;
            walletBalanceAfter = currentBal;
            totalCashbackEarned = currentEarned;
            toast(
              redeemDone
                ? `Wallet redeemed ${inr(walletRedeemed, 2)}, but cashback credit failed: ${walletSyncError}`
                : `Bill saved, but wallet cashback failed: ${walletSyncError}`,
              'error',
            );
          }
        } else {
          // 100% paid via wallet redemption (nothing left to earn cashback on)
          syncedToSupabase = redeemDone;
          totalCashbackEarned = currentEarned;
          walletBalanceAfter = currentBal;
        }
      } else {
        // Offline / local cache test card fallback
        let currentBal = roundMoney(Number(card.wallet_balance || 0));
        let currentEarned = roundMoney(Number(card.total_cashback_earned || 0));
        if (walletRedeemed > 0) {
          currentBal = roundMoney(Math.max(0, currentBal - walletRedeemed));
          nextHistoryEntries.unshift({
            txn_type: 'wallet_redeem',
            bill_amount: fullBill,
            amount: walletRedeemed,
            balance_after: currentBal,
            note: `Wallet redeemed on ${billNote} (local)`,
            created_at: new Date().toISOString(),
          });
        }
        if (cashbackCredited > 0) {
          currentBal = roundMoney(currentBal + cashbackCredited);
          currentEarned = roundMoney(currentEarned + cashbackCredited);
          nextHistoryEntries.unshift({
            txn_type: 'cashback_credit',
            bill_amount: cashbackBaseAmount,
            cashback_pct: cashbackPct,
            amount: cashbackCredited,
            balance_after: currentBal,
            note: `Bill ${billNote} (local)`,
            created_at: new Date().toISOString(),
          });
        }
        walletBalanceAfter = currentBal;
        totalCashbackEarned = currentEarned;
        syncedToSupabase = false;
      }
    }

    const bill: BillRecord = {
      id: `b-${Date.now()}`,
      billNumber,
      createdAt: new Date().toISOString(),
      cashierName: user?.displayName || 'Counter',
      cashierUsername: user?.username || 'cashier',
      orderType: payload.orderType,
      tableNumber: payload.tableNumber,
      items: payload.items,
      itemsSubtotal,
      parcelTotal,
      subtotal,
      discountPct: 0,
      discountAmount: 0,
      taxPct,
      taxAmount,
      grandTotal: fullBill,
      walletRedeemed,
      amountCollected,
      cashbackPct,
      cashbackCredited,
      walletBalanceAfter,
      walletSyncError,
      paymentMode: payload.paymentMode,
      note: payload.note,
      status: 'paid',
      smartCard: card
        ? {
            rdh_code: card.rdh_code,
            full_name: card.full_name,
            mobile: card.mobile,
            syncedToSupabase,
            walletBalanceAfter,
            totalCashbackEarned,
          }
        : undefined,
    };

    const nextMembers = [...current.cachedMembers];
    if (card) {
      const updatedMember: SmartCardMember = {
        ...card,
        wallet_balance: walletBalanceAfter ?? card.wallet_balance ?? 0,
        total_cashback_earned: totalCashbackEarned ?? card.total_cashback_earned ?? 0,
        total_visits: card.total_visits + 1,
        wallet_history: nextHistoryEntries.slice(0, 50),
      };
      const idx = nextMembers.findIndex((m) => m.rdh_code === card.rdh_code);
      if (idx >= 0) {
        nextMembers[idx] = updatedMember;
      } else {
        nextMembers.push(updatedMember);
      }
    }

    const nextTableOrders = { ...current.tableOrders };
    if (payload.tableNumber !== undefined) {
      delete nextTableOrders[String(payload.tableNumber)];
    }

    const nextDb: LocalDatabase = {
      ...current,
      lastBillSeq: nextSeq,
      bills: [bill, ...current.bills],
      cachedMembers: nextMembers,
      tableOrders: nextTableOrders,
    };
    await persist(nextDb);

    toast(
      card && cashbackCredited > 0
        ? `${bill.billNumber} saved · +${inr(cashbackCredited, 2)} cashback to ${card.rdh_code}!`
        : `${bill.billNumber}${bill.tableNumber ? ` (T${bill.tableNumber})` : ''} saved (${payload.paymentMode.toUpperCase()})`,
      'success',
    );
    setPreviewBill(bill);

    if (current.settings.autoPrint && window.rdhDesktop?.isElectron) {
      await handlePrint(bill);
    }

    if (current.settings.autoBackupExcelOnBill) {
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

  const handleConfirmDeleteBill = async () => {
    if (!billToDelete) return;
    const target = billToDelete;
    const nextBills = db.bills.filter((b) => b.id !== target.id);
    await persist({ ...db, bills: nextBills });
    if (previewBill?.id === target.id) {
      setPreviewBill(null);
    }
    setBillToDelete(null);
    toast(`Deleted ${target.billNumber}.`, 'success');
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
    const current = dbRef.current;
    const filtered = current.cachedMembers.filter((c) => c.rdh_code !== m.rdh_code);
    await persist({ ...current, cachedMembers: [m, ...filtered] });
  };

  const handleAddMenuItem = async (input: Omit<MenuItem, 'num'>) => {
    const current = dbRef.current;
    const nextNum = current.menuItems.reduce((max, item) => Math.max(max, item.num), 0) + 1;
    const newItem: MenuItem = { num: nextNum, ...input };
    await persist({ ...current, menuItems: [...current.menuItems, newItem] });
    toast(`Added "${newItem.name}" (${inr(newItem.price)}) to Menu Card.`, 'success');
  };

  const handleUpdateMenuItem = async (updated: MenuItem) => {
    const current = dbRef.current;
    const nextItems = current.menuItems.map((item) => (item.num === updated.num ? updated : item));
    await persist({ ...current, menuItems: nextItems });
    toast(`Updated "${updated.name}" (${inr(updated.price)}).`, 'success');
  };

  const handleDeleteMenuItem = async (num: number) => {
    const current = dbRef.current;
    const target = current.menuItems.find((item) => item.num === num);
    const nextItems = current.menuItems.filter((item) => item.num !== num);
    await persist({ ...current, menuItems: nextItems });
    toast(`Deleted "${target?.name || 'item'}" from Menu Card.`, 'success');
  };

  const handleResetDefaultMenu = async () => {
    const current = dbRef.current;
    await persist({ ...current, menuItems: MENU_ITEMS.map((item) => ({ ...item })) });
    toast('Restored default 78-item Menu Card.', 'success');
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
        onLogin={(loggedIn, rawPassword) => {
          setUser(loggedIn);
          setView(loggedIn.role === 'admin' ? 'dashboard' : 'pos');
          if (window.rdhDesktop?.isElectron && window.rdhDesktop.authLogin) {
            void window.rdhDesktop.authLogin(loggedIn.username, rawPassword);
          }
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
          if (window.rdhDesktop?.isElectron && window.rdhDesktop.authLogout) {
            void window.rdhDesktop.authLogout();
          }
          setUser(null);
          setPreviewBill(null);
          setKitchenSlips(null);
          setDailyReport(null);
          setBillToDelete(null);
        }}
      />

      <main className="app-main">
        {view === 'pos' && (
          <PosPage
            user={user}
            settings={db.settings}
            menuItems={db.menuItems}
            cachedMembers={db.cachedMembers}
            tableOrders={db.tableOrders}
            onUpdateTableOrder={handleUpdateTableOrder}
            onSendToKitchen={handleSendToKitchen}
            onCompleteBill={handleCompleteBill}
            onToast={toast}
          />
        )}
        {view === 'dashboard' && user.role === 'admin' && (
          <AdminDashboard
            bills={db.bills}
            onPreviewBill={setPreviewBill}
            onDeleteBill={setBillToDelete}
            onPreviewDailySales={handleOpenDailySales}
            onToast={toast}
          />
        )}
        {view === 'bills' && user.role === 'admin' && (
          <BillsHistoryPage
            bills={db.bills}
            user={user}
            onPreviewBill={setPreviewBill}
            onVoidBill={handleVoidBill}
            onDeleteBill={setBillToDelete}
            onPreviewDailySales={handleOpenDailySales}
            onToast={toast}
          />
        )}
        {view === 'printers' && (
          <PrintersPage
            settings={db.settings}
            onSaveSettings={handleSaveSettings}
            onToast={toast}
          />
        )}
        {view === 'menu' && user.role === 'admin' && (
          <MenuPage
            menuItems={db.menuItems}
            onAddMenuItem={handleAddMenuItem}
            onUpdateMenuItem={handleUpdateMenuItem}
            onDeleteMenuItem={handleDeleteMenuItem}
            onResetDefaultMenu={handleResetDefaultMenu}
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

      <KitchenSlipsPreview
        slips={kitchenSlips}
        settings={db.settings}
        onClose={() => setKitchenSlips(null)}
        onPrintOne={handlePrintKitchenSlip}
        onPrintAll={handlePrintAllKitchenSlips}
      />

      <DailySalesPreview
        report={dailyReport}
        settings={db.settings}
        onClose={() => setDailyReport(null)}
        onPrint={handlePrintDailySales}
      />

      {billToDelete && (
        <div
          className="modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setBillToDelete(null)}
        >
          <div className="modal-box" style={{ width: 'min(420px, 100%)' }}>
            <div className="modal-head">
              <h3>Delete Bill</h3>
              <button
                type="button"
                className="btn btn--outline-light btn--sm"
                onClick={() => setBillToDelete(null)}
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginTop: 0, lineHeight: 1.55, fontSize: '0.92rem' }}>
                Are you sure you want to permanently delete{' '}
                <strong className="tabular">{billToDelete.billNumber}</strong> (
                <strong className="tabular">{inr(billToDelete.grandTotal)}</strong>) created on{' '}
                {formatDateTime(billToDelete.createdAt)}?
              </p>
              <p style={{ marginBottom: '1.2rem', fontSize: '0.82rem', color: 'var(--danger)' }}>
                This action cannot be undone and removes the bill from local storage and reports.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => setBillToDelete(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn--danger"
                  style={{ background: 'var(--danger)', color: '#fff', borderColor: 'var(--danger)' }}
                  onClick={handleConfirmDeleteBill}
                >
                  <Trash2 size={15} /> Delete Bill
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
