# Insurance MIS Reporting Portal

## [Open the static GitHub Pages preview](https://amansingh080705.github.io/insurance-mis-portal/)

A modular React + TypeScript + Vite web application with a Node.js authentication server and SQLite database for processing Insurance MIS Excel workbooks (`MIS Report` sheet), analyzing commissions and insurer/sector performance, inspecting customer policy histories, and exporting reconciled `.xlsx` reports.

The local and Render app keeps its login and SQLite-backed data. GitHub Pages uses a separate browser-only version without login or backend requests; workbook data stays in memory and is cleared when the page is refreshed or closed.

## Key Features
- **Local Browser Excel Processing:** Upload `.xlsx` / `.xls` workbooks using SheetJS; no customer data is transmitted externally.
- **Data Normalization & Validation:** Preserves 24-digit policy numbers and leading zeros as text, standardizes insurer capitalization, parses `DD-MM-YYYY` and Excel serial dates, and handles `49` placeholders safely in optional fields.
- **Dashboard Overview:** Executive KPIs (Distinct Policies, Total Payout, Insurers, Sectors, Net Premium, Gross Premium, POSP Amount).
- **Commission Report:** Company dropdown (`Overall / All Companies` + dynamic insurer list), POSP kept separate from Payout Amount, comparison table, and reconciled `Commission_Report_YYYY-MM-DD.xlsx` export.
- **Performance Report:** Insurer vs. Sector (`Line of Business`) analytics, ranking selector (`Highest Payout Amount` / `Highest Policy Count`), 4 Recharts visualizations, and `Performance_Report_YYYY-MM-DD.xlsx` export.
- **Customer Policy Report:** Safe customer grouping (never merging unrelated `Customer ID = 0` rows), multi-field search, individual policy history, and `Customer_Policy_Report_YYYY-MM-DD.xlsx` export.
- **Configurable Currency:** Defaults to INR (`₹`) with support for USD, EUR, and GBP.
- **Secure Accounts:** Sign in, register, and sign out with scrypt-hashed passwords, SQLite-backed accounts, and persistent HttpOnly sessions.
- **Persistent MIS Database:** Validated workbook rows, customers, insurance companies, policies, and import history are stored in the same SQLite database as authentication.
- **SQL-Backed Reports:** Dashboard KPIs, commission and performance summaries, global filters, and customer search run against the authenticated user's database records.
- **Safe Re-imports:** Repeated policy numbers update their stored record rather than creating duplicates; each upload remains in import history.
- **Database Backups:** Existing databases are backed up before schema migration. Create additional timestamped snapshots with `npm run db:backup`.

## SQLite Schema & Data Safety
The versioned schema and indexes are in [`server/schema.sql`](./server/schema.sql). It extends the existing `users` and `sessions` tables with:
- `customers`, owned by the registered user and uniquely grouped by the existing normalized customer key.
- `insurance_companies`, shared reference rows for normalized insurer names.
- `policies`, with foreign keys to the owner, customer, insurer, and first/latest import, plus unique per-user policy numbers and supporting report/search indexes.
- `excel_import_history`, retaining upload metadata, diagnostics, row counts, deduplication counts, and failures.

Imports are validated before a transaction; any database failure rolls policy/customer changes back and records the failed import. Customer and policy data is scoped to its owner. The database and backups live under `data/`, which is excluded from version control and project ZIPs. Back up the database before moving the project to another machine.

## Installation & Running Locally
Use Node.js 22.13 or newer (the server uses Node's built-in SQLite module):
```bash
npm install
npm run dev
```
Open the Vite URL shown in the terminal. The development command starts both the Vite client and authentication API. For a production build, run `npm run build` and then `npm start`; the server hosts the built portal and API on port `3001` (override with `PORT`). Set `NODE_ENV=production` on an HTTPS deployment to enable the Secure session-cookie flag. Accounts, sessions, imports, customers, insurers, and policies share `data/insurance-mis.sqlite`; database snapshots are saved under `data/backups/`. Both are excluded from the downloadable ZIP.

The localhost portal uses the Node.js server for authentication and persistent data. The GitHub Pages build deliberately uses the no-login browser-only version because Pages cannot run the API. Deploy the full Node.js app to a Node-capable host, such as Render, when server-backed login and persistent data are needed.

## Deploying on Render
The included [`render.yaml`](./render.yaml) configures a free Node web service that builds the client and serves the API. Connect this public repository in Render using its repository URL if GitHub App access is unavailable. Free instances do not include persistent SQLite storage: accounts and imported data may be lost on restarts, sleeps, or redeploys. Use a paid persistent disk only if durable hosted data is required, and keep SQLite to one service instance.

## Running Tests & Production Build
```bash
npm test
npm run build
```

## Backing Up SQLite Data
After starting the portal at least once, create a timestamped database snapshot with:
```bash
npm run db:backup
```

## Creating a Clean Downloadable ZIP Checkpoint
Excludes `node_modules`, `dist`, temporary files, and real `.xlsx` / `.xls` customer data:
```bash
npm run zip
# Outputs: dist-zips/Insurance-MIS-Portal-v1.1.0.zip
```
