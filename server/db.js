const fs = require("fs");
const path = require("path");
const { INITIAL_SEED } = require("./seed");

const DATA_DIR = path.join(__dirname, "..", "data");
const DB_PATH = path.join(DATA_DIR, "database.json");

function ensureDatabase() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(INITIAL_SEED, null, 2), "utf8");
  }
}

function readDb() {
  ensureDatabase();
  const raw = fs.readFileSync(DB_PATH, "utf8");
  return JSON.parse(raw);
}

function writeDb(data) {
  ensureDatabase();
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tempPath, DB_PATH);
}

function getEntertainmentEvents() {
  return readDb().entertainmentEvents;
}

function getCelebrationPackages() {
  return readDb().celebrationPackages;
}

function getEventById(eventId) {
  return readDb().entertainmentEvents.find((evt) => evt.id === eventId) || null;
}

function createPendingBooking({
  eventId,
  tierId,
  quantity,
  customerName,
  customerEmail,
  customerPhone,
  paymentProvider
}) {
  const db = readDb();
  const event = db.entertainmentEvents.find((e) => e.id === eventId);
  if (!event) {
    throw new Error("Selected event was not found.");
  }
  const tier = event.tiers.find((t) => t.id === tierId);
  if (!tier) {
    throw new Error("Selected ticket tier was not found.");
  }
  if (quantity < 1 || quantity > 10) {
    throw new Error("Ticket quantity must be between 1 and 10.");
  }
  if (tier.remaining < quantity) {
    throw new Error(`Only ${tier.remaining} tickets remaining for ${tier.name}.`);
  }

  const bookingId = `BLM-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .substring(2, 6)
    .toUpperCase()}`;

  const subtotalLkr = tier.priceLkr * quantity;
  const serviceFeeLkr = Math.round(subtotalLkr * 0.05);
  const totalLkr = subtotalLkr + serviceFeeLkr;

  const subtotalUsd = tier.priceUsd * quantity;
  const serviceFeeUsd = Number((subtotalUsd * 0.05).toFixed(2));
  const totalUsd = Number((subtotalUsd + serviceFeeUsd).toFixed(2));

  const booking = {
    bookingId,
    eventId: event.id,
    eventTitle: event.title,
    eventDate: event.date,
    eventTime: event.time,
    eventVenue: event.venue,
    tierId: tier.id,
    tierName: tier.name,
    quantity,
    totalLkr,
    totalUsd,
    customerName: customerName.trim(),
    customerEmail: customerEmail.trim(),
    customerPhone: customerPhone.trim(),
    paymentProvider,
    paymentStatus: "pending",
    eTicketCode: null,
    createdAt: new Date().toISOString()
  };

  db.ticketBookings.push(booking);
  writeDb(db);
  return booking;
}

function markBookingPaid(bookingId, providerReference = "") {
  const db = readDb();
  const booking = db.ticketBookings.find((b) => b.bookingId === bookingId);
  if (!booking) {
    return null;
  }

  if (booking.paymentStatus !== "paid") {
    const event = db.entertainmentEvents.find((e) => e.id === booking.eventId);
    const tier = event?.tiers.find((t) => t.id === booking.tierId);
    if (tier && tier.remaining >= booking.quantity) {
      tier.remaining -= booking.quantity;
    }

    booking.paymentStatus = "paid";
    booking.paidAt = new Date().toISOString();
    booking.providerReference = providerReference || "VERIFIED";
    booking.eTicketCode = `ETKT-${booking.bookingId}-${Math.random()
      .toString(36)
      .substring(2, 7)
      .toUpperCase()}`;
    writeDb(db);
  }

  return booking;
}

function markBookingFailed(bookingId, reason = "Payment declined or cancelled") {
  const db = readDb();
  const booking = db.ticketBookings.find((b) => b.bookingId === bookingId);
  if (!booking) return null;
  if (booking.paymentStatus === "pending") {
    booking.paymentStatus = "failed";
    booking.failureReason = reason;
    writeDb(db);
  }
  return booking;
}

function getBookingById(bookingId) {
  const db = readDb();
  return db.ticketBookings.find((b) => b.bookingId === bookingId) || null;
}

function createEventInquiry({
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
}) {
  const db = readDb();
  const inquiryId = `INQ-${Date.now().toString(36).toUpperCase()}`;
  const inquiry = {
    inquiryId,
    eventType,
    eventDate,
    guestCount: Number(guestCount) || 0,
    venuePreference: venuePreference.trim(),
    budgetRange,
    decorStyle: decorStyle.trim(),
    customerName: customerName.trim(),
    customerEmail: customerEmail.trim(),
    customerPhone: customerPhone.trim(),
    notes: (notes || "").trim(),
    status: "received",
    createdAt: new Date().toISOString()
  };

  db.eventInquiries.push(inquiry);
  writeDb(db);
  return inquiry;
}

module.exports = {
  getEntertainmentEvents,
  getCelebrationPackages,
  getEventById,
  createPendingBooking,
  markBookingPaid,
  markBookingFailed,
  getBookingById,
  createEventInquiry
};
