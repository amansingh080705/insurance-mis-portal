# Insurance MIS Data Dictionary

Source Sheet: `MIS Report` (35 columns)

| Column | Type | Normalization & Business Rules |
|---|---|---|
| `Location` | Text | Trimmed; `'49'` treated as blank. Used in global filters & customer profile. |
| `Task Type` | Text | Normalized (`Rollover` / `RollOver` -> `Rollover`) while retaining `rawTaskType`. |
| `Customer ID` | Text ID | Preserved as text. `'0'` or blank triggers Name+Mobile grouping (never merged globally as one customer). |
| `Insured Name` | Text | Non-breaking spaces (`\u00A0`) normalized; uppercased punctuation-free key used for grouping. |
| `Inception Date` | Date | Parses `DD-MM-YYYY` and Excel serial numbers; stored as display (`DD-MM-YYYY`) and ISO (`YYYY-MM-DD`). |
| `Expiry Date` | Date | Same as Inception Date. Flagged if earlier than Inception Date. |
| `Mobile` | Text ID | Stripped non-digits; `'49'` or `<7` digits treated as blank; 10-digit normalized for grouping. |
| `Email` | Text | Lowercased; `'49'` treated as blank. Used as grouping fallback ONLY when Mobile is missing. |
| `Previous Insurance Company` | Text | Optional; `'49'` treated as blank. |
| `Insurance Company` | Text | Canonicalized capitalization/punctuation (`insuranceCompany`) while keeping `rawInsuranceCompany`. |
| `Line of Business` | Text | Sector dimension (`Motor`, `Health`, `Fire`, `Miscellaneous`). |
| `Policy No` | Text ID | **Always treated and exported as text (`@`)**. Distinct valid policies counted via normalized key. |
| `Policy Name` | Text | Optional product sub-type (`Pvt Car`, `Private`, `Two Wheeler`, `LCV`, `GCV`, etc.). |
| `Total Sum Insured` | Numeric (Optional) | Parsed as number; `'49'` treated as `null`. |
| `Net Premium` | Numeric | Primary net premium total. |
| `Gross Premium` | Numeric | Total gross premium including taxes. |
| `Target Premium` | Numeric (Optional) | Parsed as number; `'49'` treated as `null`. |
| `Difference Amount` | Numeric (Optional) | Parsed as number; `'49'` treated as `null`. |
| `Total Source` | Numeric | Source premium base used for payout calculation. |
| `Payout %` | Numeric | Commission percentage (`49` is preserved if legitimate). |
| `Payout Amount` | Numeric | **Primary commission metric**. |
| `POSP %` | Numeric | POSP payout percentage. |
| `POSP Amount` | Numeric | **Tracked and reported separately from Payout Amount**. |
| `Payment Mode`, `Cheque No`, `Bank Name`, `BQP`, `POSP`, `Remarks` | Text (Optional) | Cleaned; `'49'` placeholder stripped; `Cheque No` preserved as text. |
| `Booking Month`, `Expiry Month`, `Created By`, `Created On`, `Checked By`, `Checked On` | Metadata | Cleaned and preserved for filtering and audit visibility. |
