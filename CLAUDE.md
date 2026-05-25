# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Dev server on http://localhost:3000 (hot reload)
npm run build        # Production build
npm run start        # Serve production build (run build first)
npm run typecheck    # TypeScript check without emitting
npm run lint         # ESLint

# If npm fails with EACCES (root-owned cache files):
sudo chown -R 501:20 ~/.npm   # one-time fix
# or workaround without sudo:
npm install --cache /tmp/sb-npm-cache
```

The SQLite database is created automatically at `./data/splitbuddy.db` on first server start.

## Architecture

### Stack
- **Next.js 15** App Router, React 19, TypeScript
- **SQLite** via `better-sqlite3` — synchronous, WAL mode, foreign keys on
- **Tailwind CSS v3** — dark-mode only, custom design tokens in `tailwind.config.ts`
- **Claude Vision API** (`claude-sonnet-4-6`) via `@anthropic-ai/sdk` for receipt OCR
- **`ANTHROPIC_API_KEY`** must be set in `.env` — Next.js loads it automatically server-side

### Request flow

```
Client → Next.js API route → lib/* (pure functions) → SQLite
```

All API routes use the `handle()` wrapper from `lib/api.ts`, which maps thrown error messages (`'UNAUTHORIZED'`, `'FORBIDDEN'`, `'NOT_FOUND'`) to the correct HTTP status codes. Auth is enforced by calling `requireUser()` at the top of each handler.

### Auth
Cookie-based email sessions — no passwords. `loginOrCreate(email, name)` upserts a user and writes a 30-day `sb_session` cookie. `requireUser()` validates the cookie and throws `'UNAUTHORIZED'` if missing or expired.

### Database (`lib/db.ts`)
Singleton `getDb()` — never call `new Database()` directly. Schema is applied via `migrate()` on first connection using `CREATE TABLE IF NOT EXISTS`, so it is safe to call repeatedly. All IDs use prefixed nanoid strings (`u_`, `g_`, `b_`, `bi_`, etc.) from `lib/ids.ts`.

Key tables: `users`, `sessions`, `groups`, `group_members`, `bills`, `bill_items`, `item_shares`, `settlements`.

`item_shares` stores weighted ownership per item — the default weight is `1`. Costs split proportionally by weight within each item. Extras (tax/tip/fees) are split either proportionally to each participant's item subtotal or equally among all participants (`extras_split_mode` column on `bills`).

### Balance computation (`lib/balances.ts`)
`computeGroupBalances(groupId)` — iterates every bill, computes per-user contributions via `computeBillContributions()`, then adds settlement offsets. Positive `net` = others owe this user. `simplifyDebts()` uses a greedy pairing algorithm to minimise the number of transfers.

### Receipt scanning (`lib/scan.ts`, `app/api/scan/route.ts`, `lib/image-client.ts`)
Upload pipeline:
1. **Client** (`lib/image-client.ts`): detects HEIC by MIME type *or* file extension (iOS Safari sometimes sends `type = ""`), converts via the `heic-to` dynamic import (lazy — only loaded for HEIC), then downscales to max 2000px longest side and re-encodes as JPEG 0.85 quality using Canvas.
2. **Server** (`app/api/scan/route.ts`): validates size (max 9MB), sniffs MIME by magic bytes (rejects anything not JPEG/PNG/WebP/GIF).
3. **`scanReceipt()`** (`lib/scan.ts`): sends base64 image to Claude with a strict system prompt, strips any markdown fences from the response, parses JSON, and normalises fields.

### CSS conventions
All custom utility classes (`.input`, `.btn`, `.btn-primary`, `.card`, `.chip`, etc.) **must** be defined inside `@layer components { }` in `app/globals.css`. This is critical — rules outside `@layer` are emitted after all Tailwind utilities and will override inline utility classes like `w-24`. The Tailwind design token names match the keys in `tailwind.config.ts` (e.g. `bg-bg-subtle`, `text-text-muted`, `border-border`, `text-brand`).

### Key lib modules
| File | Purpose |
|---|---|
| `lib/db.ts` | DB singleton, schema, TypeScript types |
| `lib/auth.ts` | Session cookie logic |
| `lib/groups.ts` | Group/member CRUD |
| `lib/bills.ts` | Bill + item + share CRUD |
| `lib/balances.ts` | Balance computation and debt simplification |
| `lib/settlements.ts` | Settlement creation |
| `lib/scan.ts` | Claude Vision OCR |
| `lib/image-client.ts` | Client-side HEIC→JPEG + downscale (browser only) |
| `lib/currencies.ts` | `COMMON_CURRENCIES` list + `isSupportedCurrency()` |
| `lib/api.ts` | `handle()`, `ok()`, `err()` response helpers |
| `lib/format.ts` | Currency formatting helpers |
