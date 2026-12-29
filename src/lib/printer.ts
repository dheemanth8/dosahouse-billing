import type { BillRecord, CartItem, KitchenSlip, MenuItem, OrderType, PrinterSettings } from '../types';
import { KITCHEN_GROUPS, getKitchenGroupForItem } from '../data/menuData';
import { formatDateTime, formatOrderType, roundMoney } from './format';

export interface DailySalesReportInput {
  label: string;
  bills: BillRecord[];
  generatedAt: string;
  generatedBy: string;
}

export interface SalesSummaryData {
  paidCount: number;
  voidCount: number;
  dineInCount: number;
  parcelCount: number;
  smartCardCount: number;
  itemsSubtotal: number;
  parcelTotal: number;
  discountTotal: number;
  walletRedeemedTotal: number;
  cashbackCreditedTotal: number;
  taxTotal: number;
  netSales: number;
  avgBill: number;
  cashCount: number;
  cashTotal: number;
  upiCount: number;
  upiTotal: number;
  cardCount: number;
  cardTotal: number;
  firstBillNumber?: string;
  lastBillNumber?: string;
  items: { name: string; qty: number; revenue: number }[];
}

export function computeSalesSummary(bills: BillRecord[]): SalesSummaryData {
  const paid = bills.filter((b) => b.status === 'paid');
  const voidCount = bills.length - paid.length;

  const itemsSubtotal = roundMoney(paid.reduce((s, b) => s + b.itemsSubtotal, 0));
  const parcelTotal = roundMoney(paid.reduce((s, b) => s + b.parcelTotal, 0));
  const discountTotal = roundMoney(paid.reduce((s, b) => s + b.discountAmount, 0));
  const walletRedeemedTotal = roundMoney(paid.reduce((s, b) => s + Number(b.walletRedeemed || 0), 0));
  const cashbackCreditedTotal = roundMoney(paid.reduce((s, b) => s + Number(b.cashbackCredited || 0), 0));
  const taxTotal = roundMoney(paid.reduce((s, b) => s + b.taxAmount, 0));
  const netSales = roundMoney(paid.reduce((s, b) => s + b.grandTotal, 0));
  const avgBill = paid.length ? roundMoney(netSales / paid.length) : 0;

  const cashBills = paid.filter((b) => b.paymentMode === 'cash');
  const upiBills = paid.filter((b) => b.paymentMode === 'upi');
  const cardBills = paid.filter((b) => b.paymentMode === 'card');

  const sortedPaid = [...paid].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  const itemMap = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const bill of paid) {
    for (const item of bill.items) {
      const cur = itemMap.get(item.name) || { name: item.name, qty: 0, revenue: 0 };
      cur.qty += item.qty;
      cur.revenue = roundMoney(cur.revenue + item.unitPrice * item.qty);
      itemMap.set(item.name, cur);
    }
  }
  const items = Array.from(itemMap.values()).sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name));

  return {
    paidCount: paid.length,
    voidCount,
    dineInCount: paid.filter((b) => b.orderType === 'dine-in').length,
    parcelCount: paid.filter((b) => b.orderType === 'parcel').length,
    smartCardCount: paid.filter((b) => b.smartCard).length,
    itemsSubtotal,
    parcelTotal,
    discountTotal,
    walletRedeemedTotal,
    cashbackCreditedTotal,
    taxTotal,
    netSales,
    avgBill,
    cashCount: cashBills.length,
    cashTotal: roundMoney(cashBills.reduce((s, b) => s + b.grandTotal, 0)),
    upiCount: upiBills.length,
    upiTotal: roundMoney(upiBills.reduce((s, b) => s + b.grandTotal, 0)),
    cardCount: cardBills.length,
    cardTotal: roundMoney(cardBills.reduce((s, b) => s + b.grandTotal, 0)),
    firstBillNumber: sortedPaid[0]?.billNumber,
    lastBillNumber: sortedPaid[sortedPaid.length - 1]?.billNumber,
    items,
  };
}

function esc(str: string): string {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function money(val: number): string {
  return Number(val || 0).toFixed(2);
}

/** Generates a crisp 58mm or 80mm thermal ESC/POS-friendly HTML receipt */
export function buildReceiptHtml(bill: BillRecord, settings: PrinterSettings): string {
  const widthMm = settings.paperWidthMm === 58 ? 58 : 80;
  const fontSize = widthMm === 58 ? '10px' : '11.5px';

  const rows = bill.items
    .map(
      (item) => `
      <tr>
        <td class="item-name">${esc(item.name)}${item.orderType === 'parcel' ? ' [P]' : ''}</td>
        <td class="num">${item.qty}</td>
        <td class="num">${money(item.unitPrice)}</td>
        <td class="num">${money(item.unitPrice * item.qty)}</td>
      </tr>`,
    )
    .join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(bill.billNumber)}</title>
  <style>
    @page { size: ${widthMm}mm auto; margin: 0; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 3mm 2.5mm 6mm;
      width: ${widthMm}mm;
      font-family: 'Courier New', Consolas, monospace;
      font-size: ${fontSize};
      line-height: 1.32;
      color: #000;
      background: #fff;
    }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .shop { font-size: ${widthMm === 58 ? '13px' : '15px'}; font-weight: 700; letter-spacing: 0.4px; }
    .sub { font-size: ${widthMm === 58 ? '9px' : '10px'}; }
    .sep { border-top: 1px dashed #000; margin: 4px 0; }
    .double-sep { border-top: 2px solid #000; margin: 5px 0; }
    .meta { display: flex; justify-content: space-between; font-size: ${widthMm === 58 ? '9px' : '10.5px'}; }
    table { width: 100%; border-collapse: collapse; margin: 3px 0; }
    th {
      text-align: left;
      border-bottom: 1px dashed #000;
      padding: 2px 0;
      font-size: ${widthMm === 58 ? '9px' : '10px'};
    }
    td { padding: 2px 0; vertical-align: top; }
    .item-name { width: 52%; word-break: break-word; padding-right: 3px; }
    .num { text-align: right; white-space: nowrap; }
    .tot-row { display: flex; justify-content: space-between; margin: 2px 0; }
    .grand { font-size: ${widthMm === 58 ? '13px' : '15px'}; font-weight: 700; margin: 4px 0; }
    .foot { margin-top: 6px; font-size: ${widthMm === 58 ? '8.5px' : '9.5px'}; }
    .void-stamp {
      border: 2px solid #000;
      padding: 2px;
      margin: 4px 0;
      font-weight: 700;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="center">
    <div class="shop">${esc(settings.shopName.toUpperCase())}</div>
    <div class="sub">${esc(settings.tagline)}</div>
    <div class="sub">${esc(settings.address)}</div>
    ${settings.phone ? `<div class="sub">Ph: ${esc(settings.phone)}</div>` : ''}
    ${settings.gstin ? `<div class="sub">GSTIN: ${esc(settings.gstin)}</div>` : ''}
  </div>

  ${bill.status === 'void' ? `<div class="void-stamp">*** VOID / CANCELLED ***</div>` : ''}

  <div class="sep"></div>
  <div class="meta"><span class="bold">${esc(bill.billNumber)}</span><span>${esc(formatOrderType(bill.orderType).toUpperCase())}</span></div>
  <div class="meta"><span>${esc(formatDateTime(bill.createdAt))}</span></div>
  <div class="meta"><span>Staff: ${esc(bill.cashierName)}</span><span>Pay: ${esc(bill.paymentMode.toUpperCase())}</span></div>
  ${bill.smartCard ? `<div class="meta"><span>Card: ${esc(bill.smartCard.rdh_code)}</span><span>${esc(bill.smartCard.full_name)}</span></div>` : ''}
  <div class="sep"></div>

  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th class="num">Qty</th>
        <th class="num">Rate</th>
        <th class="num">Amt</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="sep"></div>
  <div class="tot-row"><span>Items Subtotal</span><span>Rs.${money(bill.itemsSubtotal)}</span></div>
  ${bill.parcelTotal > 0 ? `<div class="tot-row"><span>Parcel Charges</span><span>Rs.${money(bill.parcelTotal)}</span></div>` : ''}
  ${bill.discountAmount > 0 ? `<div class="tot-row bold"><span>Legacy Discount (${bill.discountPct}%)</span><span>-Rs.${money(bill.discountAmount)}</span></div>` : ''}
  ${bill.taxAmount > 0 ? `<div class="tot-row"><span>GST (${bill.taxPct}%)</span><span>Rs.${money(bill.taxAmount)}</span></div>` : ''}
  <div class="double-sep"></div>
  <div class="tot-row grand"><span>FULL BILL</span><span>Rs.${money(bill.grandTotal)}</span></div>
  ${(bill.walletRedeemed || 0) > 0 ? `<div class="tot-row bold"><span>Wallet Used</span><span>-Rs.${money(bill.walletRedeemed || 0)}</span></div>` : ''}
  ${(bill.walletRedeemed || 0) > 0 ? `<div class="tot-row bold"><span>${esc(bill.paymentMode.toUpperCase())} Collected</span><span>Rs.${money(bill.amountCollected ?? Math.max(0, bill.grandTotal - (bill.walletRedeemed || 0)))}</span></div>` : ''}
  ${
    bill.smartCard
      ? `<div class="sep"></div>
  <div class="center bold sub">SMART CARD WALLET</div>
  ${(bill.cashbackCredited || 0) > 0 ? `<div class="tot-row bold"><span>Cashback Credited (${bill.cashbackPct || 0}%)</span><span>+Rs.${money(bill.cashbackCredited || 0)}</span></div>` : ''}
  ${bill.walletBalanceAfter !== undefined || bill.smartCard.walletBalanceAfter !== undefined ? `<div class="tot-row bold"><span>Updated Wallet Bal</span><span>Rs.${money(bill.walletBalanceAfter ?? bill.smartCard.walletBalanceAfter ?? 0)}</span></div>` : ''}`
      : ''
  }
  <div class="double-sep"></div>

  ${bill.note ? `<div class="sub">Note: ${esc(bill.note)}</div><div class="sep"></div>` : ''}

  <div class="center foot">
    <div>${esc(settings.footerLine)}</div>
    <div style="margin-top:3px;">--- ${esc(settings.shopName)} ---</div>
  </div>
</body>
</html>`;
}

async function sendHtmlToPrinter(
  html: string,
  printerOpts: { deviceName?: string; paperWidthMm: 58 | 80; silent: boolean },
): Promise<{ ok: boolean; error?: string; mode: 'electron' | 'browser' }> {
  if (window.rdhDesktop?.isElectron) {
    const res = await window.rdhDesktop.printReceiptHtml({
      html,
      deviceName: printerOpts.deviceName || undefined,
      paperWidthMm: printerOpts.paperWidthMm,
      silent: printerOpts.silent,
    });
    return { ...res, mode: 'electron' };
  }

  // Browser preview fallback using a hidden iframe print dialog
  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      resolve({ ok: false, error: 'Unable to open print frame.', mode: 'browser' });
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        resolve({ ok: true, mode: 'browser' });
      } catch (err) {
        resolve({ ok: false, error: err instanceof Error ? err.message : 'Print failed.', mode: 'browser' });
      } finally {
        setTimeout(() => iframe.remove(), 1000);
      }
    }, 250);
  });
}

/** Generates a crisp 58mm or 80mm thermal Daily Sales Bill / Z-Report */
export function buildDailySalesHtml(
  report: DailySalesReportInput,
  settings: PrinterSettings,
): string {
  const widthMm = settings.paperWidthMm === 58 ? 58 : 80;
  const fontSize = widthMm === 58 ? '10px' : '11.5px';
  const summary = computeSalesSummary(report.bills);

  const itemRows = summary.items.length
    ? summary.items
        .map(
          (item) => `
      <tr>
        <td class="item-name">${esc(item.name)}</td>
        <td class="num">${item.qty}</td>
        <td class="num">${money(item.revenue)}</td>
      </tr>`,
        )
        .join('')
    : `<tr><td colspan="3" class="center">No paid items in this period</td></tr>`;

  const billRangeText = summary.firstBillNumber
    ? summary.firstBillNumber === summary.lastBillNumber
      ? summary.firstBillNumber
      : `${summary.firstBillNumber} - ${summary.lastBillNumber}`
    : '-';

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Daily Sales - ${esc(report.label)}</title>
  <style>
    @page { size: ${widthMm}mm auto; margin: 0; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 3mm 2.5mm 6mm;
      width: ${widthMm}mm;
      font-family: 'Courier New', Consolas, monospace;
      font-size: ${fontSize};
      line-height: 1.32;
      color: #000;
      background: #fff;
    }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .shop { font-size: ${widthMm === 58 ? '13px' : '15px'}; font-weight: 700; letter-spacing: 0.4px; }
    .sub { font-size: ${widthMm === 58 ? '9px' : '10px'}; }
    .report-title {
      margin: 5px 0 3px;
      padding: 2px 0;
      border-top: 1px solid #000;
      border-bottom: 1px solid #000;
      font-weight: 700;
      text-align: center;
      letter-spacing: 0.5px;
    }
    .sep { border-top: 1px dashed #000; margin: 4px 0; }
    .double-sep { border-top: 2px solid #000; margin: 5px 0; }
    .meta { display: flex; justify-content: space-between; font-size: ${widthMm === 58 ? '9px' : '10.5px'}; gap: 4px; }
    table { width: 100%; border-collapse: collapse; margin: 3px 0; }
    th {
      text-align: left;
      border-bottom: 1px dashed #000;
      padding: 2px 0;
      font-size: ${widthMm === 58 ? '9px' : '10px'};
    }
    td { padding: 2px 0; vertical-align: top; }
    .item-name { width: 58%; word-break: break-word; padding-right: 3px; }
    .num { text-align: right; white-space: nowrap; }
    .tot-row { display: flex; justify-content: space-between; margin: 2px 0; }
    .grand { font-size: ${widthMm === 58 ? '13px' : '15px'}; font-weight: 700; margin: 4px 0; }
    .foot { margin-top: 6px; font-size: ${widthMm === 58 ? '8.5px' : '9.5px'}; }
  </style>
</head>
<body>
  <div class="center">
    <div class="shop">${esc(settings.shopName.toUpperCase())}</div>
    <div class="sub">${esc(settings.tagline)}</div>
    <div class="sub">${esc(settings.address)}</div>
    ${settings.phone ? `<div class="sub">Ph: ${esc(settings.phone)}</div>` : ''}
    ${settings.gstin ? `<div class="sub">GSTIN: ${esc(settings.gstin)}</div>` : ''}
  </div>

  <div class="report-title">OVERALL DAILY SALES BILL</div>
  <div class="meta"><span class="bold">Period:</span><span>${esc(report.label)}</span></div>
  <div class="meta"><span>Printed:</span><span>${esc(formatDateTime(report.generatedAt))}</span></div>
  <div class="meta"><span>By:</span><span>${esc(report.generatedBy)}</span></div>
  <div class="meta"><span>Bills:</span><span>${esc(billRangeText)}</span></div>

  <div class="sep"></div>
  <div class="tot-row"><span>Paid Bills</span><span class="bold">${summary.paidCount}</span></div>
  <div class="tot-row"><span>Void Bills</span><span>${summary.voidCount}</span></div>
  <div class="tot-row"><span>Dine-In / Parcel</span><span>${summary.dineInCount} / ${summary.parcelCount}</span></div>
  <div class="tot-row"><span>Smart Card Bills</span><span>${summary.smartCardCount}</span></div>
  <div class="tot-row"><span>Average Bill</span><span>Rs.${money(summary.avgBill)}</span></div>

  <div class="sep"></div>
  <div class="tot-row"><span>Items Subtotal</span><span>Rs.${money(summary.itemsSubtotal)}</span></div>
  ${summary.parcelTotal > 0 ? `<div class="tot-row"><span>Parcel Charges</span><span>Rs.${money(summary.parcelTotal)}</span></div>` : ''}
  ${summary.discountTotal > 0 ? `<div class="tot-row bold"><span>Legacy Discount</span><span>-Rs.${money(summary.discountTotal)}</span></div>` : ''}
  ${summary.walletRedeemedTotal > 0 ? `<div class="tot-row"><span>Wallet Redeemed</span><span>Rs.${money(summary.walletRedeemedTotal)}</span></div>` : ''}
  ${summary.cashbackCreditedTotal > 0 ? `<div class="tot-row bold"><span>Cashback Credited</span><span>+Rs.${money(summary.cashbackCreditedTotal)}</span></div>` : ''}
  ${summary.taxTotal > 0 ? `<div class="tot-row"><span>GST / Tax</span><span>Rs.${money(summary.taxTotal)}</span></div>` : ''}
  <div class="double-sep"></div>
  <div class="tot-row grand"><span>NET SALES</span><span>Rs.${money(summary.netSales)}</span></div>
  <div class="double-sep"></div>

  <div class="bold sub" style="margin-bottom:2px;">PAYMENT MODE SUMMARY</div>
  <div class="tot-row"><span>Cash (${summary.cashCount})</span><span>Rs.${money(summary.cashTotal)}</span></div>
  <div class="tot-row"><span>UPI (${summary.upiCount})</span><span>Rs.${money(summary.upiTotal)}</span></div>
  <div class="tot-row"><span>Card (${summary.cardCount})</span><span>Rs.${money(summary.cardTotal)}</span></div>

  <div class="sep"></div>
  <div class="bold sub" style="margin-bottom:2px;">ITEM-WISE SALES</div>
  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th class="num">Qty</th>
        <th class="num">Amt</th>
      </tr>
    </thead>
    <tbody>${itemRows}</tbody>
  </table>

  <div class="sep"></div>
  <div class="center foot">
    <div>End of Daily Sales Summary</div>
    <div style="margin-top:3px;">--- ${esc(settings.shopName)} ---</div>
  </div>
</body>
</html>`;
}

export function buildKitchenSlips(params: {
  items: CartItem[];
  menuItems?: MenuItem[];
  tableNumber?: number;
  orderType: OrderType;
  note: string;
  cashierName: string;
  isReprint?: boolean;
}): KitchenSlip[] {
  const createdAt = new Date().toISOString();
  const buckets = KITCHEN_GROUPS.map((group) => ({
    group,
    items: params.items.filter(
      (item) => getKitchenGroupForItem(item.num, params.menuItems) === group.id,
    ),
  })).filter((b) => b.items.length > 0);

  const slipCount = buckets.length;
  return buckets.map((bucket, idx) => ({
    id: `kot-${Date.now()}-${bucket.group.id}`,
    groupId: bucket.group.id,
    groupTitle: bucket.group.title,
    slipIndex: idx + 1,
    slipCount,
    tableNumber: params.tableNumber,
    orderType: params.orderType,
    items: bucket.items,
    note: params.note,
    createdAt,
    cashierName: params.cashierName,
    isReprint: params.isReprint,
  }));
}

/** Generates a crisp 58mm or 80mm thermal Kitchen Duplicate Bill (KOT) */
export function buildKitchenSlipHtml(slip: KitchenSlip, settings: PrinterSettings): string {
  const widthMm = settings.kitchenPaperWidthMm === 58 ? 58 : 80;
  const fontSize = widthMm === 58 ? '11px' : '12.5px';
  const tableLabel = slip.tableNumber
    ? `TABLE ${slip.tableNumber}`
    : slip.orderType === 'parcel'
      ? 'PARCEL'
      : slip.orderType === 'self-service'
        ? 'SELF SERVICE'
        : 'COUNTER ORDER';

  const rows = slip.items
    .map(
      (item) => `
      <tr>
        <td class="qty-col bold">${item.qty}x</td>
        <td class="item-col bold">${esc(item.name)}${item.orderType === 'parcel' ? ' [PARCEL]' : ''}</td>
      </tr>`,
    )
    .join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>KOT - ${esc(tableLabel)} - ${esc(slip.groupTitle)}</title>
  <style>
    @page { size: ${widthMm}mm auto; margin: 0; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 3mm 2.5mm 6mm;
      width: ${widthMm}mm;
      font-family: 'Courier New', Consolas, monospace;
      font-size: ${fontSize};
      line-height: 1.35;
      color: #000;
      background: #fff;
    }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .shop { font-size: ${widthMm === 58 ? '11px' : '13px'}; font-weight: 700; }
    .kot-tag {
      font-size: ${widthMm === 58 ? '10px' : '11px'};
      font-weight: 700;
      letter-spacing: 0.6px;
      margin-top: 2px;
    }
    .table-box {
      border: 2.5px solid #000;
      text-align: center;
      font-size: ${widthMm === 58 ? '18px' : '22px'};
      font-weight: 700;
      padding: 4px 2px;
      margin: 5px 0;
      letter-spacing: 1px;
    }
    .group-bar {
      border-top: 1px solid #000;
      border-bottom: 1px solid #000;
      text-align: center;
      font-weight: 700;
      padding: 3px 2px;
      margin: 4px 0;
      font-size: ${widthMm === 58 ? '11px' : '12.5px'};
    }
    .meta { display: flex; justify-content: space-between; font-size: ${widthMm === 58 ? '9px' : '10.5px'}; }
    .sep { border-top: 1px dashed #000; margin: 4px 0; }
    .double-sep { border-top: 2px solid #000; margin: 5px 0; }
    table { width: 100%; border-collapse: collapse; margin: 4px 0; }
    th {
      text-align: left;
      border-bottom: 1px dashed #000;
      padding: 2px 0;
      font-size: ${widthMm === 58 ? '9.5px' : '10.5px'};
    }
    td { padding: 4px 0; vertical-align: top; border-bottom: 1px dotted #999; }
    .qty-col { width: 38px; font-size: ${widthMm === 58 ? '13px' : '15px'}; white-space: nowrap; }
    .item-col { font-size: ${widthMm === 58 ? '12px' : '14px'}; word-break: break-word; }
    .note-box {
      border: 1px dashed #000;
      padding: 4px;
      margin-top: 5px;
      font-size: ${widthMm === 58 ? '10px' : '11px'};
    }
    .foot { margin-top: 6px; font-size: ${widthMm === 58 ? '9px' : '10px'}; }
  </style>
</head>
<body>
  <div class="center">
    <div class="shop">${esc(settings.shopName.toUpperCase())}</div>
    <div class="kot-tag">KITCHEN DUPLICATE BILL (KOT)${slip.isReprint ? ' · REPRINT' : ''}</div>
  </div>

  <div class="table-box">${esc(tableLabel)}</div>

  <div class="group-bar">SLIP ${slip.slipIndex}/${slip.slipCount} · ${esc(slip.groupTitle)}</div>

  <div class="meta">
    <span>${esc(formatDateTime(slip.createdAt))}</span>
    <span>By: ${esc(slip.cashierName)}</span>
  </div>
  <div class="meta">
    <span class="bold">Mode: ${esc(formatOrderType(slip.orderType).toUpperCase())}</span>
    <span>Items: ${slip.items.reduce((s, i) => s + i.qty, 0)}</span>
  </div>

  <div class="double-sep"></div>
  <table>
    <thead>
      <tr>
        <th style="width:38px;">Qty</th>
        <th>Item</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  ${slip.note ? `<div class="note-box"><span class="bold">NOTE:</span> ${esc(slip.note)}</div>` : ''}

  <div class="center foot">
    <div class="sep"></div>
    <div>--- KITCHEN COPY ---</div>
  </div>
</body>
</html>`;
}

export async function printBill(
  bill: BillRecord,
  settings: PrinterSettings,
): Promise<{ ok: boolean; error?: string; mode: 'electron' | 'browser' }> {
  return sendHtmlToPrinter(buildReceiptHtml(bill, settings), {
    deviceName: settings.printerName || undefined,
    paperWidthMm: settings.paperWidthMm,
    silent: settings.silentPrint,
  });
}

export async function printDailySalesReport(
  report: DailySalesReportInput,
  settings: PrinterSettings,
): Promise<{ ok: boolean; error?: string; mode: 'electron' | 'browser' }> {
  return sendHtmlToPrinter(buildDailySalesHtml(report, settings), {
    deviceName: settings.printerName || undefined,
    paperWidthMm: settings.paperWidthMm,
    silent: settings.silentPrint,
  });
}

export async function printKitchenSlip(
  slip: KitchenSlip,
  settings: PrinterSettings,
): Promise<{ ok: boolean; error?: string; mode: 'electron' | 'browser' }> {
  return sendHtmlToPrinter(buildKitchenSlipHtml(slip, settings), {
    deviceName: settings.kitchenPrinterName || settings.printerName || undefined,
    paperWidthMm: settings.kitchenPaperWidthMm || settings.paperWidthMm,
    silent: settings.silentPrint,
  });
}

export async function printKitchenSlips(
  slips: KitchenSlip[],
  settings: PrinterSettings,
): Promise<{ ok: boolean; printedCount: number; error?: string; mode: 'electron' | 'browser' }> {
  if (!slips.length) {
    return { ok: false, printedCount: 0, error: 'No kitchen slips to print.', mode: 'browser' };
  }

  // In browser preview mode, combine into one print job with page breaks so the dialog only pops up once.
  if (!window.rdhDesktop?.isElectron) {
    const combinedHtml = buildCombinedKitchenSlipsHtml(slips, settings);
    const res = await sendHtmlToPrinter(combinedHtml, {
      deviceName: undefined,
      paperWidthMm: settings.kitchenPaperWidthMm || settings.paperWidthMm,
      silent: false,
    });
    return { ok: res.ok, printedCount: res.ok ? slips.length : 0, error: res.error, mode: 'browser' };
  }

  let printedCount = 0;
  for (const slip of slips) {
    const res = await printKitchenSlip(slip, settings);
    if (!res.ok) {
      return { ok: false, printedCount, error: res.error, mode: 'electron' };
    }
    printedCount += 1;
  }
  return { ok: true, printedCount, mode: 'electron' };
}

export async function printTestPage(
  role: 'cashier' | 'kitchen',
  settings: PrinterSettings,
): Promise<{ ok: boolean; error?: string; mode: 'electron' | 'browser' }> {
  const isKitchen = role === 'kitchen';
  const widthMm = isKitchen
    ? settings.kitchenPaperWidthMm === 58
      ? 58
      : 80
    : settings.paperWidthMm === 58
      ? 58
      : 80;
  const deviceName = isKitchen
    ? settings.kitchenPrinterName || settings.printerName || undefined
    : settings.printerName || undefined;
  const label = isKitchen ? 'KITCHEN PRINTER (KOT)' : 'TOTAL BILL PRINTER (CASHIER)';
  const printerDisplay = deviceName || 'Default Windows Printer';

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Test Print - ${esc(label)}</title>
  <style>
    @page { size: ${widthMm}mm auto; margin: 0; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 4mm 2.5mm 7mm;
      width: ${widthMm}mm;
      font-family: 'Courier New', Consolas, monospace;
      font-size: ${widthMm === 58 ? '10.5px' : '12px'};
      line-height: 1.4;
      color: #000;
      background: #fff;
      text-align: center;
    }
    .bold { font-weight: 700; }
    .box { border: 2px solid #000; padding: 5px 3px; margin: 6px 0; font-size: ${widthMm === 58 ? '14px' : '16px'}; font-weight: 700; }
    .sep { border-top: 1px dashed #000; margin: 6px 0; }
  </style>
</head>
<body>
  <div class="bold" style="font-size:${widthMm === 58 ? '12px' : '14px'};">${esc(settings.shopName.toUpperCase())}</div>
  <div class="sep"></div>
  <div class="bold">${esc(label)}</div>
  ${isKitchen ? `<div class="box">TABLE TEST</div><div>Sample Slip 1/1 · DOSAS</div>` : `<div class="box">TOTAL BILL OK</div><div>Sample Customer Receipt</div>`}
  <div class="sep"></div>
  <div>Printer: ${esc(printerDisplay)}</div>
  <div>Paper: ${widthMm}mm</div>
  <div>Time: ${esc(formatDateTime(new Date().toISOString()))}</div>
  <div class="sep"></div>
  <div class="bold">Connection Successful!</div>
</body>
</html>`;

  return sendHtmlToPrinter(html, {
    deviceName,
    paperWidthMm: widthMm,
    silent: settings.silentPrint,
  });
}

function buildCombinedKitchenSlipsHtml(slips: KitchenSlip[], settings: PrinterSettings): string {
  const widthMm = settings.kitchenPaperWidthMm === 58 ? 58 : 80;
  const bodies = slips
    .map((slip) => {
      const full = buildKitchenSlipHtml(slip, settings);
      const match = full.match(/<body>([\s\S]*)<\/body>/i);
      return `<section class="slip-page">${match ? match[1] : ''}</section>`;
    })
    .join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Kitchen Slips (${slips.length})</title>
  <style>
    @page { size: ${widthMm}mm auto; margin: 0; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: 'Courier New', Consolas, monospace; color: #000; background: #fff; }
    .slip-page { width: ${widthMm}mm; padding: 3mm 2.5mm 6mm; page-break-after: always; }
    .slip-page:last-child { page-break-after: auto; }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .shop { font-size: ${widthMm === 58 ? '11px' : '13px'}; font-weight: 700; }
    .kot-tag { font-size: ${widthMm === 58 ? '10px' : '11px'}; font-weight: 700; letter-spacing: 0.6px; margin-top: 2px; }
    .table-box { border: 2.5px solid #000; text-align: center; font-size: ${widthMm === 58 ? '18px' : '22px'}; font-weight: 700; padding: 4px 2px; margin: 5px 0; letter-spacing: 1px; }
    .group-bar { border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: center; font-weight: 700; padding: 3px 2px; margin: 4px 0; font-size: ${widthMm === 58 ? '11px' : '12.5px'}; }
    .meta { display: flex; justify-content: space-between; font-size: ${widthMm === 58 ? '9px' : '10.5px'}; }
    .sep { border-top: 1px dashed #000; margin: 4px 0; }
    .double-sep { border-top: 2px solid #000; margin: 5px 0; }
    table { width: 100%; border-collapse: collapse; margin: 4px 0; }
    th { text-align: left; border-bottom: 1px dashed #000; padding: 2px 0; font-size: ${widthMm === 58 ? '9.5px' : '10.5px'}; }
    td { padding: 4px 0; vertical-align: top; border-bottom: 1px dotted #999; }
    .qty-col { width: 38px; font-size: ${widthMm === 58 ? '13px' : '15px'}; white-space: nowrap; }
    .item-col { font-size: ${widthMm === 58 ? '12px' : '14px'}; word-break: break-word; }
    .note-box { border: 1px dashed #000; padding: 4px; margin-top: 5px; font-size: ${widthMm === 58 ? '10px' : '11px'}; }
    .foot { margin-top: 6px; font-size: ${widthMm === 58 ? '9px' : '10px'}; }
  </style>
</head>
<body>${bodies}</body>
</html>`;
}
