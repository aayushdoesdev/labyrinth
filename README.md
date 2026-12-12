# Labyrinth

A personal money tracker, built for one person. It shows your main balance, this month's income and spending, how the month is going against your usual pace, cash in hand, what's due soon, a forecast of your balance over the next 90 days, recurring bills and EMIs, things you buy in packs (protein, coffee) and charts of where your money goes.

Built with Next.js 16, Drizzle ORM on Neon Postgres, shadcn/ui (restyled) and Recharts. Amounts are in ₹ and dates follow Asia/Kolkata.

## Setup

1. **Create a Neon database.** In Neon, create a project, open **Connect** and copy the *pooled* connection string.
2. **Create `.env.local`** from the example:
   ```bash
   cp .env.example .env.local
   ```
   - `DATABASE_URL`: the Neon string from step 1.
   - `APP_PIN_HASH`: run `npm run hash-pin -- 482913` (use your own 4–8 digit PIN) and paste the output.
   - `SESSION_SECRET`: run `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` and paste the output.
3. **Create the tables:**
   ```bash
   npm install
   npm run db:migrate
   ```
4. **Add starting data.** Pick one:
   ```bash
   npm run seed              # a Main and a Cash account plus default categories
   npm run seed -- --demo    # the same, plus 4 months of sample entries, EMIs, subscriptions and protein
   npm run seed -- --reset   # wipe everything first (combine with the options above)
   ```
5. **Run it:**
   ```bash
   npm run dev
   ```
   Open http://localhost:3000 and enter your PIN.

After seeding, open **Accounts** and set each account's current balance. The app works out the opening balance from that.

### Demo account

To show the app to someone without showing your money, enter **0000** on the lock screen. That opens a demo account with about 4 months of sample data that the app builds in memory, dated relative to today. It never reads or writes your database. Visitors can look around every page, but saving is turned off and CSV export is unavailable. A strip at the top of every page says it's the demo.

The demo PIN is set in `src/lib/session.ts` (`DEMO_PIN`). To use a different one without changing code, set `DEMO_PIN_HASH` (from `npm run hash-pin -- <pin>`). If your own PIN is the same as the demo PIN, your PIN wins.

### Try it offline (no Neon)

For a throwaway local database, set `DATABASE_URL="pglite:./.pglite"` in `.env.local`, then run:

```bash
npm run seed -- --migrate --demo
npm run dev
```

A pglite database refuses to start in production unless `ALLOW_PGLITE=1` is set.

## How it works

- **Main balance** is the total of every account with "Count in main balance" on. Cash has its own card. Withdrawing from an ATM is a *Move* (a transfer) from Main to Cash.
- **Recurring items** (salary, rent, Claude Pro, EMIs) show up as *due* and need a tap on **Paid** or **Received**. Until you tap, they only count in the forecast. You can skip a single occurrence from the row's ⋯ menu without pausing the rule. EMIs show progress, for example "11 of 24".
- **Planned items** are one-off future entries. To make one, switch on "Plan for later" in the add sheet. Tap **Done** when it actually happens.
- **Packs** track consumables. Enter the pack size, the price and how much you use per day or week. Labyrinth shows the cost per unit, the run-out date and when to buy again, and adds restocks to the forecast. **Bought a pack** logs the expense and refills the count.
- **Outlook** shows your *projected balance* (your balance once everything still pending this month has gone through), your *goals*, a 6-month chart and a *month by month* breakdown with each month's start, money in, money out, end and lowest point. Tap a plan's name to move or delete it.
- **Usual spending** is your average day-to-day spending (food, transport, shopping) over the last 90 days, leaving out bills, pack restocks and the priciest 5% of days. Forecasts on Home, Plan and Outlook include it, so they don't look rosier than they are. Switch it off from the toggle above the Plan or Outlook chart.
- **Goals** are things you're saving up for, like a ₹20,000 guitar by February. Each goal shows how much you've put aside, how much to put aside each month, and whether your forecast covers the purchase without your balance going below zero. The purchase appears in the forecast on its date. **Bought it** logs the expense and closes the goal. The goals table is created automatically the first time it's used, so no migration is needed (running `npm run db:migrate` is still safe).
- **Try a purchase** on the Outlook page lets you see what a purchase (or extra income) would do before saving anything. Every number on the page updates straight away. Keep it as a plan with one tap, or close the panel to throw it away.
- **This month** on Home shows what the month should leave you with: from your balance on the 1st to where the forecast says you'll end (counting bills, plans, goals and usual spending). Below that, your day-to-day spending so far is compared with your usual pace for this point in the month, with a daily amount to finish the month on your usual.
- Press **N** on desktop to add an entry. Export everything as CSV from Settings.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build and serve |
| `npm test` | Unit tests for money, dates, recurrence, packs, forecast, outlook, usual spending, goals and insights |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate Next's route types, then type-check |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Browse the database |
| `npm run hash-pin -- <pin>` | Hash a new PIN |

## Deploying

Deploy to Vercel or any host that runs Node, and set the same three environment variables there. The PIN gate protects every page and every action, and the session lasts 30 days. Use **Lock** to sign out.
