const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { INITIAL_SEED } = require("./seed");

const DATA_DIR = path.join(__dirname, "..", "data");
const DB_PATH = path.join(DATA_DIR, "database.json");
const UPLOADS_DIR = path.join(__dirname, "..", "public", "uploads");

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(INITIAL_SEED, null, 2), "utf8");
  }
}

function readDb() {
  ensureDirectories();
  const raw = fs.readFileSync(DB_PATH, "utf8");
  const parsed = JSON.parse(raw);

  // Backfill newly added collections when upgrading an existing database.json
  let migrated = false;
  if (!parsed.siteSettings) {
    parsed.siteSettings = INITIAL_SEED.siteSettings;
    migrated = true;
  }
  if (!Array.isArray(parsed.galleryItems)) {
    parsed.galleryItems = INITIAL_SEED.galleryItems;
    migrated = true;
  }
  if (migrated) {
    writeDb(parsed);
  }
  return parsed;
}

function writeDb(data) {
  ensureDirectories();
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tempPath, DB_PATH);
}

function getSiteSettings() {
  return readDb().siteSettings;
}

function updateSiteSettings(patch) {
  const db = readDb();
  const allowedKeys = [
    "brandName",
    "tagline",
    "heroEyebrow",
    "heroTitle",
    "heroSubtitle",
    "phone",
    "whatsapp",
    "email",
    "address",
    "instagramUrl",
    "facebookUrl"
  ];
  for (const key of allowedKeys) {
    if (patch[key] !== undefined) {
      db.siteSettings[key] = String(patch[key]).trim();
    }
  }
  writeDb(db);
  return db.siteSettings;
}

function getGalleryItems() {
  return readDb().galleryItems;
}

function saveBase64Image(dataUrl) {
  const match = String(dataUrl || "").match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
  if (!match) {
    throw new Error("Unsupported image format. Please upload a PNG, JPG, or WEBP photo.");
  }
  const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > 8 * 1024 * 1024) {
    throw new Error("Image exceeds the 8 MB limit after compression.");
  }

  ensureDirectories();
  const filename = `gallery-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  const fullPath = path.join(UPLOADS_DIR, filename);
  fs.writeFileSync(fullPath, buffer);
  return `uploads/${filename}`;
}

function addGalleryItem({ title, category, eventDate, location, description, imageDataUrl, imageUrl }) {
  const db = readDb();
  let finalImageUrl = (imageUrl || "").trim();

  if (imageDataUrl) {
    finalImageUrl = saveBase64Image(imageDataUrl);
  }
  if (!finalImageUrl) {
    throw new Error("Please select an image file or provide an image URL.");
  }

  const item = {
    id: `gal-${Date.now().toString(36)}-${crypto.randomBytes(2).toString("hex")}`,
    title: title.trim(),
    category: category.trim(),
    eventDate: eventDate || new Date().toISOString().slice(0, 10),
    location: (location || "Sri Lanka").trim(),
    description: (description || "").trim(),
    imageUrl: finalImageUrl,
    createdAt: new Date().toISOString()
  };

  db.galleryItems.unshift(item);
  writeDb(db);
  return item;
}

function deleteGalleryItem(id) {
  const db = readDb();
  const index = db.galleryItems.findIndex((item) => item.id === id);
  if (index === -1) return false;

  const [removed] = db.galleryItems.splice(index, 1);
  writeDb(db);

  if (removed.imageUrl && removed.imageUrl.startsWith("uploads/")) {
    const filePath = path.join(__dirname, "..", "public", removed.imageUrl);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
  return true;
}

function getEntertainmentEvents() {
  return readDb().entertainmentEvents;
}

function addEntertainmentEvent(payload) {
  const db = readDb();
  const event = {
    id: `evt-${Date.now().toString(36)}`,
    title: payload.title.trim(),
    category: payload.category || "Music Festival",
    date: payload.date,
    time: payload.time || "5:00 PM – 11:30 PM",
    venue: payload.venue.trim(),
    image: payload.imageDataUrl
      ? saveBase64Image(payload.imageDataUrl)
      : payload.image || "images/entertainment-festival.svg",
    badge: payload.badge || "Upcoming Show",
    description: (payload.description || "").trim(),
    highlights: Array.isArray(payload.highlights)
      ? payload.highlights
      : String(payload.highlights || "Live Entertainment, Food Stalls")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
    tiers: Array.isArray(payload.tiers) && payload.tiers.length
      ? payload.tiers
      : [
          {
            id: "general",
            name: "General Admission",
            priceLkr: Number(payload.generalPriceLkr) || 3500,
            priceUsd: Math.max(5, Math.round((Number(payload.generalPriceLkr) || 3500) / 300)),
            remaining: Number(payload.generalCapacity) || 250
          },
          {
            id: "vip",
            name: "VIP Lounge Pass",
            priceLkr: Number(payload.vipPriceLkr) || 9500,
            priceUsd: Math.max(10, Math.round((Number(payload.vipPriceLkr) || 9500) / 300)),
            remaining: Number(payload.vipCapacity) || 80
          }
        ]
  };
  db.entertainmentEvents.unshift(event);
  writeDb(db);
  return event;
}

function deleteEntertainmentEvent(id) {
  const db = readDb();
  const before = db.entertainmentEvents.length;
  db.entertainmentEvents = db.entertainmentEvents.filter((e) => e.id !== id);
  if (db.entertainmentEvents.length === before) return false;
  writeDb(db);
  return true;
}

function getCelebrationPackages() {
  return readDb().celebrationPackages;
}

function updateCelebrationPackage(id, patch) {
  const db = readDb();
  const pkg = db.celebrationPackages.find((p) => p.id === id);
  if (!pkg) return null;

  if (patch.title !== undefined) pkg.title = String(patch.title).trim();
  if (patch.startingPriceLkr !== undefined) {
    pkg.startingPriceLkr = Number(patch.startingPriceLkr) || pkg.startingPriceLkr;
  }
  if (patch.description !== undefined) pkg.description = String(patch.description).trim();
  if (patch.imageDataUrl) {
    pkg.image = saveBase64Image(patch.imageDataUrl);
  }

  writeDb(db);
  return pkg;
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

function getAllBookings() {
  return [...readDb().ticketBookings].reverse();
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

function getAllInquiries() {
  return [...readDb().eventInquiries].reverse();
}

function updateInquiryStatus(inquiryId, status) {
  const db = readDb();
  const inquiry = db.eventInquiries.find((i) => i.inquiryId === inquiryId);
  if (!inquiry) return null;
  inquiry.status = status;
  writeDb(db);
  return inquiry;
}

module.exports = {
  getSiteSettings,
  updateSiteSettings,
  getGalleryItems,
  addGalleryItem,
  deleteGalleryItem,
  getEntertainmentEvents,
  addEntertainmentEvent,
  deleteEntertainmentEvent,
  getCelebrationPackages,
  updateCelebrationPackage,
  getEventById,
  createPendingBooking,
  markBookingPaid,
  markBookingFailed,
  getBookingById,
  getAllBookings,
  createEventInquiry,
  getAllInquiries,
  updateInquiryStatus
};
