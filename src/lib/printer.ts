import type { BillRecord, PrinterSettings } from '../types';
import { formatDateTime } from './format';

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
  <div class="meta"><span class="bold">${esc(bill.billNumber)}</span><span>${esc(bill.orderType === 'parcel' ? 'PARCEL' : 'DINE-IN')}</span></div>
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
  ${bill.discountAmount > 0 ? `<div class="tot-row bold"><span>Smart Card (${bill.discountPct}%)</span><span>-Rs.${money(bill.discountAmount)}</span></div>` : ''}
  ${bill.taxAmount > 0 ? `<div class="tot-row"><span>GST (${bill.taxPct}%)</span><span>Rs.${money(bill.taxAmount)}</span></div>` : ''}
  <div class="double-sep"></div>
  <div class="tot-row grand"><span>TOTAL</span><span>Rs.${money(bill.grandTotal)}</span></div>
  <div class="double-sep"></div>

  ${bill.note ? `<div class="sub">Note: ${esc(bill.note)}</div><div class="sep"></div>` : ''}

  <div class="center foot">
    <div>${esc(settings.footerLine)}</div>
    <div style="margin-top:3px;">--- ${esc(settings.shopName)} ---</div>
  </div>
</body>
</html>`;
}

export async function printBill(
  bill: BillRecord,
  settings: PrinterSettings,
): Promise<{ ok: boolean; error?: string; mode: 'electron' | 'browser' }> {
  const html = buildReceiptHtml(bill, settings);

  if (window.rdhDesktop?.isElectron) {
    const res = await window.rdhDesktop.printReceiptHtml({
      html,
      deviceName: settings.printerName || undefined,
      paperWidthMm: settings.paperWidthMm,
      silent: settings.silentPrint,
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
