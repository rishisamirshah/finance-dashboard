# Finance Dashboard

A self-hosted personal finance dashboard you fully own. Connect your bank, see where your money goes, and keep all of your data on your own machine.

It's a single-user [Next.js](https://nextjs.org) app: one password to log in, your data in local JSON files, and an optional secure bank connection through [Teller](https://teller.io). No accounts, no third-party servers holding your transactions, no subscription.

## Features

- **Net-worth orb** — an at-a-glance, animated view of your total balance.
- **Spending & cash-flow visualizations** — category breakdowns and a Sankey diagram showing money in vs. money out.
- **Weekly budget & burn** — track this week's spending against your target, with no-spend-day and under-budget streaks.
- **Subscription scanner** — automatically surfaces recurring charges (streaming, gym, cloud, dev tools…) detected from your transactions.
- **Savings projections** — see where your balance is headed based on your income and spending.
- **Bank sync via Teller** — securely pull real account balances and transactions over mTLS.
- **Demo mode** — explore the whole dashboard with realistic sample data, no bank required.

## Try the demo

Want to see it before connecting anything? Clone the repo, install, and run it locally (steps below), then open:

```
http://localhost:3000/demo
```

The demo uses bundled sample data and needs no bank, no Teller account, and no configuration.

## Prerequisites

- **Node.js 20 or newer** and **npm** (`node --version` to check).
- A **free [Teller](https://teller.io) account** — only if you want to sync a real bank. You can skip this entirely and use demo mode or manual data.

## Quick start

```bash
# 1. Clone and install
git clone <your-fork-url> finance-dashboard
cd finance-dashboard
npm install

# 2. Configure (interactive — creates .env.local for you)
npm run setup

# 3. Run it
npm run dev
```

Then open **http://localhost:3000** and log in with the password you chose during setup.

The setup script asks for an app name, a login password, and (optionally) your Teller credentials, and auto-generates a secure session secret. Prefer to do it by hand? Copy `.env.example` to `.env.local` and fill it in instead.

To sync a real bank, add your Teller certificates (next section), then in the app go to **Settings → Connect bank**.

## Getting Teller credentials

[Teller](https://teller.io) is what securely connects the dashboard to your bank. The connection uses mutual TLS, so you'll download a client certificate and private key.

1. Sign up at **[teller.io](https://teller.io)** and create an **application** in the dashboard.
2. Choose an **environment**:
   - **`sandbox`** — connect to fake test banks with fake data. Great for trying things out.
   - **`development`** — connect your own real bank accounts (free, with a limited set of institutions).
   - **`production`** — full access to all institutions (requires approval from Teller).
3. Download your **`certificate.pem`** and **`private_key.pem`** from the application's certificate section.
4. Create a **`certs/`** folder at the root of this repo and place both files inside:

   ```
   finance-dashboard/
   └── certs/
       ├── certificate.pem
       └── private_key.pem
   ```

5. Set **`NEXT_PUBLIC_TELLER_APP_ID`** (your application id) and **`NEXT_PUBLIC_TELLER_ENV`** in `.env.local`. The setup script can do this for you.
6. Restart `npm run dev`, log in, and go to **Settings → Connect bank**.

See the [Teller docs](https://teller.io/docs) for more detail. The `certs/` folder is git-ignored, so your keys never get committed.

## Configuration

All configuration lives in `.env.local` (created by `npm run setup`, or copied from `.env.example`).

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `AUTH_PASSWORD` | Yes | `changeme` | The password you type on the login screen. Always set your own. |
| `JWT_SECRET` | Yes | — | Long random string used to sign your login session. `npm run setup` generates one. |
| `NEXT_PUBLIC_TELLER_APP_ID` | For bank sync | — | Your Teller application id. |
| `NEXT_PUBLIC_TELLER_ENV` | For bank sync | `sandbox` | Teller environment: `sandbox`, `development`, or `production`. |
| `TELLER_CERT_PATH` | For bank sync | `./certs/certificate.pem` | Path to your Teller mTLS certificate (PEM). |
| `TELLER_KEY_PATH` | For bank sync | `./certs/private_key.pem` | Path to your Teller mTLS private key (PEM). |
| `NEXT_PUBLIC_APP_NAME` | No | `Finance Dashboard` | Branding shown in the header and tab title. |
| `NEXT_PUBLIC_APP_SHORT` | No | derived | 2-character tag for the small logo badge. |
| `NEXT_PUBLIC_DATA_START_DATE` | No | — | `YYYY-MM-DD` floor; hides transactions older than this date. |

## How your data is stored

Your data lives in plain JSON files under **`src/data/`** on your own disk — `transactions.json`, `goals.json`, `subscriptions.json`, and friends. Nothing is sent to any server other than Teller (and only to fetch your accounts).

The repo ships small placeholder JSON files in `src/data/` (the build statically imports them, so they have to stay tracked). Once you connect a bank, your **real** synced transactions accumulate in those same files locally.

> **Privacy warning:** keep your fork and any deployment **private**, and never commit or push your real financial data. `.env.local` and `certs/` are already git-ignored; just don't add your real `src/data/*.json` to a public repo.

## Deploy (optional)

Running locally with `npm run dev` is the intended path, but a `Dockerfile` is included if you'd like to self-host it as a container.

- **Docker:** build the image and mount a volume at `/data`. On first boot the entrypoint seeds the volume from the bundled defaults and symlinks your data and certs to it so they survive restarts. You can supply Teller certs either by mounting them on the volume or via the base64 env vars (`TELLER_CERT_B64`, `TELLER_KEY_B64`, `TELLER_TOKENS_B64`) — see `docker-entrypoint.sh`.
- **Railway:** a `railway.toml` is provided. Add a Volume mounted at `/data` so your data and certs persist across redeploys.

Whatever you choose, keep the deployment private.

## Tech stack

- **[Next.js 16](https://nextjs.org)** (App Router) + **[React 19](https://react.dev)** + **[TypeScript](https://www.typescriptlang.org)**
- **[Tailwind CSS 4](https://tailwindcss.com)** with **[Radix UI](https://www.radix-ui.com)** / shadcn-style components
- **[Recharts](https://recharts.org)** for charts, **[Framer Motion](https://www.framer.com/motion/)** for animation
- **[Zod](https://zod.dev)** + **[React Hook Form](https://react-hook-form.com)** for forms and validation
- **[jose](https://github.com/panva/jose)** + **[bcryptjs](https://github.com/dcodeIO/bcrypt.js)** for password auth
- **[Teller](https://teller.io)** for bank connectivity over mTLS

## License

Released under the **MIT License** — do what you like; no warranty. If you publish your fork, add a `LICENSE` file with the MIT text.
