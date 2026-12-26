import { useMemo, useState } from 'react';
import {
  CreditCard,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { MENU_CATEGORIES, MENU_ITEMS } from '../data/menuData';
import { inr, roundMoney } from '../lib/format';
import { lookupSmartCard } from '../lib/smartcard';
import type {
  BillRecord,
  CartItem,
  MenuItem,
  OrderType,
  PaymentMode,
  PrinterSettings,
  SmartCardMember,
  StaffUser,
} from '../types';

export function PosPage({
  user,
  settings,
  cachedMembers,
  onCompleteBill,
  onToast,
}: {
  user: StaffUser;
  settings: PrinterSettings;
  cachedMembers: SmartCardMember[];
  onCompleteBill: (payload: {
    orderType: OrderType;
    items: CartItem[];
    paymentMode: PaymentMode;
    note: string;
    smartCard: SmartCardMember | null;
  }) => Promise<BillRecord>;
  onToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('dine-in');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('cash');
  const [note, setNote] = useState('');

  // Optional Smart Card lookup (only used when customer asks!)
  const [showCardLookup, setShowCardLookup] = useState(false);
  const [cardQuery, setCardQuery] = useState('');
  const [cardMember, setCardMember] = useState<SmartCardMember | null>(null);
  const [cardLoading, setCardLoading] = useState(false);
  const [cardError, setCardError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MENU_ITEMS.filter((item) => {
      const catOk = category === 'all' || item.category === category;
      const qOk =
        !q ||
        item.name.toLowerCase().includes(q) ||
        String(item.num) === q ||
        (item.subtitle || '').toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [category, search]);

  const addItem = (item: MenuItem) => {
    const parcelCharge = orderType === 'parcel' ? settings.parcelChargePerItem : 0;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.num === item.num && c.orderType === orderType);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [
        ...prev,
        {
          num: item.num,
          name: item.name,
          unitPrice: item.price,
          qty: 1,
          orderType,
          parcelCharge,
        },
      ];
    });
  };

  const updateQty = (index: number, delta: number) => {
    setCart((prev) => {
      const next = [...prev];
      const newQty = next[index].qty + delta;
      if (newQty <= 0) return next.filter((_, i) => i !== index);
      next[index] = { ...next[index], qty: newQty };
      return next;
    });
  };

  const qtyByItem = useMemo(() => {
    const map = new Map<number, number>();
    for (const c of cart) map.set(c.num, (map.get(c.num) || 0) + c.qty);
    return map;
  }, [cart]);

  const totals = useMemo(() => {
    const itemsSubtotal = roundMoney(cart.reduce((s, c) => s + c.unitPrice * c.qty, 0));
    const parcelTotal = roundMoney(cart.reduce((s, c) => s + c.parcelCharge * c.qty, 0));
    const subtotal = roundMoney(itemsSubtotal + parcelTotal);
    const discountPct = cardMember ? Number(cardMember.discount_pct || settings.smartCardDiscountPct || 10) : 0;
    const discountAmount = cardMember ? roundMoney(itemsSubtotal * (discountPct / 100)) : 0;
    const taxable = Math.max(0, subtotal - discountAmount);
    const taxPct = Number(settings.taxPct || 0);
    const taxAmount = taxPct > 0 ? roundMoney(taxable * (taxPct / 100)) : 0;
    const grandTotal = roundMoney(taxable + taxAmount);
    return { itemsSubtotal, parcelTotal, subtotal, discountPct, discountAmount, taxPct, taxAmount, grandTotal };
  }, [cart, cardMember, settings]);

  const handleCardLookup = async () => {
    setCardError('');
    setCardLoading(true);
    const res = await lookupSmartCard(cardQuery, settings, cachedMembers);
    setCardLoading(false);
    if (!res.ok || !res.member) {
      setCardError(res.error || 'Card not found.');
      return;
    }
    if (res.member.status === 'paused') {
      setCardError('This Smart Card is currently paused.');
      return;
    }
    setCardMember(res.member);
    setCardQuery('');
    setShowCardLookup(false);
    onToast(`Applied ${res.member.rdh_code} (${res.member.discount_pct}% OFF)`, 'success');
  };

  const handleCheckout = async () => {
    if (!cart.length || submitting) return;
    setSubmitting(true);
    try {
      await onCompleteBill({
        orderType,
        items: cart,
        paymentMode,
        note: note.trim(),
        smartCard: cardMember,
      });
      setCart([]);
      setNote('');
      setCardMember(null);
      setCardQuery('');
      setShowCardLookup(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pos-layout">
      <section className="pos-catalog">
        <div className="pos-topbar">
          <div className="pos-search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search dosa, pongal, item #..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="order-type-switch" role="group" aria-label="Order type">
            <button
              type="button"
              className={`order-type-btn ${orderType === 'dine-in' ? 'is-active' : ''}`}
              onClick={() => setOrderType('dine-in')}
            >
              Dine-In
            </button>
            <button
              type="button"
              className={`order-type-btn ${orderType === 'parcel' ? 'is-active' : ''}`}
              onClick={() => setOrderType('parcel')}
            >
              Parcel (+₹{settings.parcelChargePerItem})
            </button>
          </div>
        </div>

        <div className="cat-strip">
          {MENU_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`cat-chip ${category === c.id ? 'is-active' : ''}`}
              onClick={() => setCategory(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="menu-grid">
          {filteredItems.map((item) => {
            const qty = qtyByItem.get(item.num) || 0;
            return (
              <button
                key={item.num}
                type="button"
                className={`menu-tile ${qty > 0 ? 'in-cart' : ''}`}
                onClick={() => addItem(item)}
              >
                <div className="tile-num tabular">
                  #{item.code_label || String(item.num).padStart(2, '0')}
                </div>
                <div className="tile-name">{item.name}</div>
                <div className="tile-bottom">
                  <span className="tile-price tabular">{inr(item.price)}</span>
                  {qty > 0 && <span className="tile-qty-badge tabular">{qty}</span>}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <aside className="pos-cart">
        <div className="cart-head">
          <div>
            <h2>Current Order</h2>
            <div style={{ fontSize: '0.68rem', color: 'var(--brass)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              {user.displayName} · {new Date().toLocaleDateString('en-IN')}
            </div>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              className="btn btn--outline-light btn--sm"
              onClick={() => setCart([])}
              title="Clear cart"
            >
              <Trash2 size={14} /> Clear
            </button>
          )}
        </div>

        <div className="cart-items">
          {!cart.length ? (
            <div className="cart-empty">
              <ShoppingCart size={28} opacity={0.4} />
              <div>Tap menu items to add to bill</div>
            </div>
          ) : (
            cart.map((c, idx) => (
              <div className="cart-row" key={`${c.num}-${c.orderType}`}>
                <div>
                  <div className="cart-row-name">
                    {c.name}{' '}
                    {c.orderType === 'parcel' && (
                      <span className="pill pill--parcel" style={{ marginLeft: 4 }}>Parcel</span>
                    )}
                  </div>
                  <div className="cart-row-sub tabular">
                    {inr(c.unitPrice)} × {c.qty} = {inr(c.unitPrice * c.qty)}
                    {c.parcelCharge > 0 ? ` (+${inr(c.parcelCharge * c.qty)} pkg)` : ''}
                  </div>
                </div>
                <div className="qty-ctrl">
                  <button type="button" className="qty-btn" onClick={() => updateQty(idx, -1)}>
                    <Minus size={13} />
                  </button>
                  <span className="tabular" style={{ minWidth: 20, textAlign: 'center', fontWeight: 700, fontSize: '0.86rem' }}>
                    {c.qty}
                  </span>
                  <button type="button" className="qty-btn" onClick={() => updateQty(idx, 1)}>
                    <Plus size={13} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Optional Smart Card Lookup — only if customer asks */}
        <div className="smartcard-box">
          {cardMember ? (
            <div className="sc-applied">
              <div>
                <strong>
                  {cardMember.rdh_code} · {cardMember.full_name}
                </strong>
                <div style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
                  {cardMember.discount_pct}% OFF applied ({cardMember.source === 'supabase' ? 'Live Supabase' : 'Local Cache'})
                </div>
              </div>
              <button
                type="button"
                className="qty-btn"
                onClick={() => setCardMember(null)}
                title="Remove Smart Card"
              >
                <X size={13} />
              </button>
            </div>
          ) : !showCardLookup ? (
            <button
              type="button"
              className="btn btn--outline btn--sm"
              style={{ width: '100%' }}
              onClick={() => {
                setShowCardLookup(true);
                setCardError('');
              }}
            >
              <CreditCard size={14} /> Check Smart Card (Optional · 10% OFF)
            </button>
          ) : (
            <div>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <input
                  type="text"
                  placeholder="Mobile or RDH-XXXX"
                  value={cardQuery}
                  onChange={(e) => setCardQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCardLookup()}
                  style={{
                    flex: 1,
                    padding: '0.48rem 0.65rem',
                    borderRadius: 6,
                    border: '1px solid rgba(42,13,13,0.22)',
                    fontSize: '0.82rem',
                  }}
                />
                <button type="button" className="btn btn--maroon btn--sm" onClick={handleCardLookup} disabled={cardLoading}>
                  {cardLoading ? '...' : 'Verify'}
                </button>
                <button type="button" className="qty-btn" onClick={() => setShowCardLookup(false)}>
                  <X size={13} />
                </button>
              </div>
              {cardError && (
                <div style={{ color: 'var(--danger)', fontSize: '0.72rem', marginTop: '0.35rem' }}>
                  {cardError}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="cart-footer">
          <div style={{ marginBottom: '0.6rem' }}>
            <input
              type="text"
              placeholder="Optional order note (e.g. Less spicy, extra sambar)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem 0.7rem',
                borderRadius: 6,
                border: '1px solid var(--ivory-line)',
                background: 'var(--white)',
                fontSize: '0.8rem',
              }}
            />
          </div>

          <div className="pay-modes">
            {(['cash', 'upi', 'card'] as PaymentMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`pay-btn ${paymentMode === mode ? 'is-active' : ''}`}
                onClick={() => setPaymentMode(mode)}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="totals-box tabular">
            <div className="tot-line">
              <span>Items Subtotal</span>
              <span>{inr(totals.itemsSubtotal, 2)}</span>
            </div>
            {totals.parcelTotal > 0 && (
              <div className="tot-line">
                <span>Parcel Charge</span>
                <span>{inr(totals.parcelTotal, 2)}</span>
              </div>
            )}
            {totals.discountAmount > 0 && (
              <div className="tot-line tot-line--discount">
                <span>Smart Card ({totals.discountPct}%)</span>
                <span>-{inr(totals.discountAmount, 2)}</span>
              </div>
            )}
            {totals.taxAmount > 0 && (
              <div className="tot-line">
                <span>GST ({totals.taxPct}%)</span>
                <span>{inr(totals.taxAmount, 2)}</span>
              </div>
            )}
            <div className="tot-line tot-line--grand">
              <span>Total</span>
              <span>{inr(totals.grandTotal, 2)}</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn--turmeric btn--lg"
            style={{ width: '100%' }}
            disabled={!cart.length || submitting}
            onClick={handleCheckout}
          >
            <Printer size={18} />
            {submitting
              ? 'Generating Bill...'
              : settings.autoPrint
                ? `Generate & Print Bill (${inr(totals.grandTotal)})`
                : `Generate Bill (${inr(totals.grandTotal)})`}
          </button>
        </div>
      </aside>
    </div>
  );
}
