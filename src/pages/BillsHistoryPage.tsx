import { useMemo, useState } from 'react';
import { Ban, FileSpreadsheet, Printer, Search, Trash2 } from 'lucide-react';
import { exportBillsToExcel } from '../lib/excel';
import { formatDateOnly, formatDateTime, formatOrderType, inr, toLocalDateKey } from '../lib/format';
import type { BillRecord, StaffUser } from '../types';

export function BillsHistoryPage({
  bills,
  user,
  onPreviewBill,
  onVoidBill,
  onDeleteBill,
  onPreviewDailySales,
  onToast,
}: {
  bills: BillRecord[];
  user: StaffUser;
  onPreviewBill: (bill: BillRecord) => void;
  onVoidBill: (billId: string) => void;
  onDeleteBill: (bill: BillRecord) => void;
  onPreviewDailySales: (label: string, reportBills: BillRecord[]) => void;
  onToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [query, setQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bills.filter((b) => {
      if (dateFilter && toLocalDateKey(b.createdAt) !== dateFilter) return false;
      if (!q) return true;
      return (
        b.billNumber.toLowerCase().includes(q) ||
        b.cashierName.toLowerCase().includes(q) ||
        (b.smartCard?.rdh_code || '').toLowerCase().includes(q) ||
        (b.smartCard?.full_name || '').toLowerCase().includes(q) ||
        (b.tableNumber ? `t${b.tableNumber} table ${b.tableNumber}`.includes(q) : false) ||
        b.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [bills, query, dateFilter]);

  const handleExport = async () => {
    const res = await exportBillsToExcel(filtered, dateFilter || 'all-bills');
    if (res.ok) {
      onToast(
        res.savedPath ? `Saved Excel report: ${res.filename}` : `Downloaded ${res.filename}`,
        'success',
      );
    }
  };

  const handlePrintDailySales = () => {
    const targetDateKey = dateFilter || toLocalDateKey(new Date());
    const dailyBills = bills.filter((b) => toLocalDateKey(b.createdAt) === targetDateKey);
    const displayDate = formatDateOnly(`${targetDateKey}T12:00:00`);
    const label = dateFilter ? displayDate : `Today (${displayDate})`;
    onPreviewDailySales(label, dailyBills);
  };

  return (
    <div className="page-scroll">
      <div className="page-header">
        <div>
          <h1 className="page-title">Bill History</h1>
          <p className="page-subtitle">Search past orders, reprint thermal bills, or export to Excel.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" className="btn btn--turmeric" onClick={handlePrintDailySales}>
            <Printer size={16} /> Print Daily Sales
          </button>
          <button type="button" className="btn btn--green" onClick={handleExport}>
            <FileSpreadsheet size={16} /> Export Filtered (.xlsx)
          </button>
        </div>
      </div>

      <div className="panel" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="pos-search" style={{ maxWidth: 360 }}>
          <Search size={16} />
          <input
            type="search"
            placeholder="Search BILL #, Smart Card, item..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          style={{ padding: '0.6rem 0.8rem', borderRadius: 6, border: '1px solid var(--ivory-line)' }}
        />
        {dateFilter && (
          <button type="button" className="btn btn--outline btn--sm" onClick={() => setDateFilter('')}>
            Clear Date
          </button>
        )}
      </div>

      <div className="panel">
        {!filtered.length ? (
          <div style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>No matching bills found.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bill #</th>
                  <th>Date &amp; Time</th>
                  <th>Items</th>
                  <th>Type</th>
                  <th>Smart Card</th>
                  <th>Wallet / Cashback</th>
                  <th>Full Bill</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => (
                  <tr key={b.id}>
                    <td className="tabular"><strong>{b.billNumber}</strong></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(b.createdAt)}</td>
                    <td style={{ maxWidth: 240, fontSize: '0.78rem' }}>
                      {b.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                    </td>
                    <td>
                      <span
                        className={`pill ${
                          b.orderType === 'parcel'
                            ? 'pill--parcel'
                            : b.orderType === 'self-service'
                              ? 'pill--self'
                              : 'pill--dine'
                        }`}
                      >
                        {formatOrderType(b.orderType)}
                      </span>
                      {b.tableNumber ? <span className="pill pill--table tabular">T{b.tableNumber}</span> : null}
                    </td>
                    <td>{b.smartCard ? `${b.smartCard.rdh_code}` : '—'}</td>
                    <td className="tabular" style={{ fontSize: '0.76rem' }}>
                      {(b.walletRedeemed || 0) > 0 && (
                        <div style={{ color: 'var(--danger)', fontWeight: 700 }}>
                          −{inr(b.walletRedeemed || 0, 2)} used
                        </div>
                      )}
                      {(b.cashbackCredited || 0) > 0 && (
                        <div style={{ color: 'var(--veg-green)', fontWeight: 700 }}>
                          +{inr(b.cashbackCredited || 0, 2)} CB
                        </div>
                      )}
                      {b.discountAmount > 0 && (
                        <div style={{ color: 'var(--muted)' }}>
                          −{inr(b.discountAmount, 2)} disc
                        </div>
                      )}
                      {!(b.walletRedeemed || 0) && !(b.cashbackCredited || 0) && !b.discountAmount && (
                        <span style={{ color: 'var(--muted)' }}>—</span>
                      )}
                    </td>
                    <td className="tabular"><strong>{inr(b.grandTotal)}</strong></td>
                    <td><span className={`pill ${b.status === 'paid' ? 'pill--paid' : 'pill--void'}`}>{b.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <button type="button" className="btn btn--outline btn--sm" onClick={() => onPreviewBill(b)}>
                          <Printer size={13} /> Reprint
                        </button>
                        {user.role === 'admin' && b.status === 'paid' && (
                          <button type="button" className="btn btn--danger btn--sm" onClick={() => onVoidBill(b.id)}>
                            <Ban size={13} /> Void
                          </button>
                        )}
                        <button type="button" className="btn btn--danger btn--sm" onClick={() => onDeleteBill(b)}>
                          <Trash2 size={13} /> Delete Bill
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
