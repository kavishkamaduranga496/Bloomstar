let allPackages = [];
let activeCelebrationCategory = "All";

async function loadCelebrationsPage() {
  const siteData = await BloomstarApp.fetchSiteData();
  BloomstarApp.applyBrandSettings(siteData.settings);
  allPackages = siteData.packages || [];

  const params = new URLSearchParams(window.location.search);
  const requestedType = params.get("type");
  const eventTypeSelect = document.getElementById("inqEventType");
  if (requestedType && eventTypeSelect) {
    eventTypeSelect.value = requestedType;
  }

  renderPackageFilters();
  renderPackagesGrid();
  setupInquiryForm();
}

function renderPackageFilters() {
  const container = document.getElementById("celebrationFilters");
  if (!container) return;

  const categories = ["All", "Wedding", "Birthday", "Anniversary", "Corporate", "Baby Shower"];
  container.innerHTML = categories
    .map(
      (cat) => `
      <button type="button" class="filter-btn ${
        cat === activeCelebrationCategory ? "active" : ""
      }" data-category="${cat}">${cat}</button>
    `
    )
    .join("");

  container.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCelebrationCategory = btn.dataset.category;
      renderPackageFilters();
      renderPackagesGrid();
    });
  });
}

function renderPackagesGrid() {
  const grid = document.getElementById("packagesGrid");
  if (!grid) return;

  const filtered =
    activeCelebrationCategory === "All"
      ? allPackages
      : allPackages.filter((pkg) => pkg.category === activeCelebrationCategory);

  grid.innerHTML = filtered
    .map(
      (pkg) => `
      <article class="card">
        <div class="card-media">
          <img src="${pkg.image}" alt="${pkg.title}" />
          <span class="card-badge">${pkg.category}</span>
        </div>
        <div class="card-body">
          <div class="card-meta">Full Planning & Luxury Styling</div>
          <h3>${pkg.title}</h3>
          <p>${pkg.description}</p>
          <ul class="feature-list">
            ${pkg.inclusions.map((item) => `<li>${item}</li>`).join("")}
          </ul>
          <div class="card-footer">
            <div class="price-block">
              <span>Packages starting from</span>
              <strong>${BloomstarApp.formatLkr(pkg.startingPriceLkr)}</strong>
            </div>
            <button type="button" class="btn btn-gold btn-sm select-package-btn" data-category="${
              pkg.category
            }">
              Request Quote
            </button>
          </div>
        </div>
      </article>
    `
    )
    .join("");

  grid.querySelectorAll(".select-package-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const eventTypeSelect = document.getElementById("inqEventType");
      if (eventTypeSelect) {
        eventTypeSelect.value = btn.dataset.category;
      }
      document.getElementById("consultationFormSection")?.scrollIntoView({ behavior: "smooth" });
    });
  });
}

function setupInquiryForm() {
  const form = document.getElementById("eventInquiryForm");
  const feedback = document.getElementById("inquiryFeedback");
  if (!form || !feedback) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById("submitInquiryBtn");
    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting...";

    const payload = {
      eventType: document.getElementById("inqEventType").value,
      eventDate: document.getElementById("inqDate").value,
      guestCount: document.getElementById("inqGuests").value,
      venuePreference: document.getElementById("inqVenue").value,
      budgetRange: document.getElementById("inqBudget").value,
      decorStyle: document.getElementById("inqStyle").value,
      customerName: document.getElementById("inqName").value,
      customerEmail: document.getElementById("inqEmail").value,
      customerPhone: document.getElementById("inqPhone").value,
      notes: document.getElementById("inqNotes").value
    };

    try {
      let inquiry;
      if (window.BloomstarSupabase?.isConfigured()) {
        inquiry = {
          inquiryId: `INQ-${Date.now().toString(36).toUpperCase()}`,
          ...payload,
          status: "received"
        };
        await BloomstarSupabase.createInquiry(inquiry);
      } else if (BloomstarApp.isBackendAvailable) {
        const res = await fetch("/api/inquiries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not submit inquiry");
        inquiry = data.inquiry;
      } else {
        inquiry = {
          inquiryId: `INQ-${Date.now().toString(36).toUpperCase()}`,
          ...payload,
          status: "received (preview)"
        };
        BloomstarApp.saveLocalInquiry(inquiry);
      }

      feedback.innerHTML = `
        <div class="status-banner" style="margin-top:20px; margin-bottom:0;">
          <div>
            <strong>Consultation Request Confirmed!</strong> (Ref: <code>${inquiry.inquiryId}</code>)<br/>
            <span style="color:var(--text-secondary);">
              Thank you, ${inquiry.customerName}. Our ${inquiry.eventType} styling team will contact you at ${inquiry.customerPhone} within 24 hours.
            </span>
          </div>
        </div>
      `;
      form.reset();
    } catch (err) {
      feedback.innerHTML = `<p style="color:var(--danger); margin-top:16px;">${err.message}</p>`;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Request Event Consultation";
    }
  });
}

document.addEventListener("DOMContentLoaded", loadCelebrationsPage);
