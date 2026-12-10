require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const db = require("./db");
const payments = require("./payments");
const auth = require("./auth");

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

app.use(express.json({ limit: "12mb" }));
app.use(express.urlencoded({ extended: true, limit: "12mb" }));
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

app.get("/api/site-data", (req, res) => {
  res.json({
    settings: db.getSiteSettings(),
    gallery: db.getGalleryItems(),
    events: db.getEntertainmentEvents(),
    packages: db.getCelebrationPackages()
  });
});

app.get("/api/settings", (req, res) => {
  res.json({ settings: db.getSiteSettings() });
});

app.get("/api/gallery", (req, res) => {
  res.json({ items: db.getGalleryItems() });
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

// ---------------- Admin Dashboard APIs ----------------

app.post("/api/admin/login", (req, res) => {
  const { password } = req.body || {};
  if (!auth.verifyPassword(password)) {
    return res.status(401).json({ error: "Incorrect admin password." });
  }
  const token = auth.signAdminToken();
  res.json({ token });
});

app.get("/api/admin/overview", auth.requireAdmin, (req, res) => {
  res.json({
    settings: db.getSiteSettings(),
    gallery: db.getGalleryItems(),
    events: db.getEntertainmentEvents(),
    packages: db.getCelebrationPackages(),
    bookings: db.getAllBookings(),
    inquiries: db.getAllInquiries()
  });
});

app.put("/api/admin/settings", auth.requireAdmin, (req, res) => {
  const settings = db.updateSiteSettings(req.body || {});
  res.json({ settings });
});

app.post("/api/admin/gallery", auth.requireAdmin, (req, res) => {
  try {
    const { title, category, eventDate, location, description, imageDataUrl, imageUrl } = req.body || {};
    if (!title || !category) {
      return res.status(400).json({ error: "Please enter an event title and category." });
    }
    const item = db.addGalleryItem({
      title,
      category,
      eventDate,
      location,
      description,
      imageDataUrl,
      imageUrl
    });
    res.status(201).json({ item });
  } catch (err) {
    res.status(400).json({ error: err.message || "Could not upload event photo." });
  }
});

app.delete("/api/admin/gallery/:id", auth.requireAdmin, (req, res) => {
  const ok = db.deleteGalleryItem(req.params.id);
  if (!ok) return res.status(404).json({ error: "Gallery item not found." });
  res.json({ deleted: true });
});

app.post("/api/admin/events", auth.requireAdmin, (req, res) => {
  try {
    const { title, date, venue } = req.body || {};
    if (!title || !date || !venue) {
      return res.status(400).json({ error: "Event title, date, and venue are required." });
    }
    const event = db.addEntertainmentEvent(req.body);
    res.status(201).json({ event });
  } catch (err) {
    res.status(400).json({ error: err.message || "Could not create entertainment event." });
  }
});

app.delete("/api/admin/events/:id", auth.requireAdmin, (req, res) => {
  const ok = db.deleteEntertainmentEvent(req.params.id);
  if (!ok) return res.status(404).json({ error: "Event not found." });
  res.json({ deleted: true });
});

app.put("/api/admin/packages/:id", auth.requireAdmin, (req, res) => {
  try {
    const updated = db.updateCelebrationPackage(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: "Package not found." });
    res.json({ pkg: updated });
  } catch (err) {
    res.status(400).json({ error: err.message || "Could not update package." });
  }
});

app.patch("/api/admin/inquiries/:id", auth.requireAdmin, (req, res) => {
  const updated = db.updateInquiryStatus(req.params.id, req.body?.status || "contacted");
  if (!updated) return res.status(404).json({ error: "Inquiry not found." });
  res.json({ inquiry: updated });
});

app.listen(PORT, () => {
  console.log(`Bloomstar server running at ${BASE_URL}`);
});
