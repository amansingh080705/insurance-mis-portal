# Changelog

All notable changes to the Insurance MIS Reporting Portal are documented in this file.

## [1.0.0] - Initial Complete Release
### Added
- Central module registry (`src/registry/moduleRegistry.ts`) and modular architecture.
- SheetJS `.xlsx` / `.xls` import service (`excelImportService.ts`) with strict text preservation for Policy No, Customer ID, Mobile, and Cheque No.
- Data normalization (`dataNormalization.ts`) and validation (`dataValidation.ts`) handling `DD-MM-YYYY` dates, Excel serial dates, `49` optional placeholders, and insurer capitalization variations.
- Safe customer grouping (`buildCustomerGroupKey`) preventing false merges on `Customer ID = 0` or shared agent emails.
- Dashboard Overview, Commission Report, Performance Report (with 4 Recharts charts), and Customer Policy Report modules.
- Excel export service (`excelExportService.ts`) generating `Commission_Report_YYYY-MM-DD.xlsx`, `Performance_Report_YYYY-MM-DD.xlsx`, and `Customer_Policy_Report_YYYY-MM-DD.xlsx`.
- Vitest test suite (`tests/misPipeline.test.ts`) and clean ZIP checkpoint script (`scripts/create-zip.mjs`).
- Project documentation (`README.md`, `docs/PROJECT_PROGRESS.md`, `docs/DATA_DICTIONARY.md`).
