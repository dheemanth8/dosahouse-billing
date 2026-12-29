import { DEFAULT_DISCOUNT_PCT, DEFAULT_PARCEL_CHARGE, MENU_ITEMS } from '../data/menuData';
import type { LocalDatabase, PrinterSettings, StaffUser } from '../types';

const LOCAL_FALLBACK_KEY = 'rdh_windows_billing_db_v1';

export const DEFAULT_SETTINGS: PrinterSettings = {
  shopName: "Raja's Dosa House",
  tagline: '100% Pure Vegetarian · Est. 2023',
  address: 'Kadapa Bypass, NH-40 Highway, Allagadda, AP 518543',
  phone: '',
  gstin: '',
  taxPct: 0,
  parcelChargePerItem: DEFAULT_PARCEL_CHARGE,
  smartCardDiscountPct: DEFAULT_DISCOUNT_PCT,
  printerName: '',
  paperWidthMm: 80,
  kitchenPrinterName: '',
  kitchenPaperWidthMm: 80,
  autoPrint: true,
  silentPrint: true,
  footerLine: 'Thank you! Visit Again · Have a Blessed Journey',
  supabaseUrl: '',
  supabaseAnonKey: '',
  autoBackupExcelOnBill: false,
};

export const DEFAULT_USERS: StaffUser[] = [
  {
    id: 'u-admin',
    username: 'admin',
    displayName: 'Owner (Admin)',
    password: 'admin123',
    role: 'admin',
    active: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'u-cashier',
    username: 'cashier',
    displayName: 'Counter Cashier',
    password: '1234',
    role: 'cashier',
    active: true,
    createdAt: new Date().toISOString(),
  },
];

export function createInitialDb(): LocalDatabase {
  return {
    version: 1,
    lastBillSeq: 0,
    users: DEFAULT_USERS,
    bills: [],
    cachedMembers: [],
    tableOrders: {},
    menuItems: MENU_ITEMS.map((item) => ({ ...item })),
    settings: DEFAULT_SETTINGS,
  };
}

export async function loadDatabase(): Promise<LocalDatabase> {
  try {
    const raw = window.rdhDesktop?.isElectron
      ? await window.rdhDesktop.loadDb()
      : (() => {
          const text = localStorage.getItem(LOCAL_FALLBACK_KEY);
          return text ? (JSON.parse(text) as LocalDatabase) : null;
        })();

    if (!raw) {
      const fresh = createInitialDb();
      await saveDatabase(fresh);
      return fresh;
    }

    return {
      version: raw.version || 1,
      lastBillSeq: Number(raw.lastBillSeq || 0),
      users: Array.isArray(raw.users) && raw.users.length ? raw.users : DEFAULT_USERS,
      bills: Array.isArray(raw.bills) ? raw.bills : [],
      cachedMembers: Array.isArray(raw.cachedMembers)
        ? raw.cachedMembers.map((m) => ({
            ...m,
            wallet_balance: Number(m.wallet_balance || 0),
            total_cashback_earned: Number(m.total_cashback_earned || 0),
            wallet_history: Array.isArray(m.wallet_history) ? m.wallet_history : [],
          }))
        : [],
      tableOrders: raw.tableOrders && typeof raw.tableOrders === 'object' ? raw.tableOrders : {},
      menuItems:
        Array.isArray(raw.menuItems) && raw.menuItems.length
          ? raw.menuItems
          : MENU_ITEMS.map((item) => ({ ...item })),
      settings: {
        ...DEFAULT_SETTINGS,
        ...(raw.settings || {}),
        kitchenPrinterName: raw.settings?.kitchenPrinterName || '',
        kitchenPaperWidthMm:
          raw.settings?.kitchenPaperWidthMm === 58 || raw.settings?.kitchenPaperWidthMm === 80
            ? raw.settings.kitchenPaperWidthMm
            : raw.settings?.paperWidthMm === 58
              ? 58
              : 80,
      },
    };
  } catch {
    return createInitialDb();
  }
}

export async function saveDatabase(db: LocalDatabase): Promise<void> {
  try {
    if (window.rdhDesktop?.isElectron) {
      await window.rdhDesktop.saveDb(db);
    } else {
      localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(db));
    }
  } catch (err) {
    console.error('Failed saving local DB:', err);
  }
}

export function formatBillNumber(seq: number): string {
  return `BILL-${String(seq).padStart(4, '0')}`;
}
