# Project Progress Log

## Milestone v0.1.0 - Core Data Pipeline & Normalization
- Defined 35-column `MIS Report` TypeScript schema and currency presets (`INR` default).
- Implemented `excelImportService.ts`, `dataNormalization.ts`, and `dataValidation.ts`.
- Verified schema edge cases against reference workbook `MIS_Report(1).xlsx`.

## Milestone v0.2.0 - Analytics, Grouping & Reporting Modules
- Implemented shared `analyticsService.ts` for KPIs, Commission comparisons, Sector/Company rankings, and `Customer ID = 0` safe grouping.
- Built Dashboard Overview, Commission Report, Performance Report (4 Recharts charts), and Customer Policy Report modules.

## Milestone v1.0.0 - Excel Exports, Testing & Documentation
- Implemented `excelExportService.ts` with multi-sheet `.xlsx` generation, text-preserved identifiers, and full UI total reconciliation.
- Added responsive sidebar/hamburger layout, global filter bar, upload preview modal, and Vitest test suite.
- Added clean ZIP packager (`scripts/create-zip.mjs`) and data dictionary.

## Authentication - Secure Login & Sessions
- Added SQLite-backed account registration with email uniqueness, server-side validation, and scrypt password hashes.
- Added persistent, expiring HttpOnly login sessions; the dashboard and reporting modules now require authentication, and logout clears the session and in-memory workbook data.
- Added a same-origin Node.js API, Vite development proxy, responsive sign-in/create-account screens, and local Node-server setup instructions.
- Authentication requires a Node-capable host; the existing GitHub Pages workflow remains a static-only deployment and cannot run the API.

## SQLite MIS Persistence - v1.1.0
- Added a versioned, non-destructive schema migration to the existing authentication database, with an automatic pre-migration backup.
- Added user-owned customers and policies, normalized shared insurers, and durable Excel import history.
- Persisted validated workbook imports transactionally and made repeat policy imports idempotent.
- Replaced client-side report filtering and aggregates with authenticated SQL-backed database queries.
- Added manual database backup, database integration tests, and schema/run documentation.

## Current Deployment Modes
- Localhost and Render use the authenticated React app with the Node.js API and SQLite persistence.
- GitHub Pages selects the browser-only app at build time, with local workbook processing and no login/API dependency.
