import { Printer, X } from 'lucide-react';
import type { PrinterSettings } from '../types';
import { formatDateTime } from '../lib/format';
import { computeSalesSummary } from '../lib/printer';
import type { DailySalesReportInput } from '../lib/printer';

export function DailySalesPreview({
  report,
  settings,
  onClose,
  onPrint,
}: {
  report: DailySalesReportInput | null;
  settings: PrinterSettings;
  onClose: () => void;
  onPrint: (report: DailySalesReportInput) => void;
}) {
  if (!report) return null;
  const maxW = settings.paperWidthMm === 58 ? 245 : 320;
  const summary = computeSalesSummary(report.bills);

  const billRangeText = summary.firstBillNumber
    ? summary.firstBillNumber === summary.lastBillNumber
      ? summary.firstBillNumber
      : `${summary.firstBillNumber} - ${summary.lastBillNumber}`
    : '—';

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box" style={{ width: 'min(440px, 100%)' }}>
        <div className="modal-head">
          <h3>Daily Sales Bill Preview ({settings.paperWidthMm}mm)</h3>
          <button type="button" className="btn btn--outline-light btn--sm" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>
        <div className="modal-body">
          <div className="receipt-paper" style={{ maxWidth: maxW }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontWeight: 700, fontSize: '14px' }}>{settings.shopName.toUpperCase()}</div>
              <div style={{ fontSize: '10px' }}>{settings.tagline}</div>
              <div style={{ fontSize: '10px' }}>{settings.address}</div>
              {settings.phone && <div style={{ fontSize: '10px' }}>Ph: {settings.phone}</div>}
              {settings.gstin && <div style={{ fontSize: '10px' }}>GSTIN: {settings.gstin}</div>}
            </div>

            <div
              style={{
                borderTop: '1px solid #000',
                borderBottom: '1px solid #000',
                textAlign: 'center',
                fontWeight: 700,
                margin: '6px 0 4px',
                padding: '2px 0',
                letterSpacing: '0.4px',
              }}
            >
              OVERALL DAILY SALES BILL
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
              <span>Period:</span>
              <span>{report.label}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Printed:</span>
              <span>{formatDateTime(report.generatedAt)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>By:</span>
              <span>{report.generatedBy}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Bills:</span>
              <span>{billRangeText}</span>
            </div>

            <hr style={{ border: 'none', borderTop: '1px dashed #000', margin: '6px 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Paid Bills</span>
              <strong>{summary.paidCount}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Void Bills</span>
              <span>{summary.voidCount}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Dine-In / Parcel</span>
              <span>{summary.dineInCount} / {summary.parcelCount}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Smart Card Bills</span>
              <span>{summary.smartCardCount}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Average Bill</span>
              <span>Rs.{summary.avgBill.toFixed(2)}</span>
            </div>

            <hr style={{ border: 'none', borderTop: '1px dashed #000', margin: '6px 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Items Subtotal</span>
              <span>Rs.{summary.itemsSubtotal.toFixed(2)}</span>
            </div>
            {summary.parcelTotal > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Parcel Charges</span>
                <span>Rs.{summary.parcelTotal.toFixed(2)}</span>
              </div>
            )}
            {summary.discountTotal > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>Legacy Discount</span>
                <span>-Rs.{summary.discountTotal.toFixed(2)}</span>
              </div>
            )}
            {summary.walletRedeemedTotal > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Wallet Redeemed</span>
                <span>Rs.{summary.walletRedeemedTotal.toFixed(2)}</span>
              </div>
            )}
            {summary.cashbackCreditedTotal > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>Cashback Credited</span>
                <span>+Rs.{summary.cashbackCreditedTotal.toFixed(2)}</span>
              </div>
            )}
            {summary.taxTotal > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>GST / Tax</span>
                <span>Rs.{summary.taxTotal.toFixed(2)}</span>
              </div>
            )}
            <hr style={{ border: 'none', borderTop: '2px solid #000', margin: '6px 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '15px' }}>
              <span>NET SALES</span>
              <span>Rs.{summary.netSales.toFixed(2)}</span>
            </div>
            <hr style={{ border: 'none', borderTop: '2px solid #000', margin: '6px 0' }} />

            <div style={{ fontWeight: 700, fontSize: '10px', marginBottom: '2px' }}>PAYMENT MODE SUMMARY</div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Cash ({summary.cashCount})</span>
              <span>Rs.{summary.cashTotal.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>UPI ({summary.upiCount})</span>
              <span>Rs.{summary.upiTotal.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Card ({summary.cardCount})</span>
              <span>Rs.{summary.cardTotal.toFixed(2)}</span>
            </div>

            <hr style={{ border: 'none', borderTop: '1px dashed #000', margin: '6px 0' }} />
            <div style={{ fontWeight: 700, fontSize: '10px', marginBottom: '2px' }}>ITEM-WISE SALES</div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
              <thead>
                <tr style={{ borderBottom: '1px dashed #000' }}>
                  <th style={{ textAlign: 'left', paddingBottom: '2px' }}>Item</th>
                  <th style={{ textAlign: 'right' }}>Qty</th>
                  <th style={{ textAlign: 'right' }}>Amt</th>
                </tr>
              </thead>
              <tbody>
                {summary.items.length === 0 ? (
                  <tr>
                    <td colSpan={3} style={{ textAlign: 'center', padding: '4px 0' }}>
                      No paid items in this period
                    </td>
                  </tr>
                ) : (
                  summary.items.map((item) => (
                    <tr key={item.name}>
                      <td style={{ paddingTop: '2px' }}>{item.name}</td>
                      <td style={{ textAlign: 'right' }}>{item.qty}</td>
                      <td style={{ textAlign: 'right' }}>{item.revenue.toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            <hr style={{ border: 'none', borderTop: '1px dashed #000', margin: '6px 0' }} />
            <div style={{ textAlign: 'center', fontSize: '10px' }}>End of Daily Sales Summary</div>
            <div style={{ textAlign: 'center', fontSize: '10px', marginTop: '3px' }}>--- {settings.shopName} ---</div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1rem' }}>
            <button type="button" className="btn btn--turmeric" style={{ flex: 1 }} onClick={() => onPrint(report)}>
              <Printer size={16} /> Print Daily Sales
            </button>
            <button type="button" className="btn btn--outline" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
