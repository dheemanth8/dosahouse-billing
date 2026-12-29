import { useEffect, useState } from 'react';
import { Database, FolderOpen, Printer, RefreshCw, Save, UserPlus } from 'lucide-react';
import { getWalletBackendStatus, testSupabaseConnection } from '../lib/smartcard';
import type { DesktopPrinter, PrinterSettings, SmartCardMember, WalletStatus } from '../types';

export function SettingsPage({
  settings,
  cachedMembers,
  onSaveSettings,
  onAddCachedMember,
  onToast,
}: {
  settings: PrinterSettings;
  cachedMembers: SmartCardMember[];
  onSaveSettings: (next: PrinterSettings) => void;
  onAddCachedMember: (m: SmartCardMember) => void;
  onToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [form, setForm] = useState<PrinterSettings>(settings);
  const [printers, setPrinters] = useState<DesktopPrinter[]>([]);
  const [paths, setPaths] = useState<{ dataDir: string; dbFile: string; exportsDir: string } | null>(null);
  const [sbStatus, setSbStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [walletStatus, setWalletStatus] = useState<WalletStatus | null>(null);
  const [testing, setTesting] = useState(false);

  // Offline demo Smart Card entry
  const [mCode, setMCode] = useState('RDH-1001');
  const [mName, setMName] = useState('');
  const [mMobile, setMMobile] = useState('');
  const [mBalance, setMBalance] = useState('0');

  const loadPrinters = async () => {
    if (!window.rdhDesktop?.isElectron) return;
    const list = await window.rdhDesktop.listPrinters();
    setPrinters(list);
    const p = await window.rdhDesktop.getPaths();
    setPaths(p);
  };

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    loadPrinters();
    getWalletBackendStatus().then(setWalletStatus).catch(() => undefined);
  }, []);

  const handleSave = () => {
    onSaveSettings(form);
    onToast('Settings saved locally on this laptop.', 'success');
  };

  const handleTestSupabase = async () => {
    setTesting(true);
    setSbStatus(null);
    const res = await testSupabaseConnection(form.supabaseUrl, form.supabaseAnonKey);
    setTesting(false);
    if (res.ok) {
      setSbStatus({ ok: true, text: `Connected! Found ${res.count} Smart Card member(s) in website Supabase.` });
    } else {
      setSbStatus({ ok: false, text: res.error || 'Connection failed.' });
    }
  };

  return (
    <div className="page-scroll">
      <div className="page-header">
        <div>
          <h1 className="page-title">Printer, Shop &amp; Smart Card Setup</h1>
          <p className="page-subtitle">Configure your thermal printer, bill header, local folder, and website Supabase link.</p>
        </div>
        <button type="button" className="btn btn--turmeric" onClick={handleSave}>
          <Save size={16} /> Save Settings
        </button>
      </div>

      <div className="panel-grid">
        <div className="panel">
          <h3><Printer size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />Thermal Printers (Cashier &amp; Kitchen)</h3>
          <div className="field">
            <label>Cashier Printer (Original Total Bill)</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <select
                value={form.printerName}
                onChange={(e) => setForm({ ...form, printerName: e.target.value })}
              >
                <option value="">Default Windows Printer</option>
                {printers.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.displayName} {p.isDefault ? '(Default)' : ''}
                  </option>
                ))}
              </select>
              {window.rdhDesktop?.isElectron && (
                <button type="button" className="btn btn--outline btn--sm" onClick={loadPrinters}>
                  <RefreshCw size={14} /> Refresh
                </button>
              )}
            </div>
          </div>

          <div className="field">
            <label>Kitchen Printer (4-Slip KOT: Dosas / Idly-Vada / Pongal / Others)</label>
            <select
              value={form.kitchenPrinterName}
              onChange={(e) => setForm({ ...form, kitchenPrinterName: e.target.value })}
            >
              <option value="">Same as Cashier / Default Printer</option>
              {printers.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.displayName} {p.isDefault ? '(Default)' : ''}
                </option>
              ))}
            </select>
            {!window.rdhDesktop?.isElectron && (
              <small style={{ color: 'var(--muted)' }}>
                Printer listing activates when running inside the Windows Electron app.
              </small>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
            <div className="field">
              <label>Cashier Paper Width</label>
              <select
                value={form.paperWidthMm}
                onChange={(e) => setForm({ ...form, paperWidthMm: Number(e.target.value) as 58 | 80 })}
              >
                <option value={80}>80mm (Wide)</option>
                <option value={58}>58mm (Small)</option>
              </select>
            </div>
            <div className="field">
              <label>Kitchen Paper Width</label>
              <select
                value={form.kitchenPaperWidthMm}
                onChange={(e) => setForm({ ...form, kitchenPaperWidthMm: Number(e.target.value) as 58 | 80 })}
              >
                <option value={80}>80mm (Wide)</option>
                <option value={58}>58mm (Small)</option>
              </select>
            </div>
            <div className="field">
              <label>Parcel / Item (₹)</label>
              <input
                type="number"
                min={0}
                value={form.parcelChargePerItem}
                onChange={(e) => setForm({ ...form, parcelChargePerItem: Number(e.target.value) })}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.86rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.autoPrint} onChange={(e) => setForm({ ...form, autoPrint: e.target.checked })} />
              Automatically print slips when clicking Send to Kitchen or Total Bill
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.silentPrint} onChange={(e) => setForm({ ...form, silentPrint: e.target.checked })} />
              Silent direct print (skip Windows print popup dialog)
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.autoBackupExcelOnBill}
                onChange={(e) => setForm({ ...form, autoBackupExcelOnBill: e.target.checked })}
              />
              Auto-save daily Excel (.xlsx) backup after every bill
            </label>
          </div>
        </div>

        <div className="panel">
          <h3>Shop Header &amp; Tax</h3>
          <div className="field">
            <label>Shop Name</label>
            <input value={form.shopName} onChange={(e) => setForm({ ...form, shopName: e.target.value })} />
          </div>
          <div className="field">
            <label>Address</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="field">
              <label>Phone (optional)</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="field">
              <label>GSTIN (optional)</label>
              <input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="field">
              <label>GST % (0 = No GST)</label>
              <input type="number" min={0} max={28} step={0.5} value={form.taxPct} onChange={(e) => setForm({ ...form, taxPct: Number(e.target.value) })} />
            </div>
            <div className="field">
              <label>Smart Card Cashback Rule</label>
              <div
                style={{
                  padding: '0.62rem 0.75rem',
                  borderRadius: 6,
                  border: '1px solid rgba(42, 13, 13, 0.16)',
                  background: 'var(--ivory)',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                Full bill paid · Below ₹1,000: 5% Cashback · ₹1,000+: 10% Cashback
              </div>
            </div>
          </div>
          <div className="field">
            <label>Receipt Footer Message</label>
            <input value={form.footerLine} onChange={(e) => setForm({ ...form, footerLine: e.target.value })} />
          </div>
        </div>
      </div>

      <div className="panel">
        <h3><Database size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />Connect Website Smart Card Database (Supabase)</h3>
        <p style={{ fontSize: '0.84rem', color: 'var(--muted)', marginTop: '-0.5rem' }}>
          All sales &amp; bills stay strictly on this laptop. Paste your website’s Supabase URL &amp; <strong>Anon Key</strong> below for safe Smart Card lookup (read-only). For security, the <code>service_role</code> key is <strong>never</strong> stored in the UI — configure it in server env vars (<code>SUPABASE_URL</code> &amp; <code>SUPABASE_SERVICE_ROLE_KEY</code>) or in <code>Documents\RajasDosaHouseBilling\wallet-server.env</code>.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <div className="field">
            <label>Supabase Project URL</label>
            <input
              placeholder="https://xxxxx.supabase.co"
              value={form.supabaseUrl}
              onChange={(e) => setForm({ ...form, supabaseUrl: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Supabase Anon Key</label>
            <input
              type="password"
              placeholder="eyJhbGci..."
              value={form.supabaseAnonKey}
              onChange={(e) => setForm({ ...form, supabaseAnonKey: e.target.value })}
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn--maroon btn--sm" onClick={handleTestSupabase} disabled={testing}>
            {testing ? 'Testing...' : 'Test Smart Card Connection'}
          </button>
          {paths && (
            <button type="button" className="btn btn--outline btn--sm" onClick={() => window.rdhDesktop?.openExportsFolder()}>
              <FolderOpen size={14} /> Open Local Data Folder
            </button>
          )}
        </div>
        {sbStatus && (
          <div className={sbStatus.ok ? 'alert-success' : 'alert-error'} style={{ marginTop: '0.85rem', marginBottom: 0 }}>
            {sbStatus.text}
          </div>
        )}
        {walletStatus && (
          <div
            className={walletStatus.configured ? 'alert-success' : 'alert-error'}
            style={{ marginTop: '0.75rem', marginBottom: 0, fontSize: '0.8rem' }}
          >
            {walletStatus.configured ? (
              <>
                Secure Wallet Backend: <strong>Ready</strong> ({walletStatus.mode === 'server-env' ? 'environment variables' : 'wallet-server.env'}). <code>credit_wallet_cashback</code> &amp; <code>redeem_wallet_balance</code> run strictly inside the Electron main process.
              </>
            ) : (
              <>
                Secure Wallet Backend: <strong>Not configured</strong>. To enable live wallet redeem/cashback in Supabase, set <code>SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> as environment variables or inside{' '}
                <code>{walletStatus.envFilePath || 'Documents\\RajasDosaHouseBilling\\wallet-server.env'}</code>, then restart the app.
              </>
            )}
          </div>
        )}
        {paths && (
          <div style={{ marginTop: '0.8rem', fontSize: '0.76rem', color: 'var(--muted)' }}>
            Local DB: <code>{paths.dbFile}</code>
          </div>
        )}
      </div>

      <div className="panel">
        <h3>Offline Smart Card Cache ({cachedMembers.length})</h3>
        <p style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: '-0.5rem' }}>
          Customers verified online are cached here automatically for offline Wi-Fi fallback. You can also add a card manually for testing.
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
          <input
            placeholder="RDH-1001"
            value={mCode}
            onChange={(e) => setMCode(e.target.value)}
            style={{ width: 130, padding: '0.5rem 0.65rem', borderRadius: 6, border: '1px solid var(--ivory-line)' }}
          />
          <input
            placeholder="Member Name"
            value={mName}
            onChange={(e) => setMName(e.target.value)}
            style={{ flex: '1 1 180px', padding: '0.5rem 0.65rem', borderRadius: 6, border: '1px solid var(--ivory-line)' }}
          />
          <input
            placeholder="10-digit Mobile"
            value={mMobile}
            onChange={(e) => setMMobile(e.target.value)}
            style={{ width: 170, padding: '0.5rem 0.65rem', borderRadius: 6, border: '1px solid var(--ivory-line)' }}
          />
          <input
            type="number"
            min={0}
            step="1"
            placeholder="Wallet ₹"
            value={mBalance}
            onChange={(e) => setMBalance(e.target.value)}
            style={{ width: 110, padding: '0.5rem 0.65rem', borderRadius: 6, border: '1px solid var(--ivory-line)' }}
          />
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={() => {
              if (!mCode.trim() || !mName.trim()) return;
              const startBal = Math.max(0, Number(mBalance || 0));
              onAddCachedMember({
                rdh_code: mCode.trim().toUpperCase(),
                full_name: mName.trim(),
                mobile: mMobile.trim(),
                status: 'active',
                discount_pct: form.smartCardDiscountPct || 10,
                wallet_balance: startBal,
                total_cashback_earned: 0,
                created_at: new Date().toISOString(),
                total_visits: 1,
                wallet_history: [],
                source: 'local',
              });
              setMName('');
              setMMobile('');
              setMBalance('0');
              onToast('Added Smart Card to offline cache.', 'success');
            }}
          >
            <UserPlus size={14} /> Add Local Card
          </button>
        </div>
      </div>
    </div>
  );
}
