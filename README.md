# Bloomstar — Events, Decoration & Entertainment Ticketing

A complete dual-division event website and backend API for **Bloomstar**:

1. **Entertainment Division** (`public/entertainment.html`)
   - Music Festivals, Grand Carnivals, and Live Concerts
   - Interactive ticket tier selection, quantity calculation, and **Online Checkout** supporting **PayHere**, **Stripe**, and **Sandbox Test Mode**
   - Instant **Digital E-Ticket** generation and Booking ID lookup (`#ticketLookupSection`)

2. **Celebrations & Corporate Division** (`public/events.html`)
   - Weddings, Birthdays, Anniversaries, Corporate Events, and Baby Showers
   - Planning & luxury decoration packages + Consultation Request Form

---

## Project Folder Structure

```text
Bloomstar/
├── .env.example          # Template for secret payment keys (copy to .env)
├── .gitignore            # Protects secrets & node_modules from GitHub
├── package.json          # Node.js backend dependencies
├── server/
│   ├── index.js          # Express web server + REST APIs + webhooks
│   ├── db.js             # Local JSON database helper (data/database.json)
│   ├── seed.js           # Default festivals, ticket tiers & decor packages
│   └── payments.js       # PayHere MD5 signature & Stripe Checkout integration
└── public/
    ├── index.html        # Dual-division homepage
    ├── entertainment.html# Festivals, carnivals & ticket booking modal
    ├── events.html       # Weddings, birthdays, corporate & consultation form
    ├── css/styles.css    # Responsive luxury styling
    ├── js/               # Frontend logic (works both with backend & static preview)
    └── images/           # Custom vector artwork
```

---

## Step 1: Preview the Website Immediately (No Setup Needed)

Open `public/index.html` in Chrome or Edge. You can browse both divisions, filter events, test Sandbox E-Tickets, and submit inquiries in preview mode.

## Step 2: Run the Full Backend & Database Server

1. Install **Node.js (LTS)** from [https://nodejs.org](https://nodejs.org).
2. Open PowerShell inside the `Bloomstar` folder and install dependencies:
   ```powershell
   npm install
   ```
3. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
4. Start the server:
   ```powershell
   npm start
   ```
5. Visit `http://localhost:3000` in your browser.

## Step 3: Enable Live Online Payments (PayHere or Stripe)

Edit your `.env` file (never commit `.env` to GitHub):

- **For Sri Lanka (PayHere)**:
  Set `PAYMENT_MODE=payhere`, `PAYHERE_MERCHANT_ID`, and `PAYHERE_MERCHANT_SECRET`.
- **For International Cards (Stripe)**:
  Set `PAYMENT_MODE=stripe`, `STRIPE_SECRET_KEY`, and `STRIPE_WEBHOOK_SECRET`.

## Step 4: Upload to GitHub Using GitHub Desktop

1. Create a free account at [https://github.com](https://github.com).
2. Download and sign in to **GitHub Desktop** ([https://desktop.github.com](https://desktop.github.com)).
3. In GitHub Desktop: **File → Add Local Repository** → select `c:\Users\User\OneDrive\Documents\Bloomstar`.
4. Click **Create a repository** if prompted (ensure `.gitignore` stays in place so `.env` and `node_modules/` are never uploaded).
5. Enter a summary like `"Initial Bloomstar website and ticketing backend"`, click **Commit to main**, then click **Publish repository**.
