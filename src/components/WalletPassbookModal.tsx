import { Wallet, X } from 'lucide-react';
import { formatDateTime, inr } from '../lib/format';
import type { SmartCardMember } from '../types';

export function WalletPassbookModal({
  member,
  onClose,
}: {
  member: SmartCardMember | null;
  onClose: () => void;
}) {
  if (!member) return null;
  const history = member.wallet_history || [];

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box" style={{ width: 'min(580px, 96vw)' }}>
        <div className="modal-head">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Wallet size={18} /> Smart Card Wallet Passbook
          </h3>
          <button type="button" className="btn btn--outline-light btn--sm" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>
        <div className="modal-body">
          <div
            style={{
              background: 'var(--obsidian)',
              color: 'var(--ivory)',
              borderRadius: 9,
              padding: '1rem 1.15rem',
              marginBottom: '1rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <div>
              <div style={{ fontSize: '0.68rem', color: 'var(--brass)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                {member.rdh_code} · {member.source === 'supabase' ? 'Live Supabase' : 'Local Cache'}
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', marginTop: 2 }}>
                {member.full_name}
              </div>
              <div style={{ fontSize: '0.75rem', opacity: 0.78, marginTop: 2 }}>
                {member.mobile || 'No mobile'} · {member.total_visits} visit{member.total_visits === 1 ? '' : 's'} · Earned {inr(member.total_cashback_earned, 2)}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.66rem', color: 'var(--brass)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                Available Balance
              </div>
              <div className="tabular" style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--turmeric)', lineHeight: 1.1 }}>
                {inr(member.wallet_balance, 2)}
              </div>
            </div>
          </div>

          <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)', marginBottom: '0.5rem' }}>
            Wallet Transactions ({history.length})
          </div>

          {!history.length ? (
            <div
              style={{
                padding: '1.5rem 1rem',
                textAlign: 'center',
                color: 'var(--muted)',
                fontSize: '0.86rem',
                background: 'var(--ivory)',
                borderRadius: 8,
                border: '1px dashed var(--ivory-line)',
              }}
            >
              No wallet transactions recorded yet.
            </div>
          ) : (
            <div className="table-wrap" style={{ maxHeight: 340, overflowY: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date &amp; Time</th>
                    <th>Details</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th style={{ textAlign: 'right' }}>Balance After</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((txn, idx) => {
                    const isCredit = txn.txn_type === 'cashback_credit';
                    return (
                      <tr key={txn.id || `${txn.created_at}-${idx}`}>
                        <td style={{ whiteSpace: 'nowrap', fontSize: '0.76rem' }}>
                          {formatDateTime(txn.created_at)}
                        </td>
                        <td style={{ fontSize: '0.8rem' }}>
                          <div style={{ fontWeight: 700 }}>
                            {isCredit
                              ? `Cashback Credit${txn.cashback_pct ? ` (${txn.cashback_pct}%)` : ''}`
                              : 'Wallet Redeemed'}
                          </div>
                          {txn.bill_amount !== undefined && txn.bill_amount > 0 && (
                            <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                              Bill Paid: {inr(txn.bill_amount, 2)}
                            </div>
                          )}
                          {txn.note && (
                            <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                              {txn.note}
                            </div>
                          )}
                        </td>
                        <td
                          className="tabular"
                          style={{
                            textAlign: 'right',
                            fontWeight: 800,
                            whiteSpace: 'nowrap',
                            color: isCredit ? 'var(--veg-green)' : 'var(--danger)',
                          }}
                        >
                          {isCredit ? `+${inr(txn.amount, 2)}` : `−${inr(txn.amount, 2)}`}
                        </td>
                        <td className="tabular" style={{ textAlign: 'right', whiteSpace: 'nowrap', fontWeight: 600 }}>
                          {inr(txn.balance_after, 2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
            <button type="button" className="btn btn--maroon" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
