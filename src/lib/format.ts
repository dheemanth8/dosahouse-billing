import {
  DISCOUNT_ABOVE_THRESHOLD_PCT,
  DISCOUNT_BELOW_THRESHOLD_PCT,
  DISCOUNT_THRESHOLD_AMOUNT,
} from '../data/menuData';
import type { OrderType } from '../types';

export function formatOrderType(orderType: OrderType): string {
  if (orderType === 'parcel') return 'Parcel';
  if (orderType === 'self-service') return 'Self Service';
  return 'Dine-In';
}

export function getSmartCardDiscountPct(itemsSubtotal: number): number {
  return itemsSubtotal >= DISCOUNT_THRESHOLD_AMOUNT
    ? DISCOUNT_ABOVE_THRESHOLD_PCT
    : DISCOUNT_BELOW_THRESHOLD_PCT;
}

export function getSmartCardCashbackPct(paidAmount: number): number {
  if (paidAmount <= 0) return 0;
  return paidAmount >= DISCOUNT_THRESHOLD_AMOUNT
    ? DISCOUNT_ABOVE_THRESHOLD_PCT
    : DISCOUNT_BELOW_THRESHOLD_PCT;
}

export function inr(amount: number, decimals = 0): string {
  return (
    '₹' +
    Number(amount || 0).toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );
}

export function roundMoney(amount: number): number {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDateOnly(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function toLocalDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function normalizeMobile(raw: string): string {
  let digits = String(raw || '').replace(/\D+/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

export function isValidIndianMobile(mobile: string): boolean {
  return /^[6-9]\d{9}$/.test(mobile);
}
