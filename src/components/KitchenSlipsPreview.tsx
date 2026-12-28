import { Printer, X } from 'lucide-react';
import type { KitchenSlip, PrinterSettings } from '../types';
import { formatDateTime, formatOrderType } from '../lib/format';

export function KitchenSlipsPreview({
  slips,
  settings,
  onClose,
  onPrintOne,
  onPrintAll,
}: {
  slips: KitchenSlip[] | null;
  settings: PrinterSettings;
  onClose: () => void;
  onPrintOne: (slip: KitchenSlip) => void;
  onPrintAll: (slips: KitchenSlip[]) => void;
}) {
  if (!slips || !slips.length) return null;
  const maxW = settings.kitchenPaperWidthMm === 58 ? 245 : 290;
  const printerLabel = settings.kitchenPrinterName || settings.printerName || 'Default Windows Printer';

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box" style={{ width: `min(${Math.max(460, slips.length * 320 + 60)}px, 96vw)` }}>
        <div className="modal-head">
          <h3>
            Kitchen Duplicate Bills ({slips.length} Slip{slips.length === 1 ? '' : 's'} · {settings.kitchenPaperWidthMm}mm)
          </h3>
          <button type="button" className="btn btn--outline-light btn--sm" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>
        <div className="modal-body">
          <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginBottom: '0.85rem', textAlign: 'center' }}>
            Target Kitchen Printer: <strong>{printerLabel}</strong>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(auto-fit, minmax(${Math.min(maxW, 250)}px, 1fr))`,
              gap: '0.9rem',
              alignItems: 'start',
            }}
          >
            {slips.map((slip) => {
              const tableLabel = slip.tableNumber
                ? `TABLE ${slip.tableNumber}`
                : slip.orderType === 'parcel'
                  ? 'PARCEL'
                  : slip.orderType === 'self-service'
                    ? 'SELF SERVICE'
                    : 'COUNTER ORDER';
              return (
                <div key={slip.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div className="receipt-paper" style={{ width: '100%', maxWidth: maxW }}>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontWeight: 700, fontSize: '12px' }}>{settings.shopName.toUpperCase()}</div>
                      <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.5px' }}>
                        KITCHEN DUPLICATE BILL (KOT){slip.isReprint ? ' · REPRINT' : ''}
                      </div>
                    </div>

                    <div
                      style={{
                        border: '2px solid #000',
                        textAlign: 'center',
                        fontWeight: 700,
                        fontSize: '19px',
                        padding: '4px 2px',
                        margin: '6px 0',
                        letterSpacing: '1px',
                      }}
                    >
                      {tableLabel}
                    </div>

                    <div
                      style={{
                        borderTop: '1px solid #000',
                        borderBottom: '1px solid #000',
                        textAlign: 'center',
                        fontWeight: 700,
                        padding: '3px 2px',
                        margin: '4px 0',
                        fontSize: '11.5px',
                      }}
                    >
                      SLIP {slip.slipIndex}/{slip.slipCount} · {slip.groupTitle}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px' }}>
                      <span>{formatDateTime(slip.createdAt)}</span>
                      <span>By: {slip.cashierName}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px' }}>
                      <strong>Mode: {formatOrderType(slip.orderType).toUpperCase()}</strong>
                      <span>Items: {slip.items.reduce((s, i) => s + i.qty, 0)}</span>
                    </div>

                    <hr style={{ border: 'none', borderTop: '2px solid #000', margin: '6px 0' }} />

                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px dashed #000' }}>
                          <th style={{ textAlign: 'left', width: 38, paddingBottom: '2px' }}>Qty</th>
                          <th style={{ textAlign: 'left', paddingBottom: '2px' }}>Item</th>
                        </tr>
                      </thead>
                      <tbody>
                        {slip.items.map((item, idx) => (
                          <tr key={`${item.num}-${item.orderType}-${idx}`} style={{ borderBottom: '1px dotted #aaa' }}>
                            <td style={{ padding: '4px 0', fontWeight: 700, fontSize: '13.5px', verticalAlign: 'top' }}>
                              {item.qty}x
                            </td>
                            <td style={{ padding: '4px 0', fontWeight: 700, verticalAlign: 'top' }}>
                              {item.name}
                              {item.orderType === 'parcel' ? ' [PARCEL]' : ''}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {slip.note && (
                      <div style={{ border: '1px dashed #000', padding: '4px', marginTop: '6px', fontSize: '10.5px' }}>
                        <strong>NOTE:</strong> {slip.note}
                      </div>
                    )}

                    <hr style={{ border: 'none', borderTop: '1px dashed #000', margin: '6px 0' }} />
                    <div style={{ textAlign: 'center', fontSize: '9.5px' }}>--- KITCHEN COPY ---</div>
                  </div>

                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    style={{ width: '100%', maxWidth: maxW, margin: '0 auto' }}
                    onClick={() => onPrintOne(slip)}
                  >
                    <Printer size={13} /> Print Slip {slip.slipIndex}
                  </button>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1.1rem' }}>
            <button type="button" className="btn btn--turmeric" style={{ flex: 1 }} onClick={() => onPrintAll(slips)}>
              <Printer size={16} /> Print All {slips.length} Kitchen Slip{slips.length === 1 ? '' : 's'}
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
