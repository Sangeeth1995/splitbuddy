# SplitBuddy

> Scan a receipt → tap who got what → see who owes whom. No more calculator.

A Splitwise-style expense splitting app built for iPhone users. Snap a photo of any receipt and Claude Vision automatically extracts every item and price. Assign each item to whoever ordered it — including combinations like "me and John" — and let the app figure out the maths.

## Features

- **Receipt scanning** — upload a photo (JPEG, PNG, HEIC from iPhone) and Claude Vision extracts item names, prices, tax, and tip automatically
- **Per-item ownership** — assign any item to any combination of people in the group; supports weighted shares
- **Running balances** — see your net position across all bills at a glance
- **Debt simplification** — greedy algorithm minimises the number of transfers needed
- **One-tap settlements** — record a payment to clear a debt
- **Group currency picker** — per-group currency with locale-aware default on create
- **Mobile-first dark UI** — responsive, clean, works great on iPhone Safari

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router) + React 19 + TypeScript |
| Styling | Tailwind CSS v3 — dark-mode only |
| Database | SQLite via `better-sqlite3` (WAL mode, FK on) |
| OCR | Anthropic Claude Vision (`claude-sonnet-4-6`) |
| Auth | Cookie-based email sessions (no passwords) |
| Image prep | Client-side HEIC→JPEG conversion + 2000px downscale before upload |

## Prerequisites

- Node.js 18+
- An [Anthropic API key](https://console.anthropic.com/) (for receipt scanning)

## Setup

```bash
# 1. Clone the repo
git clone https://github.com/Sangeeth1995/splitbuddy.git
cd splitbuddy

# 2. Install dependencies
npm install

# 3. Add your Anthropic API key
cp .env.example .env
# Edit .env and paste your key: ANTHROPIC_API_KEY=sk-ant-...

# 4. Start the dev server
npm run dev
# → http://localhost:3000
```

The SQLite database and schema are created automatically at `./data/splitbuddy.db` on first request — no migration step needed.

## Usage

1. **Sign in** — enter your name and email to create a session (no password needed)
2. **Create a group** — give it a name and pick a currency; share the 6-character code with friends
3. **Join a group** — enter the 6-character invite code
4. **Add a bill**
   - Tap **📷 Scan receipt** to upload a photo — items are extracted automatically
   - Or tap **+ Add item** to enter manually
   - Toggle who owns each item; any combination works (e.g. "me and John", "John and Clare")
   - Set how tax/tip/fees are split: proportionally or equally
   - Choose who paid
5. **Balances** — the top of each group page shows simplified debts ("Bob pays Alex £16.67")
6. **Settle** — tap Settle on any transfer to record the payment and clear the balance

## Development

```bash
npm run dev        # Dev server with hot reload on port 3000
npm run build      # Production build
npm run start      # Serve production build (run build first)
npm run typecheck  # TypeScript type check
npm run lint       # ESLint
```

## Project structure

```
app/
  page.tsx                  # Login / landing
  groups/page.tsx           # Group list
  groups/[id]/page.tsx      # Group detail (bills + balances)
  api/                      # REST endpoints
    auth/                   # Login, logout
    groups/                 # Create, join, update, list members
    bills/                  # Create, fetch, delete
    scan/                   # Receipt OCR endpoint
components/
  NewBillForm.tsx           # Main bill editor with scan + per-item assignment
  BalancesView.tsx          # Net balances + simplified transfers + settle
  GroupHeader.tsx           # Group info + invite form + currency picker
  BillDetail.tsx            # Per-item breakdown for a past bill
  BillList.tsx              # List of bills in a group
lib/
  db.ts                     # SQLite singleton + schema migrations + TS types
  auth.ts                   # loginOrCreate, requireUser, logout
  groups.ts / bills.ts      # CRUD helpers
  balances.ts               # computeGroupBalances + simplifyDebts
  scan.ts                   # Claude Vision OCR
  image-client.ts           # HEIC→JPEG + downscale (browser only)
  currencies.ts             # Supported currencies list
  format.ts                 # formatMoney, timeAgo, initials, avatar colour
```

## How the maths works

For each bill item:
```
portion per owner = (price × qty) × (owner_weight / total_weight_for_item)
```

Extras (tax + tip + fees) are distributed across all item participants — either proportionally to each person's item subtotal, or split equally. The payer's net balance increases by the sum of everyone else's contributions. Balances are aggregated across all bills and settlements, then simplified greedily.

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes (for scanning) | Anthropic API key — only read server-side |
| `DATABASE_PATH` | No | Override SQLite path (default: `./data/splitbuddy.db`) |

## License

MIT
