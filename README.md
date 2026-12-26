# Raja's Dosa House — Windows Billing & POS Application

Standalone **Electron + React + TypeScript** Windows desktop billing app for the owner and counter staff.

## Folder Location
`C:\Users\2005a\.gemini\antigravity\scratch\rajas-dosa-house-billing`

## Key Features
- **Local Laptop Storage (Zero Database Server Needed):** Saves every bill, cashier account, and printer setting safely using atomic JSON writes at `Documents\RajasDosaHouseBilling\billing-data.json`.
- **One-Click & Auto Excel Reports (`.xlsx`):** Exports Summary KPIs, Bill-by-Bill Ledger, and Item-Wise Sales straight into `Documents\RajasDosaHouseBilling\ExcelReports\`.
- **Direct Thermal Receipt Printing (58mm / 80mm):** Lists installed Windows USB/Network thermal printers and prints silently with no popup dialog (plus on-screen receipt preview).
- **2 Login Roles:**
  - **Cashier (Normal Login):** `cashier` / `1234` — fast 78-item POS, Dine-In / Parcel (`+₹5`), optional Smart Card 10% check, Cash/UPI/Card, instant thermal bill print.
  - **Admin (Owner Login):** `admin` / `admin123` — Daily/Weekly/Monthly sales dashboard, Cash vs UPI breakdown, top items, Void/Reprint bills, staff login management, printer setup, and Excel exports.
- **Website Smart Card Connection:** Paste your website's **Supabase URL** & **Anon Key** under **Printer & Setup** to verify real Smart Card members for their **10% discount** (with automatic offline cache fallback if Wi-Fi drops).

## Run & Build Windows Installer (`.exe`)

```powershell
# Preview in browser (no Electron needed)
npm run dev

# Run as a real Windows Desktop App
npm run electron:start

# Build Windows .exe installer (output in release/)
npm run dist:win
```
