import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CreditCard,
  History,
  LayoutGrid,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import {
  DISCOUNT_ABOVE_THRESHOLD_PCT,
  DISCOUNT_BELOW_THRESHOLD_PCT,
  DISCOUNT_THRESHOLD_AMOUNT,
  MENU_CATEGORIES,
  TOTAL_TABLES,
} from '../data/menuData';
import { WalletPassbookModal } from '../components/WalletPassbookModal';
import { getSmartCardCashbackPct, inr, roundMoney } from '../lib/format';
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
  TableOrder,
} from '../types';

const TABLE_NUMBERS = Array.from({ length: TOTAL_TABLES }, (_, i) => i + 1);

interface DraftOrder {
  items: CartItem[];
  note: string;
  smartCard: SmartCardMember | null;
  walletRedeemAmount: number;
  paymentMode: PaymentMode;
  kitchenSent: Record<string, number>;
}

const EMPTY_DRAFT: DraftOrder = {
  items: [],
  note: '',
  smartCard: null,
  walletRedeemAmount: 0,
  paymentMode: 'cash',
  kitchenSent: {},
};

function cartItemKey(item: Pick<CartItem, 'num' | 'orderType'>): string {
  return `${item.num}::${item.orderType}`;
}

function draftSubtotal(order?: { items: CartItem[] }): number {
  if (!order) return 0;
  return roundMoney(
    order.items.reduce((s, c) => s + (c.unitPrice + c.parcelCharge) * c.qty, 0),
  );
}

export function PosPage({
  user,
  settings,
  menuItems,
  cachedMembers,
  tableOrders,
  onUpdateTableOrder,
  onSendToKitchen,
  onCompleteBill,
  onToast,
}: {
  user: StaffUser;
  settings: PrinterSettings;
  menuItems: MenuItem[];
  cachedMembers: SmartCardMember[];
  tableOrders: Record<string, TableOrder>;
  onUpdateTableOrder: (tableNumber: number, order: TableOrder | null) => void;
  onSendToKitchen: (payload: {
    tableNumber?: number;
    orderType: OrderType;
    items: CartItem[];
    note: string;
    isReprint?: boolean;
  }) => Promise<void>;
  onCompleteBill: (payload: {
    orderType: OrderType;
    tableNumber?: number;
    items: CartItem[];
    paymentMode: PaymentMode;
    note: string;
    smartCard: SmartCardMember | null;
    walletRedeemAmount: number;
  }) => Promise<BillRecord | null>;
  onToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('dine-in');
  const [selectedTable, setSelectedTable] = useState<number | null>(null);
  const [showTables, setShowTables] = useState(true);
  const [selfServiceDraft, setSelfServiceDraft] = useState<DraftOrder>(EMPTY_DRAFT);
  const [parcelDraft, setParcelDraft] = useState<DraftOrder>(EMPTY_DRAFT);

  // Optional Smart Card Cashback Wallet lookup
  const [showCardLookup, setShowCardLookup] = useState(false);
  const [showPassbook, setShowPassbook] = useState(false);
  const [cardQuery, setCardQuery] = useState('');
  const [cardLoading, setCardLoading] = useState(false);
  const [cardError, setCardError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const needsTableSelection = orderType === 'dine-in' && selectedTable === null;

  const activeDraft: DraftOrder = useMemo(() => {
    if (orderType === 'parcel') return parcelDraft;
    if (orderType === 'self-service') return selfServiceDraft;
    if (selectedTable === null) return EMPTY_DRAFT;
    const existing = tableOrders[String(selectedTable)];
    if (!existing) return EMPTY_DRAFT;
    return {
      items: existing.items,
      note: existing.note,
      smartCard: existing.smartCard,
      walletRedeemAmount: Number(existing.walletRedeemAmount || 0),
      paymentMode: existing.paymentMode,
      kitchenSent: existing.kitchenSent || {},
    };
  }, [orderType, selectedTable, selfServiceDraft, parcelDraft, tableOrders]);

  const cart = activeDraft.items;
  const note = activeDraft.note;
  const cardMember = activeDraft.smartCard;
  const walletRedeemRaw = activeDraft.walletRedeemAmount;
  const paymentMode = activeDraft.paymentMode;
  const kitchenSent = activeDraft.kitchenSent;

  const pendingKitchenItems = useMemo(() => {
    const pending: CartItem[] = [];
    for (const item of cart) {
      const sentQty = kitchenSent[cartItemKey(item)] || 0;
      const diff = item.qty - sentQty;
      if (diff > 0) {
        pending.push({ ...item, qty: diff });
      }
    }
    return pending;
  }, [cart, kitchenSent]);

  const pendingKitchenCount = useMemo(
    () => pendingKitchenItems.reduce((s, i) => s + i.qty, 0),
    [pendingKitchenItems],
  );

  const updateActiveDraft = (updater: (prev: DraftOrder) => DraftOrder) => {
    if (needsTableSelection) return;
    const next = updater(activeDraft);
    if (orderType === 'parcel') {
      setParcelDraft(next);
      return;
    }
    if (orderType === 'self-service') {
      setSelfServiceDraft(next);
      return;
    }
    if (selectedTable === null) return;
    const isEmpty = next.items.length === 0 && !next.note.trim() && !next.smartCard;
    if (isEmpty) {
      onUpdateTableOrder(selectedTable, null);
    } else {
      onUpdateTableOrder(selectedTable, {
        tableNumber: selectedTable,
        items: next.items,
        note: next.note,
        smartCard: next.smartCard,
        walletRedeemAmount: next.walletRedeemAmount,
        paymentMode: next.paymentMode,
        kitchenSent: next.kitchenSent,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const occupiedCount = useMemo(
    () => TABLE_NUMBERS.filter((n) => (tableOrders[String(n)]?.items.length || 0) > 0).length,
    [tableOrders],
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      const catOk = category === 'all' || item.category === category;
      const qOk =
        !q ||
        item.name.toLowerCase().includes(q) ||
        String(item.num) === q ||
        (item.code_label || '').toLowerCase().includes(q) ||
        (item.subtitle || '').toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [menuItems, category, search]);

  const addItem = (item: MenuItem) => {
    if (orderType === 'dine-in' && selectedTable === null) {
      onToast('Please select a table (T1–T20) first for Dine-In orders.', 'error');
      setShowTables(true);
      return;
    }
    if (orderType !== 'dine-in' && selectedTable !== null) {
      setSelectedTable(null);
    }
    const itemOrderType: OrderType = orderType;
    const parcelCharge = itemOrderType === 'parcel' ? settings.parcelChargePerItem : 0;
    updateActiveDraft((prev) => {
      const idx = prev.items.findIndex((c) => c.num === item.num && c.orderType === itemOrderType);
      const nextItems = [...prev.items];
      if (idx >= 0) {
        nextItems[idx] = { ...nextItems[idx], qty: nextItems[idx].qty + 1 };
      } else {
        nextItems.push({
          num: item.num,
          name: item.name,
          unitPrice: item.price,
          qty: 1,
          orderType: itemOrderType,
          parcelCharge,
        });
      }
      return { ...prev, items: nextItems };
    });
  };

  const updateQty = (index: number, delta: number) => {
    updateActiveDraft((prev) => {
      const nextItems = [...prev.items];
      const target = nextItems[index];
      const key = cartItemKey(target);
      const newQty = target.qty + delta;
      const nextSent = { ...prev.kitchenSent };
      if (newQty <= 0) {
        delete nextSent[key];
        return { ...prev, items: nextItems.filter((_, i) => i !== index), kitchenSent: nextSent };
      }
      nextItems[index] = { ...target, qty: newQty };
      if ((nextSent[key] || 0) > newQty) {
        nextSent[key] = newQty;
      }
      return { ...prev, items: nextItems, kitchenSent: nextSent };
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
    const taxPct = Number(settings.taxPct || 0);
    const taxAmount = taxPct > 0 ? roundMoney(subtotal * (taxPct / 100)) : 0;
    const fullBill = roundMoney(subtotal + taxAmount);

    const availableBalance = cardMember ? roundMoney(Number(cardMember.wallet_balance || 0)) : 0;
    const maxRedeem = cardMember ? roundMoney(Math.min(availableBalance, fullBill)) : 0;
    const walletRedeemed = cardMember
      ? roundMoney(Math.min(Math.max(0, Number(walletRedeemRaw || 0)), maxRedeem))
      : 0;
    const amountToCollect = roundMoney(Math.max(0, fullBill - walletRedeemed));

    // Cashback is calculated on the amount actually paid (after any wallet redemption)
    const cashbackPct = cardMember ? getSmartCardCashbackPct(amountToCollect) : 0;
    const cashbackToCredit =
      cardMember && amountToCollect > 0 ? roundMoney(amountToCollect * (cashbackPct / 100)) : 0;
    const projectedBalance = roundMoney(
      Math.max(0, availableBalance - walletRedeemed) + cashbackToCredit,
    );
    const amountForTenPct = Math.max(0, roundMoney(DISCOUNT_THRESHOLD_AMOUNT - amountToCollect));

    return {
      itemsSubtotal,
      parcelTotal,
      subtotal,
      taxPct,
      taxAmount,
      fullBill,
      availableBalance,
      maxRedeem,
      walletRedeemed,
      amountToCollect,
      cashbackPct,
      cashbackToCredit,
      projectedBalance,
      amountForTenPct,
    };
  }, [cart, cardMember, walletRedeemRaw, settings]);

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
    updateActiveDraft((prev) => ({
      ...prev,
      smartCard: res.member!,
      walletRedeemAmount: 0,
    }));
    setCardQuery('');
    setShowCardLookup(false);
    onToast(
      `Loaded ${res.member.rdh_code} · Wallet Balance: ${inr(res.member.wallet_balance, 2)}`,
      'success',
    );
  };

  const handleSelectOrderType = (nextType: OrderType) => {
    setOrderType(nextType);
    setCardError('');
    setShowCardLookup(false);
    if (nextType !== 'dine-in') {
      // Self Service & Parcel orders are strictly separate from dine-in tables
      setSelectedTable(null);
    } else if (selectedTable === null) {
      setShowTables(true);
    }
  };

  const handleSelectTable = (tableNumber: number) => {
    setCardError('');
    setShowCardLookup(false);
    setSelectedTable(tableNumber);
    setOrderType('dine-in');
  };

  const handleSendKitchen = async () => {
    if (!cart.length || needsTableSelection) return;
    const effectiveOrderType: OrderType = orderType;

    const isReprint = pendingKitchenItems.length === 0;
    const itemsToSend = isReprint ? cart : pendingKitchenItems;

    if (!isReprint) {
      const nextSent: Record<string, number> = { ...kitchenSent };
      for (const item of cart) {
        nextSent[cartItemKey(item)] = item.qty;
      }
      updateActiveDraft((prev) => ({ ...prev, kitchenSent: nextSent }));
    }

    await onSendToKitchen({
      tableNumber: orderType === 'dine-in' ? selectedTable ?? undefined : undefined,
      orderType: effectiveOrderType,
      items: itemsToSend,
      note: note.trim(),
      isReprint,
    });
  };

  const handleCheckout = async () => {
    if (!cart.length || submitting || needsTableSelection) return;
    setSubmitting(true);
    try {
      const effectiveOrderType: OrderType = orderType;

      const created = await onCompleteBill({
        orderType: effectiveOrderType,
        tableNumber: orderType === 'dine-in' ? selectedTable ?? undefined : undefined,
        items: cart,
        paymentMode,
        note: note.trim(),
        smartCard: cardMember,
        walletRedeemAmount: totals.walletRedeemed,
      });
      if (!created) return;
      if (orderType === 'parcel') {
        setParcelDraft(EMPTY_DRAFT);
      } else if (orderType === 'self-service') {
        setSelfServiceDraft(EMPTY_DRAFT);
      }
      setCardQuery('');
      setShowCardLookup(false);
      setShowPassbook(false);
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
              onClick={() => handleSelectOrderType('dine-in')}
            >
              Dine-In
            </button>
            <button
              type="button"
              className={`order-type-btn ${orderType === 'self-service' ? 'is-active' : ''}`}
              onClick={() => handleSelectOrderType('self-service')}
            >
              Self Service
              {selfServiceDraft.items.length > 0 ? ` (${inr(draftSubtotal(selfServiceDraft))})` : ''}
            </button>
            <button
              type="button"
              className={`order-type-btn ${orderType === 'parcel' ? 'is-active' : ''}`}
              onClick={() => handleSelectOrderType('parcel')}
            >
              Parcel (+₹{settings.parcelChargePerItem})
              {parcelDraft.items.length > 0 ? ` (${inr(draftSubtotal(parcelDraft))})` : ''}
            </button>
          </div>
        </div>

        {orderType === 'dine-in' && (
          <div className="table-strip-wrap">
            <div className="table-strip-head">
              <div className="table-strip-title">
                <LayoutGrid size={14} />
                <span>
                  Tables ({occupiedCount}/{TOTAL_TABLES} Occupied)
                </span>
                {selectedTable !== null && (
                  <span className="pill pill--table">Table {selectedTable} Selected</span>
                )}
              </div>
              <div className="table-strip-meta">
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => setShowTables((v) => !v)}
                >
                  {showTables ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  {showTables ? 'Hide Tables' : 'Show Tables'}
                </button>
              </div>
            </div>

            {showTables && (
              <div className="table-grid" role="group" aria-label="Select table">
                {TABLE_NUMBERS.map((num) => {
                  const order = tableOrders[String(num)];
                  const isOccupied = Boolean(order && order.items.length > 0);
                  const isActive = selectedTable === num;
                  const amt = isOccupied ? draftSubtotal(order) : 0;
                  return (
                    <button
                      key={num}
                      type="button"
                      className={`table-btn ${isOccupied ? 'is-occupied' : ''} ${isActive ? 'is-active' : ''}`}
                      onClick={() => handleSelectTable(num)}
                      title={
                        isOccupied
                          ? `Table ${num} — ${order.items.reduce((s, i) => s + i.qty, 0)} item(s), ${inr(amt)}`
                          : `Table ${num} — Free`
                      }
                    >
                      <span className="table-btn-label tabular">T{num}</span>
                      {isOccupied && <span className="table-btn-amt tabular">{inr(amt)}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="cat-strip">
          {MENU_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`cat-chip ${category === c.id ? 'is-active' : ''}`}
              onClick={() => setCategory(c.id)}
            >
              {c.id === 'all' ? `All (${menuItems.length})` : c.label}
            </button>
          ))}
        </div>

        {needsTableSelection && (
          <div className="pos-table-guard">
            Select a table (<strong>T1–T20</strong>) above to add Dine-In items, or switch to{' '}
            <strong>Self Service</strong> / <strong>Parcel (+₹{settings.parcelChargePerItem})</strong>.
          </div>
        )}

        <div className={`menu-grid ${needsTableSelection ? 'menu-grid--locked' : ''}`}>
          {filteredItems.map((item) => {
            const qty = qtyByItem.get(item.num) || 0;
            return (
              <button
                key={item.num}
                type="button"
                className={`menu-tile ${qty > 0 ? 'in-cart' : ''}`}
                aria-disabled={needsTableSelection}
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
            <h2>
              {orderType === 'parcel'
                ? 'Parcel Order'
                : orderType === 'self-service'
                  ? 'Self Service Order'
                  : selectedTable !== null
                    ? `Table ${selectedTable} Order`
                    : 'Select a Table'}
            </h2>
            <div style={{ fontSize: '0.68rem', color: 'var(--brass)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              {user.displayName} · {new Date().toLocaleDateString('en-IN')}
            </div>
          </div>
          {(cart.length > 0 || note || cardMember) && (
            <button
              type="button"
              className="btn btn--outline-light btn--sm"
              onClick={() => updateActiveDraft(() => EMPTY_DRAFT)}
              title={
                orderType === 'parcel'
                  ? 'Clear Parcel Order'
                  : orderType === 'self-service'
                    ? 'Clear Self Service Order'
                    : selectedTable !== null
                      ? `Clear Table ${selectedTable}`
                      : 'Clear cart'
              }
            >
              <Trash2 size={14} /> Clear
            </button>
          )}
        </div>

        <div className="cart-items">
          {!cart.length ? (
            <div className="cart-empty">
              <ShoppingCart size={28} opacity={0.4} />
              <div>
                {needsTableSelection
                  ? 'Select a table (T1–T20), Self Service, or Parcel'
                  : 'Tap menu items to add to bill'}
              </div>
            </div>
          ) : (
            cart.map((c, idx) => {
              const sentQty = kitchenSent[cartItemKey(c)] || 0;
              const pendingQty = Math.max(0, c.qty - sentQty);
              return (
                <div className="cart-row" key={`${c.num}-${c.orderType}`}>
                  <div>
                    <div className="cart-row-name">
                      {c.name}{' '}
                      {c.orderType === 'parcel' && (
                        <span className="pill pill--parcel" style={{ marginLeft: 4 }}>Parcel</span>
                      )}
                      {sentQty > 0 && pendingQty === 0 && (
                        <span className="pill pill--paid" style={{ marginLeft: 4 }}>Sent</span>
                      )}
                      {sentQty > 0 && pendingQty > 0 && (
                        <span className="pill pill--table" style={{ marginLeft: 4 }}>+{pendingQty} New</span>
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
              );
            })
          )}
        </div>

        {/* Optional Smart Card Cashback Wallet Lookup */}
        <div className="smartcard-box">
          {cardMember ? (
            <div>
              <div className="sc-applied">
                <div>
                  <strong>
                    {cardMember.rdh_code} · {cardMember.full_name}
                  </strong>
                  <div style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>
                    {cardMember.source === 'supabase' ? 'Live Supabase' : 'Local Cache'} · {cardMember.total_visits} visit{cardMember.total_visits === 1 ? '' : 's'} · Earned {inr(cardMember.total_cashback_earned, 2)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.25rem' }}>
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    style={{ padding: '0.22rem 0.5rem', fontSize: '0.66rem' }}
                    onClick={() => setShowPassbook(true)}
                    title="View Wallet Passbook"
                  >
                    <History size={12} /> Passbook
                  </button>
                  <button
                    type="button"
                    className="qty-btn"
                    onClick={() => {
                      updateActiveDraft((prev) => ({ ...prev, smartCard: null, walletRedeemAmount: 0 }));
                      setShowPassbook(false);
                    }}
                    title="Remove Smart Card"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>

              <div
                style={{
                  marginTop: '0.45rem',
                  padding: '0.42rem 0.6rem',
                  borderRadius: 6,
                  background: 'var(--white)',
                  border: '1px solid rgba(42,13,13,0.12)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Wallet size={13} /> Available Wallet Balance
                </span>
                <strong className="tabular" style={{ fontSize: '0.96rem', color: 'var(--veg-green)' }}>
                  {inr(totals.availableBalance, 2)}
                </strong>
              </div>

              {cart.length > 0 && totals.maxRedeem > 0 && (
                <div style={{ marginTop: '0.45rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--muted)', marginBottom: 3 }}>
                    <span style={{ fontWeight: 700 }}>Redeem From Wallet (max {inr(totals.maxRedeem, 2)})</span>
                    <button
                      type="button"
                      style={{ border: 'none', background: 'none', padding: 0, color: 'var(--obsidian)', fontWeight: 800, cursor: 'pointer', fontSize: '0.68rem', textDecoration: 'underline' }}
                      onClick={() =>
                        updateActiveDraft((prev) => ({ ...prev, walletRedeemAmount: totals.maxRedeem }))
                      }
                    >
                      Use Max
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                    <input
                      type="number"
                      min={0}
                      max={totals.maxRedeem}
                      step="1"
                      placeholder="0.00"
                      value={totals.walletRedeemed > 0 ? totals.walletRedeemed : ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const num = raw === '' ? 0 : Number(raw);
                        const clamped = Number.isFinite(num)
                          ? roundMoney(Math.min(Math.max(0, num), totals.maxRedeem))
                          : 0;
                        updateActiveDraft((prev) => ({ ...prev, walletRedeemAmount: clamped }));
                      }}
                      style={{
                        flex: 1,
                        padding: '0.38rem 0.55rem',
                        borderRadius: 6,
                        border: '1px solid rgba(42,13,13,0.22)',
                        background: 'var(--white)',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                      }}
                    />
                    {totals.walletRedeemed > 0 && (
                      <button
                        type="button"
                        className="btn btn--outline btn--sm"
                        style={{ padding: '0.36rem 0.5rem' }}
                        onClick={() =>
                          updateActiveDraft((prev) => ({ ...prev, walletRedeemAmount: 0 }))
                        }
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              )}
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
              <CreditCard size={14} /> Smart Card Wallet ({DISCOUNT_BELOW_THRESHOLD_PCT}% &lt; ₹{DISCOUNT_THRESHOLD_AMOUNT} · {DISCOUNT_ABOVE_THRESHOLD_PCT}% ≥ ₹{DISCOUNT_THRESHOLD_AMOUNT} Cashback)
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
              onChange={(e) => {
                const val = e.target.value;
                updateActiveDraft((prev) => ({ ...prev, note: val }));
              }}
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
                onClick={() => updateActiveDraft((prev) => ({ ...prev, paymentMode: mode }))}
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
            {totals.taxAmount > 0 && (
              <div className="tot-line">
                <span>GST ({totals.taxPct}%)</span>
                <span>{inr(totals.taxAmount, 2)}</span>
              </div>
            )}
            <div className="tot-line" style={{ fontWeight: 700, color: 'var(--obsidian)' }}>
              <span>Full Bill Amount</span>
              <span>{inr(totals.fullBill, 2)}</span>
            </div>
            {cardMember && totals.walletRedeemed > 0 && (
              <div className="tot-line" style={{ color: 'var(--danger)', fontWeight: 700 }}>
                <span>Wallet Redeemed</span>
                <span>−{inr(totals.walletRedeemed, 2)}</span>
              </div>
            )}
            <div className="tot-line tot-line--grand">
              <span>{cardMember && totals.walletRedeemed > 0 ? 'To Collect' : 'Total'}</span>
              <span>{inr(totals.amountToCollect, 2)}</span>
            </div>
            {cardMember && (
              <div
                style={{
                  marginTop: '0.35rem',
                  padding: '0.4rem 0.55rem',
                  borderRadius: 6,
                  background: 'rgba(21, 128, 61, 0.1)',
                  border: '1px solid rgba(21, 128, 61, 0.3)',
                  fontSize: '0.73rem',
                  color: 'var(--veg-green)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800 }}>
                  <span>
                    Cashback To Wallet{' '}
                    <span className="pill pill--paid" style={{ marginLeft: 4 }}>
                      {totals.cashbackPct}%
                    </span>
                  </span>
                  <span>+{inr(totals.cashbackToCredit, 2)}</span>
                </div>
                <div style={{ fontSize: '0.66rem', color: 'var(--muted)', marginTop: 2 }}>
                  On paid amount ({inr(totals.amountToCollect, 2)}) · New Bal: {inr(totals.projectedBalance, 2)}
                  {totals.amountToCollect > 0 && totals.amountForTenPct > 0
                    ? ` · +${inr(totals.amountForTenPct)} for ${DISCOUNT_ABOVE_THRESHOLD_PCT}%`
                    : ''}
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn--maroon"
              style={{ width: '100%' }}
              disabled={!cart.length}
              onClick={handleSendKitchen}
              title="Prints up to 4 separate slips to Kitchen Printer: (1) Dosas, (2) Idly & Vada, (3) Pongal, (4) Poori/Chapathi/Others"
            >
              <UtensilsCrossed size={16} />
              {pendingKitchenCount > 0
                ? `Send to Kitchen (${pendingKitchenCount} new)`
                : cart.length > 0
                  ? 'Reprint Kitchen Slips (KOT)'
                  : 'Send to Kitchen (4-Slip KOT)'}
            </button>

            <button
              type="button"
              className="btn btn--turmeric btn--lg"
              style={{ width: '100%' }}
              disabled={!cart.length || submitting}
              onClick={handleCheckout}
            >
              <Printer size={18} />
              {submitting
                ? 'Processing Bill & Wallet...'
                : cardMember && totals.walletRedeemed > 0
                  ? `Total Bill (Collect ${inr(totals.amountToCollect)})`
                  : `Total Bill (${inr(totals.fullBill)})`}
            </button>
          </div>
        </div>
      </aside>

      <WalletPassbookModal
        member={showPassbook ? cardMember : null}
        onClose={() => setShowPassbook(false)}
      />
    </div>
  );
}
