# FinPulse Pro — AI Collaboration Context (Token-Saving Guide)

> **Usage**: When modifying a single page (e.g., `calculator.html` or `holdings.html`), **do not paste the entire codebase**. Paste only this file plus the **single target file** to save tokens.

---

## 1. Project Positioning & Core Rules (Strictly Follow)
- **Architecture**: Pure frontend multi-page modular static site (hosted on GitHub Pages). Root `index.html` + subpages in `html/` + shared core `js/app.js` + per-page `js/<page>.js` and `css/<page>.css`.
- **Styling & Libraries**: Tailwind CSS (CDN), Chart.js (`index.html` only), dark broker terminal theme (`#0b0e14` bg, `#131722` cards, `#089981` gain/income green, `#f23645` loss/expense red).
- **Cloud Traffic Saving**: Drafts (`simDrafts`), dynamic currency registry (`currency_registry_v1`), and FX rates (`fx_rates_v1`) are read/written in browser `localStorage` to avoid consuming Google Cloud Firestore free read/write quota.
- **Multi-Currency Rules**:
  - Every transaction and holding preserves its **original currency and amount**.
  - Built-in currencies: `HKD, USD, AUD, JPY, EUR, CNY, GBP, SGD`; users can add custom currencies.
  - If a currency's FX rate is `0` or unset, converting to base currency must safely display `未設匯率 / 匯率待填` (never `NaN`).
- **FX & Fee Rules**:
  - `type === 'transfer'` (FX / internal transfer) updates source and target account original-currency balances accurately, and is **excluded** from daily income/expense charts.
  - FX fees and broker trading fees are recorded separately (supporting custom fee account & currency) and accumulated into the independent "Friction Cost KPI".

---

## 2. File Responsibility Map

| File | `PAGE_ID` | Responsibilities & Components |
| :--- | :--- | :--- |
| **`js/app.js`** | Shared Core | 1. `localStorage` I/O (`finpulse_pro_multicurrency_v2`, `fx_rates_v1`, `currency_registry_v1`)<br>2. Dynamic top nav, mobile bottom nav, global currency toggle (original vs base), FX modal, top 4 KPI cards<br>3. Shared helpers: `convertCurrency()`, `formatMoney()`, `getAccountDynamicBalance()`, `calculateAccountDefaultFee()`, `saveDatabase()`, `showToast()` |
| **`index.html`** (+ `js/index.js`) | `overview` | **Capital Positioning & Market Overview**:<br>1. 3-tier capital tree (`Bank/Broker App → Sub-account → Available cash & in-transit holdings per currency`)<br>2. Chart.js stock-style cashflow line/bar chart (single-currency filter & `7D/30D/ALL`) |
| **`html/cashflow.html`** (+ `js/cashflow.js`) | `cashflow` | **Cashflow & FX Ledger**:<br>1. Form A: Income/Expense (auto-fills account currency + optional fee)<br>2. Form B: Cross-currency FX transfer (auto-calculates rate + independent fee currency & account)<br>3. Transaction & FX ledger table |
| **`html/holdings.html`** (+ `js/holdings.js`) | `holdings` | **Active Holdings (Treasury/TD/Futures/IPO)**:<br>1. Start date, maturity date, payout date, coupon rate, yield, purchase price, broker fee, actual cost<br>2. Filter by platform App (e.g., Fidelity, IB), maturity countdown, one-click "Settle on Maturity" |
| **`html/calculator.html`** (+ `js/calculator.js`) | `calculator` | **Pre-Trade 3-Scenario Yield Calculator**:<br>1. Select platform to auto-fill default fee rules; supports `365-day / 360-US-Treasury` basis<br>2. Low/Mid/High rate inputs → net interest & net APY<br>3. Save dated drafts to `localStorage` and one-click "Convert to Holding" (passed to `holdings.html` via `localStorage`) |
| **`html/accounts.html`** (+ `js/accounts.js`) | `accounts` | **Platforms & Fee Rules**:<br>1. Add banks (savings/checking) and broker/investment apps (e.g., Fidelity, IB)<br>2. Configure default flat/min fees and % rates, plus JSON backup/restore/reset |

---

## 3. Shared Data Schema (`window.db`)

```json
{
  "accounts": [
    {
      "id": "acc_fidelity_usd",
      "category": "broker",
      "institutionName": "富達 Fidelity",
      "subAccountName": "美債與固定收益戶口",
      "currency": "USD",
      "initialBalance": 5400,
      "feeRule": { "flat": 15, "pct": 0.05 }
    }
  ],
  "cashflows": [
    { "id": "cf_01", "accountId": "acc_hsbc_hkd", "type": "income", "category": "薪金收入", "amount": 38000, "fee": 0, "feeCurrency": "HKD", "date": "2026-11-07", "note": "..." },
    { "id": "cf_fx_01", "type": "transfer", "fromAccountId": "acc_hsbc_hkd", "fromAmount": 15560, "fromCurrency": "HKD", "toAccountId": "acc_fidelity_usd", "toAmount": 2000, "toCurrency": "USD", "fxRate": 7.78, "fee": 50, "feeCurrency": "HKD", "feeAccountId": "acc_hsbc_hkd", "date": "2026-11-12", "note": "..." }
  ],
  "holdings": [
    { "id": "hd_01", "accountId": "acc_fidelity_usd", "assetType": "treasury", "name": "US Treasury Note 4.25%", "principal": 20000, "purchasePrice": 98.85, "brokerFee": 15, "actualCost": 19785, "couponRate": 4.25, "yieldRate": 4.68, "startDate": "2026-09-22", "maturityDate": "2027-03-26", "payoutNote": "..." }
  ],
  "simDrafts": [
    { "draftId": "sim_demo_01", "savedDate": "2026-11-19", "accountId": "acc_fidelity_usd", "currency": "USD", "title": "...", "assetType": "treasury", "principal": 50000, "fees": 25, "startDate": "2026-11-21", "targetDate": "2027-05-22", "days": 182, "basis": 360, "rates": { "low": 4.1, "mid": 4.45, "high": 4.8 }, "results": { "netLow": 1011.39, "netMid": 1099.86, "netHigh": 1188.33 } }
  ]
}
```

---

## 4. Token-Saving Prompt Template
> "Following `AI_PROMPT_CONTEXT.md`, update **`[filename, e.g. html/calculator.html or js/calculator.js]`** with: `[describe change]`. Output only the complete updated file."
