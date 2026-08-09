# NexVest — AI-Powered Investment Advisor

NexVest is a fintech web application that helps users build personalized investment plans using risk scoring, portfolio allocation, compound growth simulation, and Gemini-powered financial explanations.

It is designed for users who want a simple way to answer:
- How much should I invest?
- What asset mix fits my risk profile?
- How will my portfolio grow over time?
- Why is the AI recommending this strategy?

---

## Why this project matters

Most investment tools are either too generic or too complex. NexVest simplifies personal finance planning by combining:
- a structured risk engine
- portfolio allocation logic
- inflation-adjusted projections
- AI-generated financial guidance
- authenticated plan history storage

This makes the app useful as both a product prototype and a strong portfolio project for software engineering, AI, and fintech roles.

---

## Key features

### 1) Investment planning engine
- Collects user inputs such as age, income, savings, investment horizon, goals, currency, and risk tolerance
- Calculates a **risk score on a 10–95 scale**
- Uses a **50-point base score**
- Classifies users into **3 investor types**:
  - Conservative
  - Moderate
  - Aggressive
- Generates portfolio allocation across **3 asset buckets**:
  - Equity
  - Debt
  - Gold

### 2) AI-powered advisor
- Uses Google Gemini to generate investment explanations
- Supports AI-driven reasoning for portfolio recommendations
- Includes a Gemini-backed advisor chat experience
- Uses backend validation and rate limiting for safer API usage

### 3) Wealth simulation
- Projects future corpus growth over time
- Compares projected portfolio value against savings account growth
- Uses **12% equity**, **7% debt**, and **8% gold** return assumptions
- Uses a **6% inflation rate** to show real purchasing power
- Shows a **3.5% savings benchmark** for comparison

### 4) Portfolio recommendations
- Recommends ETF and stock options based on investor type and currency
- Supports multiple currency contexts, including:
  - `$`
  - `₹`
  - `€`
  - `£`
  - `¥`

### 5) Authenticated history and persistence
- Stores advisor plans in Supabase
- Uses row-level security to isolate user records
- Supports editing, deleting, and revisiting past plans

### 6) Export and reporting
- Exports plan summaries as `.txt`
- Exports history as `.csv`
- Includes print-friendly styles for sharing reports

### 7) User experience
- Responsive dashboard with charts and interactive controls
- Dark mode support
- Protected routes for authenticated views
- Analytics and error monitoring via PostHog and Sentry

---

## Quantified implementation details

These numbers are directly traceable to the codebase:

- **Risk score range:** `10–95`
- **Base risk score:** `50`
- **Investor categories:** `3`
- **Portfolio asset buckets:** `3`
- **Return assumptions:** `12% equity`, `7% debt`, `8% gold`
- **Inflation assumption:** `6%`
- **Savings benchmark:** `3.5%`
- **AI modes:** `3` (`explain`, `suggest`, `chat`)
- **Export formats:** `2` (`TXT`, `CSV`)
- **RLS policies:** `3` (`SELECT`, `INSERT`, `DELETE`)
- **Portfolio options in dashboard:** `3` (`ETFs`, `Stocks`, `Debt & Gold`)
- **Currency support:** `5` symbols (`$`, `₹`, `€`, `£`, `¥`)
- **Form sections in advisor flow:** `3`
- **Simulated range values:** monthly investment slider `100–100000`, time horizon slider `0.5–50 years`

---

## Tech stack

- **Frontend:** React 19, TypeScript, Vite
- **Routing:** React Router v7
- **Styling:** Tailwind CSS v4, PostCSS
- **Charts:** Recharts
- **AI:** Google Gemini (`@google/genai`)
- **Database/Auth:** Supabase
- **Serverless backend:** Vercel functions
- **Observability:** Sentry, PostHog

---

## Architecture

NexVest follows a client + serverless + persistence architecture:

- The React client handles onboarding, advisor inputs, dashboard rendering, and history views
- The `/api/chat` serverless function handles Gemini-powered AI responses
- Supabase stores authenticated user data and advisor history
- Row-level security ensures users only access their own records
- Charts and simulations present financial projections in a visual way

---

## Getting started

### Prerequisites
- Node.js 18+
- npm

### Install dependencies
```bash
npm install
