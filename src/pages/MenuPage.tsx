import { useMemo, useState } from 'react';
import { Pencil, Plus, RotateCcw, Save, Search, Trash2, X } from 'lucide-react';
import {
  KITCHEN_GROUPS,
  MENU_CATEGORIES,
  getKitchenGroupForCategory,
} from '../data/menuData';
import { inr, roundMoney } from '../lib/format';
import type { MenuItem, MenuTiming } from '../types';

const EDITABLE_CATEGORIES = MENU_CATEGORIES.filter((c) => c.id !== 'all');

function kitchenSlipLabel(category: string): string {
  const groupId = getKitchenGroupForCategory(category);
  const idx = KITCHEN_GROUPS.findIndex((g) => g.id === groupId);
  const group = KITCHEN_GROUPS[idx];
  return group ? `Slip ${idx + 1}: ${group.shortTitle}` : 'Slip 4: Others';
}

export function MenuPage({
  menuItems,
  onAddMenuItem,
  onUpdateMenuItem,
  onDeleteMenuItem,
  onResetDefaultMenu,
  onToast,
}: {
  menuItems: MenuItem[];
  onAddMenuItem: (item: Omit<MenuItem, 'num'>) => void;
  onUpdateMenuItem: (item: MenuItem) => void;
  onDeleteMenuItem: (num: number) => void;
  onResetDefaultMenu: () => void;
  onToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [query, setQuery] = useState('');

  // Add new item form
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newCategory, setNewCategory] = useState('dosas');
  const [newTiming, setNewTiming] = useState<MenuTiming>('all');
  const [newCodeLabel, setNewCodeLabel] = useState('');

  // Inline edit state
  const [editingNum, setEditingNum] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<{
    name: string;
    price: string;
    category: string;
    timing: MenuTiming;
    code_label: string;
  } | null>(null);

  // Confirm delete / reset modals
  const [itemToDelete, setItemToDelete] = useState<MenuItem | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return menuItems
      .filter((item) => {
        const catOk = categoryFilter === 'all' || item.category === categoryFilter;
        const qOk =
          !q ||
          item.name.toLowerCase().includes(q) ||
          String(item.num) === q ||
          (item.code_label || '').toLowerCase().includes(q) ||
          (item.subtitle || '').toLowerCase().includes(q);
        return catOk && qOk;
      })
      .sort((a, b) => a.num - b.num);
  }, [menuItems, categoryFilter, query]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of menuItems) {
      map.set(item.category, (map.get(item.category) || 0) + 1);
    }
    return map;
  }, [menuItems]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    const price = roundMoney(Number(newPrice));
    if (!name) {
      onToast('Enter an item name.', 'error');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      onToast('Enter a valid price greater than 0.', 'error');
      return;
    }
    onAddMenuItem({
      name,
      price,
      category: newCategory,
      timing: newTiming,
      ...(newCodeLabel.trim() ? { code_label: newCodeLabel.trim().toUpperCase() } : {}),
    });
    setNewName('');
    setNewPrice('');
    setNewCodeLabel('');
  };

  const startEdit = (item: MenuItem) => {
    setEditingNum(item.num);
    setEditDraft({
      name: item.name,
      price: String(item.price),
      category: item.category,
      timing: item.timing,
      code_label: item.code_label || '',
    });
  };

  const cancelEdit = () => {
    setEditingNum(null);
    setEditDraft(null);
  };

  const saveEdit = (original: MenuItem) => {
    if (!editDraft) return;
    const name = editDraft.name.trim();
    const price = roundMoney(Number(editDraft.price));
    if (!name) {
      onToast('Item name cannot be empty.', 'error');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      onToast('Enter a valid price greater than 0.', 'error');
      return;
    }
    onUpdateMenuItem({
      ...original,
      name,
      price,
      category: editDraft.category,
      timing: editDraft.timing,
      code_label: editDraft.code_label.trim() ? editDraft.code_label.trim().toUpperCase() : undefined,
    });
    setEditingNum(null);
    setEditDraft(null);
  };

  return (
    <div className="page-scroll">
      <div className="page-header">
        <div>
          <h1 className="page-title">Menu Card Editor</h1>
          <p className="page-subtitle">
            Add new dishes, edit prices, or update categories. Changes update the POS &amp; Kitchen Slips immediately.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--outline"
          onClick={() => setShowResetConfirm(true)}
        >
          <RotateCcw size={15} /> Reset Default 78 Items
        </button>
      </div>

      <div className="panel">
        <h3>Add New Menu Item</h3>
        <form
          onSubmit={handleAdd}
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(180px, 2fr) 110px minmax(140px, 1fr) 120px 90px auto',
            gap: '0.6rem',
            alignItems: 'end',
          }}
        >
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Item Name</label>
            <input
              placeholder="e.g. Ghee Podis Dosa"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Price (₹)</label>
            <input
              type="number"
              min={1}
              step="0.5"
              placeholder="120"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
            />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Category</label>
            <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
              {EDITABLE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Timing</label>
            <select
              value={newTiming}
              onChange={(e) => setNewTiming(e.target.value as MenuTiming)}
            >
              <option value="all">All Day</option>
              <option value="morning">Morning</option>
              <option value="evening">Evening</option>
            </select>
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Code</label>
            <input
              placeholder="Auto"
              maxLength={4}
              value={newCodeLabel}
              onChange={(e) => setNewCodeLabel(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn--turmeric" style={{ height: 42 }}>
            <Plus size={16} /> Add Item
          </button>
        </form>
        <div style={{ marginTop: '0.55rem', fontSize: '0.76rem', color: 'var(--muted)' }}>
          Kitchen printer routing preview: <strong>{kitchenSlipLabel(newCategory)}</strong>
          {' '}· Price changes apply to new orders only (saved past bills remain unchanged).
        </div>
      </div>

      <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="pos-search" style={{ maxWidth: 340 }}>
            <Search size={16} />
            <input
              type="search"
              placeholder="Search item name or #..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--muted)', fontWeight: 600 }}>
            Showing {filtered.length} of {menuItems.length} items
          </div>
        </div>
        <div className="cat-strip" style={{ marginBottom: 0, paddingBottom: 0 }}>
          <button
            type="button"
            className={`cat-chip ${categoryFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => setCategoryFilter('all')}
          >
            All ({menuItems.length})
          </button>
          {EDITABLE_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`cat-chip ${categoryFilter === c.id ? 'is-active' : ''}`}
              onClick={() => setCategoryFilter(c.id)}
            >
              {c.label} ({categoryCounts.get(c.id) || 0})
            </button>
          ))}
        </div>
      </div>

      <div className="panel">
        {!filtered.length ? (
          <div style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>No menu items match your search.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Item Name</th>
                  <th>Category</th>
                  <th>Kitchen Slip</th>
                  <th>Timing</th>
                  <th>Price</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const isEditing = editingNum === item.num && editDraft !== null;
                  const catLabel =
                    EDITABLE_CATEGORIES.find((c) => c.id === item.category)?.label || item.category;
                  return (
                    <tr key={item.num}>
                      <td className="tabular" style={{ whiteSpace: 'nowrap', fontWeight: 700, color: 'var(--brass)' }}>
                        {isEditing ? (
                          <input
                            value={editDraft.code_label}
                            placeholder={String(item.num).padStart(2, '0')}
                            maxLength={4}
                            onChange={(e) => setEditDraft({ ...editDraft, code_label: e.target.value })}
                            style={{ width: 56, padding: '0.35rem 0.45rem', borderRadius: 5, border: '1px solid var(--ivory-line)' }}
                          />
                        ) : (
                          `#${item.code_label || String(item.num).padStart(2, '0')}`
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <input
                            value={editDraft.name}
                            onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                            style={{ width: '100%', minWidth: 160, padding: '0.35rem 0.5rem', borderRadius: 5, border: '1px solid var(--obsidian)' }}
                          />
                        ) : (
                          <strong>{item.name}</strong>
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <select
                            value={editDraft.category}
                            onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value })}
                            style={{ padding: '0.35rem 0.45rem', borderRadius: 5, border: '1px solid var(--ivory-line)' }}
                          >
                            {EDITABLE_CATEGORIES.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          catLabel
                        )}
                      </td>
                      <td>
                        <span className="pill pill--dine">
                          {kitchenSlipLabel(isEditing ? editDraft.category : item.category)}
                        </span>
                      </td>
                      <td style={{ textTransform: 'capitalize' }}>
                        {isEditing ? (
                          <select
                            value={editDraft.timing}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, timing: e.target.value as MenuTiming })
                            }
                            style={{ padding: '0.35rem 0.45rem', borderRadius: 5, border: '1px solid var(--ivory-line)' }}
                          >
                            <option value="all">All Day</option>
                            <option value="morning">Morning</option>
                            <option value="evening">Evening</option>
                          </select>
                        ) : item.timing === 'all' ? (
                          'All Day'
                        ) : (
                          item.timing
                        )}
                      </td>
                      <td className="tabular">
                        {isEditing ? (
                          <input
                            type="number"
                            min={1}
                            step="0.5"
                            value={editDraft.price}
                            onChange={(e) => setEditDraft({ ...editDraft, price: e.target.value })}
                            style={{ width: 84, padding: '0.35rem 0.5rem', borderRadius: 5, border: '1px solid var(--obsidian)' }}
                          />
                        ) : (
                          <strong>{inr(item.price)}</strong>
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <div style={{ display: 'flex', gap: '0.35rem' }}>
                            <button
                              type="button"
                              className="btn btn--green btn--sm"
                              onClick={() => saveEdit(item)}
                            >
                              <Save size={13} /> Save
                            </button>
                            <button
                              type="button"
                              className="btn btn--outline btn--sm"
                              onClick={cancelEdit}
                            >
                              <X size={13} /> Cancel
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', gap: '0.35rem' }}>
                            <button
                              type="button"
                              className="btn btn--outline btn--sm"
                              onClick={() => startEdit(item)}
                            >
                              <Pencil size={13} /> Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn--danger btn--sm"
                              onClick={() => setItemToDelete(item)}
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {itemToDelete && (
        <div
          className="modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setItemToDelete(null)}
        >
          <div className="modal-box" style={{ width: 'min(420px, 100%)' }}>
            <div className="modal-head">
              <h3>Delete Menu Item</h3>
              <button
                type="button"
                className="btn btn--outline-light btn--sm"
                onClick={() => setItemToDelete(null)}
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginTop: 0, lineHeight: 1.55, fontSize: '0.92rem' }}>
                Remove <strong>{itemToDelete.name}</strong> ({inr(itemToDelete.price)}) from the menu card?
              </p>
              <p style={{ marginBottom: '1.2rem', fontSize: '0.82rem', color: 'var(--muted)' }}>
                Already saved bills containing this item will not be affected.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => setItemToDelete(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn--danger"
                  style={{ background: 'var(--danger)', color: '#fff', borderColor: 'var(--danger)' }}
                  onClick={() => {
                    onDeleteMenuItem(itemToDelete.num);
                    setItemToDelete(null);
                  }}
                >
                  <Trash2 size={15} /> Delete Item
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showResetConfirm && (
        <div
          className="modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setShowResetConfirm(false)}
        >
          <div className="modal-box" style={{ width: 'min(430px, 100%)' }}>
            <div className="modal-head">
              <h3>Reset Default Menu</h3>
              <button
                type="button"
                className="btn btn--outline-light btn--sm"
                onClick={() => setShowResetConfirm(false)}
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginTop: 0, lineHeight: 1.55, fontSize: '0.92rem' }}>
                Restore the original 78 menu items and default prices? Any custom added items or price edits will be replaced.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => setShowResetConfirm(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn--maroon"
                  onClick={() => {
                    onResetDefaultMenu();
                    setShowResetConfirm(false);
                  }}
                >
                  <RotateCcw size={15} /> Restore Default Menu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
