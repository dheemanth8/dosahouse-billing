export type UserRole = 'admin' | 'cashier';
export type OrderType = 'dine-in' | 'self-service' | 'parcel';
export type PaymentMode = 'cash' | 'upi' | 'card';
export type MenuTiming = 'all' | 'morning' | 'evening';
export type KitchenGroupId = 'dosas' | 'idly-vada' | 'pongal' | 'others';

export interface StaffUser {
  id: string;
  username: string;
  displayName: string;
  password: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
}

export interface MenuCategory {
  id: string;
  label: string;
}

export interface MenuItem {
  num: number;
  name: string;
  price: number;
  category: string;
  timing: MenuTiming;
  subtitle?: string;
  code_label?: string;
}

export interface CartItem {
  num: number;
  name: string;
  unitPrice: number;
  qty: number;
  orderType: OrderType;
  parcelCharge: number;
}

export interface WalletTransaction {
  id?: string;
  txn_type: 'cashback_credit' | 'wallet_redeem';
  bill_amount?: number;
  cashback_pct?: number;
  amount: number;
  balance_after: number;
  note?: string;
  created_at: string;
}

export interface SmartCardMember {
  rdh_code: string;
  full_name: string;
  mobile?: string;
  status: 'active' | 'paused';
  discount_pct: number;
  wallet_balance: number;
  total_cashback_earned: number;
  created_at: string;
  total_visits: number;
  wallet_history?: WalletTransaction[];
  source?: 'supabase' | 'local';
}

export interface KitchenSlip {
  id: string;
  groupId: KitchenGroupId;
  groupTitle: string;
  slipIndex: number;
  slipCount: number;
  tableNumber?: number;
  orderType: OrderType;
  items: CartItem[];
  note: string;
  createdAt: string;
  cashierName: string;
  isReprint?: boolean;
}

export interface TableOrder {
  tableNumber: number;
  items: CartItem[];
  note: string;
  smartCard: SmartCardMember | null;
  walletRedeemAmount?: number;
  paymentMode: PaymentMode;
  kitchenSent?: Record<string, number>;
  updatedAt: string;
}

export interface BillRecord {
  id: string;
  billNumber: string;
  createdAt: string;
  cashierName: string;
  cashierUsername: string;
  orderType: OrderType;
  tableNumber?: number;
  items: CartItem[];
  itemsSubtotal: number;
  parcelTotal: number;
  subtotal: number;
  discountPct: number;
  discountAmount: number;
  taxPct: number;
  taxAmount: number;
  grandTotal: number;
  walletRedeemed?: number;
  amountCollected?: number;
  cashbackPct?: number;
  cashbackCredited?: number;
  walletBalanceAfter?: number;
  walletSyncError?: string;
  paymentMode: PaymentMode;
  note: string;
  status: 'paid' | 'void';
  voidReason?: string;
  smartCard?: {
    rdh_code: string;
    full_name: string;
    mobile?: string;
    syncedToSupabase: boolean;
    walletBalanceAfter?: number;
    totalCashbackEarned?: number;
  };
}

export interface PrinterSettings {
  shopName: string;
  tagline: string;
  address: string;
  phone: string;
  gstin: string;
  taxPct: number;
  parcelChargePerItem: number;
  smartCardDiscountPct: number;
  printerName: string;
  paperWidthMm: 58 | 80;
  kitchenPrinterName: string;
  kitchenPaperWidthMm: 58 | 80;
  autoPrint: boolean;
  silentPrint: boolean;
  footerLine: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  autoBackupExcelOnBill: boolean;
}

export interface LocalDatabase {
  version: number;
  lastBillSeq: number;
  users: StaffUser[];
  bills: BillRecord[];
  cachedMembers: SmartCardMember[];
  tableOrders: Record<string, TableOrder>;
  menuItems: MenuItem[];
  settings: PrinterSettings;
}

export interface DesktopPrinter {
  name: string;
  displayName: string;
  isDefault: boolean;
  status?: number;
}

export interface WalletStatus {
  ok: boolean;
  configured: boolean;
  mode: 'server-env' | 'server-file' | 'none';
  envFilePath?: string;
  authenticated?: boolean;
}

export interface WalletRedeemResponse {
  ok: boolean;
  redeemed?: number;
  member?: Partial<SmartCardMember>;
  error?: string;
}

export interface WalletCreditResponse {
  ok: boolean;
  credited?: number;
  cashback_pct?: number;
  bill_paid?: number;
  member?: Partial<SmartCardMember>;
  error?: string;
}

export interface DesktopBridge {
  isElectron: boolean;
  loadDb: () => Promise<LocalDatabase | null>;
  saveDb: (payload: LocalDatabase) => Promise<{ ok: boolean; path?: string; error?: string }>;
  getPaths: () => Promise<{ dataDir: string; dbFile: string; exportsDir: string }>;
  openExportsFolder: () => Promise<string>;
  saveExcel: (filename: string, base64: string) => Promise<{ ok: boolean; path?: string; error?: string }>;
  listPrinters: () => Promise<DesktopPrinter[]>;
  printReceiptHtml: (opts: {
    html: string;
    deviceName?: string;
    paperWidthMm: 58 | 80;
    silent: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  authLogin: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  authLogout: () => Promise<{ ok: boolean }>;
  getWalletStatus: () => Promise<WalletStatus>;
  redeemWalletBalance: (opts: {
    mobile: string;
    amount: number;
    note?: string;
  }) => Promise<WalletRedeemResponse>;
  creditWalletCashback: (opts: {
    mobile: string;
    billAmount: number;
    note?: string;
  }) => Promise<WalletCreditResponse>;
}

declare global {
  interface Window {
    rdhDesktop?: DesktopBridge;
  }
}
