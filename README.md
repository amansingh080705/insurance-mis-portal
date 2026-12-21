# Insurance MIS Reporting Portal

## [Open the live application](https://amansingh080705.github.io/insurance-mis-portal/)

A modular React + TypeScript + Vite web application for processing Insurance MIS Excel workbooks (`MIS Report` sheet), analyzing commissions and insurer/sector performance, inspecting customer policy histories, and exporting reconciled `.xlsx` reports.

## Key Features
- **Local Browser Excel Processing:** Upload `.xlsx` / `.xls` workbooks using SheetJS; no customer data is transmitted externally.
- **Data Normalization & Validation:** Preserves 24-digit policy numbers and leading zeros as text, standardizes insurer capitalization, parses `DD-MM-YYYY` and Excel serial dates, and handles `49` placeholders safely in optional fields.
- **Dashboard Overview:** Executive KPIs (Distinct Policies, Total Payout, Insurers, Sectors, Net Premium, Gross Premium, POSP Amount).
- **Commission Report:** Company dropdown (`Overall / All Companies` + dynamic insurer list), POSP kept separate from Payout Amount, comparison table, and reconciled `Commission_Report_YYYY-MM-DD.xlsx` export.
- **Performance Report:** Insurer vs. Sector (`Line of Business`) analytics, ranking selector (`Highest Payout Amount` / `Highest Policy Count`), 4 Recharts visualizations, and `Performance_Report_YYYY-MM-DD.xlsx` export.
- **Customer Policy Report:** Safe customer grouping (never merging unrelated `Customer ID = 0` rows), multi-field search, individual policy history, and `Customer_Policy_Report_YYYY-MM-DD.xlsx` export.
- **Configurable Currency:** Defaults to INR (`₹`) with support for USD, EUR, and GBP.

## Installation & Running Locally
```bash
npm install
npm run dev
```

## Running Tests & Production Build
```bash
npm test
npm run build
```

## Creating a Clean Downloadable ZIP Checkpoint
Excludes `node_modules`, `dist`, temporary files, and real `.xlsx` / `.xls` customer data:
```bash
npm run zip
# Outputs: dist-zips/Insurance-MIS-Portal-v1.0.0.zip
```
