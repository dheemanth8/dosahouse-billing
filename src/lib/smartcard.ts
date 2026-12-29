/* Connects the Raja's Dosa House Smart Card Cashback Wallet to Supabase.
 * - Safe read-only lookup (`lookup_smart_card`) uses the public anon key.
 * - Privileged wallet mutations (`redeem_wallet_balance`, `credit_wallet_cashback`)
 *   run EXCLUSIVELY inside the authenticated Electron main process using server-side
 *   SUPABASE_SERVICE_ROLE_KEY — NEVER exposed in frontend/renderer code. */

import { createClient } from '@supabase/supabase-js';
import type {
  PrinterSettings,
  SmartCardMember,
  WalletCreditResponse,
  WalletRedeemResponse,
  WalletStatus,
  WalletTransaction,
} from '../types';
import { isValidIndianMobile, normalizeMobile, roundMoney } from './format';

export function isSmartCardCloudReady(settings: PrinterSettings): boolean {
  return Boolean(settings.supabaseUrl.trim() && settings.supabaseAnonKey.trim());
}

function normalizeWalletHistory(raw: unknown): WalletTransaction[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry) => ({
      id: entry.id ? String(entry.id) : undefined,
      txn_type:
        entry.txn_type === 'wallet_redeem' ? 'wallet_redeem' : 'cashback_credit',
      bill_amount: entry.bill_amount !== undefined ? Number(entry.bill_amount || 0) : undefined,
      cashback_pct: entry.cashback_pct !== undefined ? Number(entry.cashback_pct || 0) : undefined,
      amount: roundMoney(Number(entry.amount || 0)),
      balance_after: roundMoney(Number(entry.balance_after || 0)),
      note: entry.note ? String(entry.note) : undefined,
      created_at: String(entry.created_at || new Date().toISOString()),
    }));
}

export function normalizeMember(
  raw: Record<string, unknown>,
  fallbackMobile: string,
  source: 'supabase' | 'local',
): SmartCardMember {
  return {
    rdh_code: String(raw.rdh_code || ''),
    full_name: String(raw.full_name || ''),
    mobile: String(raw.mobile || fallbackMobile || ''),
    status: raw.status === 'paused' ? 'paused' : 'active',
    discount_pct: Number(raw.discount_pct || 10),
    wallet_balance: roundMoney(Number(raw.wallet_balance || 0)),
    total_cashback_earned: roundMoney(Number(raw.total_cashback_earned || 0)),
    created_at: String(raw.created_at || new Date().toISOString()),
    total_visits: Number(raw.total_visits || 0),
    wallet_history: normalizeWalletHistory(raw.wallet_history),
    source,
  };
}

export async function lookupSmartCard(
  rawQuery: string,
  settings: PrinterSettings,
  cachedMembers: SmartCardMember[],
): Promise<{ ok: boolean; member?: SmartCardMember; error?: string }> {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter a 10-digit mobile number or RDH-XXXX code.' };
  }

  const normalizedCode = trimmed.toUpperCase();
  const mobile = normalizeMobile(trimmed);

  // 1. Try live Supabase database (safe anon RPC: lookup_smart_card)
  if (isSmartCardCloudReady(settings) && isValidIndianMobile(mobile)) {
    try {
      const client = createClient(
        settings.supabaseUrl.trim(),
        settings.supabaseAnonKey.trim(),
        { auth: { persistSession: false, autoRefreshToken: false } },
      );
      const { data, error } = await client.rpc('lookup_smart_card', { p_mobile: mobile });
      if (!error && data && data.ok && data.member) {
        return {
          ok: true,
          member: normalizeMember(data.member as Record<string, unknown>, mobile, 'supabase'),
        };
      }
      if (!error && data && !data.ok) {
        return { ok: false, error: data.error || 'No Smart Card found for this mobile number.' };
      }
    } catch {
      // Fall through to local offline cache if Wi-Fi is down
    }
  }

  // 2. Offline / local cache fallback (works by RDH code OR 10-digit mobile)
  const localMatch = cachedMembers.find(
    (m) =>
      (mobile.length === 10 && normalizeMobile(m.mobile || '') === mobile) ||
      m.rdh_code.toUpperCase() === normalizedCode,
  );
  if (localMatch) {
    return {
      ok: true,
      member: {
        ...localMatch,
        wallet_balance: roundMoney(Number(localMatch.wallet_balance || 0)),
        total_cashback_earned: roundMoney(Number(localMatch.total_cashback_earned || 0)),
        wallet_history: normalizeWalletHistory(localMatch.wallet_history),
        source: 'local',
      },
    };
  }

  if (!isSmartCardCloudReady(settings)) {
    return {
      ok: false,
      error: 'Supabase is not configured in Settings yet. Add a cached member in Settings or connect Supabase URL & Anon key.',
    };
  }

  return {
    ok: false,
    error: 'No matching Smart Card found (check the 10-digit mobile number or internet connection).',
  };
}

export async function getWalletBackendStatus(): Promise<WalletStatus> {
  if (window.rdhDesktop?.isElectron && window.rdhDesktop.getWalletStatus) {
    return window.rdhDesktop.getWalletStatus();
  }
  return { ok: true, configured: false, mode: 'none', authenticated: false };
}

export async function redeemSmartCardWallet(params: {
  mobile: string;
  amount: number;
  note?: string;
}): Promise<WalletRedeemResponse> {
  const cleanMobile = normalizeMobile(params.mobile);
  if (!isValidIndianMobile(cleanMobile)) {
    return { ok: false, error: 'Valid 10-digit mobile number is required to redeem wallet balance.' };
  }
  if (!window.rdhDesktop?.isElectron || !window.rdhDesktop.redeemWalletBalance) {
    return {
      ok: false,
      error:
        'Secure wallet backend is only available inside the Electron desktop app (service_role is never exposed in browser code).',
    };
  }
  return window.rdhDesktop.redeemWalletBalance({
    mobile: cleanMobile,
    amount: roundMoney(params.amount),
    note: params.note,
  });
}

export async function creditSmartCardCashback(params: {
  mobile: string;
  billAmount: number;
  note?: string;
}): Promise<WalletCreditResponse> {
  const cleanMobile = normalizeMobile(params.mobile);
  if (!isValidIndianMobile(cleanMobile)) {
    return { ok: false, error: 'Valid 10-digit mobile number is required to credit wallet cashback.' };
  }
  if (!window.rdhDesktop?.isElectron || !window.rdhDesktop.creditWalletCashback) {
    return {
      ok: false,
      error:
        'Secure wallet backend is only available inside the Electron desktop app (service_role is never exposed in browser code).',
    };
  }
  return window.rdhDesktop.creditWalletCashback({
    mobile: cleanMobile,
    billAmount: roundMoney(params.billAmount),
    note: params.note,
  });
}

export async function testSupabaseConnection(
  url: string,
  anonKey: string,
): Promise<{ ok: boolean; count?: number; error?: string }> {
  if (!url.trim() || !anonKey.trim()) {
    return { ok: false, error: 'Enter both Supabase URL and Anon Key.' };
  }
  try {
    const client = createClient(url.trim(), anonKey.trim(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.rpc('get_public_members_count');
    if (error) return { ok: false, error: error.message };
    return { ok: true, count: Number(data || 0) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Connection failed.' };
  }
}
