import * as XLSX from 'xlsx';
import type { BillRecord } from '../types';
import { formatDateTime, formatOrderType, roundMoney, toLocalDateKey } from './format';

export interface ExportResult {
  ok: boolean;
  filename: string;
  savedPath?: string;
}

export async function exportBillsToExcel(
  bills: BillRecord[],
  label = 'sales-report',
): Promise<ExportResult> {
  const paidBills = bills.filter((b) => b.status === 'paid');

  // Sheet 1: Summary KPIs
  const totalRevenue = roundMoney(paidBills.reduce((s, b) => s + b.grandTotal, 0));
  const totalDiscount = roundMoney(paidBills.reduce((s, b) => s + b.discountAmount, 0));
  const totalWalletRedeemed = roundMoney(paidBills.reduce((s, b) => s + Number(b.walletRedeemed || 0), 0));
  const totalCashbackCredited = roundMoney(paidBills.reduce((s, b) => s + Number(b.cashbackCredited || 0), 0));
  const totalParcel = roundMoney(paidBills.reduce((s, b) => s + b.parcelTotal, 0));
  const cashTotal = roundMoney(
    paidBills.filter((b) => b.paymentMode === 'cash').reduce((s, b) => s + b.grandTotal, 0),
  );
  const upiTotal = roundMoney(
    paidBills.filter((b) => b.paymentMode === 'upi').reduce((s, b) => s + b.grandTotal, 0),
  );
  const cardTotal = roundMoney(
    paidBills.filter((b) => b.paymentMode === 'card').reduce((s, b) => s + b.grandTotal, 0),
  );

  const summaryRows = [
    { Metric: 'Report Label', Value: label },
    { Metric: 'Exported At', Value: formatDateTime(new Date().toISOString()) },
    { Metric: 'Paid Bills Count', Value: paidBills.length },
    { Metric: 'Void Bills Count', Value: bills.filter((b) => b.status === 'void').length },
    { Metric: 'Total Revenue (₹)', Value: totalRevenue },
    { Metric: 'Wallet Redeemed (₹)', Value: totalWalletRedeemed },
    { Metric: 'Cashback Credited (₹)', Value: totalCashbackCredited },
    { Metric: 'Legacy Discounts Given (₹)', Value: totalDiscount },
    { Metric: 'Parcel Charges Collected (₹)', Value: totalParcel },
    { Metric: 'Cash Sales (₹)', Value: cashTotal },
    { Metric: 'UPI Sales (₹)', Value: upiTotal },
    { Metric: 'Card Sales (₹)', Value: cardTotal },
  ];

  // Sheet 2: Bill-by-Bill Ledger
  const billRows = bills.map((b) => ({
    'Bill #': b.billNumber,
    'Date & Time': formatDateTime(b.createdAt),
    Status: b.status.toUpperCase(),
    Cashier: b.cashierName,
    Type: formatOrderType(b.orderType),
    Table: b.tableNumber ? `T${b.tableNumber}` : '-',
    'Items Count': b.items.reduce((s, i) => s + i.qty, 0),
    'Items Subtotal (₹)': b.itemsSubtotal,
    'Parcel Charge (₹)': b.parcelTotal,
    'Smart Card ID': b.smartCard?.rdh_code || '-',
    'Member Name': b.smartCard?.full_name || '-',
    'Discount (₹)': b.discountAmount,
    'Wallet Used (₹)': Number(b.walletRedeemed || 0),
    'Amount Collected (₹)': b.amountCollected ?? b.grandTotal,
    'Cashback %': Number(b.cashbackPct || 0),
    'Cashback Credited (₹)': Number(b.cashbackCredited || 0),
    'Updated Wallet Balance (₹)':
      b.walletBalanceAfter !== undefined ? b.walletBalanceAfter : '-',
    'Tax (₹)': b.taxAmount,
    'Full Bill (₹)': b.grandTotal,
    'Payment Mode': b.paymentMode.toUpperCase(),
    Note: b.note || '',
  }));

  // Sheet 3: Item-wise Sales Summary
  const itemMap = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const bill of paidBills) {
    for (const item of bill.items) {
      const prev = itemMap.get(item.name) || { name: item.name, qty: 0, revenue: 0 };
      prev.qty += item.qty;
      prev.revenue = roundMoney(prev.revenue + item.unitPrice * item.qty);
      itemMap.set(item.name, prev);
    }
  }
  const itemRows = Array.from(itemMap.values())
    .sort((a, b) => b.qty - a.qty)
    .map((r) => ({
      Item: r.name,
      'Qty Sold': r.qty,
      'Item Revenue (₹)': r.revenue,
    }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Summary');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(billRows), 'Bills');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(itemRows), 'Item Sales');

  const dateKey = toLocalDateKey(new Date());
  const safeLabel = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const filename = `rdh-${safeLabel}-${dateKey}.xlsx`;

  if (window.rdhDesktop?.isElectron) {
    const base64 = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' }) as string;
    const saved = await window.rdhDesktop.saveExcel(filename, base64);
    return { ok: saved.ok, filename, savedPath: saved.path };
  }

  XLSX.writeFile(wb, filename);
  return { ok: true, filename };
}
