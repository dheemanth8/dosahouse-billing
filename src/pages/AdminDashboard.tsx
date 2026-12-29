import { useMemo, useState } from 'react';
import { FileSpreadsheet, FolderOpen, Printer, Trash2 } from 'lucide-react';
import { exportBillsToExcel } from '../lib/excel';
import { formatDateOnly, formatDateTime, formatOrderType, inr, roundMoney, toLocalDateKey } from '../lib/format';
import type { BillRecord } from '../types';

type RangeKey = 'today' | 'yesterday' | '7d' | '30d' | 'all';

export function AdminDashboard({
  bills,
  onPreviewBill,
  onDeleteBill,
  onPreviewDailySales,
  onToast,
}: {
  bills: BillRecord[];
  onPreviewBill: (bill: BillRecord) => void;
  onDeleteBill: (bill: BillRecord) => void;
  onPreviewDailySales: (label: string, reportBills: BillRecord[]) => void;
  onToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [range, setRange] = useState<RangeKey>('today');

  const filtered = useMemo(() => {
    const now = new Date();
    const todayKey = toLocalDateKey(now);
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    const yestKey = toLocalDateKey(yest);

    return bills.filter((b) => {
      if (range === 'all') return true;
      const key = toLocalDateKey(b.createdAt);
      if (range === 'today') return key === todayKey;
      if (range === 'yesterday') return key === yestKey;
      const days = range === '7d' ? 7 : 30;
      const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
      return new Date(b.createdAt).getTime() >= cutoff;
    });
  }, [bills, range]);

  const paid = useMemo(() => filtered.filter((b) => b.status === 'paid'), [filtered]);

  const stats = useMemo(() => {
    const revenue = roundMoney(paid.reduce((s, b) => s + b.grandTotal, 0));
    const discount = roundMoney(paid.reduce((s, b) => s + b.discountAmount, 0));
    const cashbackCredited = roundMoney(paid.reduce((s, b) => s + Number(b.cashbackCredited || 0), 0));
    const walletRedeemed = roundMoney(paid.reduce((s, b) => s + Number(b.walletRedeemed || 0), 0));
    const parcelCharges = roundMoney(paid.reduce((s, b) => s + b.parcelTotal, 0));
    const avgBill = paid.length ? roundMoney(revenue / paid.length) : 0;
    const cash = roundMoney(paid.filter((b) => b.paymentMode === 'cash').reduce((s, b) => s + b.grandTotal, 0));
    const upi = roundMoney(paid.filter((b) => b.paymentMode === 'upi').reduce((s, b) => s + b.grandTotal, 0));
    const card = roundMoney(paid.filter((b) => b.paymentMode === 'card').reduce((s, b) => s + b.grandTotal, 0));
    const smartCardBills = paid.filter((b) => b.smartCard).length;
    const parcelBills = paid.filter((b) => b.orderType === 'parcel').length;

    const itemMap = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const bill of paid) {
      for (const item of bill.items) {
        const cur = itemMap.get(item.name) || { name: item.name, qty: 0, revenue: 0 };
        cur.qty += item.qty;
        cur.revenue = roundMoney(cur.revenue + item.unitPrice * item.qty);
        itemMap.set(item.name, cur);
      }
    }
    const topItems = Array.from(itemMap.values()).sort((a, b) => b.qty - a.qty).slice(0, 8);
    const maxQty = topItems[0]?.qty || 1;

    return {
      revenue,
      discount,
      cashbackCredited,
      walletRedeemed,
      parcelCharges,
      avgBill,
      cash,
      upi,
      card,
      smartCardBills,
      parcelBills,
      topItems,
      maxQty,
    };
  }, [paid]);

  const handleExport = async () => {
    const res = await exportBillsToExcel(filtered, `daily-sales-${range}`);
    if (res.ok) {
      onToast(
        res.savedPath ? `Saved Excel report: ${res.filename}` : `Downloaded ${res.filename}`,
        'success',
      );
    } else {
      onToast('Could not export Excel report.', 'error');
    }
  };

  const handlePrintDailySales = () => {
    const now = new Date();
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    const labelMap: Record<RangeKey, string> = {
      today: `Today (${formatDateOnly(now.toISOString())})`,
      yesterday: `Yesterday (${formatDateOnly(yest.toISOString())})`,
      '7d': 'Last 7 Days',
      '30d': 'Last 30 Days',
      all: 'All Time',
    };
    onPreviewDailySales(labelMap[range], filtered);
  };

  return (
    <div className="page-scroll">
      <div className="page-header">
        <div>
          <h1 className="page-title">Owner Sales Dashboard</h1>
          <p className="page-subtitle">All bills stored safely on this Windows laptop — export to Excel anytime.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as RangeKey)}
            style={{
              padding: '0.55rem 0.85rem',
              borderRadius: 6,
              border: '1px solid var(--ivory-line)',
              background: 'var(--white)',
              fontWeight: 600,
              fontSize: '0.82rem',
            }}
          >
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="all">All Time</option>
          </select>
          <button type="button" className="btn btn--turmeric" onClick={handlePrintDailySales}>
            <Printer size={16} /> {range === 'today' ? 'Print Daily Sales' : 'Print Sales Bill'}
          </button>
          <button type="button" className="btn btn--green" onClick={handleExport}>
            <FileSpreadsheet size={16} /> Export Excel (.xlsx)
          </button>
          {window.rdhDesktop?.isElectron && (
            <button
              type="button"
              className="btn btn--outline"
              onClick={() => window.rdhDesktop?.openExportsFolder()}
            >
              <FolderOpen size={15} /> Open Reports Folder
            </button>
          )}
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card kpi-card--gold">
          <div className="kpi-label">Total Sales</div>
          <div className="kpi-val tabular">{inr(stats.revenue)}</div>
          <div className="kpi-sub">{paid.length} paid bill{paid.length === 1 ? '' : 's'}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Average Bill</div>
          <div className="kpi-val tabular">{inr(stats.avgBill)}</div>
          <div className="kpi-sub">{stats.parcelBills} parcel order{stats.parcelBills === 1 ? '' : 's'}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Cashback Credited</div>
          <div className="kpi-val tabular" style={{ color: 'var(--veg-green)' }}>{inr(stats.cashbackCredited, 2)}</div>
          <div className="kpi-sub">
            {stats.smartCardBills} Smart Card bill{stats.smartCardBills === 1 ? '' : 's'}
            {stats.walletRedeemed > 0 ? ` · ${inr(stats.walletRedeemed)} redeemed` : ''}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Parcel Charges</div>
          <div className="kpi-val tabular">{inr(stats.parcelCharges)}</div>
          <div className="kpi-sub">Packaging collected</div>
        </div>
      </div>

      <div className="panel-grid">
        <div className="panel">
          <h3>Top Selling Items</h3>
          {!stats.topItems.length ? (
            <div style={{ color: 'var(--muted)', fontSize: '0.86rem' }}>No paid orders in this period yet.</div>
          ) : (
            stats.topItems.map((item) => (
              <div key={item.name} className="bar-row">
                <div>
                  <div style={{ fontWeight: 600 }}>{item.name}</div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${Math.round((item.qty / stats.maxQty) * 100)}%` }} />
                  </div>
                </div>
                <div className="tabular" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <strong>{item.qty}×</strong>
                  <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>{inr(item.revenue)}</div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="panel">
          <h3>Payment Mode Split</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            {[
              ['Cash', stats.cash],
              ['UPI', stats.upi],
              ['Card', stats.card],
            ].map(([label, amount]) => {
              const num = Number(amount);
              const pct = stats.revenue > 0 ? Math.round((num / stats.revenue) * 100) : 0;
              return (
                <div key={String(label)}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', fontWeight: 600 }}>
                    <span>{label}</span>
                    <span className="tabular">{inr(num)} ({pct}%)</span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${pct}%`, background: 'var(--obsidian)' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="panel">
        <h3>Recent Bills</h3>
        {!filtered.length ? (
          <div style={{ color: 'var(--muted)', fontSize: '0.86rem' }}>No bills recorded yet.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bill #</th>
                  <th>Date &amp; Time</th>
                  <th>Type</th>
                  <th>Cashier</th>
                  <th>Smart Card</th>
                  <th>Payment</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 12).map((b) => (
                  <tr key={b.id}>
                    <td className="tabular"><strong>{b.billNumber}</strong></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(b.createdAt)}</td>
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
                    <td>{b.cashierName}</td>
                    <td>{b.smartCard ? b.smartCard.rdh_code : '—'}</td>
                    <td style={{ textTransform: 'uppercase', fontWeight: 600 }}>{b.paymentMode}</td>
                    <td className="tabular"><strong>{inr(b.grandTotal)}</strong></td>
                    <td><span className={`pill ${b.status === 'paid' ? 'pill--paid' : 'pill--void'}`}>{b.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <button type="button" className="btn btn--outline btn--sm" onClick={() => onPreviewBill(b)}>
                          <Printer size={13} /> Print
                        </button>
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
