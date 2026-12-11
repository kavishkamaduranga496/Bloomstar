let adminToken = sessionStorage.getItem("bloomstar_admin_token") || "";
let adminOverview = null;
let selectedGalleryDataUrls = [];

function isSupabaseMode() {
  return Boolean(window.BloomstarSupabase?.isConfigured());
}

async function initAdminPage() {
  const banner = document.getElementById("adminModeBanner");
  const emailGroup = document.getElementById("adminEmailGroup");
  const emailInput = document.getElementById("adminEmailInput");

  if (window.BloomstarSupabase?.hasKeys?.()) {
    await BloomstarSupabase.ensureSdkLoaded();
  }

  if (isSupabaseMode()) {
    banner.classList.remove("offline");
    banner.innerHTML = `
      <span><strong>Supabase Cloud Connected:</strong> Photos upload directly to Supabase Storage and stay permanently online for all visitors!</span>
      <a href="gallery.html" class="btn btn-outline btn-sm">View Public Gallery</a>
    `;
    if (emailGroup && emailInput) {
      emailGroup.style.display = "flex";
      emailInput.required = true;
    }
  } else if (window.BloomstarSupabase?.hasKeys?.()) {
    banner.classList.add("offline");
    banner.innerHTML = `
      <span><strong>Supabase SDK Blocked or Offline:</strong> Could not load the Supabase script from CDN. Please check internet/adblocker and refresh.</span>
      <a href="gallery.html" class="btn btn-outline btn-sm">View Gallery</a>
    `;
    if (emailGroup && emailInput) {
      emailGroup.style.display = "flex";
      emailInput.required = true;
    }
  } else {
    if (emailGroup) emailGroup.style.display = "none";
    await BloomstarApp.checkBackendHealth();
    if (BloomstarApp.isBackendAvailable) {
      banner.classList.remove("offline");
      banner.innerHTML = `
        <span><strong>Server Connected:</strong> Uploaded photos and website edits save permanently to the server &amp; database for all visitors.</span>
        <a href="gallery.html" class="btn btn-outline btn-sm">View Public Gallery</a>
      `;
    } else {
      banner.classList.add("offline");
      banner.innerHTML = `
        <span><strong>Preview Mode (Supabase Keys Not Added Yet):</strong> Add your free Supabase URL &amp; Anon Key to <code>public/js/config.js</code> so uploaded photos save permanently online for all customers.</span>
        <a href="gallery.html" class="btn btn-outline btn-sm">View Gallery</a>
      `;
    }
  }

  setupTabs();
  setupLogin();
  setupForms();

  if (isSupabaseMode()) {
    const session = await BloomstarSupabase.getSession();
    if (session) {
      adminToken = session.access_token;
      await loadDashboardData();
    }
  } else if (adminToken) {
    await loadDashboardData();
  }
}

function setupTabs() {
  document.querySelectorAll(".admin-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".admin-tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".admin-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab)?.classList.add("active");
    });
  });
}

function setupLogin() {
  const form = document.getElementById("adminLoginForm");
  const errorEl = document.getElementById("adminLoginError");
  const logoutBtn = document.getElementById("adminLogoutBtn");

  logoutBtn.addEventListener("click", async () => {
    if (isSupabaseMode()) {
      await BloomstarSupabase.signOut();
    }
    adminToken = "";
    sessionStorage.removeItem("bloomstar_admin_token");
    document.getElementById("adminDashboardSection").style.display = "none";
    document.getElementById("adminLoginSection").style.display = "block";
    logoutBtn.style.display = "none";
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorEl.textContent = "";
    const email = document.getElementById("adminEmailInput")?.value.trim() || "";
    const password = document.getElementById("adminPasswordInput").value;

    if (isSupabaseMode()) {
      try {
        const session = await BloomstarSupabase.signIn(email, password);
        adminToken = session.access_token;
        await loadDashboardData();
      } catch (err) {
        errorEl.textContent = err.message;
      }
    } else if (BloomstarApp.isBackendAvailable) {
      try {
        const res = await fetch("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Login failed");
        adminToken = data.token;
        sessionStorage.setItem("bloomstar_admin_token", adminToken);
        await loadDashboardData();
      } catch (err) {
        errorEl.textContent = err.message;
      }
    } else {
      if (password !== "bloomstar-admin") {
        errorEl.textContent = "In preview mode, use the default password: bloomstar-admin";
        return;
      }
      adminToken = "preview-session";
      sessionStorage.setItem("bloomstar_admin_token", adminToken);
      await loadDashboardData();
    }
  });
}

async function adminFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
      ...(options.headers || {})
    }
  });
  const data = await res.json();
  if (res.status === 401) {
    adminToken = "";
    sessionStorage.removeItem("bloomstar_admin_token");
    document.getElementById("adminDashboardSection").style.display = "none";
    document.getElementById("adminLoginSection").style.display = "block";
    throw new Error("Session expired. Please sign in again.");
  }
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function loadDashboardData() {
  if (isSupabaseMode()) {
    try {
      adminOverview = await BloomstarSupabase.getAdminOverview();
    } catch (err) {
      alert(`Could not load Supabase data: ${err.message}`);
      return;
    }
  } else if (BloomstarApp.isBackendAvailable) {
    try {
      adminOverview = await adminFetch("/api/admin/overview");
    } catch {
      return;
    }
  } else {
    const site = await BloomstarApp.fetchSiteData();
    adminOverview = {
      settings: site.settings,
      gallery: site.gallery,
      events: site.events,
      packages: site.packages,
      bookings: BloomstarApp.getAllLocalBookings(),
      inquiries: BloomstarApp.getAllLocalInquiries()
    };
  }

  document.getElementById("adminLoginSection").style.display = "none";
  document.getElementById("adminDashboardSection").style.display = "block";
  document.getElementById("adminLogoutBtn").style.display = "inline-flex";

  renderGalleryList();
  renderEventsList();
  renderPackagesList();
  renderBookingsAndInquiries();
  populateSettingsForm();
}

function renderGalleryList() {
  const grid = document.getElementById("adminGalleryList");
  const items = adminOverview?.gallery || [];

  grid.innerHTML = items
    .map(
      (item) => `
      <article class="card">
        <div class="card-media">
          <img src="${item.imageUrl}" alt="${item.title}" />
          <span class="card-badge">${item.category}</span>
        </div>
        <div class="card-body">
          <div class="card-meta">${BloomstarApp.formatDate(item.eventDate)} • ${item.location}</div>
          <h3>${item.title}</h3>
          <p>${item.description || ""}</p>
          <div class="card-footer">
            <span style="font-size: 0.78rem; color: var(--text-muted);">${item.id}</span>
            <button type="button" class="btn-danger-sm delete-gal-btn" data-id="${item.id}" data-img="${
              item.imageUrl
            }">Delete Photo</button>
          </div>
        </div>
      </article>
    `
    )
    .join("");

  grid.querySelectorAll(".delete-gal-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Remove this photo from the public website gallery?")) return;
      const id = btn.dataset.id;
      const imageUrl = btn.dataset.img;
      if (isSupabaseMode()) {
        await BloomstarSupabase.deleteGalleryItem(id, imageUrl);
      } else if (BloomstarApp.isBackendAvailable) {
        await adminFetch(`/api/admin/gallery/${encodeURIComponent(id)}`, { method: "DELETE" });
      } else {
        const cms = BloomstarApp.getLocalOverrides();
        const current = cms.gallery || window.BLOOMSTAR_FALLBACK_DATA.galleryItems;
        cms.gallery = current.filter((g) => g.id !== id);
        BloomstarApp.saveLocalOverrides(cms);
      }
      await loadDashboardData();
    });
  });
}

function renderEventsList() {
  const grid = document.getElementById("adminEventsList");
  const events = adminOverview?.events || [];

  grid.innerHTML = events
    .map(
      (ev) => `
      <article class="card">
        <div class="card-media">
          <img src="${ev.image}" alt="${ev.title}" />
          <span class="card-badge">${ev.category}</span>
        </div>
        <div class="card-body">
          <div class="card-meta">${BloomstarApp.formatDate(ev.date)} • ${ev.venue}</div>
          <h3>${ev.title}</h3>
          <p>${ev.description}</p>
          <div class="card-footer">
            <strong>${ev.tiers.length} Ticket Tiers</strong>
            <button type="button" class="btn-danger-sm delete-ev-btn" data-id="${ev.id}">Remove</button>
          </div>
        </div>
      </article>
    `
    )
    .join("");

  grid.querySelectorAll(".delete-ev-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Delete this entertainment event?")) return;
      const id = btn.dataset.id;
      if (isSupabaseMode()) {
        await BloomstarSupabase.deleteEntertainmentEvent(id);
      } else if (BloomstarApp.isBackendAvailable) {
        await adminFetch(`/api/admin/events/${encodeURIComponent(id)}`, { method: "DELETE" });
      } else {
        const cms = BloomstarApp.getLocalOverrides();
        const current = cms.events || window.BLOOMSTAR_FALLBACK_DATA.entertainmentEvents;
        cms.events = current.filter((e) => e.id !== id);
        BloomstarApp.saveLocalOverrides(cms);
      }
      await loadDashboardData();
    });
  });
}

function renderPackagesList() {
  const container = document.getElementById("adminPackagesList");
  const packages = adminOverview?.packages || [];

  container.innerHTML = packages
    .map(
      (pkg) => `
      <form class="panel pkg-edit-form" data-id="${pkg.id}" style="padding: 20px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <span class="division-tag tag-celebrations" style="margin:0;">${pkg.category}</span>
          <button type="submit" class="btn btn-gold btn-sm">Save Changes</button>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Package Title</label>
            <input name="title" type="text" value="${pkg.title}" required />
          </div>
          <div class="form-group">
            <label>Starting Price (LKR)</label>
            <input name="startingPriceLkr" type="number" value="${pkg.startingPriceLkr}" required />
          </div>
          <div class="form-group full">
            <label>Description</label>
            <textarea name="description" rows="2" required>${pkg.description}</textarea>
          </div>
        </div>
      </form>
    `
    )
    .join("");

  container.querySelectorAll(".pkg-edit-form").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = form.dataset.id;
      const payload = {
        title: form.querySelector("[name='title']").value,
        startingPriceLkr: Number(form.querySelector("[name='startingPriceLkr']").value),
        description: form.querySelector("[name='description']").value
      };

      if (isSupabaseMode()) {
        await BloomstarSupabase.updateCelebrationPackage(id, payload);
      } else if (BloomstarApp.isBackendAvailable) {
        await adminFetch(`/api/admin/packages/${encodeURIComponent(id)}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        });
      } else {
        const cms = BloomstarApp.getLocalOverrides();
        const current = cms.packages || [...window.BLOOMSTAR_FALLBACK_DATA.celebrationPackages];
        cms.packages = current.map((p) => (p.id === id ? { ...p, ...payload } : p));
        BloomstarApp.saveLocalOverrides(cms);
      }

      alert("Package updated!");
      await loadDashboardData();
    });
  });
}

function renderBookingsAndInquiries() {
  const bookingsBody = document.getElementById("adminBookingsBody");
  const bookings = adminOverview?.bookings || [];
  bookingsBody.innerHTML = bookings.length
    ? bookings
        .map(
          (b) => `
          <tr>
            <td><code>${b.bookingId}</code></td>
            <td><strong>${b.eventTitle}</strong><br/><span style="color:var(--text-secondary)">${b.tierName} × ${b.quantity}</span></td>
            <td>${b.customerName}<br/><span style="color:var(--text-secondary)">${b.customerPhone}</span></td>
            <td>${BloomstarApp.formatLkr(b.totalLkr)}</td>
            <td style="color:var(--success); text-transform:uppercase; font-weight:700;">${b.paymentStatus}</td>
          </tr>
        `
        )
        .join("")
    : `<tr><td colspan="5" style="color:var(--text-secondary);">No ticket bookings recorded yet.</td></tr>`;

  const inquiriesBody = document.getElementById("adminInquiriesBody");
  const inquiries = adminOverview?.inquiries || [];
  inquiriesBody.innerHTML = inquiries.length
    ? inquiries
        .map(
          (inq) => `
          <tr>
            <td><code>${inq.inquiryId}</code></td>
            <td><strong>${inq.eventType}</strong><br/><span style="color:var(--text-secondary)">${inq.eventDate}</span></td>
            <td>${inq.customerName}<br/><span style="color:var(--text-secondary)">${inq.customerPhone} • ${inq.customerEmail}</span></td>
            <td>${inq.budgetRange}<br/><span style="color:var(--text-secondary)">${inq.guestCount} guests</span></td>
            <td>${inq.status}</td>
          </tr>
        `
        )
        .join("")
    : `<tr><td colspan="5" style="color:var(--text-secondary);">No event consultation inquiries yet.</td></tr>`;
}

function populateSettingsForm() {
  const s = adminOverview?.settings;
  if (!s) return;
  document.getElementById("setBrandName").value = s.brandName || "BLOOMSTAR";
  document.getElementById("setEyebrow").value = s.heroEyebrow || "";
  document.getElementById("setHeroTitle").value = s.heroTitle || "";
  document.getElementById("setHeroSubtitle").value = s.heroSubtitle || "";
  document.getElementById("setPhone").value = s.phone || "";
  document.getElementById("setWhatsapp").value = s.whatsapp || "";
  document.getElementById("setEmail").value = s.email || "";
  document.getElementById("setAddress").value = s.address || "";
}

function setupForms() {
  const galFileInput = document.getElementById("galFileInput");
  const galPreviewWrap = document.getElementById("galPreviewWrap");

  galFileInput?.addEventListener("change", async () => {
    selectedGalleryDataUrls = [];
    galPreviewWrap.innerHTML = "";
    const files = Array.from(galFileInput.files || []);
    for (const file of files) {
      const compressed = await BloomstarApp.compressImageFile(file);
      selectedGalleryDataUrls.push(compressed);
      const img = document.createElement("img");
      img.src = compressed;
      img.className = "upload-preview";
      img.style.display = "inline-block";
      img.style.marginRight = "10px";
      galPreviewWrap.appendChild(img);
    }
  });

  document.getElementById("galleryUploadForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const statusEl = document.getElementById("galUploadStatus");
    const btn = document.getElementById("galUploadBtn");
    if (!selectedGalleryDataUrls.length) {
      statusEl.textContent = "Please choose at least one photo file first.";
      return;
    }

    btn.disabled = true;
    statusEl.textContent = "Compressing & uploading photos...";

    try {
      const baseMeta = {
        title: document.getElementById("galTitle").value.trim(),
        category: document.getElementById("galCategory").value,
        eventDate: document.getElementById("galDate").value,
        location: document.getElementById("galLocation").value.trim(),
        description: document.getElementById("galDesc").value.trim()
      };

      for (let i = 0; i < selectedGalleryDataUrls.length; i++) {
        const title =
          selectedGalleryDataUrls.length > 1 ? `${baseMeta.title} (#${i + 1})` : baseMeta.title;
        if (isSupabaseMode()) {
          await BloomstarSupabase.addGalleryItem({
            ...baseMeta,
            title,
            imageDataUrl: selectedGalleryDataUrls[i]
          });
        } else if (BloomstarApp.isBackendAvailable) {
          await adminFetch("/api/admin/gallery", {
            method: "POST",
            body: JSON.stringify({
              ...baseMeta,
              title,
              imageDataUrl: selectedGalleryDataUrls[i]
            })
          });
        } else {
          const cms = BloomstarApp.getLocalOverrides();
          const current = cms.gallery || [...window.BLOOMSTAR_FALLBACK_DATA.galleryItems];
          current.unshift({
            id: `gal-local-${Date.now()}-${i}`,
            ...baseMeta,
            title,
            imageUrl: selectedGalleryDataUrls[i]
          });
          cms.gallery = current;
          BloomstarApp.saveLocalOverrides(cms);
        }
      }

      e.target.reset();
      selectedGalleryDataUrls = [];
      galPreviewWrap.innerHTML = "";
      statusEl.textContent = "Uploaded and published to website gallery!";
      await loadDashboardData();
    } catch (err) {
      statusEl.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("addEventForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const posterFile = document.getElementById("evPosterInput").files?.[0];
    const imageDataUrl = posterFile ? await BloomstarApp.compressImageFile(posterFile) : "";

    const payload = {
      title: document.getElementById("evTitle").value.trim(),
      category: document.getElementById("evCategory").value,
      date: document.getElementById("evDate").value,
      time: document.getElementById("evTime").value.trim(),
      venue: document.getElementById("evVenue").value.trim(),
      badge: document.getElementById("evBadge").value.trim(),
      generalPriceLkr: Number(document.getElementById("evGenPrice").value),
      vipPriceLkr: Number(document.getElementById("evVipPrice").value),
      description: document.getElementById("evDesc").value.trim(),
      imageDataUrl
    };

    if (isSupabaseMode()) {
      await BloomstarSupabase.addEntertainmentEvent(payload);
    } else if (BloomstarApp.isBackendAvailable) {
      await adminFetch("/api/admin/events", {
        method: "POST",
        body: JSON.stringify(payload)
      });
    } else {
      const cms = BloomstarApp.getLocalOverrides();
      const current = cms.events || [...window.BLOOMSTAR_FALLBACK_DATA.entertainmentEvents];
      current.unshift({
        id: `evt-local-${Date.now()}`,
        title: payload.title,
        category: payload.category,
        date: payload.date,
        time: payload.time,
        venue: payload.venue,
        image: imageDataUrl || "images/entertainment-festival.svg",
        badge: payload.badge,
        description: payload.description,
        highlights: ["Live Performances", "Food & Beverage Stalls"],
        tiers: [
          {
            id: "general",
            name: "General Admission",
            priceLkr: payload.generalPriceLkr,
            priceUsd: Math.max(5, Math.round(payload.generalPriceLkr / 300)),
            remaining: 250
          },
          {
            id: "vip",
            name: "VIP Lounge Pass",
            priceLkr: payload.vipPriceLkr,
            priceUsd: Math.max(10, Math.round(payload.vipPriceLkr / 300)),
            remaining: 80
          }
        ]
      });
      cms.events = current;
      BloomstarApp.saveLocalOverrides(cms);
    }

    e.target.reset();
    alert("Entertainment event published!");
    await loadDashboardData();
  });

  document.getElementById("siteSettingsForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const statusEl = document.getElementById("settingsStatus");
    const payload = {
      brandName: document.getElementById("setBrandName").value.trim(),
      heroEyebrow: document.getElementById("setEyebrow").value.trim(),
      heroTitle: document.getElementById("setHeroTitle").value.trim(),
      heroSubtitle: document.getElementById("setHeroSubtitle").value.trim(),
      phone: document.getElementById("setPhone").value.trim(),
      whatsapp: document.getElementById("setWhatsapp").value.trim(),
      email: document.getElementById("setEmail").value.trim(),
      address: document.getElementById("setAddress").value.trim()
    };

    if (isSupabaseMode()) {
      await BloomstarSupabase.updateSiteSettings(payload);
    } else if (BloomstarApp.isBackendAvailable) {
      await adminFetch("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify(payload)
      });
    } else {
      const cms = BloomstarApp.getLocalOverrides();
      cms.settings = payload;
      BloomstarApp.saveLocalOverrides(cms);
    }

    statusEl.textContent = "Saved! Refresh the public pages to see the updated text.";
    await loadDashboardData();
  });
}

document.addEventListener("DOMContentLoaded", initAdminPage);
