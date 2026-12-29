import { Printer, X } from 'lucide-react';
import type { BillRecord, PrinterSettings } from '../types';
import { formatDateTime, formatOrderType } from '../lib/format';

export function ReceiptPreview({
  bill,
  settings,
  onClose,
  onPrint,
}: {
  bill: BillRecord | null;
  settings: PrinterSettings;
  onClose: () => void;
  onPrint: (bill: BillRecord) => void;
}) {
  if (!bill) return null;
  const maxW = settings.paperWidthMm === 58 ? 245 : 320;

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box" style={{ width: 'min(420px, 100%)' }}>
        <div className="modal-head">
          <h3>Thermal Bill Preview ({settings.paperWidthMm}mm)</h3>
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

            {bill.status === 'void' && (
              <div style={{ border: '2px solid #000', textAlign: 'center', fontWeight: 700, margin: '6px 0', padding: '2px' }}>
                *** VOID / CANCELLED ***
              </div>
            )}

            <hr style={{ border: 'none', borderTop: '1px dashed #000', margin: '6px 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
              <span>{bill.billNumber}</span>
              <span>{formatOrderType(bill.orderType).toUpperCase()}</span>
            </div>
            <div>{formatDateTime(bill.createdAt)}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Staff: {bill.cashierName}</span>
              <span>Pay: {bill.paymentMode.toUpperCase()}</span>
            </div>
            {bill.smartCard && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>Card: {bill.smartCard.rdh_code}</span>
                <span>{bill.smartCard.full_name}</span>
              </div>
            )}
            <hr style={{ border: 'none', borderTop: '1px dashed #000', margin: '6px 0' }} />

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
              <thead>
                <tr style={{ borderBottom: '1px dashed #000' }}>
                  <th style={{ textAlign: 'left', paddingBottom: '2px' }}>Item</th>
                  <th style={{ textAlign: 'right' }}>Qty</th>
                  <th style={{ textAlign: 'right' }}>Rate</th>
                  <th style={{ textAlign: 'right' }}>Amt</th>
                </tr>
              </thead>
              <tbody>
                {bill.items.map((item, idx) => (
                  <tr key={`${item.num}-${idx}`}>
                    <td style={{ paddingTop: '2px' }}>
                      {item.name}
                      {item.orderType === 'parcel' ? ' [P]' : ''}
                    </td>
                    <td style={{ textAlign: 'right' }}>{item.qty}</td>
                    <td style={{ textAlign: 'right' }}>{item.unitPrice.toFixed(0)}</td>
                    <td style={{ textAlign: 'right' }}>{(item.unitPrice * item.qty).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <hr style={{ border: 'none', borderTop: '1px dashed #000', margin: '6px 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Items Subtotal</span>
              <span>Rs.{bill.itemsSubtotal.toFixed(2)}</span>
            </div>
            {bill.parcelTotal > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Parcel Charges</span>
                <span>Rs.{bill.parcelTotal.toFixed(2)}</span>
              </div>
            )}
            {bill.discountAmount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>Legacy Discount ({bill.discountPct}%)</span>
                <span>-Rs.{bill.discountAmount.toFixed(2)}</span>
              </div>
            )}
            {bill.taxAmount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>GST ({bill.taxPct}%)</span>
                <span>Rs.{bill.taxAmount.toFixed(2)}</span>
              </div>
            )}
            <hr style={{ border: 'none', borderTop: '2px solid #000', margin: '6px 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '15px' }}>
              <span>FULL BILL</span>
              <span>Rs.{bill.grandTotal.toFixed(2)}</span>
            </div>
            {(bill.walletRedeemed || 0) > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginTop: '3px' }}>
                <span>Wallet Used</span>
                <span>-Rs.{(bill.walletRedeemed || 0).toFixed(2)}</span>
              </div>
            )}
            {(bill.walletRedeemed || 0) > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>{bill.paymentMode.toUpperCase()} Collected</span>
                <span>Rs.{(bill.amountCollected ?? Math.max(0, bill.grandTotal - (bill.walletRedeemed || 0))).toFixed(2)}</span>
              </div>
            )}
            {bill.smartCard && (
              <>
                <hr style={{ border: 'none', borderTop: '1px dashed #000', margin: '6px 0' }} />
                <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '10px', marginBottom: '2px' }}>
                  SMART CARD WALLET
                </div>
                {(bill.cashbackCredited || 0) > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                    <span>Cashback Credited ({bill.cashbackPct || 0}%)</span>
                    <span>+Rs.{(bill.cashbackCredited || 0).toFixed(2)}</span>
                  </div>
                )}
                {(bill.walletBalanceAfter !== undefined || bill.smartCard.walletBalanceAfter !== undefined) && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                    <span>Updated Wallet Bal</span>
                    <span>Rs.{(bill.walletBalanceAfter ?? bill.smartCard.walletBalanceAfter ?? 0).toFixed(2)}</span>
                  </div>
                )}
                {bill.walletSyncError && (
                  <div style={{ fontSize: '9.5px', textAlign: 'center', marginTop: '3px' }}>
                    * Wallet sync pending: {bill.walletSyncError}
                  </div>
                )}
              </>
            )}
            <hr style={{ border: 'none', borderTop: '2px solid #000', margin: '6px 0' }} />
            {bill.note && <div style={{ fontSize: '10px', marginBottom: '4px' }}>Note: {bill.note}</div>}
            <div style={{ textAlign: 'center', fontSize: '10px', marginTop: '6px' }}>{settings.footerLine}</div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1rem' }}>
            <button type="button" className="btn btn--turmeric" style={{ flex: 1 }} onClick={() => onPrint(bill)}>
              <Printer size={16} /> Print Receipt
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
