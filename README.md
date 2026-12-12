# Labyrinth

A personal money tracker, built for one person. It shows your main balance, this month's income and spending, cash in hand, what's due soon, a forecast of your balance over the next 90 days, recurring bills and EMIs, things you buy in packs (protein, coffee) and charts of where your money goes.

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

### Demo account (optional)

To show the app to someone without showing your money, set `DEMO_PIN_HASH` (run `npm run hash-pin -- 0000` with the PIN you want for the demo, and paste the output into `.env.local` and your host's settings). Entering that PIN on the lock screen opens a demo account. It shows about 4 months of sample data that the app builds in memory, dated relative to today. It never reads or writes your database. Visitors can look around every page, but saving is turned off and CSV export is unavailable. A strip at the top of every page says it's the demo. To turn it off, remove the variable. If the demo PIN is the same as yours, your PIN wins.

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
- **Outlook** shows two things. *Projected balance* is your balance once everything still pending this month has gone through: income you haven't received yet, bills and plans you haven't paid, and anything overdue. *Month by month* walks that forward 6 months, with each month's start, money in, money out, end and lowest point. To check whether a big purchase fits, add it as a plan in that month (for example, a ₹20,000 guitar in February) and every month after it updates. Tap a plan's name to move or delete it.
- **Safe to spend** is your main balance minus the bills already due before your next income, divided by the days until that income.
- Press **N** on desktop to add an entry. Export everything as CSV from Settings.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build and serve |
| `npm test` | Unit tests for money, dates, recurrence, packs, forecast, outlook and insights |
| `npm run lint` | ESLint |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Browse the database |
| `npm run hash-pin -- <pin>` | Hash a new PIN |

## Deploying

Deploy to Vercel or any host that runs Node, and set the same three environment variables there. The PIN gate protects every page and every action, and the session lasts 30 days. Use **Lock** to sign out.
