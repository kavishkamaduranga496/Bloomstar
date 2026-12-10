require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const db = require("./db");
const payments = require("./payments");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const BASE_URL = process.env.APP_BASE_URL || `http://localhost:${PORT}`;

app.use(cors());

// Stripe webhook requires the raw request body before express.json() parses it.
app.post("/api/payments/stripe-webhook", express.raw({ type: "application/json" }), (req, res) => {
  const secretKey = process.env.STRIPE_SECRET_KEY || "";
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || "";

  if (!secretKey || !webhookSecret || webhookSecret.startsWith("whsec_your_")) {
    return res.status(400).send("Stripe webhook not configured");
  }

  const Stripe = require("stripe");
  const stripe = new Stripe(secretKey);
  const sig = req.headers["stripe-signature"];

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const bookingId = session.metadata?.bookingId;
    if (bookingId) {
      db.markBookingPaid(bookingId, `STRIPE:${session.id}`);
    }
  }

  res.json({ received: true });
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    paymentMode: process.env.PAYMENT_MODE || "sandbox",
    payhereConfigured: Boolean(
      process.env.PAYHERE_MERCHANT_ID && !process.env.PAYHERE_MERCHANT_ID.startsWith("your_")
    ),
    stripeConfigured: Boolean(
      process.env.STRIPE_SECRET_KEY && !process.env.STRIPE_SECRET_KEY.startsWith("sk_test_your_")
    )
  });
});

app.get("/api/events", (req, res) => {
  res.json({ events: db.getEntertainmentEvents() });
});

app.get("/api/packages", (req, res) => {
  res.json({ packages: db.getCelebrationPackages() });
});

app.get("/api/bookings/:bookingId", (req, res) => {
  const booking = db.getBookingById(req.params.bookingId);
  if (!booking) {
    return res.status(404).json({ error: "Booking not found. Please verify your booking ID." });
  }
  res.json({ booking });
});

app.post("/api/payments/create-checkout", async (req, res) => {
  try {
    const {
      eventId,
      tierId,
      quantity,
      customerName,
      customerEmail,
      customerPhone,
      preferredProvider
    } = req.body;

    if (!eventId || !tierId || !customerName || !customerEmail || !customerPhone) {
      return res.status(400).json({ error: "Please fill in all required attendee details." });
    }

    const provider = preferredProvider || process.env.PAYMENT_MODE || "sandbox";

    const booking = db.createPendingBooking({
      eventId,
      tierId,
      quantity: Number(quantity) || 1,
      customerName,
      customerEmail,
      customerPhone,
      paymentProvider: provider
    });

    if (provider === "payhere") {
      const payhereData = payments.buildPayHereCheckout(booking, BASE_URL);
      if (payhereData) {
        return res.json({ mode: "payhere", booking, payhere: payhereData });
      }
    }

    if (provider === "stripe") {
      const session = await payments.createStripeCheckoutSession(booking, BASE_URL);
      if (session) {
        return res.json({ mode: "stripe", booking, checkoutUrl: session.url });
      }
    }

    // Fallback to Sandbox Test Checkout if live merchant keys are not yet set in .env
    const confirmedBooking = db.markBookingPaid(booking.bookingId, "SANDBOX_TEST_PASS");
    return res.json({
      mode: "sandbox",
      booking: confirmedBooking,
      note: "Completed via Sandbox Test Mode. Add PayHere or Stripe keys to .env for live card processing."
    });
  } catch (err) {
    res.status(400).json({ error: err.message || "Could not create ticket checkout." });
  }
});

// PayHere server-to-server payment notification webhook
app.post("/api/payments/payhere-notify", (req, res) => {
  const isValid = payments.verifyPayHereSignature(req.body);
  if (!isValid) {
    return res.status(400).send("Invalid PayHere signature");
  }

  const { order_id, status_code, payment_id } = req.body;
  if (String(status_code) === "2") {
    db.markBookingPaid(order_id, `PAYHERE:${payment_id || "OK"}`);
  } else if (Number(status_code) < 0) {
    db.markBookingFailed(order_id, `PayHere status code ${status_code}`);
  }

  res.status(200).send("OK");
});

app.post("/api/inquiries", (req, res) => {
  try {
    const {
      eventType,
      eventDate,
      guestCount,
      venuePreference,
      budgetRange,
      decorStyle,
      customerName,
      customerEmail,
      customerPhone,
      notes
    } = req.body;

    if (!eventType || !eventDate || !customerName || !customerEmail || !customerPhone) {
      return res.status(400).json({ error: "Please complete all required event inquiry fields." });
    }

    const inquiry = db.createEventInquiry({
      eventType,
      eventDate,
      guestCount,
      venuePreference: venuePreference || "To Be Decided",
      budgetRange: budgetRange || "Custom Quote",
      decorStyle: decorStyle || "Luxury Bespoke",
      customerName,
      customerEmail,
      customerPhone,
      notes
    });

    res.status(201).json({ inquiry });
  } catch (err) {
    res.status(400).json({ error: err.message || "Could not save event inquiry." });
  }
});

app.listen(PORT, () => {
  console.log(`Bloomstar server running at ${BASE_URL}`);
});
