let allEvents = [];
let activeCategory = "All";
let selectedEvent = null;
let selectedTier = null;

async function loadEntertainmentPage() {
  const statusBanner = document.getElementById("modeStatusBanner");
  const siteData = await BloomstarApp.fetchSiteData();
  BloomstarApp.applyBrandSettings(siteData.settings);
  allEvents = siteData.events || [];

  if (window.BloomstarSupabase?.isConfigured()) {
    if (statusBanner) {
      statusBanner.classList.remove("offline");
      statusBanner.innerHTML = `
        <span><strong>Live Cloud Ticketing Active:</strong> Festivals &amp; ticket bookings sync directly with Supabase Cloud.</span>
        <a href="#ticketLookupSection" class="btn btn-outline btn-sm">Verify Existing Ticket</a>
      `;
    }
  } else if (BloomstarApp.isBackendAvailable) {
    if (statusBanner) {
      statusBanner.classList.remove("offline");
      statusBanner.innerHTML = `
        <span><strong>Live Backend Connected:</strong> Payment mode is <code>${
          BloomstarApp.health?.paymentMode || "sandbox"
        }</code>. Bookings are stored in the server database.</span>
        <a href="#ticketLookupSection" class="btn btn-outline btn-sm">Verify Existing Ticket</a>
      `;
    }
  } else if (statusBanner) {
    statusBanner.classList.add("offline");
    statusBanner.innerHTML = `
      <span>${
        window.location.hostname.endsWith("github.io")
          ? "<strong>Instant Sandbox Ticketing Active:</strong> Select any festival or carnival pass below to preview checkout &amp; generate your digital E-Ticket."
          : "<strong>Static Preview Mode:</strong> Start the Node.js server (<code>npm start</code>) or connect Supabase for cloud storage. You can still test Sandbox E-Tickets right here!"
      }</span>
      <a href="#ticketLookupSection" class="btn btn-outline btn-sm">Verify Ticket</a>
    `;
  }

  renderCategoryFilters();
  renderEventsGrid();
  setupModalEvents();
  setupTicketLookup();
  handleRedirectStatus();
}

function renderCategoryFilters() {
  const container = document.getElementById("entertainmentFilters");
  if (!container) return;

  const categories = ["All", "Music Festival", "Carnival", "Concert"];
  container.innerHTML = categories
    .map(
      (cat) => `
      <button type="button" class="filter-btn ${
        cat === activeCategory ? "active-pink" : ""
      }" data-category="${cat}">${cat}</button>
    `
    )
    .join("");

  container.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.dataset.category;
      renderCategoryFilters();
      renderEventsGrid();
    });
  });
}

function renderEventsGrid() {
  const grid = document.getElementById("eventsGrid");
  if (!grid) return;

  const filtered =
    activeCategory === "All"
      ? allEvents
      : allEvents.filter((evt) => evt.category === activeCategory);

  grid.innerHTML = filtered
    .map((evt) => {
      const lowestPrice = Math.min(...evt.tiers.map((t) => t.priceLkr));
      return `
        <article class="card">
          <div class="card-media">
            <img src="${evt.image}" alt="${evt.title}" />
            <span class="card-badge">${evt.badge}</span>
          </div>
          <div class="card-body">
            <div class="card-meta">${evt.category} • ${BloomstarApp.formatDate(evt.date)}</div>
            <h3>${evt.title}</h3>
            <p>${evt.description}</p>
            <ul class="feature-list">
              <li>${evt.venue} (${evt.time})</li>
              ${(evt.highlights || []).map((h) => `<li>${h}</li>`).join("")}
            </ul>
            <div class="card-footer">
              <div class="price-block">
                <span>Tickets from</span>
                <strong>${BloomstarApp.formatLkr(lowestPrice)}</strong>
              </div>
              <button type="button" class="btn btn-entertainment btn-sm book-ticket-btn" data-event-id="${
                evt.id
              }">
                Book Tickets
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  grid.querySelectorAll(".book-ticket-btn").forEach((btn) => {
    btn.addEventListener("click", () => openBookingModal(btn.dataset.eventId));
  });
}

function openBookingModal(eventId) {
  selectedEvent = allEvents.find((e) => e.id === eventId);
  if (!selectedEvent) return;

  selectedTier = selectedEvent.tiers[0];

  document.getElementById("modalEventTitle").textContent = selectedEvent.title;
  document.getElementById("modalEventMeta").textContent = `${BloomstarApp.formatDate(
    selectedEvent.date
  )} • ${selectedEvent.time} • ${selectedEvent.venue}`;

  document.getElementById("checkoutFormStep").style.display = "block";
  document.getElementById("eTicketStep").style.display = "none";
  document.getElementById("checkoutError").textContent = "";
  document.getElementById("ticketQuantity").value = "1";

  renderTierOptions();
  updateCheckoutSummary();

  document.getElementById("bookingModal").classList.add("open");
}

function renderTierOptions() {
  const container = document.getElementById("tierOptions");
  if (!container || !selectedEvent) return;

  container.innerHTML = selectedEvent.tiers
    .map(
      (tier) => `
      <div class="tier-option ${
        selectedTier && selectedTier.id === tier.id ? "selected" : ""
      }" data-tier-id="${tier.id}">
        <div>
          <strong>${tier.name}</strong>
          <div style="font-size: 0.8rem; color: var(--text-secondary);">
            ${tier.remaining} passes remaining
          </div>
        </div>
        <div style="text-align: right;">
          <strong>${BloomstarApp.formatLkr(tier.priceLkr)}</strong>
          <div style="font-size: 0.78rem; color: var(--text-muted);">~$${tier.priceUsd} USD</div>
        </div>
      </div>
    `
    )
    .join("");

  container.querySelectorAll(".tier-option").forEach((el) => {
    el.addEventListener("click", () => {
      selectedTier = selectedEvent.tiers.find((t) => t.id === el.dataset.tierId);
      renderTierOptions();
      updateCheckoutSummary();
    });
  });
}

function updateCheckoutSummary() {
  if (!selectedTier) return;
  const qty = Math.max(1, Math.min(10, Number(document.getElementById("ticketQuantity").value) || 1));
  const subtotalLkr = selectedTier.priceLkr * qty;
  const feeLkr = Math.round(subtotalLkr * 0.05);
  const totalLkr = subtotalLkr + feeLkr;

  const subtotalUsd = selectedTier.priceUsd * qty;
  const totalUsd = Number((subtotalUsd * 1.05).toFixed(2));

  document.getElementById("summaryTier").textContent = `${selectedTier.name} × ${qty}`;
  document.getElementById("summarySubtotal").textContent = BloomstarApp.formatLkr(subtotalLkr);
  document.getElementById("summaryFee").textContent = BloomstarApp.formatLkr(feeLkr);
  document.getElementById("summaryTotal").textContent = `${BloomstarApp.formatLkr(
    totalLkr
  )} (~$${totalUsd} USD)`;
}

function setupModalEvents() {
  const modal = document.getElementById("bookingModal");
  const closeBtn = document.getElementById("closeModalBtn");
  const qtyInput = document.getElementById("ticketQuantity");
  const form = document.getElementById("ticketCheckoutForm");

  if (closeBtn) {
    closeBtn.addEventListener("click", () => modal.classList.remove("open"));
  }
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.remove("open");
  });
  qtyInput.addEventListener("input", updateCheckoutSummary);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById("checkoutError");
    const submitBtn = document.getElementById("confirmPayBtn");
    errorEl.textContent = "";

    const payload = {
      eventId: selectedEvent.id,
      tierId: selectedTier.id,
      quantity: Number(qtyInput.value) || 1,
      customerName: document.getElementById("customerName").value.trim(),
      customerEmail: document.getElementById("customerEmail").value.trim(),
      customerPhone: document.getElementById("customerPhone").value.trim(),
      preferredProvider: document.getElementById("paymentProvider").value
    };

    submitBtn.disabled = true;
    submitBtn.textContent = "Processing...";

    try {
      if (BloomstarApp.isBackendAvailable) {
        const res = await fetch("/api/payments/create-checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Checkout failed");

        if (data.mode === "payhere" && data.payhere) {
          submitPayHereForm(data.payhere);
          return;
        }
        if (data.mode === "stripe" && data.checkoutUrl) {
          window.location.href = data.checkoutUrl;
          return;
        }
        if (data.booking) {
          BloomstarApp.saveLocalBooking(data.booking);
          showETicket(data.booking, data.note);
          await loadEventsRefresh();
        }
      } else {
        const subtotalLkr = selectedTier.priceLkr * payload.quantity;
        const totalLkr = subtotalLkr + Math.round(subtotalLkr * 0.05);
        const totalUsd = Number((selectedTier.priceUsd * payload.quantity * 1.05).toFixed(2));
        const bookingId = `BLM-${Date.now().toString(36).toUpperCase()}`;

        const bookingRecord = {
          bookingId,
          eventId: selectedEvent.id,
          eventTitle: selectedEvent.title,
          eventDate: selectedEvent.date,
          eventTime: selectedEvent.time,
          eventVenue: selectedEvent.venue,
          tierId: selectedTier.id,
          tierName: selectedTier.name,
          quantity: payload.quantity,
          totalLkr,
          totalUsd,
          customerName: payload.customerName,
          customerEmail: payload.customerEmail,
          customerPhone: payload.customerPhone,
          paymentProvider: payload.preferredProvider,
          paymentStatus: "paid",
          eTicketCode: `ETKT-${bookingId}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
          createdAt: new Date().toISOString()
        };

        if (window.BloomstarSupabase?.isConfigured()) {
          await BloomstarSupabase.createBooking(bookingRecord);
          BloomstarApp.saveLocalBooking(bookingRecord);
          showETicket(
            bookingRecord,
            "Booking saved in Supabase Cloud! Present your Booking ID or Gate Scan Code at the entrance."
          );
        } else {
          BloomstarApp.saveLocalBooking(bookingRecord);
          showETicket(
            bookingRecord,
            "Generated in Static Preview Mode. Run the Node.js backend to connect live PayHere / Stripe keys."
          );
        }
      }
    } catch (err) {
      errorEl.textContent = err.message;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Complete Ticket Booking";
    }
  });
}

function submitPayHereForm(payhere) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = payhere.actionUrl;
  Object.entries(payhere.fields).forEach(([key, val]) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = key;
    input.value = val;
    form.appendChild(input);
  });
  document.body.appendChild(form);
  form.submit();
}

function showETicket(booking, note = "") {
  document.getElementById("checkoutFormStep").style.display = "none";
  const step = document.getElementById("eTicketStep");
  step.style.display = "block";

  document.getElementById("eticketContent").innerHTML = `
    <div class="eticket-card">
      <div style="display:flex; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-bottom:14px;">
        <span class="division-tag tag-entertainment" style="margin:0;">Confirmed E-Ticket</span>
        <span style="font-size:0.84rem; color:var(--gold); font-weight:700;">Booking #${booking.bookingId}</span>
      </div>
      <h3 style="font-size:1.45rem; margin-bottom:6px;">${booking.eventTitle}</h3>
      <p style="color:var(--text-secondary); font-size:0.9rem; margin-bottom:14px;">
        ${BloomstarApp.formatDate(booking.eventDate)} • ${booking.eventTime}<br/>
        ${booking.eventVenue}
      </p>
      <div class="summary-box" style="margin:12px 0;">
        <div class="summary-row"><span>Guest Name</span><strong>${booking.customerName}</strong></div>
        <div class="summary-row"><span>Pass Tier</span><strong>${booking.tierName} × ${booking.quantity}</strong></div>
        <div class="summary-row"><span>Payment Status</span><strong style="color:var(--success); text-transform:uppercase;">${booking.paymentStatus}</strong></div>
        <div class="summary-row total"><span>Total Paid</span><span>${BloomstarApp.formatLkr(booking.totalLkr)}</span></div>
      </div>
      <div class="eticket-code-box">
        GATE SCAN CODE: ${booking.eTicketCode || booking.bookingId}
      </div>
      ${
        note
          ? `<p style="margin-top:12px; font-size:0.8rem; color:var(--text-secondary);">${note}</p>`
          : ""
      }
    </div>
    <div style="display:flex; gap:12px; margin-top:16px; flex-wrap:wrap;">
      <button type="button" class="btn btn-gold btn-sm" onclick="window.print()">Print / Save PDF Pass</button>
      <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('bookingModal').classList.remove('open')">Done</button>
    </div>
  `;
}

async function loadEventsRefresh() {
  if (!BloomstarApp.isBackendAvailable) return;
  try {
    const res = await fetch("/api/events");
    const data = await res.json();
    allEvents = data.events || allEvents;
    renderEventsGrid();
  } catch {
    // Keep existing list
  }
}

function setupTicketLookup() {
  const form = document.getElementById("ticketLookupForm");
  const resultBox = document.getElementById("ticketLookupResult");
  if (!form || !resultBox) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("lookupBookingId").value.trim();
    if (!id) return;

    resultBox.innerHTML = `<p style="color:var(--text-secondary);">Searching for booking...</p>`;
    let booking = null;

    if (window.BloomstarSupabase?.isConfigured()) {
      booking = await BloomstarSupabase.lookupBooking(id);
    }

    if (!booking && BloomstarApp.isBackendAvailable) {
      try {
        const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`);
        if (res.ok) {
          const data = await res.json();
          booking = data.booking;
        }
      } catch {
        booking = null;
      }
    }

    if (!booking) {
      booking = BloomstarApp.getLocalBooking(id);
    }

    if (!booking) {
      resultBox.innerHTML = `<p style="color:var(--danger);">No ticket found for ID <strong>${id}</strong>.</p>`;
      return;
    }

    resultBox.innerHTML = `
      <div class="eticket-card" style="margin-top:16px;">
        <strong>${booking.eventTitle}</strong> — ${booking.tierName} (×${booking.quantity})<br/>
        <span style="color:var(--text-secondary); font-size:0.88rem;">
          Guest: ${booking.customerName} • Status: <strong style="color:var(--success); text-transform:uppercase;">${booking.paymentStatus}</strong>
        </span>
        <div class="eticket-code-box" style="margin-top:10px;">
          ${booking.eTicketCode || "Awaiting Payment Confirmation"}
        </div>
      </div>
    `;
  });
}

async function handleRedirectStatus() {
  const params = new URLSearchParams(window.location.search);
  const bookingId = params.get("booking");
  const status = params.get("status");
  if (!bookingId || !status) return;

  if (status === "cancelled") {
    alert(`Payment for booking ${bookingId} was cancelled.`);
    return;
  }

  if (status === "success" && BloomstarApp.isBackendAvailable) {
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}`);
      if (res.ok) {
        const { booking } = await res.json();
        document.getElementById("checkoutFormStep").style.display = "none";
        document.getElementById("bookingModal").classList.add("open");
        showETicket(
          booking,
          booking.paymentStatus === "paid"
            ? "Payment confirmed! Present this pass at the event gate."
            : "Payment submitted. Waiting for gateway confirmation webhook."
        );
      }
    } catch {
      // Ignore if unreachable
    }
  }
}

document.addEventListener("DOMContentLoaded", loadEntertainmentPage);
