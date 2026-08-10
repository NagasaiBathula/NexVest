# NexVest — AI-Powered Investment Advisor & Wealth Engine

[![React](https://img.shields.io/badge/React-19.2.1-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8.2-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.0.16-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-4.3.1-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-2.0_Flash-4285F4?logo=google-gemini&logoColor=white)](https://ai.google.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_RLS-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Vercel-Serverless-000000?logo=vercel&logoColor=white)](https://vercel.com/)

NexVest is an intelligent financial engineering and wealth management application. It combines a quantitative risk-scoring model, dynamic compound growth simulations, AI-driven asset recommendation logic, and interactive market widgets to generate personalized, inflation-adjusted investment blueprints.

---

## 📐 Mathematical & Quantitative Models

### 1. Risk Scoring Engine (`services/riskEngine.ts`)

The risk scoring model outputs a score $S \in [10, 95]$ based on user demographics, financial capacity, and psychological risk tolerance:

$$S = \text{Clamp}_{10}^{95} \left( 50 + \Delta_{\text{age}} + \Delta_{\text{horizon}} + \Delta_{\text{stability}} + \Delta_{\text{preference}} \right)$$

* **Base Score:** $50$
* **Age Factor ($\Delta_{\text{age}}$):** $(45 - \text{Age}) \times 0.5$ (e.g., Age 25 = $+10$, Age 65 = $-10$)
* **Investment Horizon ($\Delta_{\text{horizon}}$):** $\min(\text{Horizon Years}, 20) \times 0.75$ (capped at $+15.0$ points)
* **Financial Stability ($\Delta_{\text{stability}}$):** Evaluated via Savings Ratio $R = \frac{\text{Monthly Savings Target}}{\text{Monthly Income}}$
  * If $R > 0.40$ ($40\%$): $+10$ points
  * Else if $R > 0.20$ ($20\%$): $+5$ points
* **Risk Preference Veto ($\Delta_{\text{preference}}$):**
  * `Low Risk`: $-30$ points, with a strict hard ceiling at $S \le 40$
  * `High Risk`: $+25$ points
  * `Moderate Risk`: $0$ points

#### Investor Classification & Dynamic Asset Split
Based on the final score $S$, users are categorized into 3 profiles:
* **Conservative ($S \le 40$):** Lower equity exposure, higher debt/gold protection.
* **Moderate ($41 \le S \le 70$):** Balanced growth and capital preservation.
* **Aggressive ($S \ge 71$):** Maximum equity exposure for long-term compound growth.

Asset allocations are dynamically interpolated:
$$\text{Equity \%} = \text{Clamp}_{15}^{90}\left( \text{Math.round}(S \times 0.9) \right)$$
$$\text{Gold \%} = \text{Clamp}_{5}^{15}\left( \text{Math.round}\left(15 - \frac{S - 10}{85} \times 10\right) \right)$$
$$\text{Debt \%} = 100 - (\text{Equity \%} + \text{Gold \%})$$

---

### 2. Compound Growth & Inflation Simulation

Portfolio projection simulates monthly compounding returns over a total of $M = \text{Years} \times 12$ months:

* **Expected Annual Asset Class Returns:**
  * $\text{Equity } (r_e) = 12.0\%$ p.a.
  * $\text{Debt } (r_d) = 7.0\%$ p.a.
  * $\text{Gold } (r_g) = 8.0\%$ p.a.
* **Blended Annualized Return ($R_p$):**

$$R_p = \frac{(\text{Equity \%} \times 0.12) + (\text{Debt \%} \times 0.07) + (\text{Gold \%} \times 0.08)}{100}$$

* **Monthly Compounding Step:**

$$V_0 = \text{Initial Savings}$$

$$V_m = (V_{m-1} + \text{Monthly SIP}) \times \left(1 + \frac{R_p}{12}\right), \quad \text{for } m = 1, 2, \dots, M$$

* **Inflation Adjustment (Real Purchasing Power):**
  Assuming an average annual inflation rate of $i = 6.0\%$:

$$V_{\text{real}} = \left\lfloor \frac{V_M}{(1 + 0.06)^{\text{Years}}} \right\rfloor$$

* **Bank Savings Benchmark:**
  Compares portfolio growth against a standard liquid bank account yielding $3.5\%$ p.a.

---

### 3. Allocation Normalization & Remainder Distribution (`normalizeAndDistribute`)

To eliminate rounding gaps where individual item amounts do not sum to $100\%$ of the allocated budget, NexVest applies exact normalization and integer residual distribution:

1. **Percentage Normalization:**
   $$p_i' = \text{Math.round}\left( \frac{p_i}{\sum_{k=1}^N p_k} \times 100 \right)$$
2. **Residual Percent Correction:**
   $$p_N' \leftarrow p_N' + \left(100 - \sum_{i=1}^N p_i'\right)$$
3. **Exact Dollar/Rupee Amount Distribution:**
   $$A_i = \text{Math.round}\left( \text{Budget} \times \frac{p_i'}{100} \right), \quad \text{for } i = 1, \dots, N-1$$
   $$A_N = \max\left(0, \text{Budget} - \sum_{i=1}^{N-1} A_i\right)$$

This mathematical constraint guarantees $\sum_{i=1}^N A_i \equiv \text{Budget}$ to $100\%$ precision without missing cents or rupees.

---

## 🤖 AI & Machine Learning Integration

NexVest leverages Google Gemini models via `@google/genai` with a resilient fallback pipeline:

* **Primary Model:** `gemini-2.0-flash`
* **Fallback Model:** `gemini-1.5-flash`
* **API Endpoints (`/api/chat`):**
  1. `suggest`: Generates structured JSON investment recommendations (`etf` and `stocks`) conditioned on user age, goals, and currency region (`$`, `₹`, `€`, `£`, `¥`). Enforces ticker symbol uniqueness across lists.
  2. `explain`: Synthesizes a strict 4-bullet point micro-report under 100 words covering Strategy, Alignment, Asset Spotlight, and Action items.
  3. `chat`: Powers an interactive financial advisor assistant trained on the user's specific investment plan context.
* **Serverless Rate Limiting:** Enforces a maximum of `30 requests / 60 seconds` per IP address.

---

## 📊 Quantified System Specifications

| Metric / Parameter | Value / Range | Description |
| :--- | :--- | :--- |
| **Risk Score Scale** | `10` – `95` | Demographic and behavioral risk score range |
| **Base Risk Score** | `50` | Initial baseline score before adjustments |
| **Investor Categories** | `3` | Conservative ($S \le 40$), Moderate ($41 \le S \le 70$), Aggressive ($S \ge 71$) |
| **Asset Classes** | `3` | Equity, Debt, Gold |
| **Return Benchmarks** | `12%` Equity, `7%` Debt, `8%` Gold | Long-term historical compound return assumptions |
| **Inflation Rate** | `6.0%` p.a. | Discount factor for real purchasing power calculations |
| **Savings Account Rate** | `3.5%` p.a. | Benchmark liquid bank interest rate |
| **Supported Currencies** | `5` (`$`, `₹`, `€`, `£`, `¥`) | Region-aware asset and ticker selection |
| **Simulation Controls** | Monthly: `$100`–`$100,000`<br>Horizon: `0.5`–`50.0` Years | Interactive slider simulation bounds |
| **Rate Limit** | `30 req / 60s` | IP-based serverless API throttle ceiling |
| **Live Market Symbols** | `8` | Real-time S&P 500, Nasdaq 100, Nifty 50, Sensex, Gold, BTC, ETH, INR/USD |
| **RLS Policies** | `3` | SELECT, INSERT, DELETE isolation policies on Supabase |

---

## 🛠️ Architecture & Tech Stack

```
┌─────────────────────────────────────────────────────────┐
│              NexVest React 19 Client                    │
│   (Vite, TypeScript, Tailwind CSS, Recharts, Context)   │
└──────────────┬────────────────────────────┬─────────────┘
               │                            │
               ▼                            ▼
  ┌─────────────────────────┐   ┌─────────────────────────┐
  │ Vercel API (/api/chat)  │   │ Supabase PostgreSQL DB  │
  │ Google Gemini 2.0/1.5   │   │  (Row-Level Security &  │
  │ Rate Limiting & Sentry  │   │  localStorage Fallback) │
  └─────────────────────────┘   └─────────────────────────┘
```

* **Frontend Framework:** React 19.2, TypeScript 5.8, Vite 8.0
* **Styling & UI:** Tailwind CSS 4.3, FontAwesome 6.4
* **Data Visualization:** Recharts 3.5 (Area charts, Pie charts with dynamic hover states)
* **Real-time Market Data:** TradingView Ticker Tape & Timeline Widgets
* **AI Engine:** Google Gen AI SDK (`@google/genai` 1.31+)
* **Database & Authentication:** Supabase (`@supabase/supabase-js` 2.108+) with PostgreSQL RLS
* **Observability:** Sentry 10.57, PostHog 1.386 analytics
* **Serverless Backend:** Vercel Node Runtime (`@vercel/node` 5.5+)

---

## 🔒 Security & Content Security Policy (CSP)

NexVest implements production-grade security headers configured in `vercel.json`:

```json
{
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com https://s3.tradingview.com https://*.tradingview.com; worker-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com; img-src 'self' data: https:; frame-src 'self' https://www.tradingview-widget.com https://s.tradingview.com https://*.tradingview.com; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.ingest.us.sentry.io https://*.sentry.io https://*.tradingview.com wss://*.tradingview.com; frame-ancestors 'none';",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload"
}
```

---

## 🚀 Getting Started

### Prerequisites
* Node.js 18.0 or higher
* npm 9.0 or higher

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/NagasaiBathula/NexVest.git
   cd NexVest
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set up Environment Variables:**
   Create a `.env` file in the root directory:
   ```env
   VITE_SUPABASE_URL=https://your-supabase-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   GEMINI_API_KEY=your-google-gemini-api-key
   SENTRY_DSN=your-sentry-dsn
   ```

4. **Run the local development server:**
   ```bash
   npm run dev
   ```

5. **Build for production:**
   ```bash
   npm run build
   ```

---

## 📄 Database Schema (Supabase SQL)

To create the required PostgreSQL table and security policies in Supabase:

```sql
CREATE TABLE IF NOT EXISTS advisor_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    plan_data JSONB NOT NULL
);

ALTER TABLE advisor_history ADD COLUMN IF NOT EXISTS plan_data JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE advisor_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own advisor history" ON advisor_history FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own advisor history" ON advisor_history FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own advisor history" ON advisor_history FOR DELETE USING (auth.uid() = user_id);
```

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
