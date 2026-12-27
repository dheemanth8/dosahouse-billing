/* Connects ONLY the optional Smart Card lookup (5% < ₹1,000, 10% >= ₹1,000) to the website's Supabase database.
 * All bills & sales stay strictly local on the Windows laptop (with Excel export). */

import { createClient } from '@supabase/supabase-js';
import type { PrinterSettings, SmartCardMember } from '../types';
import { isValidIndianMobile, normalizeMobile } from './format';

export function isSmartCardCloudReady(settings: PrinterSettings): boolean {
  return Boolean(settings.supabaseUrl.trim() && settings.supabaseAnonKey.trim());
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

  // 1. Try live Supabase database (connected to the Raja's Dosa House website)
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
          member: {
            rdh_code: data.member.rdh_code,
            full_name: data.member.full_name,
            mobile,
            status: data.member.status,
            discount_pct: Number(data.member.discount_pct || settings.smartCardDiscountPct || 10),
            created_at: data.member.created_at,
            total_visits: Number(data.member.total_visits || 0),
            source: 'supabase',
          },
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
    return { ok: true, member: { ...localMatch, source: 'local' } };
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
