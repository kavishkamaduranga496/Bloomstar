const crypto = require("crypto");

function md5Upper(value) {
  return crypto.createHash("md5").update(value).digest("hex").toUpperCase();
}

function buildPayHereCheckout(booking, baseUrl) {
  const merchantId = process.env.PAYHERE_MERCHANT_ID || "";
  const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET || "";
  const currency = process.env.PAYHERE_CURRENCY || "LKR";
  const isSandbox = String(process.env.PAYHERE_SANDBOX || "true") === "true";

  if (!merchantId || !merchantSecret || merchantId.startsWith("your_")) {
    return null;
  }

  const amountFormatted = Number(booking.totalLkr).toFixed(2);
  const hashedSecret = md5Upper(merchantSecret);
  const hash = md5Upper(`${merchantId}${booking.bookingId}${amountFormatted}${currency}${hashedSecret}`);

  const [firstName, ...rest] = booking.customerName.split(" ");
  const lastName = rest.join(" ") || "Guest";

  return {
    actionUrl: isSandbox
      ? "https://sandbox.payhere.lk/pay/checkout"
      : "https://www.payhere.lk/pay/checkout",
    fields: {
      merchant_id: merchantId,
      return_url: `${baseUrl}/entertainment.html?booking=${encodeURIComponent(booking.bookingId)}&status=success`,
      cancel_url: `${baseUrl}/entertainment.html?booking=${encodeURIComponent(booking.bookingId)}&status=cancelled`,
      notify_url: `${baseUrl}/api/payments/payhere-notify`,
      order_id: booking.bookingId,
      items: `${booking.eventTitle} - ${booking.tierName} (x${booking.quantity})`,
      currency,
      amount: amountFormatted,
      first_name: firstName,
      last_name: lastName,
      email: booking.customerEmail,
      phone: booking.customerPhone,
      address: "Sri Lanka",
      city: "Colombo",
      country: "Sri Lanka",
      hash
    }
  };
}

function verifyPayHereSignature(payload) {
  const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET || "";
  if (!merchantSecret) return false;

  const { merchant_id, order_id, payhere_amount, payhere_currency, status_code, md5sig } = payload;
  if (!merchant_id || !order_id || !payhere_amount || !payhere_currency || !status_code || !md5sig) {
    return false;
  }

  const hashedSecret = md5Upper(merchantSecret);
  const localSig = md5Upper(
    `${merchant_id}${order_id}${payhere_amount}${payhere_currency}${status_code}${hashedSecret}`
  );

  return localSig === String(md5sig).toUpperCase();
}

async function createStripeCheckoutSession(booking, baseUrl) {
  const secretKey = process.env.STRIPE_SECRET_KEY || "";
  if (!secretKey || secretKey.startsWith("sk_test_your_")) {
    return null;
  }

  const Stripe = require("stripe");
  const stripe = new Stripe(secretKey);
  const currency = (process.env.STRIPE_CURRENCY || "usd").toLowerCase();

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: booking.customerEmail,
    line_items: [
      {
        price_data: {
          currency,
          product_data: {
            name: `${booking.eventTitle} — ${booking.tierName}`,
            description: `${booking.quantity} ticket(s) • ${booking.eventDate} at ${booking.eventVenue}`
          },
          unit_amount: Math.round((booking.totalUsd / booking.quantity) * 100)
        },
        quantity: booking.quantity
      }
    ],
    metadata: {
      bookingId: booking.bookingId
    },
    success_url: `${baseUrl}/entertainment.html?booking=${encodeURIComponent(
      booking.bookingId
    )}&status=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/entertainment.html?booking=${encodeURIComponent(
      booking.bookingId
    )}&status=cancelled`
  });

  return session;
}

module.exports = {
  buildPayHereCheckout,
  verifyPayHereSignature,
  createStripeCheckoutSession
};
