import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Printer,
  ReceiptText,
  RefreshCw,
  Save,
  UtensilsCrossed,
} from 'lucide-react';
import { printTestPage } from '../lib/printer';
import type { DesktopPrinter, PrinterSettings } from '../types';

export function PrintersPage({
  settings,
  onSaveSettings,
  onToast,
}: {
  settings: PrinterSettings;
  onSaveSettings: (next: PrinterSettings) => void;
  onToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [form, setForm] = useState<PrinterSettings>(settings);
  const [printers, setPrinters] = useState<DesktopPrinter[]>([]);
  const [loading, setLoading] = useState(false);
  const [testingRole, setTestingRole] = useState<'cashier' | 'kitchen' | null>(null);

  const isElectron = Boolean(window.rdhDesktop?.isElectron);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const loadPrinters = async (showNotice = false) => {
    if (!window.rdhDesktop?.isElectron) return;
    setLoading(true);
    try {
      const list = await window.rdhDesktop.listPrinters();
      setPrinters(list);
      if (showNotice) {
        onToast(`Found ${list.length} Windows printer${list.length === 1 ? '' : 's'}.`, 'info');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPrinters(false);
  }, []);

  const hasChanges =
    form.printerName !== settings.printerName ||
    form.paperWidthMm !== settings.paperWidthMm ||
    form.kitchenPrinterName !== settings.kitchenPrinterName ||
    form.kitchenPaperWidthMm !== settings.kitchenPaperWidthMm ||
    form.autoPrint !== settings.autoPrint ||
    form.silentPrint !== settings.silentPrint;

  const handleSave = () => {
    onSaveSettings(form);
    onToast('Printer connections saved.', 'success');
  };

  const handleQuickAssign = (role: 'cashier' | 'kitchen', printerName: string) => {
    const next: PrinterSettings =
      role === 'cashier'
        ? { ...form, printerName }
        : { ...form, kitchenPrinterName: printerName };
    setForm(next);
    onSaveSettings(next);
    onToast(
      `Connected "${printerName}" as ${role === 'kitchen' ? 'Kitchen Printer' : 'Total Bill Printer'}.`,
      'success',
    );
  };

  const handleTestPrint = async (role: 'cashier' | 'kitchen') => {
    setTestingRole(role);
    try {
      const res = await printTestPage(role, form);
      if (res.ok) {
        onToast(
          role === 'kitchen'
            ? 'Sent test slip to Kitchen Printer.'
            : 'Sent test receipt to Total Bill Printer.',
          'success',
        );
      } else {
        onToast(`Test print failed: ${res.error || 'Check printer connection.'}`, 'error');
      }
    } finally {
      setTestingRole(null);
    }
  };

  const cashierConnected = Boolean(form.printerName);
  const kitchenConnected = Boolean(form.kitchenPrinterName);
  const samePrinter =
    Boolean(form.printerName) &&
    Boolean(form.kitchenPrinterName) &&
    form.printerName === form.kitchenPrinterName;

  return (
    <div className="page-scroll">
      <div className="page-header">
        <div>
          <h1 className="page-title">Printer Connections</h1>
          <p className="page-subtitle">
            Connect and test your separate Kitchen Printer (3-Slip KOT) and Total Bill Printer (Cashier).
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {isElectron && (
            <button
              type="button"
              className="btn btn--outline"
              onClick={() => loadPrinters(true)}
              disabled={loading}
            >
              <RefreshCw size={15} /> {loading ? 'Refreshing...' : 'Refresh Printers'}
            </button>
          )}
          <button
            type="button"
            className="btn btn--turmeric"
            onClick={handleSave}
            disabled={!hasChanges}
          >
            <Save size={16} /> Save Connections
          </button>
        </div>
      </div>

      {!isElectron && (
        <div className="pos-table-guard" style={{ marginBottom: '1rem' }}>
          Running in browser preview mode. Open the Windows Electron desktop app to list and connect
          USB / Network thermal printers directly.
        </div>
      )}

      {samePrinter && (
        <div className="pos-table-guard" style={{ marginBottom: '1rem' }}>
          Both <strong>Total Bill Printer</strong> and <strong>Kitchen Printer</strong> are currently
          assigned to <strong>{form.printerName}</strong>. Choose two different printers below if you
          want them routed separately.
        </div>
      )}

      <div className="panel-grid">
        {/* Card 1: Total Bill / Cashier Printer */}
        <div className="panel" style={{ borderTop: '4px solid var(--turmeric)', marginBottom: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <div>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <ReceiptText size={19} /> Total Bill Printer (Cashier)
              </h3>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.8rem', color: 'var(--muted)' }}>
                Prints the original combined customer bill (Total Bill) and Daily Sales summary.
              </p>
            </div>
            <span className={`pill ${cashierConnected ? 'pill--paid' : 'pill--dine'}`}>
              {cashierConnected ? 'Selected' : 'Default'}
            </span>
          </div>

          <div className="field">
            <label>Select Windows Printer</label>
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
          </div>

          <div className="field">
            <label>Paper Width</label>
            <select
              value={form.paperWidthMm}
              onChange={(e) => setForm({ ...form, paperWidthMm: Number(e.target.value) as 58 | 80 })}
            >
              <option value={80}>80mm (Standard Wide)</option>
              <option value={58}>58mm (Compact Small)</option>
            </select>
          </div>

          <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginBottom: '0.9rem' }}>
            Active device: <strong>{form.printerName || 'Default Windows Printer'}</strong> ({form.paperWidthMm}mm)
          </div>

          <button
            type="button"
            className="btn btn--maroon"
            style={{ width: '100%' }}
            onClick={() => handleTestPrint('cashier')}
            disabled={testingRole !== null}
          >
            <Printer size={15} />
            {testingRole === 'cashier' ? 'Printing Test...' : 'Test Total Bill Printer'}
          </button>
        </div>

        {/* Card 2: Kitchen Printer (KOT) */}
        <div className="panel" style={{ borderTop: '4px solid var(--obsidian)', marginBottom: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <div>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <UtensilsCrossed size={19} /> Kitchen Printer (3-Slip KOT)
              </h3>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.8rem', color: 'var(--muted)' }}>
                Prints 3 separate slips: (1) Dosas, (2) Idly/Vada/Pongal, (3) Poori/Chapathi/Others with table number.
              </p>
            </div>
            <span className={`pill ${kitchenConnected ? 'pill--paid' : 'pill--parcel'}`}>
              {kitchenConnected ? 'Selected' : 'Fallback'}
            </span>
          </div>

          <div className="field">
            <label>Select Windows Printer</label>
            <select
              value={form.kitchenPrinterName}
              onChange={(e) => setForm({ ...form, kitchenPrinterName: e.target.value })}
            >
              <option value="">Same as Total Bill / Default Printer</option>
              {printers.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.displayName} {p.isDefault ? '(Default)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>Paper Width</label>
            <select
              value={form.kitchenPaperWidthMm}
              onChange={(e) =>
                setForm({ ...form, kitchenPaperWidthMm: Number(e.target.value) as 58 | 80 })
              }
            >
              <option value={80}>80mm (Standard Wide)</option>
              <option value={58}>58mm (Compact Small)</option>
            </select>
          </div>

          <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginBottom: '0.9rem' }}>
            Active device:{' '}
            <strong>
              {form.kitchenPrinterName || form.printerName || 'Default Windows Printer'}
            </strong>{' '}
            ({form.kitchenPaperWidthMm}mm)
          </div>

          <button
            type="button"
            className="btn btn--turmeric"
            style={{ width: '100%' }}
            onClick={() => handleTestPrint('kitchen')}
            disabled={testingRole !== null}
          >
            <Printer size={15} />
            {testingRole === 'kitchen' ? 'Printing Test...' : 'Test Kitchen Printer'}
          </button>
        </div>
      </div>

      {/* Print behavior options */}
      <div className="panel" style={{ marginTop: '1rem' }}>
        <h3>Print Behavior</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.88rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.autoPrint}
              onChange={(e) => setForm({ ...form, autoPrint: e.target.checked })}
            />
            Automatically print slips when clicking <strong>Send to Kitchen</strong> or{' '}
            <strong>Total Bill</strong>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.silentPrint}
              onChange={(e) => setForm({ ...form, silentPrint: e.target.checked })}
            />
            Silent direct print (skip Windows print popup dialog)
          </label>
        </div>
      </div>

      {/* Detected Windows Printers table */}
      {isElectron && (
        <div className="panel">
          <h3>Detected Windows Printers ({printers.length})</h3>
          {!printers.length ? (
            <div style={{ color: 'var(--muted)', fontSize: '0.86rem' }}>
              No printers detected yet. Turn on your USB/network thermal printers and click Refresh Printers.
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Printer Name</th>
                    <th>Assignment</th>
                    <th>Quick Assign</th>
                  </tr>
                </thead>
                <tbody>
                  {printers.map((p) => {
                    const isCashier = form.printerName === p.name;
                    const isKitchen = form.kitchenPrinterName === p.name;
                    return (
                      <tr key={p.name}>
                        <td>
                          <strong>{p.displayName}</strong>
                          {p.isDefault && (
                            <span className="pill pill--dine" style={{ marginLeft: 6 }}>
                              Windows Default
                            </span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                            {isCashier && (
                              <span className="pill pill--paid">
                                <CheckCircle2 size={11} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                                Total Bill
                              </span>
                            )}
                            {isKitchen && (
                              <span className="pill pill--table" style={{ marginLeft: 0 }}>
                                <CheckCircle2 size={11} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                                Kitchen KOT
                              </span>
                            )}
                            {!isCashier && !isKitchen && (
                              <span style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>—</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className={`btn btn--sm ${isCashier ? 'btn--maroon' : 'btn--outline'}`}
                              onClick={() => handleQuickAssign('cashier', p.name)}
                            >
                              Use for Total Bill
                            </button>
                            <button
                              type="button"
                              className={`btn btn--sm ${isKitchen ? 'btn--turmeric' : 'btn--outline'}`}
                              onClick={() => handleQuickAssign('kitchen', p.name)}
                            >
                              Use for Kitchen
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
